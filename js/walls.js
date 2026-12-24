// =============================================================================
//  LES MURS, PORTES ET FENÊTRES DANS LA 3D : on touche, on voit ce qu'on peut faire, on règle au doigt.
// -----------------------------------------------------------------------------
//  Les changements de plan eux-mêmes sont dans plan-edit.js. Ici : les panneaux, le brouillon et le doigt.
//  Comme pour un meuble, on travaille sur un brouillon : rien n'est gardé avant « C'est bon ».
//  app : ce que main.js prête (scène, panneau, pièces) ; voir l'appel de createWalls.
// =============================================================================
import * as THREE from 'three';
import { OPENINGS, openingLabel } from './plan-draw.js';
import { SWINGS, swingIcon } from './plan-editor.js';
import { findOpening, addOpening, changeOpening, removeOpening, moveWallBy, spanAt } from './plan-edit.js';
import { gapsAround } from './distances.js';
import { ACCENT } from './theme.js';
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cm = v => Math.round(v * 100), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const heightOf = o => o.height ?? (o.type === 'window' ? 1.35 : 2.04), sillOf = o => o.type === 'window' ? o.sill ?? 0.95 : 0;
const DONE = { Porte: 'Porte ajoutée', Fenêtre: 'Fenêtre ajoutée', 'Baie vitrée': 'Baie vitrée ajoutée', Passage: 'Passage ajouté' };
const GONE = { Porte: 'Porte supprimée', Fenêtre: 'Fenêtre supprimée', 'Baie vitrée': 'Baie vitrée supprimée', Passage: 'Passage supprimé' };
const lineMat = new THREE.LineBasicMaterial({ color: ACCENT, depthTest: false, transparent: true });

export function createWalls(app) {
  const { sheet, toast, camera, canvas } = app;
  let draft = null; // { base, plan, key | index + by, side, isNew }
  let grab = null;  // le doigt fait glisser le brouillon
  let mark = null, shown = null; // contour bleu, et ce qu'il entoure : { index } ou { key }

  const opening = (plan, key) => findOpening(plan, app.levelId(), key);
  const wallAt = index => app.apt().walls[index];
  const point = (w, t, off = 0) => [w.data.a[0] + w.data.u[0] * t + w.data.n[0] * off, w.data.a[1] + w.data.u[1] * t + w.data.n[1] * off];
  const along = (w, p) => (p.x - w.data.a[0]) * w.data.u[0] + (p.z - w.data.a[1]) * w.data.u[1];
  const across = (w, p) => (p.x - w.data.a[0]) * w.data.n[0] + (p.z - w.data.a[1]) * w.data.n[1];
  const roomBy = (w, t, side) => app.roomAt(...point(w, t, side * (w.data.T / 2 + 0.08)));
  const sidesOf = (w, t) => [...new Set([roomBy(w, t, 1), roomBy(w, t, -1)].filter(Boolean).map(r => r.name))].join(' · ');
  const viewerSide = w => across(w, camera.position) >= 0 ? 1 : -1;
  const spot = () => { const f = shown?.key ? opening(app.plan(), shown.key) : null; return f ? { w: wallAt(f.index), o: f.o, index: f.index } : shown ? { w: wallAt(shown.index), index: shown.index } : null; };

  function show(what) { // entoure un mur ou une ouverture
    shown = what;
    if (mark) { mark.parent?.remove(mark); mark.geometry.dispose(); mark = null; }
    const s = what && spot();
    if (s?.w) {
      const { w, o } = s, H = w.data.H, box = o ? [o.width + 0.04, heightOf(o) + 0.04, w.data.T + 0.08] : [w.data.L + w.data.T, H + 0.02, w.data.T + 0.03];
      mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...box)), lineMat);
      mark.position.set(o ? o.at : w.data.L / 2, o ? sillOf(o) + heightOf(o) / 2 : H / 2, 0);
      mark.renderOrder = 10; mark.raycast = () => {}; w.group.add(mark);
    }
    app.redraw();
  }
  const setTitle = (t, small) => { document.querySelector('#sheet-title').innerHTML = `${esc(t)}${small ? `<small>${esc(small)}</small>` : ''}`; };

  // --- Toucher un mur ---
  function tapWall(index, p) {
    const w = wallAt(index), t = clamp(along(w, p), 0.05, w.data.L - 0.05), side = viewerSide(w), room = roomBy(w, t, side);
    // une ouverture sans rien à toucher (un passage) se choisit par le mur qui est au-dessus
    const over = app.levelWalls()[index].openings?.findIndex(o => o.type === 'opening' && Math.abs(o.at - t) < o.width / 2);
    if (over >= 0) return tapOpening(app.keyOf(index, over));
    sheet.open('wall', 'Mur', body => {
      const list = app.levelWalls()[index].openings || [];
      body.innerHTML = `<div class="actions main">
          <button class="act" data-w="color"><b>${icon('paint')}</b>Couleur</button>
          <button class="act" data-w="door"><b>${icon('door')}</b>Porte</button>
          <button class="act" data-w="window"><b>${icon('window')}</b>Fenêtre</button>
          <button class="act" data-w="move"><b>${icon('slide')}</b>Déplacer</button></div>
        ${list.length ? `<p class="hint">Déjà sur ce mur : ${list.map((o, i) => `<button class="chip" data-op="${i}">${openingLabel(o)} ${cm(o.width)} cm</button>`).join(' ')}</p>` : ''}`;
      body.querySelectorAll('[data-op]').forEach(b => b.onclick = () => tapOpening(app.keyOf(index, +b.dataset.op)));
      body.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
        const k = b.dataset.w;
        if (k === 'color') return app.paint(w.keys[side > 0 ? 'a' : 'b'], p);
        if (k === 'move') return startMove(index, t, side);
        const base = app.plan(), r = addOpening(base, app.levelId(), index, t, k, side);
        if (!r) return toast('Pas assez de place libre sur ce mur', 3000);
        start({ base, plan: r.plan, key: r.key, side, isNew: true }, w, t);
      });
    }, `wall:${index}:${side}`);
    setTitle('Mur', room?.name); show({ index });
  }

  // --- Toucher une porte, une fenêtre ou un passage ---
  function tapOpening(key) {
    const f = opening(app.plan(), key); if (!f) return;
    const w = wallAt(f.index), label = openingLabel(f.o), door = f.o.type === 'door';
    sheet.open('opening', label, body => {
      body.innerHTML = `<div class="actions main">
          ${door ? `<button class="act" data-o="toggle"><b>${icon('door')}</b>${app.isClosed(key) ? 'Ouvrir' : 'Fermer'}</button>` : ''}
          <button class="act" data-o="edit"><b>${icon('move')}</b>Modifier</button>
          <button class="act danger" data-o="del"><b>${icon('bin')}</b>Supprimer</button></div>`;
      body.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        const k = b.dataset.o;
        if (k === 'toggle') { app.toggleDoor(key); return sheet.refresh(); }
        if (k === 'del') { const p = removeOpening(app.plan(), app.levelId(), key); sheet.close(); return app.keep(p, GONE[label]); }
        const base = app.plan();
        start({ base, plan: base, key, side: viewerSide(w), isNew: false }, w, f.o.at);
      });
    }, 'opening:' + key);
    setTitle(label, sidesOf(w, f.o.at)); show({ key });
  }

  // --- Brouillon ---
  function start(d, w, t) {
    const room = roomBy(w, t, d.side) || roomBy(w, t, -d.side);
    draft = d; document.body.classList.add('drafting');
    app.approach(room, d.key === undefined);
    preview(d.plan); panel();
  }
  function startMove(index, t, side) {
    const base = app.plan(), can = by => moveWallBy(base, app.levelId(), index, by);
    if (!can(0.05) && !can(-0.05)) return toast('Ce mur est coincé entre deux autres : il ne peut pas être déplacé', 4000);
    start({ base, plan: base, index, keys: { ...wallAt(index).keys }, by: 0, side, t }, wallAt(index), t);
  }
  function preview(plan) {
    draft.plan = plan; app.preview(plan);
    show(draft.key ? { key: draft.key } : { index: findMoved() });
  }
  function end(keep) {
    if (!draft) return;
    const d = draft, changed = d.plan !== d.base;
    draft = null; grab = null; document.body.classList.remove('drafting');
    show(null); app.preview(d.base);
    const label = d.key && openingLabel((opening(d.plan, d.key) || opening(d.base, d.key)).o);
    sheet.close();
    if (keep && changed) app.keep(d.plan, d.key ? d.isNew ? DONE[label] : `${label} : c'est modifié` : 'Mur déplacé');
  }
  function change(patch) {
    const p = changeOpening(draft.plan, app.levelId(), draft.key, patch);
    if (!p) { toast('Pas assez de place sur ce mur', 2500); return false; }
    preview(p); return true;
  }
  function moveTo(by) { // de 5 cm en 5 cm, jusqu'à ce que quelque chose bloque
    by = Math.round(by * 1000) / 1000;
    let at = draft.by, last = null;
    while (Math.abs(by - at) > 1e-6) {
      const next = Math.abs(by - at) <= 0.05 ? by : Math.round((at + Math.sign(by - at) * 0.05) * 1000) / 1000;
      const p = Math.abs(next) < 1e-6 ? draft.base : moveWallBy(draft.base, app.levelId(), draft.index, next);
      if (!p) break;
      at = next; last = p;
    }
    draft.stuck = Math.abs(by - at) > 1e-6;
    if (last) { draft.by = at; preview(last); }
    return !!last;
  }

  // --- Panneau de réglage ---
  const stepper = (label, k, v) => `<div class="field"><span>${esc(label)}</span><div class="cm"><button data-k="${k}" data-by="-5" aria-label="${esc(label)} : enlever 5 cm">−</button><label><input type="text" inputmode="decimal" data-n="${k}" value="${v}" aria-label="${esc(label)} en cm"> cm</label><button data-k="${k}" data-by="5" aria-label="${esc(label)} : ajouter 5 cm">＋</button></div></div>`;
  const leftIsStart = w => { const e = camera.matrixWorld.elements; return w.data.u[0] * e[0] + w.data.u[1] * e[2] >= 0; };
  // Place entre l'ouverture et les murs voisins, du côté où on la regarde
  function openingGaps() {
    const f = opening(draft.plan, draft.key), w = wallAt(f.index), [lo, hi] = spanAt(app.levelWalls(), app.level().wallThickness, f.index, f.o.at, draft.side);
    return { f, w, lo, hi, start: f.o.at - f.o.width / 2 - lo, end: hi - f.o.at - f.o.width / 2 };
  }
  // Largeur libre de part et d'autre du mur déplacé
  function wallGaps() {
    const w = wallAt(findMoved()), { L, T, u, n } = w.data, t = clamp(draft.t, 0.2, L - 0.2), [x, z] = point(w, t);
    const others = app.apt().walls.map(q => q.data).filter(q => q !== w.data);
    return gapsAround({ x, z, w: 0.3, d: T, rot: Math.atan2(-u[1], u[0]) * 180 / Math.PI }, others, [])
      .map(g => ({ ...g, side: Math.sign((g.to[0] - x) * n[0] + (g.to[1] - z) * n[1]), k: Math.abs((g.to[0] - g.from[0]) * n[0] + (g.to[1] - g.from[1]) * n[1]) }))
      .filter(g => g.gap > 0.02 && g.k > g.gap * 0.9).map(g => ({ ...g, room: roomBy(w, t, g.side) }));
  }
  function findMoved() { // dans un plan dessiné, les murs peuvent changer de numéro
    const at = app.apt().walls.findIndex(w => w.keys.a === draft.keys.a && w.keys.b === draft.keys.b);
    return at >= 0 ? at : Math.min(draft.index, app.apt().walls.length - 1);
  }
  function panel() {
    if (draft.key) return openingPanel();
    sheet.open('draft', 'Déplacer le mur', body => {
      body.innerHTML = `<p class="gap-note ${draft.stuck ? 'tight' : ''}" role="status">${draft.stuck ? 'Ça bloque : il ne peut pas aller plus loin' : 'Fais glisser le mur avec le doigt'}</p>
        <div class="dims two">${wallGaps().map(g => stepper(g.room?.name || 'Dehors', g.side > 0 ? 'ga' : 'gb', cm(g.gap))).join('')}</div>${foot(false)}`;
      bind(body);
    }, 'draft');
  }
  function openingPanel() {
    const g = openingGaps(), { o } = g.f, label = openingLabel(o), left = leftIsStart(g.w);
    sheet.open('draft', label, body => {
      const kinds = o.type === 'window' ? ['window', 'bay'] : ['door', 'pass'];
      body.innerHTML = `<div class="move-row" style="margin-bottom:10px"><div class="row" role="group" aria-label="Type">${kinds.map(k => `<button class="chip ${OPENINGS[k].label === label ? 'on' : ''}" data-kind="${k}" aria-pressed="${OPENINGS[k].label === label}">${OPENINGS[k].label}</button>`).join('')}</div>
          <p class="hint">Fais glisser le long du mur.</p></div>
        ${o.type === 'door' ? `<div class="pe-swings turn" role="group" aria-label="Sens d'ouverture">${SWINGS.map(([hinge, side], i) => {
          const on = (o.hinge === 'end' ? 'end' : 'start') === hinge && (o.side ?? 1) === side;
          return `<button data-swing="${i}" class="${on ? 'on' : ''}" aria-pressed="${on}" aria-label="Ouverture ${i + 1} sur 4">${swingIcon('x', hinge, side)}</button>`;
        }).join('')}</div>` : ''}
        <div class="dims two pe-row">${stepper('Jusqu\'au mur, à gauche', left ? 'gs' : 'ge', cm(left ? g.start : g.end))}${stepper('Largeur', 'w', cm(o.width))}${stepper('Hauteur', 'h', cm(heightOf(o)))}${o.type === 'window' ? stepper('Distance au sol', 's', cm(sillOf(o))) : ''}</div>${foot(draft.isNew)}`;
      bind(body);
    }, 'draft');
    turnIcons();
  }
  const foot = isNew => `<p class="hint">${app.versions() > 1 ? 'Le plan change dans toutes tes versions. ' : ''}Tes meubles ne bougent pas.</p>
      <div class="ends"><button class="btn" data-end="">Annuler</button><button class="btn primary" data-end="1">${isNew ? 'Poser ici' : 'C\'est bon'}</button></div>`;
  function bind(body) {
    body.querySelectorAll('[data-end]').forEach(b => b.onclick = () => end(!!b.dataset.end));
    body.querySelectorAll('[data-swing]').forEach(b => b.onclick = () => { const [hinge, side] = SWINGS[b.dataset.swing]; change({ hinge, side }); sheet.refresh(); });
    body.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => {
      const { label, ...def } = OPENINGS[b.dataset.kind], { o } = opening(draft.plan, draft.key);
      if (openingLabel(o) !== label) change(def.type === 'window' ? def : { type: def.type, hinge: o.hinge ?? 'start', side: o.side ?? draft.side }); panel();
    });
    body.querySelectorAll('[data-n]').forEach(i => i.onchange = () => write(i.dataset.n, parseFloat(i.value.replace(',', '.'))));
    body.querySelectorAll('[data-by]').forEach(b => b.onclick = () => {
      const n = parseFloat(body.querySelector(`[data-n=${b.dataset.k}]`).value.replace(',', '.')) || 0, by = +b.dataset.by;
      write(b.dataset.k, Math.max(0, by > 0 ? Math.floor(n / 5) * 5 + by : Math.ceil(n / 5) * 5 + by)); // toujours un multiple de 5
    });
  }
  function write(k, n) {
    if (!(n >= 0)) toast('Écris un nombre');
    else {
      const m = n / 100, H = app.level().wallHeight;
      if (k === 'ga' || k === 'gb') { const g = wallGaps().find(g => (g.side > 0) === (k === 'ga')); if (g) moveTo(draft.by + (g.gap - m) * g.side); }
      else {
        const g = openingGaps(), { o } = g.f;
        if (k === 'w') change({ width: clamp(m, 0.3, 8) });
        if (k === 'h') change({ height: clamp(m, 0.3, H - sillOf(o)) });
        if (k === 's') { const sill = clamp(m, 0, H - 0.3); change({ sill, height: Math.min(heightOf(o), H - sill) }); }
        if (k === 'gs') change({ at: g.lo + m + o.width / 2 });
        if (k === 'ge') change({ at: g.hi - m - o.width / 2 });
      }
    }
    panel();
  }
  // Les dessins d'ouverture sont tournés comme la porte à l'écran
  function turnIcons() {
    const el = document.querySelector('.pe-swings.turn'); if (!el || !draft?.key) return;
    const { u } = wallAt(opening(draft.plan, draft.key).index).data, e = camera.matrixWorld.elements;
    const right = [e[0], e[2]], l = Math.hypot(...right) || 1, x = (u[0] * right[0] + u[1] * right[1]) / l, y = -(u[0] * right[1] - u[1] * right[0]) / l;
    el.style.setProperty('--turn', `${Math.round(Math.atan2(y, x) * 180 / Math.PI)}deg`);
  }

  // --- Le doigt ---
  const toScreen = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [(p.x + 1) / 2 * r.width + r.left, (1 - p.y) / 2 * r.height + r.top]; };
  function pointerDown(e) { // vrai si le doigt attrape le brouillon ; sinon il fait tourner la vue
    const ray = app.ray(e), s = spot(); if (!s?.w) return false;
    const { w, o } = s; w.group.updateMatrixWorld(true);
    let p = null;
    for (const h of ray.intersectObject(w.group, true)) {
      if (!h.object.visible || h.object.userData.kind === 'arc') continue;
      if (!o || h.object.userData.key === draft.key || Math.abs(along(w, h.point) - o.at) < o.width / 2 + 0.25) { p = h.point; break; }
    }
    if (!p) { // les petites choses sont dures à viser
      const y = o ? sillOf(o) + heightOf(o) / 2 : w.data.H, [x, z] = point(w, o ? o.at : draft.t), c = toScreen(x, y, z);
      if (Math.hypot(c[0] - e.clientX, c[1] - e.clientY) > 48) return false;
      p = new THREE.Vector3(x, y, z);
    }
    const n = new THREE.Vector3(w.data.n[0], 0, w.data.n[1]), up = new THREE.Vector3(0, 1, 0);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(o && Math.abs(ray.ray.direction.dot(n)) > 0.35 ? n : up, p), q = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (!q) return false;
    const data = { ...w.data };
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, plane, w: { data }, off: o ? along({ data }, q) - o.at : across({ data }, q) - draft.by };
    return true;
  }
  function pointerMove(e) {
    if (e.pointerId !== grab.id) return;
    if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 4) return;
    grab.moved = true;
    const q = app.ray(e).ray.intersectPlane(grab.plane, new THREE.Vector3()); if (!q) return;
    if (draft.key) {
      const g = openingGaps(), { o } = g.f, at = along(grab.w, q) - grab.off;
      const first = g.lo + o.width / 2, want = first + Math.round((at - first) / 0.05) * 0.05; // 5 cm pile depuis le mur
      if (Math.abs(want - o.at) < 0.004) return;
      const p = changeOpening(draft.plan, app.levelId(), draft.key, { at: want });
      if (p && Math.abs(opening(p, draft.key).o.at - o.at) > 0.004) preview(p);
    } else {
      const by = Math.round((across(grab.w, q) - grab.off) / 0.05) * 0.05, was = draft.stuck;
      if (Math.abs(by - draft.by) > 0.004) { if (moveTo(by) || was !== draft.stuck) panel(); }
    }
  }
  function pointerUp(e) { if (e.pointerId !== grab.id) return false; grab = null; panel(); return true; }

  // Traits de mesure du brouillon : [{ from: [x, y, z], to, gap }]
  function gaps() {
    if (!draft) return [];
    turnIcons();
    if (!draft.key) return wallGaps().map(g => ({ gap: g.gap, from: [g.from[0], 0.03, g.from[1]], to: [g.to[0], 0.03, g.to[1]] }));
    const { f: { o }, w, lo, hi, start, end } = openingGaps(), y = o.type === 'window' ? sillOf(o) + heightOf(o) / 2 : 1, off = draft.side * (w.data.T / 2 + 0.02);
    const at = t => { const [x, z] = point(w, t, off); return [x, y, z]; };
    return [{ gap: start, from: at(lo), to: at(o.at - o.width / 2) }, { gap: end, from: at(o.at + o.width / 2), to: at(hi) }].filter(g => g.gap > 0.04);
  }
  return {
    tapWall, tapOpening, end, gaps, pointerDown, pointerMove, pointerUp,
    get draft() { return draft; }, get grabbing() { return !!grab; },
    center() { // le milieu de ce qui est entouré, à garder visible au-dessus du panneau
      const s = shown && spot(); if (!s?.w) return null;
      const [x, z] = point(s.w, s.o ? s.o.at : draft?.t ?? s.w.data.L / 2); return new THREE.Vector3(x, s.o ? sillOf(s.o) + heightOf(s.o) / 2 : s.w.data.H / 2, z);
    },
    clear() { if (shown && !draft) show(null); },
    get index() { return shown ? spot()?.index ?? -1 : -1; }, // ce mur-là reste entier à l'écran
  };
}
