// =============================================================================
//  RELEVER SES PIÈCES AVEC L'APPAREIL PHOTO (AR du navigateur, WebXR : Chrome sur Android).
// -----------------------------------------------------------------------------
//  On vise chaque coin, au sol ou au plafond, puis les portes et les fenêtres, pièce après pièce, sans quitter la caméra.
//  Les calculs (visée, aimant, assemblage des pièces) sont dans scan-geo.js, testé par tests/scan.test.mjs.
//  L'image de la caméra n'est ni lue ni enregistrée : le navigateur ne donne que la position du téléphone.
//  Tout se dessine en SVG par-dessus la caméra ; la scène 3D de l'appart n'est pas utilisée.
// =============================================================================
import * as geo from './scan-geo.js';
import { KINDS, kindOf } from './plan-draw.js';

const mt = v => v.toFixed(2).replace('.', ',') + ' m';
export const canScan = async () => !!await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false);

const TEXTS = {
  floor: ['Vise le sol, devant tes pieds', 'Bouge doucement le téléphone, le temps que Kutcho trouve le sol.'],
  first: ['Vise un coin de la pièce, au sol', 'Un meuble le cache ? Vise l\'endroit où il est, derrière.'],
  ceil: ['Lève le téléphone : vise le plafond, juste au-dessus de ce coin', 'Pour connaître la hauteur.'],
  corners: ['Vise le coin suivant', 'Fais le tour de la pièce, dans l\'ordre. Le point se colle aux angles droits.'],
  close: ['Tu es revenu au premier coin', 'Ferme la pièce.'],
  kind: ['C\'est quelle pièce ?', ''],
  openings: ['Ajoute ses portes et ses fenêtres', 'Une porte déjà ajoutée depuis l\'autre pièce n\'est pas à refaire.'],
  open1: ['vise un coin en bas', 'Le bas du cadre, d\'un côté.'], open2: ['vise le coin opposé, en haut', 'Le haut du cadre, de l\'autre côté.'],
  next: ['Va dans la pièce d\'à côté', 'Garde le téléphone devant toi en marchant : la pièce se placera toute seule.'],
};
const OPEN = { door: 'Porte', window: 'Fenêtre', opening: 'Passage' };

// height : hauteur sous plafond déjà connue, ou null. À appeler pendant un toucher (le navigateur l'exige).
// onDone(rooms, height) : rooms = [{ kind, pts, free, openings }], dans le repère de la caméra (voir joinRooms).
export async function openScan({ height = null, onDone }) {
  const root = document.createElement('div');
  root.className = 'scan';
  root.innerHTML = `<svg aria-hidden="true"></svg><div class="scan-aim" aria-hidden="true"></div>
    <div class="scan-top"><p class="scan-say" aria-live="polite"></p><p class="scan-more"></p></div><p class="scan-live"></p>
    <div class="scan-low"><div class="scan-row" data-r="kinds"></div><div class="scan-row"><button class="btn" data-a="back">Annuler le dernier</button><button class="btn" data-a="quit">Arrêter</button></div><button class="btn primary" data-a="go"></button></div>`;
  document.body.append(root);
  const $ = s => root.querySelector(s), svg = $('svg'), say = $('.scan-say'), more = $('.scan-more'), liveEl = $('.scan-live'), kinds = $('[data-r=kinds]'), go = $('[data-a=go]'), back = $('[data-a=back]');
  let session;
  try { session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: { root } }); }
  catch (e) { root.remove(); throw e; }

  const rooms = []; // pièces finies
  let room, step, floor = null, ys = [], aims = [], held = null, loose = false, up = false, pending = null, adding = null, note = '', lost = false, over = false, noteTimer, asked = -1e4;
  const ceil = () => height === null ? null : floor + height, level = () => up ? ceil() : floor;
  function newRoom() { room = { kind: null, pts: [], free: [], openings: [] }; step = 'floor'; ys = []; up = loose = false; held = pending = adding = null; }
  newRoom();

  function phase() { return step === 'openings' && adding ? (pending ? 'open2' : 'open1') : step === 'corners' && held?.close ? 'close' : step; }
  function show() {
    const p = phase(); let [a, b] = TEXTS[p];
    if (p === 'corners' && up) { a = 'Vise le coin suivant, au plafond'; b = 'Pratique quand un meuble cache le sol.'; }
    if (p === 'corners' && loose) b = 'L\'aimant est coupé pour ce coin : le mur garde son angle.';
    if (p === 'open1' || p === 'open2') a = `${OPEN[adding]} : ${a}`;
    if (p === 'next') a = `${kindOf(room.kind)[1]} : c'est fait. ${a}`;
    say.textContent = a; more.textContent = note || b;
    const label = { first: 'Poser ce coin', ceil: 'Le plafond est là', corners: 'Poser ce coin', close: 'Fermer la pièce', openings: 'Pièce terminée', open1: 'Valider ce coin', open2: 'Valider', next: 'J\'y suis : pièce suivante' }[p];
    go.hidden = !label; go.textContent = label || '';
    back.hidden = step === 'next' || !room.pts.length;
    $('[data-a=quit]').textContent = step === 'next' ? 'Voir mon plan' : 'Arrêter';
    const list = p === 'kind' ? KINDS.map(([k, l]) => ['kind:' + k, l])
      : p === 'openings' ? Object.entries(OPEN).map(([k, l]) => ['open:' + k, l])
      : p === 'corners' ? [['up', up ? 'Viser au sol' : 'Coin caché ?'], room.pts.length > 1 || rooms.length ? ['loose', loose ? 'Remettre l\'aimant' : 'Mur en biais'] : null] : [];
    const html = list.filter(Boolean).map(([k, l]) => `<button class="btn" data-k="${k}">${l}</button>`).join('');
    if (kinds.innerHTML !== html) kinds.innerHTML = html;
    kinds.classList.toggle('wrap', p === 'kind');
  }
  function tell(text) { note = text; show(); clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = ''; if (!over) show(); }, 3500); }
  const snap = q => loose || step !== 'corners' ? { q } : geo.magnet(q, room.pts, rooms.map(r => r.pts), held);
  const snapName = m => m?.close ? 'Premier coin' : !m?.square ? '' : (m.straight ? 'Tout droit' : 'Angle droit') + (m.line ? m.other ? ', aligné avec l\'autre pièce' : ', aligné' : '');

  // À chaque image : ce qu'on vise, l'aimant, et le dessin
  function frame(m, view, p, ground) {
    const aim = geo.aimOf(m, p), before = phase();
    aims.push({ t: performance.now(), ...aim }); if (aims.length > 60) aims.shift();
    if (step === 'floor') {
      for (const y of ground) if (y < aim.o[1] - 0.7) ys.push(y);
      const y = geo.settleFloor(ys); if (y !== null) { floor = y; step = 'first'; navigator.vibrate?.(40); }
    }
    let live = '', ok = true, tip = null, wall = null, was = snapName(held);
    if (step === 'first' || step === 'corners') {
      const q = geo.onLevel(aim, level()); ok = !!q; held = q && snap(q);
      if (q) { tip = held.q; const name = snapName(held); if (room.pts.length) live = name && !held.close ? `${mt(geo.dist(tip, room.pts.at(-1)))} · ${name}` : name || mt(geo.dist(tip, room.pts.at(-1))); }
    } else {
      held = null;
      if (step === 'ceil') { const h = geo.heightAt(aim, room.pts[0]); ok = h !== null && h - floor > 1.5; live = ok ? mt(h - floor) : ''; }
      else if (step === 'openings' && adding) {
        const w = geo.onWall(aim, room.pts); ok = !!w && (!pending || w.i === pending.i);
        if (w) wall = pending ? pending.i : w.i;
        live = !w ? '' : !pending ? `Mur de ${mt(geo.dist(room.pts[w.i], room.pts[(w.i + 1) % room.pts.length]))}` : ok ? `${mt(Math.abs(w.at - pending.at))} × ${mt(Math.abs(w.y - pending.y))}` : 'Reste sur le même mur';
        if (ok && pending) tip = null;
      }
    }
    const now = snapName(held); if (now && now !== was) navigator.vibrate?.(15);
    liveEl.textContent = live; root.classList.toggle('no', !ok); root.classList.toggle('snap', !!now); root.classList.toggle('rest', ['kind', 'next'].includes(step) || step === 'openings' && !adding);
    if (phase() !== before) show();
    draw(view, p, tip, wall);
  }
  function draw(view, p, tip, wall) {
    const W = innerWidth, H = innerHeight, at = q => { const s = geo.project(q, view, p); return s && Math.abs(s[0]) < 8 && Math.abs(s[1]) < 8 ? [s[0] * W, s[1] * H] : null; };
    const path = (list, cls = '') => { // un bout peut être derrière nous : on ne garde que ce qui se voit
      let d = '', pen = false;
      for (let i = 0; i + 1 < list.length; i++) for (let k = i ? 1 : 0; k <= 16; k++) { const s = at(list[i].map((v, j) => v + (list[i + 1][j] - v) * k / 16)); if (s) d += `${pen ? 'L' : 'M'}${s[0].toFixed(1)},${s[1].toFixed(1)}`; pen = !!s; }
      return d ? `<path class="${cls}" d="${d}"/>` : '';
    };
    const on = (q, y = floor) => [q[0], y, q[1]], { pts } = room, closed = !['first', 'ceil', 'corners', 'floor'].includes(step); let out = '';
    if (floor === null) { svg.innerHTML = ''; return; }
    for (const r of rooms) if (r !== room) out += path([...r.pts, r.pts[0]].map(q => on(q)), 'past');
    if (pts.length > 1) out += path((closed ? [...pts, pts[0]] : pts).map(q => on(q)));
    if (ceil() !== null) for (const q of pts) out += path([on(q), on(q, ceil())], 'thin');
    if (wall !== null) out += path([on(pts[wall]), on(pts[(wall + 1) % pts.length])], 'pick');
    if (tip && pts.length) {
      const P = pts.at(-1), y = level(); out += path([on(P, y), on(tip, y)], held.square || held.close ? 'pick' : 'next');
      if (held.square && !held.straight && pts.length > 1) { // la petite équerre dans l'angle
        const Q = pts.at(-2), u = [Q, tip].map(a => { const l = geo.dist(P, a) || 1; return [(a[0] - P[0]) / l * 0.22, (a[1] - P[1]) / l * 0.22]; });
        if (Math.abs(u[0][0] * u[1][0] + u[0][1] * u[1][1]) < 0.005) out += path([[P[0] + u[0][0], P[1] + u[0][1]], [P[0] + u[0][0] + u[1][0], P[1] + u[0][1] + u[1][1]], [P[0] + u[1][0], P[1] + u[1][1]]].map(q => on(q, y)), 'pick');
      }
      if (held.line) out += path([on(held.line, y), on(tip, y)], 'guide');
    }
    for (const o of room.openings) {
      const a = pts[o.side], b = pts[(o.side + 1) % pts.length], l = geo.dist(a, b), q = (s, y) => { const u = (o.at + s * o.width / 2) / l; return [a[0] + (b[0] - a[0]) * u, floor + y, a[1] + (b[1] - a[1]) * u]; };
      const c = [q(-1, o.sill), q(1, o.sill), q(1, o.sill + o.height), q(-1, o.sill + o.height)]; out += path([...c, c[0]]);
    }
    const dot = (q, y, r, cls = '') => { const s = at(on(q, y)); return s ? `<circle class="${cls}" cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="${r}"/>` : ''; };
    for (const q of pts) out += dot(q, floor, 8);
    if (tip && (held.square || held.close)) out += dot(tip, level(), 13, 'stuck');
    svg.innerHTML = out;
  }

  function press() {
    const p = phase(), aim = geo.steadyAim(aims, performance.now());
    if (p === 'next') { newRoom(); aims = []; return show(); }
    if (p === 'openings') { rooms.push(room); step = 'next'; navigator.vibrate?.(40); return show(); }
    if (!aim) return;
    if (step === 'first' || step === 'corners') {
      const q = geo.onLevel(aim, level()); if (!q) return tell('Trop loin, ou pas vers le sol. Approche-toi du coin.');
      const m = snap(q);
      if (m.close) {
        if (geo.crosses(room.pts)) return tell('Deux murs se croisent. Annule le dernier coin, et suis la pièce dans l\'ordre.');
        step = 'kind';
      } else {
        if (room.pts.some(o => geo.dist(o, m.q) < 0.2)) return tell('C\'est trop près d\'un coin déjà posé.');
        room.pts.push(m.q); if (loose) room.free.push(room.pts.length - 1); loose = false;
        if (step === 'first') step = height === null ? 'ceil' : 'corners';
      }
      held = null;
    } else if (p === 'ceil') {
      const h = geo.heightAt(aim, room.pts[0]); if (h === null || h - floor < 1.8 || h - floor > 6) return tell('Vise la ligne au-dessus du coin, là où elle touche le plafond.');
      height = h - floor; step = 'corners';
    } else if (adding) {
      const w = geo.onWall(aim, room.pts); if (!w) return tell('Vise un mur de la pièce.');
      if (!pending) pending = w;
      else {
        const o = geo.openingOf(adding, pending, w, floor); pending = null;
        if (!o) return tell('Il faut deux coins opposés, sur le même mur. Recommence en bas.');
        room.openings.push(o); adding = null;
      }
    }
    navigator.vibrate?.(30); show();
  }
  function undo() {
    if (pending) pending = null; else if (adding) adding = null; else if (room.openings.length) room.openings.pop();
    else if (step === 'openings') step = 'kind'; else if (step === 'kind') step = 'corners';
    else if (loose) loose = false;
    else {
      room.pts.pop(); room.free = room.free.filter(i => i < room.pts.length); held = null;
      if (!room.pts.length) { step = 'first'; up = false; if (!rooms.length && !known) height = null; }
    }
    show();
  }
  const known = height !== null;
  function close() { // toutes les fins passent ici : le bouton, la touche retour, ou le téléphone qui coupe la caméra
    if (over) return; over = true; clearTimeout(noteTimer); root.remove();
    if (step === 'openings' && room.kind && !rooms.includes(room)) rooms.push(room); // fermée et nommée : elle compte
    onDone(rooms, height);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || over) return;
    const { a, k } = b.dataset;
    if (a === 'go') return press();
    if (a === 'back') return undo();
    if (a === 'quit') {
      if (room.pts.length && ['ceil', 'corners', 'kind'].includes(step) && !(performance.now() - asked < 3500)) { asked = performance.now(); return tell('Cette pièce n\'est pas finie, elle sera perdue. Touche encore « Arrêter » pour confirmer.'); }
      return session.end().catch(close);
    }
    if (k === 'up') up = !up; else if (k === 'loose') loose = !loose;
    else if (k.startsWith('kind:')) { room.kind = k.slice(5); step = 'openings'; } else adding = k.slice(5);
    held = null; show();
  });
  session.addEventListener('end', close);

  try {
    const gl = document.createElement('canvas').getContext('webgl', { xrCompatible: true, alpha: true });
    await gl.makeXRCompatible?.();
    session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
    const space = await session.requestReferenceSpace('local'), hits = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') });
    show();
    session.requestAnimationFrame(function loop(_, f) {
      if (over) return;
      session.requestAnimationFrame(loop);
      gl.bindFramebuffer(gl.FRAMEBUFFER, session.renderState.baseLayer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const pose = f.getViewerPose(space), v = pose?.views[0], gone = !v || pose.emulatedPosition;
      if (gone !== lost) { lost = gone; aims = []; root.classList.toggle('lost', lost); clearTimeout(noteTimer); note = lost ? 'Le téléphone ne sait plus où il est. Bouge doucement, vers un endroit bien éclairé.' : ''; show(); }
      if (gone) return;
      const ground = step === 'floor' ? f.getHitTestResults(hits).map(h => h.getPose(space)?.transform.matrix).filter(m => m && m[5] > 0.9).map(m => m[13]).slice(0, 1) : [];
      frame(v.transform.matrix, v.transform.inverse.matrix, v.projectionMatrix, ground);
    });
  } catch (e) { over = true; root.remove(); session.end().catch(() => {}); throw e; }
}
