// =============================================================================
//  ATELIER : créer un meuble en assemblant des formes (ou à partir d'un meuble)
//  Mêmes gestes que dans l'appart : toucher pour choisir, glisser pour déplacer,
//  tirer les pastilles pour changer la taille, aimant pour aligner.
// =============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeKit, buildShapes, catalogSections, shapeParts, CATALOG, CATEGORIES, FIXED } from './catalog.js';
import { makeMaterial, MATERIALS } from './materials.js';
import { ACCENT, LIFT } from './theme.js';
import { icon } from './icons.js';

const PART_KEYS = ['main', 'second', 'third'];
const DEFAULT_PARTS = {
  main: { label: 'Couleur 1', mat: 'bois', color: '#d8b98f', gloss: 0.3 },
  second: { label: 'Couleur 2', mat: 'metal', color: '#1e1e1f', gloss: 0.4 },
  third: { label: 'Couleur 3', mat: 'tissu', color: '#9fae95', gloss: 0 },
};
const KINDS = { box: 'Bloc', cyl: 'Cylindre', sph: 'Boule', cat: 'Meuble' };
const ADD = [
  ['box', 'box', 'Bloc'], ['cyl', 'round', 'Cylindre'], ['sph', 'ball', 'Boule'], ['leg', 'leg', 'Pied'], ['cat', 'sofa', 'Meuble'],
];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r3 = v => Math.round(v * 1000) / 1000;
const SNAP = 0.03;

export function openWorkshop(existing, api) {
  const ct = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: uid(), label: 'Mon meuble', mount: 'floor', parts: JSON.parse(JSON.stringify(DEFAULT_PARTS)), shapes: [],
  };
  ct.parts ||= {};
  for (const k of PART_KEYS) ct.parts[k] ||= JSON.parse(JSON.stringify(DEFAULT_PARTS[k]));
  let sel = ct.shapes.length && !api.count && !api.from ? 0 : -1; // d'abord ce qu'on va changer, puis les formes
  let editPart = null; // couleur ouverte dans l'éditeur
  const history = []; let changed = false;
  let snapOn = localStorage.getItem('sajun-home:snap') !== '0';

  // --- DOM ---
  const root = document.createElement('div');
  root.className = 'ws';
  root.innerHTML = `
    <div class="ws-top">
      <button class="round small" data-a="close" aria-label="Fermer">${icon('close')}</button>
      <input class="ws-name" maxlength="40" value="${esc(ct.label)}" aria-label="Nom du meuble">
      <button class="round small" data-a="undo" aria-label="Annuler" title="Annuler">${icon('undo')}</button>
      <button class="round small snap ${snapOn ? 'on' : ''}" data-a="snap" aria-label="Aimant" title="Aimant">${icon('magnet')}</button>
      <button class="btn primary" data-a="save">Enregistrer</button>
    </div>
    <div class="ws-view"><canvas></canvas><div class="ws-tip"></div>
      <button class="round small ws-fit" data-a="fit" aria-label="Recentrer la vue" title="Recentrer">${icon('size')}</button></div>
    <div class="ws-add">${ADD.map(([k, i, l]) => `<button data-add="${k}"><b>${icon(i)}</b>${l}</button>`).join('')}</div>
    <div class="ws-panel"></div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas');
  const panel = root.querySelector('.ws-panel');
  const tip = root.querySelector('.ws-tip');

  // --- 3D ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffffff');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight('#fff', 1.5); sun.position.set(2, 4, 3); sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight('#fff', '#cfc6b8', 0.7));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: '#eeeef1', roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(8, 80, '#c4c6cc', '#dfe0e4'); grid.position.y = 0.001; scene.add(grid);
  // flèche « avant du meuble »
  const front = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 3), new THREE.MeshBasicMaterial({ color: '#b4b6bd' }));
  front.rotation.x = Math.PI / 2; front.position.set(0, 0.005, 0.9); front.scale.set(1, 1, 0.05); scene.add(front);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 60);
  camera.position.set(1.6, 1.4, 2.2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.4, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2 - 0.02;
  const group = new THREE.Group(); scene.add(group);
  const helpers = new THREE.Group(); scene.add(helpers);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: ACCENT, depthTest: false, transparent: true }));
  outline.renderOrder = 5; helpers.add(outline);
  const handleGeo = new THREE.SphereGeometry(1, 16, 12);
  const hMat = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true });
  const hRing = new THREE.MeshBasicMaterial({ color: ACCENT, depthTest: false, transparent: true });
  const liftMat = new THREE.MeshBasicMaterial({ color: LIFT, depthTest: false, transparent: true });
  const handles = [];
  function makeHandle(kind, mat = hMat) {
    const h = new THREE.Group();
    const ring = new THREE.Mesh(handleGeo, mat === hMat ? hRing : mat); ring.scale.setScalar(1.25); ring.renderOrder = 6;
    const dot = new THREE.Mesh(handleGeo, mat); dot.renderOrder = 7;
    h.add(ring, dot);
    if (kind === 'lift') {
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.2, 12), liftMat); c.position.y = s * 2.3; c.rotation.x = s < 0 ? Math.PI : 0; c.renderOrder = 7; h.add(c); }
    }
    h.userData.handle = kind; h.traverse(o => { o.userData.handle = kind; });
    helpers.add(h); handles.push(h);
    return h;
  }
  ['+x', '-x', '+z', '-z', 'top'].forEach(k => makeHandle(k));
  makeHandle('lift', liftMat);

  let mats = {};
  const getMat = p => mats[p] ||= (ct.parts[p] ? makeMaterial(ct.parts[p]) : FIXED[p]?.emissive
    ? new THREE.MeshStandardMaterial({ color: FIXED[p].emissive, emissive: FIXED[p].emissive, emissiveIntensity: 1.2 })
    : makeMaterial(FIXED[p] || DEFAULT_PARTS.main));
  let objs = [];
  function rebuild() {
    group.traverse(o => o.geometry?.dispose());
    Object.values(mats).forEach(m => m.dispose());
    group.clear(); mats = {};
    const kit = makeKit(group, getMat);
    objs = buildShapes(kit, ct.shapes);
    updateHelpers();
  }
  function refreshMats() { Object.values(mats).forEach(m => m.dispose()); mats = {}; group.traverse(o => { if (o.isMesh) o.material = getMat(o.userData.part); }); }

  // emprise d'une forme (repère du monde, rotations par 1/4 de tour)
  function ext(s) {
    const t = Math.round((s.ry || 0) / 90) % 2 !== 0;
    return { ex: (t ? s.d : s.w) / 2, ez: (t ? s.w : s.d) / 2, kx: t ? 'd' : 'w', kz: t ? 'w' : 'd' };
  }
  function bounds(s) { const { ex, ez } = ext(s); return { x0: s.x - ex, x1: s.x + ex, z0: s.z - ez, z1: s.z + ez, y0: s.y, y1: s.y + s.h }; }

  function updateHelpers() {
    const s = ct.shapes[sel];
    helpers.visible = !!s;
    if (!s) return;
    const b = bounds(s);
    outline.scale.set(b.x1 - b.x0 + 0.01, b.y1 - b.y0 + 0.01, b.z1 - b.z0 + 0.01);
    outline.position.set(s.x, (b.y0 + b.y1) / 2, s.z);
    const sc = Math.max(0.012, camera.position.distanceTo(controls.target) * 0.016);
    const ym = (b.y0 + b.y1) / 2, off = sc * 1.4;
    const pos = { '+x': [b.x1 + off, ym, s.z], '-x': [b.x0 - off, ym, s.z], '+z': [s.x, ym, b.z1 + off], '-z': [s.x, ym, b.z0 - off], top: [s.x, b.y1 + off, s.z], lift: [b.x0 - off * 4, ym, b.z1 + off * 2] };
    for (const h of handles) { h.position.set(...pos[h.userData.handle]); h.scale.setScalar(sc); }
  }

  function fit() {
    const box = new THREE.Box3();
    if (ct.shapes.length) { group.updateMatrixWorld(true); box.setFromObject(group); }
    else box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0.8, 0.5));
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const r = Math.max(0.4, size.length() / 2);
    const dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.aspect < 1 ? 1.25 / Math.max(0.55, camera.aspect) : 1.1);
    controls.target.copy(c);
    camera.position.copy(c).add(new THREE.Vector3(0.55, 0.5, 0.85).normalize().multiplyScalar(dist));
    controls.update(); updateHelpers();
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  let alive = true;
  (function loop() {
    if (!alive) return;
    requestAnimationFrame(loop);
    controls.update(); updateHelpers();
    renderer.render(scene, camera);
  })();
  const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement);

  // --- Historique ---
  function snapshot() { history.push(JSON.stringify(ct.shapes)); if (history.length > 60) history.shift(); changed = true; }
  function undo() {
    if (!history.length) { api.toast('Rien à annuler'); return; }
    ct.shapes = JSON.parse(history.pop());
    if (sel >= ct.shapes.length) sel = ct.shapes.length - 1;
    rebuild(); drawPanel();
  }

  // --- Aimant ---
  function snapVal(v, cands, thr = SNAP) { // v : liste de valeurs mobiles ; renvoie le décalage
    let best = null;
    for (const [m] of v) for (const c of cands) { const d = c - m; if (Math.abs(d) < thr && (best == null || Math.abs(d) < Math.abs(best))) best = d; }
    return best;
  }
  function others() { return ct.shapes.filter((_, i) => i !== sel).map(bounds); }
  function snapXZ(s) {
    if (!snapOn) { s.x = Math.round(s.x * 100) / 100; s.z = Math.round(s.z * 100) / 100; return; }
    const o = others(), b = bounds(s);
    const cx = [0, ...o.flatMap(q => [q.x0, q.x1, (q.x0 + q.x1) / 2])], cz = [0, ...o.flatMap(q => [q.z0, q.z1, (q.z0 + q.z1) / 2])];
    const dx = snapVal([[b.x0], [b.x1], [s.x]], cx), dz = snapVal([[b.z0], [b.z1], [s.z]], cz);
    s.x = dx != null ? s.x + dx : Math.round(s.x * 100) / 100;
    s.z = dz != null ? s.z + dz : Math.round(s.z * 100) / 100;
  }
  function snapEdge(v, cands) {
    if (!snapOn) return Math.round(v * 100) / 100;
    const d = snapVal([[v]], cands);
    return d != null ? v + d : Math.round(v * 100) / 100;
  }

  // --- Gestes ---
  const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function setRay(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, camera);
  }
  function hitShape(e) { setRay(e); const h = rc.intersectObjects(group.children, true)[0]; return h ? { i: h.object.userData.shape, point: h.point } : null; }
  function hitHandle(e) {
    if (!helpers.visible) return null;
    setRay(e);
    const sc = handles[0].scale.x * 2.2;
    let best = null;
    for (const h of handles) {
      const d = rc.ray.distanceToPoint(h.position);
      if (d < sc && (!best || d < best.d)) best = { d, h };
    }
    return best?.h.userData.handle || null;
  }
  function planeHit(plane) { const p = new THREE.Vector3(); return rc.ray.intersectPlane(plane, p) ? p : null; }
  function vertPlane(at) { // plan vertical face à la caméra
    const n = camera.getWorldDirection(new THREE.Vector3()); n.y = 0; n.normalize();
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n, at);
  }

  const pointers = new Map();
  let drag = null, down = null;
  canvas.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, e);
    if (pointers.size > 1) { if (drag) { drag = null; history.pop(); rebuild(); } controls.enabled = true; down = null; return; }
    down = { x: e.clientX, y: e.clientY };
    const s = ct.shapes[sel];
    const hk = s && hitHandle(e);
    if (hk) {
      snapshot();
      const b = bounds(s);
      if (hk === 'top' || hk === 'lift') {
        const at = new THREE.Vector3(s.x, hk === 'top' ? b.y1 : (b.y0 + b.y1) / 2, s.z);
        const plane = vertPlane(at);
        drag = { kind: hk, plane, start: planeHit(plane) || at, y0: s.y, h0: s.h };
      } else {
        drag = { kind: hk, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -(b.y0 + b.y1) / 2), b };
      }
    } else if (s) {
      const hit = hitShape(e);
      if (hit && hit.i === sel) {
        snapshot();
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y);
        drag = { kind: 'move', plane, off: new THREE.Vector3(s.x - hit.point.x, 0, s.z - hit.point.z) };
      }
    }
    if (drag) { controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
  }, { capture: true });
  canvas.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (!drag) return;
    const s = ct.shapes[sel]; setRay(e);
    const p = planeHit(drag.plane); if (!p) return;
    const { kx, kz } = ext(s), o = others();
    if (drag.kind === 'move') {
      s.x = p.x + drag.off.x; s.z = p.z + drag.off.z; snapXZ(s);
    } else if (drag.kind === 'lift') {
      let y = Math.max(0, drag.y0 + p.y - drag.start.y);
      if (snapOn) {
        const d = snapVal([[y], [y + s.h]], [0, ...o.flatMap(q => [q.y1, q.y0])]);
        y = d != null ? y + d : Math.round(y * 100) / 100;
      } else y = Math.round(y * 100) / 100;
      s.y = Math.max(0, r3(y));
    } else if (drag.kind === 'top') {
      const top = snapEdge(drag.y0 + drag.h0 + p.y - drag.start.y, o.flatMap(q => [q.y1, q.y0]));
      s.h = r3(Math.max(0.01, top - s.y));
    } else {
      const b = drag.b, ax = drag.kind[1], sign = drag.kind[0] === '+' ? 1 : -1;
      const cands = o.flatMap(q => ax === 'x' ? [q.x0, q.x1] : [q.z0, q.z1]).concat([0]);
      const edge = snapEdge(ax === 'x' ? p.x : p.z, cands);
      const fixed = ax === 'x' ? (sign > 0 ? b.x0 : b.x1) : (sign > 0 ? b.z0 : b.z1);
      const size = Math.max(0.01, sign * (edge - fixed));
      s[ax === 'x' ? kx : kz] = r3(size);
      s[ax] = r3(fixed + sign * size / 2);
    }
    s.x = r3(s.x); s.z = r3(s.z);
    if (drag.kind === 'move' || drag.kind === 'lift') objs[sel].position.set(s.x, s.y, s.z);
    else rebuild();
    drag.moved = true;
  });
  const end = e => {
    pointers.delete(e.pointerId);
    if (drag) {
      const d = drag; drag = null; controls.enabled = true;
      if (!d.moved) history.pop();
      else { rebuild(); drawPanelKeepScroll(); }
      return;
    }
    if (e.type !== 'pointerup' || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    down = null;
    const hit = hitShape(e);
    const ns = hit ? hit.i : -1;
    if (ns !== sel) { sel = ns; editPart = null; updateHelpers(); drawPanel(); }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // --- Ajout de formes ---
  function spawnPoint() { // sur le dessus de la forme choisie, sinon à côté du reste
    const s = ct.shapes[sel];
    if (s) return { x: s.x, z: s.z, y: r3(s.y + s.h) };
    if (!ct.shapes.length) return { x: 0, z: 0, y: 0 };
    const xmax = Math.max(...ct.shapes.map(q => bounds(q).x1));
    return { x: r3(xmax + 0.3), z: 0, y: 0 };
  }
  function addShape(kind) {
    snapshot();
    const p = spawnPoint();
    const base = ct.shapes[sel];
    const part = base && base.k !== 'cat' ? base.p : 'main';
    let n;
    if (kind === 'leg') n = { k: 'cyl', p: 'second', w: 0.04, d: 0.04, h: 0.4, ...p };
    else if (kind === 'box') n = base ? { k: 'box', p: part, w: ext(base).ex * 2, d: ext(base).ez * 2, h: 0.04, r: 0.005, ...p } : { k: 'box', p: part, w: 0.6, d: 0.4, h: 0.4, r: 0.005, ...p };
    else n = { k: kind, p: part, w: 0.3, d: 0.3, h: 0.3, ...p };
    n.ry = 0;
    ct.shapes.push(n); sel = ct.shapes.length - 1; editPart = null;
    rebuild(); drawPanel();
    if (ct.shapes.length === 1) fit();
  }
  function addCatalog(type) {
    const def = CATALOG[type];
    snapshot();
    const [w, d, h] = def.dims;
    const p = spawnPoint();
    // reprendre les couleurs du meuble si elles ne servent pas encore
    const used = shapeParts(ct.shapes);
    for (const [k, spec] of Object.entries(def.parts)) if (!used.has(k)) ct.parts[k] = { ...spec };
    ct.shapes.push({ k: 'cat', t: type, p: 'main', w, d, h, ...p, ry: 0 });
    if (ct.shapes.length === 1) {
      if (def.mount === 'wall' || def.mount === 'surface') ct.mount = def.mount;
      if (ct.label === 'Mon meuble') { ct.label = def.label + ' (perso)'; root.querySelector('.ws-name').value = ct.label; }
    }
    sel = ct.shapes.length - 1; editPart = null;
    rebuild(); drawPanel(); fit();
  }
  function legsUnder() {
    const s = ct.shapes[sel]; if (!s) return;
    snapshot();
    if (s.y < 0.05) s.y = 0.4;
    const b = bounds(s), r = 0.02, inset = Math.min(0.05, (b.x1 - b.x0) / 4, (b.z1 - b.z0) / 4);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      ct.shapes.push({ k: 'cyl', p: 'second', w: r * 2, d: r * 2, h: r3(s.y), x: r3(sx > 0 ? b.x1 - inset - r : b.x0 + inset + r), y: 0, z: r3(sz > 0 ? b.z1 - inset - r : b.z0 + inset + r), ry: 0 });
    }
    rebuild(); drawPanelKeepScroll(); fit();
    api.toast('4 pieds ajoutés sous la forme');
  }
  root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => b.dataset.add === 'cat' ? openPicker() : addShape(b.dataset.add));

  // --- Choisir un meuble du catalogue ---
  let pickCat = 'salon';
  function openPicker() {
    const ov = document.createElement('div'); ov.className = 'ws-pick';
    const draw = () => {
      ov.innerHTML = `<div class="ws-pick-in">
        <div class="ws-head"><h3>Partir d'un meuble</h3><button class="round small" data-x aria-label="Fermer">${icon('close')}</button></div>
        <p class="hint">Il arrive comme une pièce : tu peux le redimensionner, le recolorer et lui ajouter des formes.</p>
        <div class="row scroll">${CATEGORIES.filter(([k]) => k !== 'perso').map(([k, l]) => `<button class="chip ${k === pickCat ? 'on' : ''}" data-c="${k}">${l}</button>`).join('')}</div>
        <div class="grid">${catalogSections(pickCat).map(([title, types]) => (title ? `<h3 class="grid-title">${esc(title)}</h3>` : '') + types.map(([t, d]) => `<button class="card" data-t="${esc(t)}"><img alt="" data-thumb="${esc(t)}"><span>${esc(d.label)}</span></button>`).join('')).join('')}</div></div>`;
      ov.querySelector('[data-x]').onclick = () => ov.remove();
      ov.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { pickCat = b.dataset.c; draw(); });
      ov.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { ov.remove(); addCatalog(b.dataset.t); });
      ov.querySelectorAll('img[data-thumb]').forEach(img => api.requestThumb?.(img.dataset.thumb, url => { img.src = url; }));
    };
    draw(); root.appendChild(ov);
  }

  // --- Panneau ---
  const cm = v => Math.round(v * 100);
  function numField(label, key, step = 1) {
    const s = ct.shapes[sel];
    return `<label class="field">${label}<div class="stepper">
      <button data-step="${key}" data-d="-${step}">−</button>
      <input type="number" inputmode="numeric" data-k="${key}" value="${cm(s[key])}">
      <button data-step="${key}" data-d="${step}">+</button></div></label>`;
  }
  function setTip() {
    const s = ct.shapes[sel];
    tip.textContent = !ct.shapes.length ? 'Ajoute une forme avec les boutons ci-dessous ↓'
      : !s ? 'Touche une forme pour la choisir · glisse le fond pour tourner la vue'
      : 'Glisse la forme pour la déplacer · pastilles blanches = taille · noire = monter ou descendre';
  }
  function partChip(k, active, attr) {
    return `<button class="chip ${active === k ? 'on' : ''}" data-${attr}="${esc(k)}"><span class="dot" style="background:${esc(ct.parts[k].color)}"></span>${esc(ct.parts[k].label)}</button>`;
  }
  // Ce que l'atelier change : le modèle, donc tous ses exemplaires (les couleurs d'un seul se changent dans l'appart)
  const scope = api.count ? `<div class="scope"><p>Tu changes <b>le modèle</b>${api.count > 1 ? ` : ses ${api.count} exemplaires changent avec lui` : ''}.${api.own ? ' Le meuble que tu as touché garde ses propres couleurs.' : api.count > 1 ? ' Ceux que tu as recolorés un par un gardent leurs couleurs.' : ''}</p></div>`
    : api.from ? `<div class="scope"><p>Tu crées <b>un nouveau modèle</b> à partir de « ${esc(api.from)} ». Tes autres meubles ne changent pas.</p></div>` : '';
  function drawPanel() {
    setTip();
    const s = ct.shapes[sel];
    const used = [...shapeParts(ct.shapes)].filter(k => ct.parts[k]);
    if (s) {
      const isCat = s.k === 'cat';
      const catParts = isCat ? Object.keys(CATALOG[s.t]?.parts || {}).filter(k => ct.parts[k]) : [];
      const ep = editPart || (isCat ? catParts[0] : s.p);
      panel.innerHTML = `
        <div class="ws-head"><h3>${isCat ? esc(CATALOG[s.t]?.label || 'Meuble') : KINDS[s.k]} <small>${cm(s.w)} × ${cm(s.d)} × ${cm(s.h)} cm</small></h3>
          <button class="chip" data-a="deselect">✓ OK</button></div>
        <div class="actions ws-acts">
          <button class="act" data-a="dup"><b>${icon('copy')}</b>Dupliquer</button>
          <button class="act" data-a="mirror"><b>${icon('mirror')}</b>Symétrie</button>
          <button class="act" data-a="rot"><b>${icon('turn')}</b>Tourner</button>
          ${isCat ? '' : `<button class="act" data-a="legs"><b>${icon('legs')}</b>4 pieds</button>`}
          <button class="act danger" data-a="del"><b>${icon('bin')}</b>Supprimer</button>
        </div>
        ${isCat && objs[sel]?.userData.catHandles ? `<h4>Poignées</h4><div class="row"><button class="chip ${s.noHandles ? '' : 'on'}" data-handles="1">Avec</button><button class="chip ${s.noHandles ? 'on' : ''}" data-handles="0">Sans</button></div>` : ''}
        ${isCat ? `<h4>Couleurs du modèle</h4><div class="row scroll">${catParts.map(k => partChip(k, ep, 'edit')).join('')}</div>`
          : `<h4>Forme</h4><div class="row">${['box', 'cyl', 'sph'].map(k => `<button class="chip ${s.k === k ? 'on' : ''}" data-kind="${k}">${KINDS[k]}</button>`).join('')}</div>
        ${s.k === 'box' ? `<div class="slider"><span>Angles vifs</span><input type="range" min="0" max="10" value="${Math.round((s.r || 0) * 100)}" data-round><span>Arrondis</span></div>` : ''}
        <h4>Couleur de cette forme</h4><div class="row">${PART_KEYS.map(k => partChip(k, s.p, 'part')).join('')}</div>`}
        <div class="ws-mat"></div>
        <details class="ws-more" ${panel.dataset.more ? 'open' : ''}><summary>Mesures précises (cm)</summary>
          <div class="dims">${numField('Largeur', 'w')}${numField('Profondeur', 'd')}${numField('Hauteur', 'h')}</div>
          <div class="dims">${numField('Gauche / droite', 'x')}${numField('Avant / arrière', 'z')}${numField('Hauteur du sol', 'y')}</div>
        </details>`;
      if (ct.parts[ep]) panel.querySelector('.ws-mat').appendChild(api.materialEditor(ct.parts[ep], MATERIALS, () => refreshMats(), () => { changed = true; drawPanelKeepScroll(); }));
    } else {
      const ep = editPart && used.includes(editPart) ? editPart : used[0];
      panel.innerHTML = `
        ${!ct.shapes.length ? `<div class="ws-steps">
          <div><b>1</b><span>Ajoute des formes, ou pars d'un <b>Meuble</b> du catalogue</span></div>
          <div><b>2</b><span>Touche une forme, glisse-la, tire ses pastilles pour la taille</span></div>
          <div><b>3</b><span>Appuie sur <b>Enregistrer</b> : il arrive dans l'appart et dans « Mes créations »</span></div></div>`
          : `${scope}<p class="hint">Touche une forme dans la vue pour la modifier.</p>
          <h4>Couleurs du modèle</h4><div class="row scroll">${used.map(k => partChip(k, ep, 'edit')).join('')}</div><div class="ws-mat"></div>`}
        <h4>Où se place-t-il ?</h4><div class="row">
          <button class="chip ${ct.mount !== 'wall' && ct.mount !== 'surface' ? 'on' : ''}" data-mount="floor">Au sol</button>
          <button class="chip ${ct.mount === 'surface' ? 'on' : ''}" data-mount="surface">Posé sur un meuble</button>
          <button class="chip ${ct.mount === 'wall' ? 'on' : ''}" data-mount="wall">Accroché au mur</button></div>
        <p class="hint">La petite flèche au sol montre l'avant du meuble.</p>
        ${existing && !api.isNew ? '<button class="btn block" data-a="remove" style="color:var(--danger);margin-top:10px">Supprimer ce meuble de mes créations</button>' : ''}`;
      const mw = panel.querySelector('.ws-mat');
      if (mw && ep) mw.appendChild(api.materialEditor(ct.parts[ep], MATERIALS, () => refreshMats(), () => { changed = true; drawPanelKeepScroll(); }));
    }
    bindPanel();
  }
  function bindPanel() {
    const s = ct.shapes[sel];
    panel.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { snapshot(); s.k = b.dataset.kind; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { snapshot(); s.p = b.dataset.part; editPart = null; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-handles]').forEach(b => b.onclick = () => { snapshot(); if (b.dataset.handles === '1') delete s.noHandles; else s.noHandles = true; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editPart = b.dataset.edit; drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-mount]').forEach(b => b.onclick = () => { ct.mount = b.dataset.mount; changed = true; drawPanelKeepScroll(); });
    const more = panel.querySelector('.ws-more'); if (more) more.ontoggle = () => { panel.dataset.more = more.open ? '1' : ''; };
    const setVal = (k, v) => {
      if ('wdh'.includes(k)) v = Math.max(0.01, v);
      if (k === 'y') v = Math.max(0, v);
      s[k] = r3(v); rebuild();
      const inp = panel.querySelector(`input[data-k=${k}]`); if (inp) inp.value = cm(s[k]);
    };
    panel.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => { snapshot(); setVal(inp.dataset.k, (+inp.value || 0) / 100); });
    panel.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { snapshot(); setVal(b.dataset.step, s[b.dataset.step] + (+b.dataset.d) / 100); });
    const rr = panel.querySelector('[data-round]');
    if (rr) { rr.onpointerdown = () => snapshot(); rr.oninput = () => { s.r = rr.value / 100; rebuild(); }; }
    panel.querySelectorAll('[data-a]').forEach(b => b.onclick = () => action(b.dataset.a));
  }
  function drawPanelKeepScroll() { const st = panel.scrollTop; drawPanel(); panel.scrollTop = st; }

  function action(a) {
    const s = ct.shapes[sel];
    if (a === 'dup' && s) { snapshot(); ct.shapes.push({ ...s, x: r3(s.x + ext(s).ex * 2 + 0.05) }); sel = ct.shapes.length - 1; }
    else if (a === 'mirror' && s) { snapshot(); ct.shapes.push({ ...s, x: r3(Math.abs(s.x) < 0.005 ? s.x + ext(s).ex * 2 + 0.05 : -s.x), ry: (360 - (s.ry || 0)) % 360 }); sel = ct.shapes.length - 1; }
    else if (a === 'rot' && s) { snapshot(); s.ry = ((s.ry || 0) + 90) % 360; }
    else if (a === 'legs') { legsUnder(); return; }
    else if (a === 'del' && s) { snapshot(); ct.shapes.splice(sel, 1); sel = -1; }
    else if (a === 'deselect') { sel = -1; }
    else if (a === 'undo') { undo(); return; }
    else if (a === 'fit') { fit(); return; }
    else if (a === 'snap') {
      snapOn = !snapOn; localStorage.setItem('sajun-home:snap', snapOn ? '1' : '0');
      root.querySelector('[data-a=snap]').classList.toggle('on', snapOn);
      api.toast(snapOn ? 'Aimant activé : les formes s\'alignent' : 'Aimant désactivé'); return;
    }
    else if (a === 'close') { if (!changed || confirm('Quitter l\'atelier sans enregistrer ?')) close(); return; }
    else if (a === 'remove') { if (api.remove(ct.id) !== false) close(); return; }
    else if (a === 'save') { save(); return; }
    editPart = null;
    rebuild(); drawPanelKeepScroll();
  }
  function save() {
    if (!ct.shapes.length) { api.toast('Ajoute au moins une forme avant d\'enregistrer'); return; }
    ct.label = root.querySelector('.ws-name').value.trim() || 'Mon meuble';
    // recentrer : centre en x/z, bas à y = 0, et calcul des dimensions
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    for (const s of ct.shapes) { s.x = r3(s.x - c.x); s.z = r3(s.z - c.z); s.y = r3(s.y - Math.max(0, box.min.y)); }
    ct.dims = [r3(size.x), r3(size.z), r3(size.y)];
    const used = shapeParts(ct.shapes);
    for (const k of Object.keys(ct.parts)) if (!used.has(k)) delete ct.parts[k];
    api.save(ct);
    close();
  }
  function close() {
    alive = false; ro.disconnect();
    controls.dispose(); renderer.dispose(); renderer.forceContextLoss();
    root.remove();
  }

  root.querySelectorAll('.ws-top [data-a], .ws-view [data-a]').forEach(b => b.onclick = () => action(b.dataset.a));
  rebuild(); resize(); drawPanel(); fit();
  if (window.app) window.app.ws = { ct, camera, handles, canvas, get sel() { return sel; } }; // aide au débogage
  return { close, addCatalog };
}
