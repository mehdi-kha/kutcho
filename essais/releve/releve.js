// Essai : relever une pièce en visant ses coins. Avec l'AR du navigateur (WebXR), ou à défaut avec la caméra et l'inclinaison.
import * as geo from './geo.js';

const $ = id => document.getElementById(id), hud = $('hud');
const mt = v => v.toFixed(2).replace('.', ',') + ' m', num = v => parseFloat(String(v).replace(',', '.'));
let run = null; // le relevé en cours

// --- Déroulé commun aux deux façons de viser ---
function begin(mode, stop) {
  run = { mode, stop, floor: null, ceil: null, pts: [], openings: [], pending: null, kind: null, step: 'floor', aims: [], ys: [], up: false, gap: null, seen: 0, t0: Date.now() };
  $('problem').textContent = ''; $('result').hidden = true; $('page').hidden = true; hud.hidden = false; hud.classList.toggle('plain', mode === 'debout'); show();
}
function end(done) {
  const r = run; if (!r) return;
  run = null; r.stop(); hud.hidden = true; $('page').hidden = false; $('draw').innerHTML = '';
  if (r.step === 'openings') result(r); else if (!done) $('problem').textContent = 'Relevé arrêté avant la fin. Tu peux recommencer.';
}
const TEXTS = {
  floor: ['Vise le sol, devant tes pieds', 'Bouge doucement le téléphone, jusqu\'à ce que Kutcho trouve le sol.'],
  first: ['Vise un premier coin, au sol', 'Celui près de la porte, par exemple. Un meuble le cache ? Vise l\'endroit où il est derrière.'],
  ceil: ['Lève le téléphone : vise le plafond, juste au-dessus de ce coin', 'Pour connaître la hauteur de la pièce.'],
  corners: ['Vise le coin suivant, au sol', 'Fais le tour de la pièce, dans l\'ordre, sans en oublier.'],
  close: ['Tu es revenu au premier coin', 'Vise-le bien, puis ferme la pièce.'],
  openings: ['Les murs sont faits. Il y a des portes ou des fenêtres ?', 'Choisis ce que tu ajoutes, ou termine.'],
  open1: ['Vise un coin en bas', 'Le bas du cadre, d\'un côté.'], open2: ['Vise le coin opposé, en haut', 'Le haut du cadre, de l\'autre côté.'],
};
function phase() {
  if (run.step === 'openings') return run.kind ? (run.pending ? 'open2' : 'open1') : 'openings';
  if (run.step === 'corners' && run.near) return 'close';
  return run.step;
}
function show() {
  const p = phase(); let [say, more] = TEXTS[p];
  if (p === 'corners' && run.up) { say = 'Vise le coin suivant, au plafond'; more = 'Pratique quand un meuble cache le sol.'; }
  if (p.startsWith('open') && p !== 'openings') say = `${run.kind === 'door' ? 'Porte' : 'Fenêtre'} : ${say.toLowerCase()}`;
  $('say').textContent = say; $('more').textContent = run.note || more;
  const go = { floor: '', first: 'Poser ce coin', ceil: 'Le plafond est là', corners: 'Poser ce coin', close: 'Fermer la pièce', openings: 'Terminer', open1: 'Valider ce coin', open2: 'Valider' }[p];
  $('go').textContent = go; $('go').hidden = !go;
  $('back').hidden = !run.pts.length;
  const kinds = p === 'openings' ? [['door', 'Porte'], ['window', 'Fenêtre']] : (p === 'corners' || p === 'close') && run.ceil !== null ? [['up', run.up ? 'Viser au sol' : 'Coin caché ? Viser au plafond']] : [];
  const html = kinds.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join(''); if ($('kinds').innerHTML !== html) $('kinds').innerHTML = html;
}
const level = () => run.up ? run.ceil : run.floor;
// À chaque image. cam : { m, view }, p : projection, ground : hauteurs de sol trouvées par le téléphone
function frame(cam, p, ground = []) {
  if (!run) return;
  const now = performance.now(), aim = geo.aimOf(cam.m, p), before = phase();
  run.aims.push({ t: now, ...aim }); if (run.aims.length > 60) run.aims.shift();
  if (run.step === 'floor') {
    for (const y of ground) if (y < aim.o[1] - 0.7) run.ys.push(y);
    const y = geo.settleFloor(run.ys); if (y !== null) { run.floor = y; run.step = 'first'; navigator.vibrate?.(40); }
  }
  // Le point visé maintenant, et la distance depuis le dernier coin
  let live = '', ok = true, tip = null; run.near = false;
  if (run.step === 'first' || run.step === 'corners') {
    const q = geo.onLevel(aim, level()); ok = !!q;
    if (q) { tip = q; if (run.pts.length) live = mt(geo.dist(q, run.pts.at(-1))); run.near = run.pts.length >= 3 && geo.dist(q, run.pts[0]) < 0.35; }
  } else if (run.step === 'ceil') { const h = geo.heightAt(aim, run.pts[0]); ok = h !== null && h - run.floor > 1.5; live = ok ? mt(h - run.floor) : ''; }
  else if (run.kind) { const w = geo.onWall(aim, run.pts); ok = !!w; if (w && run.pending && w.i === run.pending.i) live = `${mt(Math.abs(w.at - run.pending.at))} × ${mt(Math.abs(w.y - run.pending.y))}`; }
  $('live').textContent = live; hud.classList.toggle('no', !ok);
  if (phase() !== before) show();
  draw(cam.view, p, tip);
}
function draw(view, p, tip) {
  const W = innerWidth, H = innerHeight, at = q => { const s = q && geo.project(q, view, p); return s && [s[0] * W, s[1] * H]; };
  const line = (a, b, cls = '') => { // coupée en morceaux : un bout peut être derrière nous
    let d = '', prev = null; for (let i = 0; i <= 24; i++) { const s = at(a.map((v, k) => v + (b[k] - v) * i / 24)); if (s && s.every(v => Math.abs(v) < 6000)) { d += `${prev ? 'L' : 'M'}${s.map(v => v.toFixed(1))}`; prev = s; } else prev = null; }
    return d ? `<path class="${cls}" d="${d}"/>` : '';
  };
  const on = (q, y = run.floor) => [q[0], y, q[1]], { pts } = run; let out = '';
  pts.forEach((q, i) => { const n = pts[i + 1] || (run.step === 'openings' ? pts[0] : null); if (n) out += line(on(q), on(n)); if (run.ceil !== null) out += line(on(q), on(q, run.ceil)); });
  if (tip && pts.length) out += line(on(pts.at(-1), level()), on(tip, level()), 'next');
  for (const o of run.openings) {
    const a = pts[o.side], b = pts[(o.side + 1) % pts.length], l = geo.dist(a, b), q = (s, y) => { const u = (o.at + s * o.width / 2) / l; return [a[0] + (b[0] - a[0]) * u, run.floor + y, a[1] + (b[1] - a[1]) * u]; };
    const c = [q(-1, o.sill), q(1, o.sill), q(1, o.sill + o.height), q(-1, o.sill + o.height)]; c.forEach((v, i) => { out += line(v, c[(i + 1) % 4]); });
  }
  for (const q of pts) { const s = at(on(q)); if (s) out += `<circle cx="${s[0]}" cy="${s[1]}" r="9"/>`; }
  $('draw').innerHTML = out;
}
function note(text) { const r = run; r.note = text; show(); setTimeout(() => { if (run === r && r.note === text) { r.note = ''; show(); } }, 3500); }

$('go').onclick = () => {
  if (!run) return;
  const aim = geo.steadyAim(run.aims, performance.now()), p = phase(); if (!aim) return;
  if (p === 'openings') return end(true);
  if (run.step === 'first' || run.step === 'corners') {
    const q = geo.onLevel(aim, level()); if (!q) return note('Trop loin, ou pas vers le sol. Approche-toi du coin.');
    if (p === 'close') { run.gap = geo.dist(q, run.pts[0]); run.step = 'openings'; }
    else {
      if (run.pts.some(o => geo.dist(o, q) < 0.15)) return note('Ce coin est déjà posé.');
      run.pts.push(q); if (run.step === 'first') run.step = 'ceil';
    }
  } else if (p === 'ceil') {
    const h = geo.heightAt(aim, run.pts[0]); if (h === null || h - run.floor < 1.5 || h - run.floor > 6) return note('Vise la ligne au-dessus du coin, là où elle touche le plafond.');
    run.ceil = h; run.step = 'corners';
  } else {
    const w = geo.onWall(aim, run.pts); if (!w) return note('Vise un mur de la pièce.');
    if (!run.pending) run.pending = w;
    else {
      const o = geo.openingOf(run.kind, run.pending, w, run.floor); run.pending = null;
      if (!o) return note('Les deux coins doivent être opposés, sur le même mur. Recommence cette ouverture.');
      run.openings.push(o); run.kind = null;
    }
  }
  navigator.vibrate?.(30); show();
};
$('back').onclick = () => {
  if (run.pending) run.pending = null; else if (run.kind) run.kind = null; else if (run.openings.length) run.openings.pop();
  else if (run.step === 'openings') { run.step = 'corners'; run.gap = null; }
  else if (run.step === 'ceil' || (run.step === 'corners' && run.pts.length === 1)) { run.pts = []; run.ceil = null; run.step = 'first'; run.up = false; }
  else run.pts.pop();
  show();
};
$('quit').onclick = () => end(false);
$('kinds').onclick = e => { const k = e.target.dataset.k; if (!k || !run) return; if (k === 'up') run.up = !run.up; else run.kind = k; show(); };

// --- Avec l'AR ---
async function startAR() {
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: { root: hud } });
  const gl = document.createElement('canvas').getContext('webgl', { xrCompatible: true, alpha: true });
  await gl.makeXRCompatible?.();
  session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
  const space = await session.requestReferenceSpace('local'), hits = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') });
  let over = false, lost = false;
  session.addEventListener('end', () => { over = true; end(false); });
  begin('ar', () => { if (!over) session.end().catch(() => {}); });
  session.requestAnimationFrame(function loop(_, f) {
    if (over || !run) return;
    session.requestAnimationFrame(loop);
    gl.bindFramebuffer(gl.FRAMEBUFFER, session.renderState.baseLayer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const pose = f.getViewerPose(space), v = pose?.views[0];
    if (!v || pose.emulatedPosition) { if (!lost) { lost = true; run.lost = (run.lost || 0) + 1; run.note = 'Le téléphone ne sait plus où il est. Bouge doucement, vers un endroit bien éclairé.'; run.aims = []; show(); } return; }
    if (lost) { lost = false; run.note = ''; show(); }
    const ground = run.step === 'floor' ? f.getHitTestResults(hits).map(h => h.getPose(space)?.transform.matrix).filter(m => m && m[5] > 0.9).map(m => m[13]) : [];
    frame({ m: v.transform.matrix, view: v.transform.inverse.matrix }, v.projectionMatrix, ground.slice(-1));
  });
}
// --- Sans AR : sur place, la hauteur du téléphone et son inclinaison donnent les distances ---
async function startStanding() {
  const h = num($('height').value) / 100; if (!(h > 0.8 && h < 2.2)) throw new Error('Écris la hauteur du téléphone en centimètres, par exemple 145.');
  if (typeof DeviceOrientationEvent === 'undefined') throw new Error('Ce téléphone ne donne pas son inclinaison.');
  const allowed = DeviceOrientationEvent.requestPermission ? await DeviceOrientationEvent.requestPermission() : 'granted'; // iPhone : à demander juste après le toucher
  if (allowed !== 'granted') throw new Error('Il faut autoriser l\'accès au mouvement du téléphone.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  const cam = $('cam'); cam.srcObject = stream; cam.hidden = false; await cam.play();
  let o = null; const turn = e => { if (e.beta !== null) o = [e.alpha || 0, e.beta, e.gamma]; };
  addEventListener('deviceorientation', turn);
  begin('debout', () => { removeEventListener('deviceorientation', turn); stream.getTracks().forEach(t => t.stop()); cam.hidden = true; });
  const mine = run; run.floor = 0; run.height = h; run.step = 'first'; show();
  (function loop() {
    if (run !== mine) return;
    requestAnimationFrame(loop);
    if (!o) return;
    const f = 1.66, W = innerWidth, H = innerHeight; // champ courant d'un appareil principal : ne sert qu'à dessiner les points déjà posés
    frame(geo.standingCamera(...o, h), [f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0]);
  })();
}

// --- Résultat ---
function result(r) {
  const s = geo.squareUp(r.pts), n = s.pts.length, side = i => [s.pts[i], s.pts[(i + 1) % n]], opens = r.openings.map(o => geo.moveOpening(o, r.pts, s));
  const X = Math.max(...s.pts.map(p => p[0])), Z = Math.max(...s.pts.map(p => p[1])), m = 0.6, u = Math.max(X, Z) / 100, sec = $('result');
  const walls = s.pts.map((_, i) => geo.dist(...side(i)));
  let svg = `<path class="wall" stroke-width="${2.6 * u}" d="M${s.pts.map(p => p.map(v => v.toFixed(3))).join('L')}Z"/>`;
  for (const o of opens) { const [a, b] = side(o.side), l = walls[o.side], q = k => a.map((v, j) => (v + (b[j] - v) * (o.at + k * o.width / 2) / l).toFixed(3)); svg += `<path class="hole" stroke-width="${3.4 * u}" d="M${q(-1)}L${q(1)}"/>` + (o.type === 'window' ? `<path class="glass" stroke-width="${1.6 * u}" d="M${q(-1)}L${q(1)}"/>` : ''); }
  walls.forEach((l, i) => { const [a, b] = side(i), nx = (b[1] - a[1]) / l, nz = (a[0] - b[0]) / l; svg += `<text class="len" stroke-width="${u}" font-size="${5 * u}" x="${(a[0] + b[0]) / 2 + nx * 5.5 * u}" y="${(a[1] + b[1]) / 2 + nz * 5.5 * u + 1.7 * u}">${i + 1}</text>`; });
  sec.innerHTML = `<h2>Ta pièce : ${mt(geo.areaOf(s.pts)).replace(' m', ' m²')}</h2>
    <p>Hauteur : ${mt(r.ceil - r.floor)}. ${s.slanted.some(Boolean) ? 'Un mur en biais a été gardé.' : 'Tous les murs sont d\'équerre.'} ${r.gap === null ? '' : `De retour au premier coin, l'écart était de ${Math.round(r.gap * 100)} cm.`}</p>
    <svg viewBox="${-m} ${-m} ${X + 2 * m} ${Z + 2 * m}" role="img" aria-label="Plan de la pièce">${svg}</svg>
    <p class="soft">Pour savoir si c'est assez précis, mesure un ou deux murs au mètre et écris-les ici.</p>
    <table><tr><th>Mur</th><th>Kutcho</th><th>Au mètre (cm)</th><th>Écart</th></tr>${walls.map((l, i) => `<tr><td>${i + 1}${s.slanted[i] ? ', en biais' : ''}</td><td>${mt(l)}</td><td><input inputmode="decimal" data-i="${i}" aria-label="Mur ${i + 1} au mètre, en cm"></td><td></td></tr>`).join('')}</table>
    ${opens.length ? `<p>${opens.map(o => `${o.type === 'door' ? 'Porte' : 'Fenêtre'} de ${Math.round(o.width * 100)} × ${Math.round(o.height * 100)} cm, mur ${o.side + 1}`).join('. ')}.</p>` : ''}
    <button class="main" id="copy">Copier le résultat</button><p class="soft" id="copied" style="margin-top:8px">Colle-le ensuite dans la conversation avec Claude.</p>`;
  sec.hidden = false; sec.scrollIntoView();
  const real = {};
  sec.oninput = e => { const i = +e.target.dataset.i, v = num(e.target.value) / 100, cell = e.target.closest('tr').lastElementChild; if (v > 0.1) { real[i + 1] = v; cell.textContent = `${Math.round((walls[i] - v) * 100)} cm`; } else { delete real[i + 1]; cell.textContent = ''; } };
  $('copy').onclick = async () => {
    const f = v => Math.round(v * 1000) / 1000, text = JSON.stringify({ essai: 'releve-1', mode: r.mode, tel: r.height, secondes: Math.round((r.done - r.t0) / 1000), perdu: r.lost || 0, ecart: r.gap && f(r.gap), hauteur: f(r.ceil - r.floor), murs: walls.map(f), biais: s.slanted, metre: real, coins: s.pts.map(p => p.map(f)), brut: r.pts.map(p => p.map(f)), ouvertures: opens.map(o => ({ ...o, at: f(o.at), width: f(o.width), height: f(o.height), sill: f(o.sill) })), nav: navigator.userAgent });
    try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copié. Colle-le dans la conversation avec Claude.'; }
    catch { $('copied').textContent = text; }
  };
  r.done = Date.now();
}

// --- Départ ---
const attempt = (b, fn) => { b.onclick = async () => { b.disabled = true; $('problem').textContent = ''; try { await fn(); } catch (e) { console.warn(e); $('problem').textContent = { NotAllowedError: 'Il faut autoriser l\'appareil photo pour relever la pièce.', NotSupportedError: 'L\'AR ne démarre pas sur ce téléphone. Essaie l\'autre façon, plus bas.' }[e.name] || e.message; } b.disabled = false; }; };
attempt($('ar'), startAR); attempt($('stand'), startStanding);
(async () => {
  const yes = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false), b = $('ar');
  b.textContent = yes ? 'Commencer' : 'AR absente sur ce navigateur'; b.disabled = !yes;
  $('ar-note').textContent = yes ? 'La première fois, ton téléphone peut demander d\'installer les services AR de Google.' : 'Sur Android, ouvre cette page dans Chrome. Sur iPhone, Safari ne propose pas l\'AR aux sites : essaie l\'autre façon, juste en dessous.';
  if (!yes) $('other').open = true;
  // iPhone : Safari n'a pas l'AR du web. Needle Go, un petit module (App Clip) qui s'ouvre sans installation, l'ajoute autour de cette même page.
  if (!yes && (/iPhone|iPad/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) {
    const here = encodeURIComponent(location.origin + location.pathname);
    b.textContent = 'Commencer sur iPhone'; b.disabled = false; $('other').open = false;
    b.onclick = () => { location.href = `https://appclip.needle.tools/ar?url=${here}&returnTo=${here}`; };
    $('ar-note').textContent = 'À ouvrir dans Safari. L\'iPhone affiche une carte « Needle Go » : c\'est un petit module d\'une autre société, sans installation ni compte, qui ajoute l\'AR à cette page. Il utilise l\'appareil photo. Dans le module, touche « Commencer », puis copie le résultat avant de le fermer.';
  }
})();
