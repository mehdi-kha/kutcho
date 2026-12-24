// =============================================================================
//  RETROUVER MES MEUBLES : l'écran qui guide les photos, l'envoi à une appli d'IA et la vérification.
// -----------------------------------------------------------------------------
//  Le message, la lecture de la réponse et le calcul des places sont dans guide-ai.js.
//  Les photos restent sur l'appareil (IndexedDB) : quand on passe dans l'appli d'IA, Android peut fermer Kutcho,
//  il faut tout retrouver au retour. Elles ne sont envoyées que par la personne, à l'appli qu'elle choisit.
//  La classe « pe » (celle de l'éditeur de plan) signale au reste de l'app qu'un travail est en cours.
// =============================================================================
import { icon } from './icons.js';
import { WALLS, TYPES, FIX_MESSAGE, canShoot, wallView, roomBounds, letter, buildMessage, readReply, placeAll, placeOne, readFocal, footprint } from './guide-ai.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, many = one + 's') => `${n} ${n > 1 ? many : one}`;

// files : nombre d'images qu'elle accepte sans abonnement
const AIS = {
  claude: { name: 'Claude', files: 10, url: 'https://claude.ai/new' },
  gemini: { name: 'Gemini', files: 10, url: 'https://gemini.google.com/app' },
  chatgpt: { name: 'ChatGPT', files: 3, url: 'https://chatgpt.com/' },
  autre: { name: 'Une autre', files: 3 },
};

// --- Ce qui est gardé sur l'appareil, par projet ---
function store(mode, act) {
  return new Promise((ok, no) => {
    const open = indexedDB.open('kutcho-photos', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('guide');
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const t = open.result.transaction('guide', mode), r = act(t.objectStore('guide'));
      t.oncomplete = () => { open.result.close(); ok(r.result); };
      t.onerror = t.onabort = () => { open.result.close(); no(t.error); };
    };
  });
}

// --- Images ---
const loadImage = blob => new Promise((ok, no) => {
  const im = new Image(), url = URL.createObjectURL(blob);
  im.onload = () => { URL.revokeObjectURL(url); ok(im); }; im.onerror = () => { URL.revokeObjectURL(url); no(new Error('image')); };
  im.src = url;
});
const toJpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('image')), 'image/jpeg', q));
async function shrink(file) {
  const f35 = readFocal(await file.slice(0, 200000).arrayBuffer()), im = await loadImage(file);
  const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return { blob: await toJpeg(c, 0.82), w: c.width, h: c.height, f35 };
}
// Une image : des photos deux par deux, chacune avec son nom et sa règle de 0 à 10
async function sheet(cells) {
  const PW = 1000, L = 74, TOP = 74, B = 66, cols = cells.length > 1 ? 2 : 1, rows = [];
  for (let i = 0; i < cells.length; i += cols) rows.push(cells.slice(i, i + cols));
  const size = s => { const k = Math.min(PW / s.w, PW / s.h); return [Math.round(s.w * k), Math.round(s.h * k)]; };
  const heights = rows.map(r => Math.max(...r.map(c => size(c.shot)[1])) + TOP + B);
  const c = document.createElement('canvas'); c.width = cols * (PW + L + 20); c.height = heights.reduce((a, b) => a + b, 0);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let y = 0;
  for (const [i, row] of rows.entries()) {
    for (const [j, cell] of row.entries()) {
      const x = j * (PW + L + 20) + L, [w, h] = size(cell.shot), y0 = y + TOP;
      g.drawImage(await loadImage(cell.shot.blob), x, y0, w, h);
      g.fillStyle = '#c0162c'; g.font = 'bold 46px sans-serif'; g.textAlign = 'left'; g.fillText(cell.id, x, y0 - 18);
      g.fillStyle = '#111'; g.font = '34px sans-serif'; g.fillText(cell.name, x + 90, y0 - 20, w - 90);
      g.strokeStyle = '#111'; g.lineWidth = 3; g.font = 'bold 30px sans-serif';
      for (let t = 0; t <= 20; t++) {
        const px = x + w * t / 20, py = y0 + h * t / 20, len = t % 2 ? 8 : 18;
        g.beginPath(); g.moveTo(px, y0 + h); g.lineTo(px, y0 + h + len); g.moveTo(x, py); g.lineTo(x - len, py); g.stroke();
        if (t % 2) continue;
        g.textAlign = 'center'; g.fillText(t / 2, px, y0 + h + 50); g.textAlign = 'right'; g.fillText(t / 2, x - 24, py + 11);
      }
    }
    y += heights[i];
  }
  return toJpeg(c, 0.85);
}

// app : { id (projet), levels: [{ id, name, rooms, walls, outdoor }], catalog, furnished, place(items), toast, copyText, downloadBlob }
export async function openGuide(app) {
  if (document.querySelector('.gd')) return;
  const many = app.levels.length > 1;
  const rooms = app.levels.flatMap(l => l.rooms.filter(r => !l.outdoor?.includes(r.id)).map(r => ({ ...r, level: l, name: many ? `${r.name}, ${l.name}` : r.name }))).slice(0, 26);
  const roomOf = id => rooms.find(r => r.id === id);
  let st = { shots: {}, letters: {}, ai: null, found: null, read: null }, saved = true;
  try { st = { ...st, ...await store('readonly', s => s.get(app.id)) }; } catch (e) { console.warn('photos', e); saved = false; }
  if (document.querySelector('.gd')) return;
  const save = () => store('readwrite', s => s.put(st, app.id)).catch(e => { // plus de place, ou navigation privée
    console.warn('photos', e); if (saved) toast('Tes photos ne peuvent pas être gardées ici : ne ferme pas Kutcho avant la fin', 5000); saved = false;
  });

  let screen = 'rooms', room = null, wall = null, opened = null, files = null, making = 0, problem = '', urls = [];
  const root = document.createElement('div');
  root.className = 'pe gd';
  root.innerHTML = `<div class="ws-top"><button class="round small" data-a="close" aria-label="Fermer">${icon('close')}</button><h2>Retrouver mes meubles</h2></div>
    <nav class="pe-steps" aria-label="Étapes"></nav><div class="pe-panel"></div><div class="pe-foot"></div><div class="toast"></div>`;
  document.body.append(root);
  const $ = s => root.querySelector(s), body = $('.pe-panel'), foot = $('.pe-foot');
  let toastTimer;
  function toast(msg, ms = 3000) {
    const t = $('.toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
  const urlOf = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

  // --- Où en est chaque pièce ---
  const wallsOf = r => WALLS.filter(n => canShoot(r, n));
  const shotsOf = r => wallsOf(r).filter(n => st.shots[r.id]?.[n]?.blob);
  const doneOf = r => wallsOf(r).filter(n => st.shots[r.id]?.[n]);
  const isDone = r => wallsOf(r).length > 0 && doneOf(r).length === wallsOf(r).length;
  const photographed = () => rooms.filter(r => shotsOf(r).length);
  const count = () => rooms.reduce((a, r) => a + shotsOf(r).length, 0);

  // --- Plan d'une pièce. up : le mur qu'on vise est en haut, comme on le voit ---
  const FWD = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
  const edgeOf = (r, n) => { const [x0, z0, x1, z1] = roomBounds(r); return { 1: ['x', z0, x0, x1], 2: ['z', x1, z0, z1], 3: ['x', z1, x0, x1], 4: ['z', x0, z0, z1] }[n]; };
  function openingsOn(r, n) { // portes et fenêtres de ce mur, avec leurs deux bouts
    const [axis, c, lo, hi] = edgeOf(r, n), k = axis === 'x' ? 0 : 1;
    return r.level.walls.flatMap(w => {
      if (Math.abs(w.from[1 - k] - c) > 0.15 || Math.abs(w.to[1 - k] - c) > 0.15) return [];
      const dir = Math.sign(w.to[k] - w.from[k]) || 1;
      return (w.openings || []).map(o => ({ type: o.type, a: w.from[k] + dir * o.at - o.width / 2, b: w.from[k] + dir * o.at + o.width / 2 })).filter(o => o.a > lo - 0.1 && o.b < hi + 0.1);
    });
  }
  function planSvg(r, n = 1, items = []) {
    const [x0, z0, x1, z1] = roomBounds(r), [fx, fz] = FWD[n], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, v = wallView(r, n);
    const at = (x, z) => [(x - cx) * -fz + (z - cz) * fx, -((x - cx) * fx + (z - cz) * fz)], pt = (x, z) => at(x, z).map(q => q.toFixed(3)).join(',');
    const m = 0.35, W = v.width + 2 * m, H = v.depth + 2 * m, u = Math.max(W, H) / 100;
    let out = `<polygon class="gd-floor" points="${r.polygon.map(p => pt(...p)).join(' ')}" stroke-width="${2.4 * u}"/>`;
    const line = (k, c, a, b, cls, w) => `<path class="${cls}" stroke-width="${w * u}" d="M${k === 'x' ? pt(a, c) : pt(c, a)}L${k === 'x' ? pt(b, c) : pt(c, b)}"/>`;
    if (!items.length && screen === 'shoot') { const [k, c, a, b] = edgeOf(r, n); out += line(k, c, a, b, 'gd-aim', 4.5); }
    for (const w of WALLS) for (const o of openingsOn(r, w)) { const [k, c] = edgeOf(r, w); out += line(k, c, o.a, o.b, 'gd-hole', 3.2) + (o.type === 'window' ? line(k, c, o.a, o.b, 'gd-glass', 1.6) : ''); }
    if (screen === 'shoot') {
      const y = v.depth / 2 - 0.3, w = v.width / 2 - 0.1;
      out += `<path class="gd-cone" d="M0,${y}L${-w},${-v.depth / 2 + 0.06}H${w}Z"/><circle class="gd-me" cx="0" cy="${y}" r="${4 * u}"/>`;
    }
    items.forEach((i, k) => {
      if (i.off) return;
      const [w, d] = footprint(i), [x, y] = at(i.x, i.z);
      out += `<rect class="gd-item ${i.sure ? '' : 'ask'} ${i === opened ? 'on' : ''}" x="${x - w / 2}" y="${y - d / 2}" width="${w}" height="${d}" rx=".04" stroke-width="${u}"/><text class="gd-n" x="${x}" y="${y + 1.7 * u}" font-size="${5 * u}">${k + 1}</text>`;
    });
    return `<svg class="gd-plan" viewBox="${-W / 2} ${-H / 2} ${W} ${H}" role="img" aria-label="Plan : ${esc(r.name)}">${out}</svg>`;
  }
  // Reconnaître le mur dans la vraie pièce, grâce à ses portes et fenêtres
  function wallHint(r, n) {
    const has = k => { const l = openingsOn(r, k); return l.some(o => o.type === 'window') ? 'la fenêtre' : l.length ? 'la porte' : ''; };
    const only = w => w && WALLS.filter(k => has(k) === w).length === 1;
    if (has(n)) return `C'est le mur avec ${has(n)}.`;
    const front = has((n + 1) % 4 + 1), right = has(n % 4 + 1), left = has((n + 2) % 4 + 1);
    return only(front) ? `C'est le mur en face de ${front}.` : only(right) ? `C'est celui qui a ${right} à sa droite.` : only(left) ? `C'est celui qui a ${left} à sa gauche.` : '';
  }

  // --- Écrans ---
  function render() {
    urls.forEach(URL.revokeObjectURL); urls = [];
    const stage = ['rooms', 'shoot'].includes(screen) ? 0 : screen === 'check' ? 2 : 1;
    $('.pe-steps').innerHTML = [['rooms', 'Photos'], ['ai', 'Mon IA'], ['check', 'Vérifier']].map(([k, l], i) =>
      `<button data-go="${k}" class="${i === stage ? 'on' : ''}" ${i === stage ? 'aria-current="step"' : ''} ${i === 1 && !count() || i === 2 && !st.found ? 'disabled' : ''}><b>${i + 1}</b>${l}</button>`).join('');
    const [html, bar] = { rooms: roomsHtml, shoot: shootHtml, ai: aiHtml, check: checkHtml }[screen]();
    body.innerHTML = html; foot.innerHTML = bar; foot.hidden = !bar;
  }
  const go = (s, keep = false) => { screen = s; opened = null; problem = ''; render(); if (!keep) body.scrollTop = 0; if (s === 'ai') prepare(); };

  function roomsHtml() {
    const n = count(), next = rooms.find(r => !isDone(r) && wallsOf(r).length);
    return [`<p class="gd-say">Prends une photo de chaque mur. Ton appli d'IA reconnaît les meubles, Kutcho les remet à leur place.</p>
      <p class="hint">Commence par une seule pièce si tu veux essayer. Les photos restent sur ton téléphone jusqu'à ce que tu les envoies.</p>
      <div class="list">${rooms.map(r => {
        const all = wallsOf(r).length, d = doneOf(r).length;
        return `<button class="li" data-room="${esc(r.id)}" ${all ? '' : 'disabled'}><span class="grow"><span class="t">${esc(r.name)}</span><span class="s">${!all ? 'Trop petite pour les photos, à meubler à la main'
          : isDone(r) ? (shotsOf(r).length ? 'Terminée, ' + plural(shotsOf(r).length, 'photo') : 'Passée') : d ? `${d} murs sur ${all}`.replace(/^1 murs/, '1 mur') : plural(all, 'photo') + ' à prendre'}</span></span><b class="caret">${isDone(r) ? '✓' : '›'}</b></button>`;
      }).join('')}</div>${n ? `<button class="btn block danger" data-a="wipe">Effacer toutes les photos</button>` : ''}`,
      n ? `<button class="btn block primary" data-go="ai">Continuer avec ${plural(n, 'photo')}</button>` : next ? `<button class="btn block primary" data-room="${esc(next.id)}">Commencer : ${esc(next.name)}</button>` : ''];
  }
  function shootHtml() {
    const list = wallsOf(room), i = list.indexOf(wall), shot = st.shots[room.id]?.[wall], last = i === list.length - 1;
    const head = `<div class="gd-head"><button class="btn back" data-a="${i ? 'prev' : 'list'}">‹ ${i ? 'Mur d\'avant' : 'Pièces'}</button><span>${esc(room.name)}, mur ${i + 1} sur ${list.length}</span></div>`;
    if (shot?.blob) return [`${head}<img class="gd-photo" src="${urlOf(shot.blob)}" alt="Photo du mur ${i + 1}">
      <p class="gd-say">On voit bien le bas du mur et le pied des meubles ?</p>`,
      `<div class="ends"><button class="btn" data-a="retake">Refaire</button><button class="btn primary" data-a="next">${last ? 'Oui, terminé' : 'Oui, mur suivant'}</button></div>`];
    return [`${head}<div class="gd-map">${planSvg(room, wall)}</div>
      <p class="gd-say">Colle ton dos au mur d'en face et vise le mur bleu. ${wallHint(room, wall)}</p>
      <ol class="steps"><li>Ferme les portes et allume la lumière.</li><li>Tiens le téléphone à hauteur des yeux, un peu penché vers le bas : on doit voir le sol.</li><li>Prends le mur en entier si tu peux, sinon son milieu.</li></ol>
      <div class="row gd-other"><button class="btn small" data-a="pick">Choisir une photo déjà prise</button><button class="btn small" data-a="empty">Rien contre ce mur</button></div>`,
      `<button class="btn block primary" data-a="shoot">${icon('camera')}Prendre la photo</button>`];
  }
  function aiHtml() {
    const ai = AIS[st.ai];
    const pick = `<p class="gd-say">Quelle appli d'IA utilises-tu ?</p><div class="row gd-ais">${Object.entries(AIS).map(([k, a]) => `<button class="chip ${k === st.ai ? 'on' : ''}" data-ai="${k}" aria-pressed="${k === st.ai}">${a.name}</button>`).join('')}</div>`;
    if (!ai) return [pick + '<p class="hint">Ton compte habituel suffit. Kutcho ne se connecte pas à ton IA et ne te coûte rien.</p>', ''];
    const it = ai.url ? ai.name : 'ton appli';
    return [`${pick}
      <ol class="gd-do">
        <li><b>Envoie les photos à ${it}</b><p class="hint">${files ? `${plural(files.length, 'image')} à envoyer.` : 'Préparation des images…'} Le message pour l'IA est copié en même temps.</p>
          <button class="btn block ${problem ? '' : 'primary'}" data-a="share" ${files ? '' : 'disabled'}>${icon('send')}Envoyer à ${it}</button></li>
        <li><b>Colle le message</b><p class="hint">Dans ${it}, appuie longtemps dans la zone de texte, choisis « Coller », puis envoie. L'IA ne sait pas quoi faire sans ce message.</p>
          <button class="btn small" data-a="copy">Copier encore le message</button></li>
        <li><b>Copie sa réponse</b><p class="hint">Quand elle a fini, touche le bouton « Copier » du bloc de code, puis reviens ici.</p></li>
        <li><b>Colle la réponse ici</b>${problem ? `<div class="pe-todo"><b>${esc(problem)}</b> Tes photos sont gardées. Demande-lui de recommencer sa réponse, puis colle la nouvelle.<button class="btn small" data-a="fix">Copier la demande</button></div>` : ''}
          <textarea id="gd-reply" rows="4" placeholder="Ou colle-la dans cette case" aria-label="Réponse de l'IA" autocomplete="off" autocorrect="off" spellcheck="false"></textarea></li>
      </ol>
      <details class="section"><summary>Ça ne marche pas ?</summary><p class="hint">Tu peux enregistrer les images et les ajouter toi-même dans l'appli, essayer une autre IA, ou envoyer une seule pièce pour commencer.</p>
        <div class="row"><button class="btn small" data-a="download" ${files ? '' : 'disabled'}>Enregistrer les images</button>${ai.url ? `<a class="btn small" href="${ai.url}" target="_blank" rel="noopener">Ouvrir ${ai.name}</a>` : ''}</div>
        <button class="btn block" data-a="close">Finir à la main, avec le catalogue</button></details>`,
      `<button class="btn block primary" data-a="paste">Coller la réponse</button>`];
  }
  function checkHtml() {
    const list = Object.entries(st.found).map(([id, items]) => [roomOf(id), items]).filter(([r]) => r), all = list.flatMap(([, l]) => l), keep = all.filter(i => !i.off).length, ask = all.filter(i => !i.sure && !i.off).length;
    return [`<p class="gd-say">${all.length ? `${plural(all.length, 'meuble trouvé', 'meubles trouvés')}. ${ask ? `Regarde surtout ${ask > 1 ? `les ${ask} marqués` : 'celui marqué'} « À vérifier ».` : ''}` : 'L\'IA n\'a trouvé aucun meuble.'}</p>
      <p class="hint">Touche un meuble pour voir sa photo, le corriger ou l'enlever. Tu pourras encore tout déplacer en 3D.</p>
      ${list.map(([r, items]) => `<section class="gd-room"><h3>${esc(r.name)}</h3>${items.length ? `<div class="gd-map small">${planSvg(r, 1, items)}</div><div class="list">${items.map((i, k) => itemHtml(r, i, k)).join('')}</div>` : '<p class="hint">Aucun meuble trouvé ici. Tu pourras les ajouter à la main.</p>'}</section>`).join('')}`,
      keep ? `<button class="btn block primary" data-a="place">Poser ${plural(keep, 'meuble')}</button>${app.furnished ? '<p class="hint gd-safe">Dans une copie : ta version actuelle ne change pas.</p>' : ''}` : ''];
  }
  function itemHtml(r, i, k) {
    const label = app.catalog[i.type].label, id = `${r.id}:${k}`;
    const line = `<button class="li ${i.off ? 'gone' : ''}" data-item="${esc(id)}" aria-expanded="${i === opened}"><b class="gd-num">${k + 1}</b><span class="grow"><span class="t">${esc(label)}</span><span class="s">${i.off ? 'Ne sera pas posé' : i.sure ? `${Math.round(i.w * 100)} × ${Math.round(i.d * 100)} cm` : 'À vérifier'}</span></span></button>`;
    if (i !== opened) return line;
    const shot = st.shots[r.id]?.[+i.seen.photo.slice(1)], cm = v => Math.round(v * 100);
    return `${line}<div class="gd-open">${shot?.blob ? `<div class="gd-crop"><img src="${urlOf(shot.blob)}" alt=""><i style="left:${cm(Math.max(0, i.seen.left))}%;right:${cm(Math.max(0, 1 - i.seen.right))}%"></i></div>` : ''}
      <label class="field">C'est quoi ?<select data-type>${TYPES.filter(t => app.catalog[t]).map(t => [t, app.catalog[t].label]).sort((a, b) => a[1].localeCompare(b[1], 'fr')).map(([t, l]) => `<option value="${t}" ${t === i.type ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="ends">${i.off ? '<button class="btn" data-a="back">Le remettre</button>' : `<button class="btn danger" data-a="drop">Enlever</button><button class="btn" data-a="turn">${icon('turn')}Tourner</button><button class="btn primary" data-a="ok">C'est bon</button>`}</div></div>`;
  }

  // --- Photos ---
  function openRoom(r) { room = r; const l = wallsOf(r); wall = l.find(n => !st.shots[r.id]?.[n]) || l[0]; go('shoot'); }
  function takePhoto(camera) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (camera) inp.setAttribute('capture', 'environment');
    const r = room, n = wall;
    inp.onchange = async () => {
      if (!inp.files[0]) return;
      try { setShot(r, n, await shrink(inp.files[0])); } catch (e) { console.warn('photo', e); return toast('Impossible de lire cette photo, essaie encore'); }
      if (screen === 'shoot') render();
    };
    inp.click();
  }
  function setShot(r, n, shot) {
    (st.shots[r.id] ||= {})[n] = shot; files = null;
    if (shot?.blob && !st.letters[r.id]) { const used = Object.values(st.letters); st.letters[r.id] = rooms.map((_, i) => letter(i)).find(l => !used.includes(l)) || letter(used.length); }
    save();
  }
  function nextWall() {
    const l = wallsOf(room), n = l[l.indexOf(wall) + 1];
    if (n) { wall = n; return go('shoot'); }
    toast(`${room.name} : terminé`); go('rooms');
  }

  // --- Envoi ---
  const asked = () => photographed().map(r => ({ letter: st.letters[r.id], name: r.name, w: wallView(r, 1).width - 0.12, d: wallView(r, 1).depth - 0.12, photos: shotsOf(r) }));
  const message = () => buildMessage(asked(), app.catalog, files?.length || 1);
  async function prepare() { // avant le toucher : le partage doit suivre tout de suite le doigt
    if (!st.ai || files) return;
    const run = ++making, list = photographed(), n = Math.min(list.length, AIS[st.ai].files), groups = Array.from({ length: n }, () => []);
    list.forEach((r, i) => groups[Math.floor(i * n / list.length)].push(...shotsOf(r).map(w => ({ id: st.letters[r.id] + w, name: r.name, shot: st.shots[r.id][w] }))));
    try {
      const made = [];
      for (const [i, g] of groups.entries()) { made.push(new File([await sheet(g)], `kutcho-photos-${i + 1}.jpg`, { type: 'image/jpeg' })); if (run !== making) return; }
      files = made;
    } catch (e) { console.warn('images', e); return toast('Les images n\'ont pas pu être préparées. Enlève une photo et réessaie.', 5000); }
    if (screen === 'ai') keepReply(render);
  }
  function keepReply(fn) { const v = $('#gd-reply')?.value; fn(); if (v && $('#gd-reply')) $('#gd-reply').value = v; }
  async function share() {
    if (!navigator.canShare?.({ files })) return download();
    const copied = app.copyText(message()); // sans attendre : certains navigateurs refusent un partage trop loin du toucher
    try { await navigator.share({ files }); toast(await copied ? 'Message copié : colle-le dans l\'appli avec les images' : 'Copie aussi le message, à l\'étape 2', 5000); }
    catch (e) { if (e.name !== 'AbortError') { console.warn('partage', e); download(); } }
  }
  async function download() {
    for (const f of files) app.downloadBlob(f, f.name);
    toast(await app.copyText(message()) ? 'Images enregistrées et message copié. Ajoute-les dans ton appli d\'IA.' : 'Images enregistrées. Copie aussi le message, à l\'étape 2.', 5000);
  }

  // --- Réponse ---
  async function paste() {
    let text = $('#gd-reply').value;
    if (!text.trim()) try { text = await navigator.clipboard.readText(); } catch { $('#gd-reply').focus(); return toast('Appuie longtemps dans la case, puis « Coller »', 4000); }
    if (!text.trim()) return toast('Copie d\'abord la réponse dans ton appli d\'IA');
    if (text.trim() === message().trim() || text.trim() === FIX_MESSAGE) return toast('C\'est le message pour l\'IA. Copie plutôt sa réponse.', 4000);
    read(text);
  }
  function read(text) {
    const list = photographed().map(r => ({ ...r, letter: st.letters[r.id], sizes: st.shots[r.id] }));
    try {
      const reply = readReply(text, list.flatMap(r => shotsOf(r).map(n => r.letter + n)), app.catalog);
      if (reply.bad && !reply.items.length) throw new Error('Aucun meuble n\'est utilisable dans cette réponse.');
      const { byRoom } = placeAll(reply, list, app.catalog);
      st.found = Object.fromEntries(byRoom); st.read = [...reply.photos]; save(); go('check');
      if (reply.bad) toast(reply.bad > 1 ? `${reply.bad} meubles n'ont pas été compris` : 'Un meuble n\'a pas été compris', 4000);
    } catch (e) {
      problem = e.message; keepReply(render); $('.pe-todo')?.scrollIntoView({ block: 'center' });
    }
  }
  const roomWith = i => roomOf(Object.keys(st.found).find(id => st.found[id].includes(i)));

  const actions = {
    close() { document.removeEventListener('keydown', onKey, true); urls.forEach(URL.revokeObjectURL); making++; root.remove(); },
    list() { go('rooms'); },
    prev() { const l = wallsOf(room); wall = l[l.indexOf(wall) - 1]; go('shoot'); },
    next: nextWall,
    shoot() { takePhoto(true); },
    pick() { takePhoto(false); },
    retake() { delete st.shots[room.id][wall]; files = null; save(); render(); },
    empty() { setShot(room, wall, { empty: true }); nextWall(); },
    wipe() { if (confirm('Effacer toutes les photos et recommencer ?')) { st = { ...st, shots: {}, letters: {}, found: null, read: null }; files = null; save(); render(); } },
    share, download, paste,
    async copy() { toast(await app.copyText(message()) ? 'Message copié' : 'Copie impossible sur ce navigateur'); },
    async fix() { toast(await app.copyText(FIX_MESSAGE) ? 'Demande copiée : colle-la dans la même conversation' : 'Copie impossible sur ce navigateur', 4000); },
    drop() { opened.off = true; opened = null; save(); render(); },
    back() { delete opened.off; save(); render(); },
    ok() { opened.sure = true; opened = null; save(); render(); },
    turn() { opened.rot = (opened.rot + 90) % 360; save(); render(); },
    place() {
      const items = Object.entries(st.found).flatMap(([id, l]) => roomOf(id) ? l.filter(i => !i.off).map(i => ({ ...i, room: id, level: roomOf(id).level.id })) : []);
      const seen = Object.keys(st.found); st.found = null; save(); // les photos restent, pour réessayer avec une autre IA
      actions.close(); app.place(items, seen);
    },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.go) return go(d.go);
    if (d.room) return openRoom(roomOf(d.room));
    if (d.ai) { st.ai = d.ai; files = null; problem = ''; save(); keepReply(render); return prepare(); }
    if (d.item) { const cut = d.item.lastIndexOf(':'), i = st.found[d.item.slice(0, cut)][+d.item.slice(cut + 1)]; opened = opened === i ? null : i; return render(); }
    actions[d.a]?.();
  });
  root.addEventListener('change', e => {
    if (!e.target.matches('[data-type]')) return;
    const r = roomWith(opened), at = { ...r, sizes: st.shots[r.id] }; // un autre meuble a une autre taille : on recalcule sa place
    Object.assign(opened, placeOne({ ...opened.seen, type: e.target.value }, at, new Map(st.read), app.catalog)); save(); render();
  });
  const onKey = e => { e.stopPropagation(); if (e.key === 'Escape') actions.close(); }; // les raccourcis de l'appart ne doivent pas agir derrière
  document.addEventListener('keydown', onKey, true);
  if (st.found && Object.keys(st.found).some(roomOf)) screen = 'check'; else if (st.ai && count()) screen = 'ai';
  go(screen);
}
