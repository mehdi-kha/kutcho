// =============================================================================
//  ÉDITEUR DE PLAN, en trois étapes : 1. poser ses pièces (sur une photo du plan ou non),
//  2. choisir une porte ou une fenêtre puis toucher son mur, 3. voir l'appartement en 3D.
//  Une étape ne modifie que son sujet : pas de porte déplacée en réglant une pièce, et inversement.
//  Aucun mur à tracer.
//  La géométrie est dans plan-draw.js ; ici, seulement l'écran et les gestes.
// =============================================================================
import {
  T, RAIL_T, KINDS, kindOf, OPENINGS, openingLabel, uid, emptyDraw, bbox, inside, innerArea, innerSize, edgesOf, innerSpan, noDoor,
  sameWall, moveWall, resizeRoom, moveRoom, convexCorners, cutCorner, makeRoom, toRectangle, overlap, overlapping,
  wallSegments, placedOpenings, freeSpot, removeRoom, fixOpenings, isOutdoor, buildPlan,
  GROUND, levelName, drawLevels, addLevel, removeLevel, copyRooms,
} from './plan-draw.js';
import { icon } from './icons.js';

const DRAFT = 'sajun-home:plan-brouillon';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r3 = v => Math.round(v * 1000) / 1000;
const m2 = v => v.toFixed(1).replace('.', ',') + ' m²';
const mt = v => v.toFixed(2).replace('.', ',');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const copy = o => JSON.parse(JSON.stringify(o));

// Seuls les plans dessinés ici se modifient ici (un plan fait à la main peut avoir des murs en biais).
export const isEditable = plan => !!plan?.draw;

const DRAFT_NOTE = '<div class="pe-draft">Ton dessin en cours a été repris. <button data-a="restart">Recommencer</button></div>';
const THE = { door: 'la porte', window: 'la fenêtre', bay: 'la baie vitrée', pass: 'le passage' };
const the = o => o.type === 'door' ? THE.door : o.type === 'opening' ? THE.pass : (o.sill ?? 0.9) > 0 ? THE.window : THE.bay;
const tile = d => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>`;
const TILE_ICONS = {
  door: tile('M9 27V5h14v22M5 27h22M19 16.5v.01'),
  window: tile('M7 7h18v16H7zM16 7v16M7 15h18M5 26h22'),
  bay: tile('M6 5h20v22H6zM16 5v22M13 16v2M19 16v2'),
  pass: tile('M8 27V5h16v22M4 27h4M24 27h4'),
};
// Les quatre façons d'ouvrir une porte, dessinées dans le sens du plan
export const SWINGS = [['start', 1], ['end', 1], ['start', -1], ['end', -1]];
export function swingIcon(axis, hinge, side) {
  const at = (l, n) => axis === 'x' ? [24 + l, 24 + n] : [24 - n, 24 + l];
  const h = hinge === 'end' ? 10 : -10, c = at(h, 0), tip = at(h, side * 20), far = at(-h, 0);
  const cross = (tip[0] - c[0]) * (far[1] - c[1]) - (tip[1] - c[1]) * (far[0] - c[0]);
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path class="w" d="M${at(-21, 0)}L${at(-10, 0)}M${at(10, 0)}L${at(21, 0)}"/><path d="M${c}L${tip}A20,20 0 0 ${cross > 0 ? 1 : 0} ${far}"/></svg>`;
}

// openPlanEditor({ plan?, name?, step? ('rooms' | 'openings'), level? (étage affiché), onSave(plan, name), onCancel?(), toast(msg, ms) })
export function openPlanEditor({ plan = null, name = 'Mon appartement', step = null, level = GROUND, onSave, onCancel, toast: appToast = () => {} }) {
  let house = plan?.draw ? copy(plan.draw) : emptyDraw(); // tout le dessin : le rez-de-chaussée, et les étages dans house.levels
  let at = GROUND, draw = house;                          // l'étage affiché, et son dessin
  const base = plan?.draw ? core(house) : 'nouveau';
  let sel = null;   // { t: 'room', id } | { t: 'wall', edge, p } | { t: 'op', id }
  let mode = null;  // 'scale' (régler la photo) | 'cut' (couper un coin) | 'levels' (choisir ou ajouter un étage)
  let adding = null; // porte ou fenêtre choisie, qui attend qu'on touche son mur (clé de OPENINGS)
  // Sans plan, on est guidé pièce par pièce : null (libre) | 'on' (choisir une pièce) | 'size' (la mesurer) | 'place' (la coller) | 'floors' (autre étage ?)
  let coach = null;
  let photoOn = true, guides = [], restored = false;

  openLevel(level);
  // Le brouillon survit à une fermeture de l'onglet ; il n'est repris que pour le même plan.
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT));
    if (d && d.base === base && d.draw?.rooms) { house = d.draw; name = d.name || name; restored = true; coach = d.coach ? 'on' : null; step ||= d.step; openLevel(d.level); }
  } catch {}
  if (!step || !draw.rooms.length) step = 'rooms';

  function openLevel(id) { const l = drawLevels(house).find(l => l.id === id); at = l ? id : GROUND; draw = l?.draw || house; }
  function core(d) { return JSON.stringify(d, (k, val) => k === 'trace' ? undefined : val); } // sans les photos
  // L'étage voisin, côté sol : on le voit en gris pour aligner les murs (null au rez-de-chaussée)
  function neighbour() {
    const all = drawLevels(house), i = all.findIndex(l => l.id === at), n = all[i].n;
    const l = n && all[i - Math.sign(n)];
    return l && l.draw.rooms.length ? l : null;
  }
  let history = [], last = core(house);
  function saveDraft() {
    const d = { base, name: nameIn.value, step, level: at, coach: !!coach, draw: house };
    try { localStorage.setItem(DRAFT, JSON.stringify(d)); }
    catch { try { localStorage.setItem(DRAFT, JSON.stringify({ ...d, draw: JSON.parse(core(house)) })); } catch {} }
  }
  const homeless = () => draw.openings.length - placedOpenings(draw).length; // ouvertures sans place sur leur mur
  let hidden = homeless();
  const photos = new Map(); // photo de chaque étage : elles ne sont pas dans l'historique
  function commit(typed = false) {
    const now = core(house), left = homeless();
    if (left > hidden) toast('Une porte ou une fenêtre n\'a plus la place sur son mur (la flèche en haut annule)', 4000);
    hidden = left;
    if (now !== last) { history.push(last); if (history.length > 80) history.shift(); last = now; }
    saveDraft(); render(); if (typed) panelSoon(); else panel();
  }
  function undo() {
    if (!history.length) return;
    for (const l of drawLevels(house)) photos.set(l.id, l.draw.trace);
    const was = new Map(drawLevels(house).map(l => [l.id, core({ ...l.draw, levels: 0 })]));
    last = history.pop();
    house = JSON.parse(last);
    const now = drawLevels(house);
    for (const l of now) if (photos.get(l.id)) l.draw.trace = photos.get(l.id);
    const back = now.filter(l => was.get(l.id) !== core({ ...l.draw, levels: 0 })); // on montre l'étage où ça change
    openLevel(back.length && !back.some(l => l.id === at) ? back[0].id : at);
    if (!resolved()) sel = null;
    hidden = homeless();
    mode = null; saveDraft(); render(); panel();
  }

  // --- DOM ---
  const root = document.createElement('div');
  root.className = 'pe';
  root.innerHTML = `
    <div class="ws-top">
      <button class="round small" data-a="close" aria-label="Fermer">${icon('close')}</button>
      <input class="ws-name" maxlength="60" value="${esc(name)}" aria-label="Nom de l'appartement">
      <button class="round small" data-a="undo" aria-label="Annuler" title="Annuler">${icon('undo')}</button>
    </div>
    <nav class="pe-steps" aria-label="Étapes"></nav>
    <div class="pe-view"><img class="pe-photo" alt="" hidden><svg></svg><div class="ws-tip"></div>
      <button class="round small pe-fit" data-a="fit" aria-label="Recentrer la vue" title="Recentrer">${icon('size')}</button>
      <button class="pe-level" data-a="levels"></button></div>
    <div class="pe-low"><div class="pe-panel"></div><div class="pe-foot"></div></div><div class="toast"></div>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  const viewEl = $('.pe-view'), svg = $('.pe-view > svg'), img = $('.pe-photo'), body = $('.pe-panel'), steps = $('.pe-steps'), foot = $('.pe-foot'), nameIn = $('.ws-name');
  nameIn.onchange = saveDraft;
  let toastTimer;
  function toast(msg, ms = 2600) { // celui de l'appart est caché derrière l'éditeur
    const t = $('.toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  // --- Vue : centre (m) et échelle (pixels par mètre) ---
  const v = { x: 2.5, z: 2, s: 60 };
  let W = 1, H = 1;
  const sx = x => (x - v.x) * v.s + W / 2, sy = z => (z - v.z) * v.s + H / 2;
  const wx = px => (px - W / 2) / v.s + v.x, wz = py => (py - H / 2) / v.s + v.z;
  function fit() {
    const pts = (draw.rooms.length ? draw : neighbour()?.draw || draw).rooms.flatMap(r => r.pts);
    const t = draw.trace;
    if (t && (photoOn || !pts.length)) pts.push([t.x, t.z], [t.x + t.w * t.s, t.z + t.h * t.s]);
    const b = pts.length ? bbox(pts) : { x0: 0, x1: 6, z0: 0, z1: 5 };
    v.s = clamp(Math.min((W - 70) / (b.x1 - b.x0), (H - 110) / (b.z1 - b.z0)), 8, 160);
    v.x = (b.x0 + b.x1) / 2; v.z = (b.z0 + b.z1) / 2 - 14 / v.s; // un peu plus bas, sous la bulle d'aide
    render();
  }
  const ro = new ResizeObserver(() => {
    const first = W === 1;
    W = viewEl.clientWidth || 1; H = viewEl.clientHeight || 1;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (first) fit(); else render();
  });
  ro.observe(viewEl);

  // --- Sélection ---
  const roomById = id => draw.rooms.find(r => r.id === id);
  const segAt = (edge, p, segs = wallSegments(draw)) => segs.find(s => (s.plus?.key === edge || s.minus?.key === edge) && s.lo <= p && s.hi >= p);
  function resolved() {
    if (!sel) return null;
    if (sel.t === 'room') return roomById(sel.id);
    if (sel.t === 'op') return draw.openings.find(o => o.id === sel.id);
    return segAt(sel.edge, sel.p);
  }
  function select(s) { sel = s; adding = null; if (mode === 'cut' || mode === 'levels') mode = null; render(); panel(); body.scrollTop = 0; }
  function goStep(s) {
    if (s === 'openings' && !draw.rooms.length) return toast('Ajoute d\'abord une pièce');
    step = s; sel = null; mode = null; adding = null; saveDraft(); render(); panel(); body.scrollTop = 0;
  }
  function goLevel(id) {
    openLevel(id); hidden = homeless(); sel = null; if (coach) coach = 'on'; mode = null; adding = null;
    if (!draw.rooms.length) step = 'rooms';
    saveDraft(); fit(); panel(); body.scrollTop = 0;
  }
  const selRoom = () => sel?.t === 'room' ? roomById(sel.id) : null;

  // --- Dessin ---
  function handlesOf(room) { // pastilles à l'extérieur de chaque côté
    return edgesOf(room).map(e => {
      const mid = (e.lo + e.hi) / 2, off = -e.inn * 17;
      return e.axis === 'x' ? { e, x: sx(mid), y: sy(e.c) + off } : { e, x: sx(e.c) + off, y: sy(mid) };
    });
  }
  function wallRect(s, th, cls, ends = 0) {
    const a = s.lo - ends, b = s.hi + ends, h = Math.max(th * v.s, 2);
    return s.axis === 'x'
      ? `<rect class="${cls}" x="${sx(a)}" y="${sy(s.c) - h / 2}" width="${(b - a) * v.s}" height="${h}"/>`
      : `<rect class="${cls}" x="${sx(s.c) - h / 2}" y="${sy(a)}" width="${h}" height="${(b - a) * v.s}"/>`;
  }
  function openingSvg({ seg, p, o }) {
    const at = (l, n) => seg.axis === 'x' ? [sx(l), sy(seg.c + n)] : [sx(seg.c - n), sy(l)]; // n > 0 : face « a »
    const cls = sel?.t === 'op' && sel.id === o.id ? ' on' : '';
    const lo = p - o.width / 2, hi = p + o.width / 2;
    let out = wallRect({ ...seg, lo, hi }, T, 'pe-op' + cls);
    if (o.type === 'window') out += `<path class="pe-glass${cls}" d="M${at(lo, 0)}L${at(hi, 0)}"/>`;
    if (o.type === 'door') {
      const h = o.hinge === 'end' ? hi : lo, f = o.hinge === 'end' ? lo : hi, s = o.side ?? 1, r = o.width * v.s;
      const c = at(h, 0), tip = at(h, s * o.width), far = at(f, 0);
      const cross = (tip[0] - c[0]) * (far[1] - c[1]) - (tip[1] - c[1]) * (far[0] - c[0]);
      out += `<path class="pe-door${cls}" d="M${c}L${tip}A${r},${r} 0 0 ${cross > 0 ? 1 : 0} ${far}"/>`;
    }
    return out;
  }
  // Distance entre l'ouverture et chaque bout du mur, écrite dans la pièce
  function gapsSvg({ seg, p, o }) {
    const e = [seg.plus, seg.minus].find(x => x && x.room.id === o.room && x.id === o.edge) || seg.plus || seg.minus;
    const [lo, hi] = innerSpan(e.room, e.i), off = e.inn * 26;
    const X = l => seg.axis === 'x' ? [sx(l), sy(seg.c) + off] : [sx(seg.c) + off, sy(l)];
    let out = '';
    for (const [a, b] of [[lo, p - o.width / 2], [p + o.width / 2, hi]]) {
      const cm = Math.round((b - a) * 100); if (cm < 3) continue;
      const [x1, y1] = X(a), [x2, y2] = X(b), t = seg.axis === 'x' ? [0, 5] : [5, 0];
      out += `<path class="pe-gap" d="M${x1},${y1}L${x2},${y2}M${x1 - t[0]},${y1 - t[1]}L${x1 + t[0]},${y1 + t[1]}M${x2 - t[0]},${y2 - t[1]}L${x2 + t[0]},${y2 + t[1]}"/>`;
      const cx = (x1 + x2) / 2 + (seg.axis === 'z' ? e.inn * 24 : 0), cy = (y1 + y2) / 2 + (seg.axis === 'x' ? e.inn * 14 : 0);
      const px = Math.hypot(x2 - x1, y2 - y1); // trop court à l'écran : le nombre seul, puis rien
      if (px > 16) out += `<text class="pe-t gap" x="${cx}" y="${cy + 4}">${cm}${seg.axis === 'z' || px > 40 ? ' cm' : ''}</text>`;
    }
    return out;
  }
  function render() {
    const t = draw.trace, showPhoto = t && (photoOn || mode === 'scale');
    img.hidden = !showPhoto;
    if (showPhoto) {
      if (img.src !== t.photo) img.src = t.photo;
      Object.assign(img.style, { width: t.w * t.s * v.s + 'px', transform: `translate(${sx(t.x)}px, ${sy(t.z)}px)`, opacity: mode === 'scale' ? 1 : 0.75 });
    }
    const out = [];
    // quadrillage d'un mètre
    if (v.s > 14 && !showPhoto) {
      let d = '';
      for (let x = Math.ceil(wx(0)); x <= wx(W); x++) d += `M${sx(x)},0V${H}`;
      for (let z = Math.ceil(wz(0)); z <= wz(H); z++) d += `M0,${sy(z)}H${W}`;
      out.push(`<path class="pe-grid" d="${d}"/>`);
    }
    const ghost = neighbour();
    if (ghost) out.push(`<g class="pe-ghost">${wallSegments(ghost.draw).filter(s => !s.open).map(s => wallRect(s, T, '', T / 2)).join('')}</g>`);
    const bad = overlapping(draw), segs = wallSegments(draw), dim = mode === 'scale';
    out.push(`<g ${dim ? 'opacity=".35"' : ''}>`);
    for (const r of draw.rooms) {
      const on = sel?.t === 'room' && sel.id === r.id;
      out.push(`<polygon class="pe-room ${on ? 'on' : ''} ${bad.has(r.id) ? 'bad' : ''} ${showPhoto ? 'clear' : ''}" ${on || bad.has(r.id) ? '' : `style="fill:${kindOf(r.kind)[4].color}"`} points="${r.pts.map(p => sx(p[0]) + ',' + sy(p[1])).join(' ')}"/>`);
    }
    const wsel = sel?.t === 'wall' ? segAt(sel.edge, sel.p, segs) : null;
    for (const s of segs) {
      if (s.open) out.push(wallRect(s, 0.04, 'pe-open'));
      else out.push(wallRect(s, s.railing ? RAIL_T : T, s.railing ? 'pe-rail' : 'pe-wall', s.railing ? 0 : T / 2));
    }
    if (wsel) out.push(wallRect(wsel, T, 'pe-wall on', 0));
    if (adding) for (const s of segs) if (roomFor(s, OPENINGS[adding].width, (s.lo + s.hi) / 2)) out.push(wallRect(s, T, 'pe-wall can', -T / 2));
    const placed = placedOpenings(draw, segs);
    for (const pl of placed) out.push(openingSvg(pl));
    if (sel?.t !== 'op') for (const r of draw.rooms) { // une porte choisie : la place est aux distances
      const { x, z } = labelSpot(r), { w, d } = innerSize(r), wpx = w * v.s, hpx = d * v.s;
      const small = wpx < 74 || hpx < 34;
      out.push(small
        ? `<text class="pe-t" x="${sx(x)}" y="${sy(z) + 5}">${esc(r.name.slice(0, Math.max(2, Math.floor(wpx / 9))))}</text>`
        : `<text class="pe-t" x="${sx(x)}" y="${sy(z) - 2}">${esc(r.name.length * 7.5 > wpx ? r.name.slice(0, Math.max(3, Math.floor(wpx / 7.5) - 1)) + '…' : r.name)}</text><text class="pe-t s" x="${sx(x)}" y="${sy(z) + 14}">${mt(w)} × ${mt(d)}</text>`);
    }
    out.push('</g>');
    const chosen = sel?.t === 'op' && placed.find(t => t.o.id === sel.id);
    if (chosen) out.push(gapsSvg(chosen));
    for (const g of guides) out.push(`<path class="pe-guide" d="${g.axis === 'x' ? `M${sx(g.c)},0V${H}` : `M0,${sy(g.c)}H${W}`}"/>`);
    const room = selRoom();
    if (room && !mode && step === 'rooms') for (const h of handlesOf(room)) out.push(`<circle class="pe-h" cx="${h.x}" cy="${h.y}" r="9"/>`);
    if (room && mode === 'cut') for (const i of convexCorners(room)) out.push(`<circle class="pe-h cut" cx="${sx(room.pts[i][0])}" cy="${sy(room.pts[i][1])}" r="13"/><text class="pe-x" x="${sx(room.pts[i][0])}" y="${sy(room.pts[i][1]) + 5}">×</text>`);
    if (mode === 'scale') {
      const [a, b] = scalePts();
      out.push(`<path class="pe-measure" d="M${a.x},${a.y}L${b.x},${b.y}"/>`);
      for (const p of [a, b]) out.push(`<path class="pe-cross" d="M${p.x - 13},${p.y}h26M${p.x},${p.y - 13}v26"/><path class="pe-stem" d="M${p.x},${p.y + 13}V${p.y + 34}"/><circle class="pe-h" cx="${p.x}" cy="${p.y + KNOB}" r="13"/>`);
    }
    svg.innerHTML = out.join('');
    $('[data-a=undo]').disabled = !history.length;
    $('.ws-tip').textContent = tipText(bad);
    const pill = $('.pe-level'); pill.hidden = !house.rooms.length && !house.levels || mode === 'scale';
    pill.innerHTML = `${house.levels ? esc(levelName(drawLevels(house).find(l => l.id === at))) : 'Étages'} <span aria-hidden="true">▾</span>`;
  }
  function labelSpot(r) { // au centre, ou dans la plus grande partie d'une pièce en L
    const b = bbox(r.pts), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    if (r.pts.length === 4) return { x: cx, z: cz };
    const cuts = k => [...new Set(r.pts.map(p => p[k]))].sort((p, q) => p - q);
    const xs = cuts(0), zs = cuts(1);
    let best = { a: 0, x: cx, z: cz };
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2, a = (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]);
      if (a > best.a && inside(r.pts, x, z)) best = { a, x, z };
    }
    return best;
  }
  function tipText(bad) {
    if (mode === 'scale') return draw.rooms.length ? 'Glisse la photo pour la placer, et les ronds pour mesurer' : 'Glisse les deux ronds aux bouts d\'une longueur connue';
    if (mode === 'cut') return 'Touche le coin à enlever';
    if (bad.size) return 'Les pièces en rouge se chevauchent';
    if (step === 'openings') {
      if (adding) return `Touche le mur où va ${THE[adding]}`;
      if (sel?.t === 'op') { const o = resolved(); return o ? `Glisse ${the(o)} le long du mur` : ''; }
      if (sel?.t === 'wall') return 'Choisis ce que tu veux poser sur ce mur';
      return 'Choisis une porte ou une fenêtre, puis touche son mur';
    }
    if (mode === 'levels') return 'Choisis un étage ci-dessous';
    const now = coachNow(); if (now) return { size: 'Écris ses mesures ci-dessous', place: 'Glisse la pièce à sa place', floors: 'Rien ne manque à cet étage ?', on: draw.rooms.length ? 'Touche une pièce pour la modifier' : '' }[now];
    if (sel?.t === 'room') return 'Tire les ronds, ou écris les mesures';
    return draw.rooms.length ? 'Touche une pièce pour la modifier' : 'Ajoute ta première pièce ci-dessous';
  }

  // --- Panneau du bas ---
  const btns = list => `<div class="actions">${list.filter(Boolean).map(([a, i, l, c = '']) => `<button class="act ${c}" data-a="${a}"><b>${icon(i)}</b>${l}</button>`).join('')}</div>`;
  const num = (label, key, val, unit = 'cm') => `<label class="field">${label} (${unit})<input type="text" inputmode="decimal" data-n="${key}" value="${val}"></label>`;
  const stepper = (label, key, val) => `<div class="field"><span>${label}</span><div class="cm">
    <button data-step="${key}:-5" aria-label="${label} : enlever 5 cm">−</button><label><input type="text" inputmode="decimal" data-n="${key}" value="${val}" aria-label="${label} en cm"> cm</label><button data-step="${key}:5" aria-label="${label} : ajouter 5 cm">＋</button></div></div>`;
  const tiles = on => `<div class="pe-tiles">${Object.keys(OPENINGS).map(k => `<button data-op="${k}" class="${on === k ? 'on' : ''}" aria-pressed="${on === k}">${TILE_ICONS[k]}${OPENINGS[k].label}</button>`).join('')}</div>`;
  const kinds = () => `<div class="row pe-kinds">${KINDS.map(([k, l]) => `<button class="chip" data-kind="${k}">${l}</button>`).join('')}</div>`;
  let panelTimer = null;
  function bars() { // étapes en haut, suite en bas
    const tab = (k, n, l) => `<button data-go="${k}" class="${step === k ? 'on' : ''}" ${step === k ? 'aria-current="step"' : ''}><b>${n}</b>${l}</button>`;
    steps.innerHTML = tab('rooms', 1, 'Pièces') + tab('openings', 2, 'Portes et fenêtres') + tab('3d', 3, 'En 3D');
    const now = coachNow();
    const next = now === 'size' ? ['sized', 'C\'est mesuré'] : now === 'place' ? ['placed', 'Elle est à sa place']
      : now === 'floors' ? ['next', 'Non : portes et fenêtres'] : now === 'on' ? draw.rooms.length ? ['allRooms', 'Toutes les pièces y sont'] : null
      : mode === 'scale' ? ['scaleOk', 'Valider la taille']
      : mode === 'levels' ? ['none', 'C\'est bon']
      : step === 'openings' && sel?.t === 'op' ? ['none', 'C\'est bon']
      : step === 'openings' ? ['save', house.levels ? 'Voir ma maison en 3D' : 'Voir mon appart en 3D']
      : draw.rooms.length ? ['next', 'Suivant : portes et fenêtres'] : null;
    foot.innerHTML = next ? `<button class="btn block primary" data-a="${next[0]}">${next[1]}</button>` : '';
    foot.hidden = !next;
  }
  function panel() {
    clearTimeout(panelTimer); panelTimer = null;
    bars();
    body.innerHTML = panelHtml();
    body.querySelectorAll('[data-n]').forEach(i => { i.onchange = () => setValue(i.dataset.n, i.value); });
  }
  // Après une saisie : on attend un peu (le bouton touché juste après doit encore exister),
  // et si un autre champ est déjà ouvert on met à jour les valeurs sans fermer le clavier.
  function panelSoon() {
    clearTimeout(panelTimer);
    panelTimer = setTimeout(() => {
      const active = document.activeElement;
      if (!body.contains(active) || !active.dataset.n) return panel();
      const t = document.createElement('template'); t.innerHTML = panelHtml();
      body.querySelectorAll('[data-n]').forEach(i => { const n = t.content.querySelector(`[data-n=${i.dataset.n}]`); if (n && i !== active) i.value = n.value; });
      const a = body.querySelector('.hint'), b = t.content.querySelector('.hint'); if (a && b) a.innerHTML = b.innerHTML;
    }, 250);
  }
  // Le dessin guidé, pour qui n'a pas de plan : une seule chose à faire à la fois
  function coachNow() {
    if (!coach || mode || step !== 'rooms') return null;
    if ((coach === 'size' || coach === 'place') && !selRoom() || coach === 'floors' && (sel || !draw.rooms.length)) coach = 'on';
    return coach === 'on' && sel ? null : coach; // une pièce touchée : ses réglages habituels
  }
  function coachHtml(now) {
    const say = (title, text) => `<h3 class="pe-say">${title}</h3><p class="hint">${text}</p>`, r = selRoom();
    if (now === 'size') {
      const { w, d } = innerSize(r), first = drawLevels(house).reduce((n, l) => n + l.draw.rooms.length, 0) === 1;
      return `${say(`Mesure : ${esc(r.name)}`, 'D\'un mur à l\'autre, au ras du sol, avec un mètre ou l\'appli de mesure de ton téléphone. La largeur va de gauche à droite sur le dessin.')}
        <div class="dims two">${stepper('Largeur ↔', 'w', Math.round(w * 100))}${stepper('Longueur ↕', 'd', Math.round(d * 100))}${first ? stepper('Hauteur sous plafond', 'ceil', Math.round(draw.wallHeight * 100)) : ''}</div>
        <p class="hint">Pièce en L ? Mesure le plus grand rectangle, puis coupe un coin.</p>${btns([['cut', 'cut', 'Couper un coin'], ['delRoom', 'bin', 'Supprimer la pièce', 'danger']])}`;
    }
    if (now === 'place') return say(`Place : ${esc(r.name)}`, 'Glisse-la sur le dessin, contre la pièce d\'à côté, comme chez toi. Les murs s\'attirent quand ils sont proches.');
    if (now === 'floors') return `${say('Il y a un autre étage ?', 'Tu dessineras ses pièces de la même façon. L\'escalier se pose ensuite, en 3D.')}
      <button class="btn block" data-a="levelUp">Oui, au-dessus</button><button class="btn block" data-a="levelDown">Oui, un sous-sol</button>`;
    const from = !draw.rooms.length && neighbour();
    return `${draw.rooms.length ? say('Quelle est la pièce d\'à côté ?', 'Passe la porte, et choisis la pièce où tu arrives.')
      : from ? say(`${esc(levelName(drawLevels(house).find(l => l.id === at)))} : où arrive l'escalier ?`, 'Choisis cette pièce. Les murs de l\'autre étage sont en gris, pour t\'aligner dessus.')
      : say('Par où entre-t-on chez toi ?', 'Choisis la première pièce derrière la porte d\'entrée.')}${kinds()}
      ${from ? `<button class="btn block" data-a="copyRooms">Mêmes pièces que : ${esc(levelName(from))}</button>` : ''}
      <button class="btn small pe-free" data-a="coachOff">Continuer sans être guidé</button>`;
  }
  function panelHtml() {
    const o = resolved(), now = coachNow();
    if (now) return (restored ? DRAFT_NOTE : '') + coachHtml(now);
    if (mode === 'scale') return `
      <h3>Taille réelle du plan</h3>
      <p class="hint">Choisis une longueur écrite sur ton plan (le mur d'une chambre par exemple). Place un rond à chaque bout, puis écris cette longueur.</p>
      <div class="dims two">${num('Longueur entre les deux croix', 'scale', draw.trace.len ? mt(draw.trace.len) : '', 'm')}</div>
      <div class="row pe-row"><button class="btn" data-a="turn">${icon('turn')}Tourner la photo</button><button class="btn" data-a="noPhoto">Retirer la photo</button></div>`;
    if (mode === 'levels') return levelsHtml();
    if (step === 'openings') return openingsHtml(o);
    const photo = draw.trace ? `<h3>Photo du plan</h3><div class="row"><button class="chip ${photoOn ? 'on' : ''}" data-a="togglePhoto" aria-pressed="${photoOn}">${photoOn ? 'Visible' : 'Cachée'}</button><button class="chip" data-a="scale">Régler la taille</button><button class="chip" data-a="photo">Changer</button></div>`
      : draw.rooms.length ? '<button class="btn block" data-a="photo">Calquer une photo du plan</button>' : '';
    if (sel?.t === 'room' && o) {
      const { w, d } = innerSize(o);
      return `
        <div class="dims two">
          <label class="field">Nom<input maxlength="30" data-n="name" value="${esc(o.name)}"></label>
          <label class="field">Type de pièce<select data-n="kind">${KINDS.map(([k, l]) => `<option value="${k}" ${k === o.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          ${stepper('Largeur ↔', 'w', Math.round(w * 100))}${stepper('Longueur ↕', 'd', Math.round(d * 100))}
        </div>
        <p class="hint">D'un mur à l'autre, soit ${m2(innerArea(o))}</p>
        <h3>Ajouter une autre pièce</h3>${kinds()}
        ${btns([['cut', 'cut', mode === 'cut' ? 'Annuler' : 'Couper un coin'], o.pts.length > 4 && ['rect', 'box', 'En rectangle'], ['delRoom', 'bin', 'Supprimer la pièce', 'danger']])}`;
    }
    const total = areaOf(draw), from = !draw.rooms.length && neighbour();
    return `
        ${restored ? DRAFT_NOTE : ''}
        ${from ? `<button class="btn block primary" data-a="copyRooms">Reprendre les murs : ${esc(levelName(from))}</button><p class="hint">Tu changes ensuite les pièces. Sinon, ajoute-les une par une.</p>` : ''}
        ${draw.trace || draw.rooms.length ? '' : `<button class="btn block" data-a="photo">${icon('camera')}Calquer une photo du plan</button>
          <p class="hint">Bien à plat, vue de dessus. Pour un PDF, fais une capture d'écran.</p>
          ${at === GROUND ? `<button class="btn block" data-a="coachOn">${icon('pen')}Je n'ai pas de plan</button><p class="hint">On dessine ensemble, une pièce à la fois. Il faut un mètre.</p>` : ''}`}
        <h3>${draw.rooms.length ? 'Ajouter une autre pièce' : 'Ajouter une pièce'}</h3>${kinds()}
        ${draw.rooms.length ? `<p class="hint">Surface intérieure : <b>${m2(total)}</b></p>` : ''}
        ${photo}
        ${draw.rooms.length ? `<div class="dims two pe-row">${stepper('Hauteur sous plafond', 'ceil', Math.round(draw.wallHeight * 100))}</div>` : ''}`;
  }
  const areaOf = d => d.rooms.filter(r => !isOutdoor(r)).reduce((a, r) => a + innerArea(r), 0);
  function levelsHtml() {
    const all = drawLevels(house).reverse();
    return `<h3>Étages</h3>
      <div class="list">${all.map(l => `<div class="li ${l.id === at ? 'on' : ''}"><button class="grow go" data-level="${esc(l.id)}" aria-pressed="${l.id === at}"><span class="t">${l.id === at ? '✓ ' : ''}${esc(levelName(l))}</span><span class="s">${l.draw.rooms.length ? m2(areaOf(l.draw)) : 'Pas encore de pièce'}</span></button>
        ${l.id === GROUND ? '' : `<button class="btn small danger" data-dellevel="${esc(l.id)}" aria-label="Supprimer : ${esc(levelName(l))}">Supprimer</button>`}</div>`).join('')}</div>
      <div class="row pe-row"><button class="btn" style="flex:1" data-a="levelUp">＋ Étage au-dessus</button><button class="btn" style="flex:1" data-a="levelDown">＋ Sous-sol</button></div>
      <p class="hint">Les escaliers se posent ensuite en 3D : « Ajouter », puis « Escaliers ».</p>`;
  }
  // Étape 2 : on choisit quoi poser, puis on touche le mur (ou l'inverse)
  function openingsHtml(o) {
    if (sel?.t === 'op' && o) {
      const label = openingLabel(o), door = o.type === 'door', axis = placedOpenings(draw).find(t => t.o.id === o.id)?.seg.axis || 'x';
      return `<div class="pe-head"><h3>${label}</h3><button class="btn danger" data-a="delOp">Supprimer</button></div>
        ${door ? `<p class="pe-label">Elle s'ouvre comme ça</p><div class="pe-swings">${SWINGS.map(([hinge, side], i) => {
          const on = (o.hinge === 'end' ? 'end' : 'start') === hinge && (o.side ?? 1) === side;
          return `<button data-swing="${i}" class="${on ? 'on' : ''}" aria-pressed="${on}" aria-label="Ouverture ${i + 1} sur 4">${swingIcon(axis, hinge, side)}</button>`;
        }).join('')}</div>` : ''}
        <div class="dims two pe-row">${stepper('Largeur', 'ow', Math.round(o.width * 100))}${stepper('Hauteur', 'oh', Math.round(o.height * 100))}${o.type === 'window' ? stepper('Distance au sol', 'os', Math.round((o.sill || 0) * 100)) : ''}</div>`;
    }
    if (sel?.t === 'wall' && o) {
      const names = [...new Set([o.plus, o.minus].filter(Boolean).map(e => esc(e.room.name)))].join(' / ');
      return `<div class="pe-head"><h3>${o.railing ? 'Garde-corps' : 'Mur'} <small>${names} · ${mt(Math.max(0, o.hi - o.lo - T))} m</small></h3></div>
        ${o.railing ? '<p class="hint">Le bord d\'un balcon a un garde-corps automatique.</p>'
          : o.open ? '<p class="hint">Les deux pièces sont ouvertes l\'une sur l\'autre.</p><button class="btn block" data-a="closeWall">Remettre le mur</button>'
          : `<p class="pe-label">Que veux-tu poser ici ?</p>${tiles()}` + (o.pair ? '<button class="btn block" data-a="openWall">Enlever ce mur entre les deux pièces</button>' : '')}`;
    }
    const todo = noDoor(draw); if (at !== GROUND) todo.entry = false; // on entre par le rez-de-chaussée
    const names = todo.rooms.map(r => esc(r.name));
    const elsewhere = drawLevels(house).filter(l => l.id !== at && l.draw.rooms.length && (noDoor(l.draw).rooms.length || l.id === GROUND && noDoor(l.draw).entry)).map(l => esc(levelName(l)));
    return `<p class="pe-label">Que veux-tu poser ?</p>${tiles(adding)}
      ${names.length || todo.entry ? `<p class="pe-todo">${names.length ? `<b>Pas encore de porte :</b> ${names.join(', ')}. ` : ''}${todo.entry ? 'Il manque la porte pour entrer dans le logement.' : ''}</p>` : '<p class="hint">Toutes les pièces ont une porte ou un passage.</p>'}
      ${elsewhere.length ? `<p class="pe-todo"><b>Il manque aussi des portes :</b> ${elsewhere.join(', ')}. Change d'étage avec le bouton sur le plan.</p>` : ''}
      <p class="hint">Pour régler ou enlever une porte, touche-la sur le plan. Pour ouvrir deux pièces l'une sur l'autre, touche leur mur.</p>`;
  }
  function setValue(k, raw) {
    const o = resolved();
    if (k === 'name') { o.name = raw.trim().slice(0, 30) || o.name; return commit(true); }
    if (k === 'kind') { if (kindOf(o.kind)[1] === o.name) o.name = freeName(kindOf(raw)[1]); o.kind = raw; return commit(true); }
    const n = parseFloat(raw.replace(',', '.'));
    if (k === 'scale') return; // lu à la validation
    if (!(n > 0) && k !== 'os') { toast('Écris un nombre'); return panelSoon(); }
    const m = n / 100;
    if (k === 'w' || k === 'd') { if (m > 30 || !resizeRoom(draw, o, k === 'w' ? 'x' : 'z', m)) toast('Cette mesure n\'est pas possible pour cette pièce'); }
    else if (k === 'ceil') draw.wallHeight = clamp(m, 1.8, 6);
    else if (k === 'ow') {
      const pl = placedOpenings(draw).find(t => t.o.id === o.id), w = clamp(m, 0.3, 8);
      const p = pl ? freeSpot(draw, pl.seg, pl.p, w, o.id) : o.p;
      if (p === null) toast('Pas assez de place sur ce mur'); else { o.width = w; o.p = p; }
    } else if (k === 'oh') o.height = clamp(m, 0.3, draw.wallHeight - (o.sill || 0));
    else if (k === 'os') { o.sill = clamp(m || 0, 0, draw.wallHeight - 0.3); o.height = Math.min(o.height, r3(draw.wallHeight - o.sill)); }
    commit(true);
  }
  function stepValue(k, by) {
    const i = body.querySelector(`[data-n=${k}]`), n = parseFloat(i.value.replace(',', '.')) || 0;
    i.value = Math.max(0, by > 0 ? Math.floor(n / 5) * 5 + by : Math.ceil(n / 5) * 5 + by); // toujours un multiple de 5
    setValue(k, i.value);
  }
  function freeName(label) {
    const names = new Set(draw.rooms.map(r => r.name));
    if (!names.has(label)) return label;
    for (let i = 2; ; i++) if (!names.has(`${label} ${i}`)) return `${label} ${i}`;
  }

  // --- Actions ---
  function addRoom(kind) {
    const [, label, w, d] = kindOf(kind), room = makeRoom(kind, freeName(label), 0, 0, w + T, d + T);
    const W0 = w + T, D0 = d + T;
    if (draw.trace && photoOn) moveRoom(draw, room, r3(v.x - W0 / 2), r3(v.z - D0 / 2)); // sur la photo : au milieu de l'écran
    else if (draw.rooms.length) { // sinon : collée à une pièce existante, à la première place libre
      const spots = [...draw.rooms].reverse().flatMap(r => {
        const b = bbox(r.pts);
        return [[b.x1, b.z0], [b.x0, b.z1], [b.x0 - W0, b.z0], [b.x0, b.z0 - D0], [b.x1, b.z1 - D0], [b.x1 - W0, b.z1]];
      });
      const all = bbox(draw.rooms.flatMap(r => r.pts));
      const grow = ([x, z]) => (Math.max(all.x1, x + W0) - Math.min(all.x0, x)) * (Math.max(all.z1, z + D0) - Math.min(all.z0, z));
      const free = spots.filter(([x, z]) => { const t = { pts: makeRoom(kind, '', x, z, W0, D0).pts }; return draw.rooms.every(r => overlap(r, t) < 0.001); });
      const [x, z] = free.sort((a, b) => grow(a) - grow(b))[0] || [all.x1, all.z0]; // plan le plus compact
      moveRoom(draw, room, x, z);
    } else if (neighbour()) { const b = bbox(neighbour().draw.rooms.flatMap(r => r.pts)); moveRoom(draw, room, b.x0, b.z0); } // sur le coin de l'autre étage
    draw.rooms.push(room); sel = { t: 'room', id: room.id }; restored = false; if (coach) coach = 'size';
    const b = bbox(room.pts);
    if (sx(b.x0) < 20 || sx(b.x1) > W - 20 || sy(b.z0) < 40 || sy(b.z1) > H - 20) fit();
    commit(); body.scrollTop = 0;
  }
  // Largeur et place possibles sur un mur près de p (mur court : on réduit un peu avant de renoncer), ou null
  function roomFor(s, width, near) {
    if (s.open || s.railing) return null;
    let p = freeSpot(draw, s, near, width);
    if (p === null) {
      width = r3(Math.floor(Math.min(width, s.hi - s.lo - T - 0.05) * 20) / 20);
      p = width >= 0.5 ? freeSpot(draw, s, near, width) : null;
    }
    return p === null ? null : { width, p };
  }
  function addOpening(kind, s = resolved(), near = sel?.p) {
    const { label, ...def } = OPENINGS[kind], fit = roomFor(s, def.width, near);
    if (!fit) return toast(s.open ? 'Il n\'y a pas de mur ici' : s.railing ? 'C\'est le bord du balcon' : 'Pas assez de place sur ce mur');
    const o = { id: 'o' + uid(), ...def, width: fit.width }, p = fit.p;
    const e = s.plus && !isOutdoor(s.plus.room) ? s.plus : s.minus && !isOutdoor(s.minus.room) ? s.minus : s.plus || s.minus;
    Object.assign(o, { room: e.room.id, edge: e.id, p });
    if (o.type === 'door') { // s'ouvre dans la pièce plutôt que dans le couloir ou dehors
      const good = x => x && !isOutdoor(x.room) && !['entree', 'couloir'].includes(x.room.kind);
      const into = good(s.plus) ? 1 : good(s.minus) ? -1 : s.plus ? 1 : -1;
      o.side = s.axis === 'x' ? into : -into;
    }
    draw.openings.push(o); sel = { t: 'op', id: o.id }; adding = null; commit(); body.scrollTop = 0;
  }
  function pickPhoto() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const im = new Image(), url = URL.createObjectURL(f);
      im.onload = () => { URL.revokeObjectURL(url); usePhoto(im, 0); };
      im.onerror = () => { URL.revokeObjectURL(url); toast('Impossible de lire cette image'); };
      im.src = url;
    };
    inp.click();
  }
  // Capture d'écran d'un PDF sur téléphone : on enlève les grandes bandes sombres autour de la feuille.
  function paperArea(im) {
    const W0 = im.naturalWidth, H0 = im.naturalHeight, k = Math.min(1, 300 / Math.max(W0, H0));
    const c = document.createElement('canvas'), w = c.width = Math.max(1, Math.round(W0 * k)), h = c.height = Math.max(1, Math.round(H0 * k));
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, light = (x, y) => px[(y * w + x) * 4 + 1] > 190;
    const run = (n, m, at) => { // plus longue suite de lignes majoritairement claires, petits trous admis
      let best = [0, 0], from = -1, end = -1;
      for (let i = 0; i < n; i++) {
        let on = 0; for (let j = 0; j < m; j++) if (at(i, j)) on++;
        if (on < m / 2) continue;
        if (from < 0 || i - end > n * 0.03) from = i;
        end = i + 1;
        if (end - from > best[1] - best[0]) best = [from, end];
      }
      return best;
    };
    const [y0, y1] = run(h, w, (y, x) => light(x, y));
    if (y1 - y0 < h * 0.15) return { x: 0, y: 0, w: W0, h: H0 };
    const [x0, x1] = run(w, y1 - y0, (x, y) => light(x, y0 + y));
    if (x1 - x0 < w * 0.15) return { x: 0, y: 0, w: W0, h: H0 };
    return { x: x0 / k, y: y0 / k, w: Math.min(W0, (x1 - x0) / k), h: Math.min(H0, (y1 - y0) / k) };
  }
  function usePhoto(im, quarter) {
    const crop = quarter ? { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight } : paperArea(im);
    const k = Math.min(1, 1400 / Math.max(crop.w, crop.h));
    const w = Math.round(crop.w * k), h = Math.round(crop.h * k);
    const c = document.createElement('canvas'); c.width = quarter ? h : w; c.height = quarter ? w : h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (quarter) { g.translate(h, 0); g.rotate(Math.PI / 2); }
    g.drawImage(im, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    const old = quarter ? draw.trace : null;
    const known = draw.rooms.length ? draw : neighbour()?.draw;
    const b = known ? bbox(known.rooms.flatMap(r => r.pts)) : { x0: 0, x1: 10, z0: 0, z1: 8 };
    const s = old ? old.s : Math.max((b.x1 - b.x0) / c.width, (b.z1 - b.z0) / c.height) * 1.15;
    const cx = old ? old.x + old.w * old.s / 2 : (b.x0 + b.x1) / 2, cz = old ? old.z + old.h * old.s / 2 : (b.z0 + b.z1) / 2;
    draw.trace = {
      photo: c.toDataURL('image/jpeg', 0.72), w: c.width, h: c.height, s, x: cx - c.width * s / 2, z: cz - c.height * s / 2,
      a: [c.width * 0.25, c.height * 0.45], b: [c.width * 0.75, c.height * 0.45],
    };
    photoOn = true; restored = false; sel = null; mode = 'scale';
    saveDraft(); fit(); panel(); body.scrollTop = 0;
  }
  const KNOB = 46; // le rond est sous la croix, pour que le doigt ne cache pas le point visé
  const scalePts = () => [draw.trace.a, draw.trace.b].map(([px, py]) => ({ x: sx(draw.trace.x + px * draw.trace.s), y: sy(draw.trace.z + py * draw.trace.s) }));
  function scaleOk() {
    const len = parseFloat((body.querySelector('[data-n=scale]').value || '').replace(',', '.')), t = draw.trace;
    const px = Math.hypot(t.a[0] - t.b[0], t.a[1] - t.b[1]);
    if (!(len > 0.2 && len < 100)) return toast('Écris la longueur en mètres, par exemple 3,50');
    if (px < 20) return toast('Écarte un peu plus les deux ronds');
    const cx = (t.a[0] + t.b[0]) / 2, cz = (t.a[1] + t.b[1]) / 2, s = len / px;
    t.x += cx * (t.s - s); t.z += cz * (t.s - s); t.s = s; t.len = len; // le milieu de la mesure ne bouge pas
    mode = null; saveDraft(); fit(); panel();
    if (!draw.rooms.length) toast('Pose maintenant tes pièces sur le plan', 3000);
  }
  function newLevel(below) {
    const l = addLevel(house, below);
    if (!below && nameIn.value === 'Mon appartement') nameIn.value = 'Ma maison';
    l.wallHeight = house.wallHeight; restored = false; commit(); goLevel(l.id);
  }
  function dropLevel(id) {
    const l = drawLevels(house).find(l => l.id === id); photos.set(id, l.draw.trace);
    removeLevel(house, id); openLevel(at); hidden = homeless(); commit(); fit();
    toast(`${levelName(l)} : supprimé, ses meubles ne seront plus affichés (la flèche en haut annule)`, 4500);
  }
  const actions = {
    close() { saveDraft(); destroy(); if (house.rooms.length && history.length) appToast('Ton dessin est gardé en brouillon', 3000); onCancel?.(); },
    undo, fit,
    async save() {
      if (document.activeElement?.matches?.('.pe input')) document.activeElement.blur();
      if (!house.rooms.length) { if (at !== GROUND) goLevel(GROUND); return toast(house.levels ? 'Ajoute au moins une pièce au rez-de-chaussée' : 'Ajoute au moins une pièce'); }
      const bad = drawLevels(house).find(l => overlapping(l.draw).size);
      if (bad && bad.id !== at) goLevel(bad.id);
      if (bad && !confirm('Des pièces se chevauchent (en rouge). Terminer quand même ?')) return;
      const label = nameIn.value.trim().slice(0, 60) || 'Mon appartement';
      try { await onSave(buildPlan(copy(house)), label); }
      catch (e) { console.warn('plan', e); saveDraft(); return toast('Enregistrement impossible, ton dessin est gardé en brouillon', 4000); }
      localStorage.removeItem(DRAFT); destroy();
    },
    none() { select(null); },
    next() { goStep('openings'); },
    coachOn() { coach = 'on'; saveDraft(); render(); panel(); body.scrollTop = 0; },
    coachOff() { coach = null; saveDraft(); render(); panel(); },
    sized() { document.activeElement?.blur?.(); coach = draw.rooms.length > 1 || neighbour() ? 'place' : 'on'; fit(); coach === 'on' ? select(null) : panel(); body.scrollTop = 0; },
    placed() { coach = 'on'; select(null); },
    allRooms() { coach = 'floors'; render(); panel(); body.scrollTop = 0; },
    restart() {
      if (!confirm('Effacer ce dessin en cours et recommencer ?')) return;
      house = plan?.draw ? copy(plan.draw) : emptyDraw(); openLevel(GROUND); photos.clear(); history = []; last = core(house); restored = false; sel = null; mode = null; adding = null; step = 'rooms'; coach = null;
      localStorage.removeItem(DRAFT); fit(); panel();
    },
    cut() { mode = mode === 'cut' ? null : 'cut'; render(); panel(); },
    rect() { toRectangle(selRoom()); fixOpenings(draw); commit(); },
    delRoom() { removeRoom(draw, sel.id); sel = null; commit(); toast('Pièce supprimée (la flèche en haut annule)'); },
    openWall() {
      const s = resolved(), on = placedOpenings(draw).filter(t => t.seg.pair === s.pair).map(t => t.o.id);
      draw.openings = draw.openings.filter(o => !on.includes(o.id)); draw.open.push(s.pair); commit();
    },
    closeWall() { const s = resolved(); draw.open = draw.open.filter(k => k !== s.pair); commit(); },
    delOp() { draw.openings = draw.openings.filter(o => o.id !== sel.id); sel = null; commit(); },
    levels() { if (mode === 'levels') return select(null); sel = null; adding = null; mode = 'levels'; render(); panel(); body.scrollTop = 0; },
    levelUp() { newLevel(false); },
    levelDown() { newLevel(true); },
    copyRooms() { copyRooms(neighbour().draw, draw); commit(); fit(); },
    photo: pickPhoto,
    togglePhoto() { photoOn = !photoOn; render(); panel(); },
    scale() { sel = null; mode = 'scale'; photoOn = true; fit(); panel(); },
    scaleOk,
    turn() { const im = new Image(); im.onload = () => usePhoto(im, 1); im.src = draw.trace.photo; },
    noPhoto() { delete draw.trace; mode = null; saveDraft(); fit(); panel(); },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.kind) return addRoom(d.kind);
    if (d.level) return goLevel(d.level);
    if (d.dellevel) return dropLevel(d.dellevel);
    if (d.go) return d.go === '3d' ? actions.save() : goStep(d.go);
    if (d.step) { const [k, by] = d.step.split(':'); return stepValue(k, +by); }
    if (d.swing) { const o = resolved(); [o.hinge, o.side] = SWINGS[d.swing]; return commit(); }
    if (d.op) {
      if (sel?.t === 'wall') return addOpening(d.op);
      adding = adding === d.op ? null : d.op; render(); return panel();
    }
    actions[d.a]?.();
  });

  // --- Gestes ---
  const fingers = new Map();
  let drag = null, tap = null;
  const pos = e => { const r = viewEl.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function hit(p) {
    const x = wx(p.x), z = wz(p.y), segs = wallSegments(draw);
    const room = [...draw.rooms].reverse().find(r => inside(r.pts, x, z));
    if (step === 'rooms') return room ? { t: 'room', id: room.id } : null;
    let best = null;
    if (!adding) for (const { seg, p: at, o } of placedOpenings(draw, segs)) {
      const along = seg.axis === 'x' ? x : z, across = seg.axis === 'x' ? z : x;
      const d = Math.max(Math.abs(across - seg.c), Math.abs(along - at) - o.width / 2) * v.s;
      if (d < 15 && (!best || d < best.d)) best = { d, s: { t: 'op', id: o.id } };
    }
    if (best) return best.s;
    const reach = 28; // ici les pièces ne se choisissent pas : on vise large
    for (const s of segs) {
      const along = s.axis === 'x' ? x : z, across = s.axis === 'x' ? z : x;
      const d = Math.max(Math.abs(across - s.c), s.lo - along, along - s.hi) * v.s;
      if (d < reach && (!best || d < best.d)) best = { d, seg: s, s: { t: 'wall', edge: (s.plus || s.minus).key, p: clamp(along, s.lo, s.hi) } };
    }
    return best && { ...best.s, seg: best.seg };
  }
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.y - q.y) < r;
  function startDrag(p) {
    const x = wx(p.x), z = wz(p.y);
    if (mode === 'scale') {
      const pts = scalePts(), t = draw.trace;
      const i = pts.map((q, i) => [i, Math.min(Math.hypot(p.x - q.x, p.y - q.y - KNOB), Math.hypot(p.x - q.x, p.y - q.y))]).sort((a, b) => a[1] - b[1])[0];
      if (i[1] < 30) return { t: 'pt', pt: i[0] ? t.b : t.a, x0: p.x, y0: p.y, o: [...(i[0] ? t.b : t.a)] };
      if (draw.rooms.length) return { t: 'photo', x0: p.x, y0: p.y, o: [t.x, t.z] };
      return { t: 'pan', x0: p.x, y0: p.y, vx: v.x, vz: v.z };
    }
    const room = selRoom();
    if (room && !mode) {
      const h = handlesOf(room).map(h => ({ h, d: Math.hypot(h.x - p.x, h.y - p.y) })).sort((a, b) => a.d - b.d)[0];
      if (h.d < 24) return { t: 'edge', room, wall: sameWall(draw, h.h.e), axis: h.h.e.axis, c0: h.h.e.c, x, z };
      if (inside(room.pts, x, z)) return { t: 'room', room, x, z, pts: room.pts, dx: 0, dz: 0 };
    }
    if (sel?.t === 'op') {
      const pl = placedOpenings(draw).find(t => t.o.id === sel.id);
      if (pl) {
        const c = pl.seg.axis === 'x' ? { x: sx(pl.p), y: sy(pl.seg.c) } : { x: sx(pl.seg.c), y: sy(pl.p) };
        if (near(p, c, Math.max(30, pl.o.width * v.s / 2 + 10))) return { t: 'op', pl, p0: pl.p, x, z };
      }
    }
    return { t: 'pan', x0: p.x, y0: p.y, vx: v.x, vz: v.z };
  }
  const reachM = () => clamp(13 / v.s, 0.1, 0.35); // aimantation : assez large pour refermer l'épaisseur d'un mur
  function lines(axis, not, moving = []) { // coordonnées des côtés des autres pièces, sauf ceux qui bougent
    const keys = new Set(moving.map(e => e.key));
    return [...draw.rooms, ...neighbour()?.draw.rooms || []].filter(r => r !== not).flatMap(r => edgesOf(r).filter(e => e.axis === axis && !keys.has(e.key)).map(e => e.c));
  }
  function moveDrag(p) {
    const x = wx(p.x), z = wz(p.y), d = drag;
    if (d.t === 'pan') { v.x = d.vx - (p.x - d.x0) / v.s; v.z = d.vz - (p.y - d.y0) / v.s; }
    else if (d.t === 'pt') {
      const t = draw.trace, k = t.s * v.s;
      d.pt[0] = clamp(d.o[0] + (p.x - d.x0) / k, 0, t.w); d.pt[1] = clamp(d.o[1] + (p.y - d.y0) / k, 0, t.h);
    } else if (d.t === 'photo') { draw.trace.x = d.o[0] + (p.x - d.x0) / v.s; draw.trace.z = d.o[1] + (p.y - d.y0) / v.s; }
    else if (d.t === 'edge') {
      const raw = d.c0 + (d.axis === 'x' ? z - d.z : x - d.x), axis = d.axis === 'x' ? 'z' : 'x';
      const c = lines(d.axis, d.room, d.wall).filter(c => Math.abs(c - raw) < reachM()).sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw))[0];
      const b = bbox(d.room.pts), lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
      const from = Math.abs(d.c0 - lo) > Math.abs(d.c0 - hi) ? lo : hi, dir = Math.sign(raw - from) || 1;
      const step = from + dir * (Math.round((Math.abs(raw - from) - T) * 20) / 20 + T); // mesures intérieures par pas de 5 cm
      guides = c !== undefined && moveWall(d.wall, c) ? [{ axis, c }] : [];
      if (!guides.length) moveWall(d.wall, step);
    } else if (d.t === 'room') {
      guides = [];
      const want = { x: x - d.x, z: z - d.z }, out = {};
      for (const [k, i, axis] of [['x', 0, 'z'], ['z', 1, 'x']]) {
        let best = null;
        const mine = [...new Set(d.pts.map(q => q[i]))];
        for (const c of lines(axis, d.room)) for (const m of mine) { const e = c - m - want[k]; if (Math.abs(e) < reachM() && (!best || Math.abs(e) < Math.abs(best.e))) best = { e, c }; }
        out[k] = best ? want[k] + best.e : Math.round(want[k] * 20) / 20;
        if (best) guides.push({ axis: k, c: best.c });
      }
      moveRoom(draw, d.room, out.x - d.dx, out.z - d.dz); d.dx = out.x; d.dz = out.z;
    } else if (d.t === 'op') {
      const { seg, o } = d.pl, q = freeSpot(draw, seg, Math.round((d.p0 + (seg.axis === 'x' ? x - d.x : z - d.z)) * 20) / 20, o.width, o.id);
      if (q !== null) o.p = q;
    }
    render();
  }
  let pinch = null;
  const two = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  function zoomAt(p, s) { const x = wx(p.x), z = wz(p.y); v.s = clamp(s, 6, 400); v.x = x - (p.x - W / 2) / v.s; v.z = z - (p.y - H / 2) / v.s; }
  viewEl.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    if (document.activeElement?.matches?.('.pe input, .pe select')) document.activeElement.blur();
    try { viewEl.setPointerCapture(e.pointerId); } catch {}
    fingers.set(e.pointerId, pos(e));
    if (fingers.size === 1) { tap = { ...pos(e), t: performance.now() }; drag = startDrag(tap); drag.moved = false; }
    else if (fingers.size === 2) { endDrag(); tap = null; const q = two(); pinch = { x: wx(q.x), z: wz(q.y), d: q.d, s: v.s }; }
  });
  viewEl.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const p = pos(e); fingers.set(e.pointerId, p);
    if (pinch && fingers.size === 2) {
      const q = two(); v.s = clamp(pinch.s * q.d / pinch.d, 6, 400);
      v.x = pinch.x - (q.x - W / 2) / v.s; v.z = pinch.z - (q.y - H / 2) / v.s; return render();
    }
    if (!drag) return;
    if (!drag.moved && near(p, tap, 10)) return; // un doigt tremble toujours un peu
    drag.moved = true; moveDrag(p);
  });
  function endDrag() {
    const d = drag; drag = null; guides = [];
    if (d?.moved && d.t !== 'pan') { restored = false; commit(); }
    return d;
  }
  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch) { if (fingers.size < 2) pinch = null; return; } // le doigt restant ne fait rien
    const d = endDrag();
    if (e.type === 'pointercancel' || !d || d.moved || mode === 'scale') return render();
    if (d.t === 'edge') { render(); return toast('Tire le rond pour changer la taille'); }
    if (mode === 'cut') {
      const room = selRoom(), i = convexCorners(room).find(i => near(tap, { x: sx(room.pts[i][0]), y: sy(room.pts[i][1]) }, 28));
      if (i === undefined) return;
      if (!cutCorner(room, i)) return toast('Ce coin est trop petit pour être coupé');
      mode = null; return commit();
    }
    const found = hit(tap);
    if (adding) return found ? addOpening(adding, found.seg, found.p) : toast(`Touche un mur bleu pour poser ${THE[adding]}`);
    if (!found) return select(null);
    const { seg, ...s } = found; select(s);
  }
  viewEl.addEventListener('pointerup', up);
  viewEl.addEventListener('pointercancel', up);
  viewEl.addEventListener('wheel', e => { e.preventDefault(); zoomAt(pos(e), v.s * Math.exp(-e.deltaY * 0.0015)); render(); }, { passive: false });
  const onKey = e => {
    e.stopPropagation(); // les raccourcis de l'appart ne doivent pas agir derrière
    if (e.target.matches('input, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
    if (e.key === 'Escape') select(null); // annule aussi la porte à poser
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { if (sel.t === 'room') actions.delRoom(); else if (sel.t === 'op') actions.delOp(); }
  };
  document.addEventListener('keydown', onKey, true);
  function destroy() { ro.disconnect(); document.removeEventListener('keydown', onKey, true); root.remove(); }

  panel(); render();
}
