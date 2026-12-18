// =============================================================================
//  ATELIER : créer un meuble en assemblant des formes simples
// =============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeKit } from './catalog.js';
import { makeMaterial, MATERIALS, PALETTE } from './materials.js';

const PART_KEYS = ['main', 'second', 'third'];
const DEFAULT_PARTS = {
  main: { label: 'Couleur 1', mat: 'bois', color: '#d8b98f', gloss: 0.3 },
  second: { label: 'Couleur 2', mat: 'metal', color: '#1e1e1f', gloss: 0.4 },
  third: { label: 'Couleur 3', mat: 'tissu', color: '#9fae95', gloss: 0 },
};
const KINDS = { box: 'Bloc', cyl: 'Cylindre', sph: 'Boule' };
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ui = null;

export function openWorkshop(existing, api) {
  const ct = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: uid(), label: 'Mon meuble', mount: 'floor',
    parts: JSON.parse(JSON.stringify(DEFAULT_PARTS)),
    shapes: [{ k: 'box', p: 'main', w: 0.8, d: 0.4, h: 0.8, x: 0, y: 0, z: 0, ry: 0, r: 0.01 }],
  };
  for (const k of PART_KEYS) ct.parts[k] ||= JSON.parse(JSON.stringify(DEFAULT_PARTS[k]));
  let sel = 0;

  // --- DOM ---
  const root = document.createElement('div');
  root.className = 'ws';
  root.innerHTML = `
    <div class="ws-top">
      <button class="round small" data-a="close" aria-label="Fermer">✕</button>
      <input class="ws-name" maxlength="40" value="${esc(ct.label)}" aria-label="Nom du meuble">
      <button class="btn primary" data-a="save">Enregistrer</button>
    </div>
    <div class="ws-view"><canvas></canvas><div class="ws-tip">Touche une forme pour la choisir</div></div>
    <div class="ws-panel"></div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas');
  const panel = root.querySelector('.ws-panel');

  // --- 3D ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ece7df');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight('#fff', 1.5); sun.position.set(2, 4, 3); sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight('#fff', '#cfc6b8', 0.7));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshStandardMaterial({ color: '#dcd5ca', roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(6, 60, '#bdb3a5', '#cfc7bb'); grid.position.y = 0.001; scene.add(grid);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 50);
  camera.position.set(1.6, 1.4, 2.2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.4, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2 - 0.02;
  const group = new THREE.Group(); scene.add(group);
  const selMat = new THREE.LineBasicMaterial({ color: '#e0662f', depthTest: false, transparent: true });
  let mats = {};

  function rebuild() {
    group.traverse(o => o.geometry?.dispose());
    Object.values(mats).forEach(m => m.dispose());
    group.clear(); mats = {};
    const kit = makeKit(group, p => (mats[p] ||= makeMaterial(ct.parts[p])));
    ct.shapes.forEach((s, i) => {
      let m;
      if (s.k === 'cyl') m = kit.cyl(s.p, s.w / 2, s.w / 2, s.h, 0, 0, 0, 32, s.d / s.w);
      else if (s.k === 'sph') m = kit.sph(s.p, 0.5, 0, s.h / 2, 0, s.w, s.h, s.d);
      else m = kit.box(s.p, s.w, s.h, s.d, 0, 0, 0, s.r || 0);
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = (s.ry || 0) * Math.PI / 180;
      m.userData.shape = i;
      if (i === sel) {
        const box = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);
        const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x + 0.01, size.y + 0.01, size.z + 0.01)), selMat);
        l.position.copy(c); l.renderOrder = 5; l.raycast = () => {};
        m.add(l);
      }
    });
  }
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  let alive = true;
  (function loop() { if (!alive) return; requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
  const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement);

  // sélection au toucher
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    const r = canvas.getBoundingClientRect();
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = rc.intersectObjects(group.children, false)[0];
    if (hit) { sel = hit.object.userData.shape; rebuild(); drawPanel(); }
  });

  // --- Panneau ---
  const cm = v => Math.round(v * 100);
  function numField(label, key, min, max, step = 1) {
    const s = ct.shapes[sel];
    return `<label class="field">${label}<div class="stepper">
      <button data-step="${key}" data-d="-${step}">−</button>
      <input type="number" inputmode="numeric" data-k="${key}" value="${cm(s[key])}" min="${min}" max="${max}">
      <button data-step="${key}" data-d="${step}">+</button></div></label>`;
  }
  function drawPanel() {
    const s = ct.shapes[sel];
    const usedParts = PART_KEYS.filter(k => ct.shapes.some(x => x.p === k));
    panel.innerHTML = `
      <div class="row" style="gap:6px">
        ${Object.entries(KINDS).map(([k, l]) => `<button class="btn" data-add="${k}">＋ ${l}</button>`).join('')}
      </div>
      <div class="section"><h3>Formes</h3><div class="row scroll">
        ${ct.shapes.map((x, i) => `<button class="chip ${i === sel ? 'on' : ''}" data-sel="${i}">${KINDS[x.k]} ${i + 1}</button>`).join('')}
      </div></div>
      ${s ? `
      <div class="section"><h3>${KINDS[s.k]} ${sel + 1}</h3>
        <div class="actions" style="grid-template-columns:repeat(4,1fr)">
          <button class="act" data-a="dup"><b>⧉</b>Dupliquer</button>
          <button class="act" data-a="mirror"><b>⇋</b>Symétrie</button>
          <button class="act" data-a="rot"><b>↻</b>90°</button>
          <button class="act danger" data-a="del"><b>🗑</b>Supprimer</button>
        </div>
        <div class="row" style="margin:6px 0">${Object.entries(KINDS).map(([k, l]) => `<button class="chip ${s.k === k ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
        <h3 style="margin-top:10px">Taille (cm)</h3>
        <div class="dims">${numField('Largeur', 'w', 1, 500)}${numField('Profondeur', 'd', 1, 500)}${numField('Hauteur', 'h', 1, 300)}</div>
        <h3 style="margin-top:10px">Position (cm)</h3>
        <div class="dims">${numField('Gauche/droite', 'x', -300, 300)}${numField('Hauteur du sol', 'y', 0, 300)}${numField('Avant/arrière', 'z', -300, 300)}</div>
        ${s.k === 'box' ? `<div class="slider" style="margin-top:8px"><span>Angles vifs</span><input type="range" min="0" max="10" value="${Math.round((s.r || 0) * 100)}" data-round><span>Arrondis</span></div>` : ''}
        <h3 style="margin-top:10px">Couleur de cette forme</h3>
        <div class="row">${PART_KEYS.map(k => `<button class="chip ${s.p === k ? 'on' : ''}" data-part="${k}"><span class="dot" style="background:${ct.parts[k].color}"></span>${esc(ct.parts[k].label)}</button>`).join('')}</div>
      </div>` : ''}
      <div class="section"><h3>Réglage des couleurs</h3>
        <div class="row scroll">${usedParts.map(k => `<button class="chip ${k === (panel.dataset.edit || 'main') ? 'on' : ''}" data-edit="${k}">${esc(ct.parts[k].label)}</button>`).join('')}</div>
        <div class="ws-mat"></div>
      </div>
      <div class="section"><h3>Comment il se place</h3><div class="row">
        <button class="chip ${ct.mount !== 'wall' && ct.mount !== 'surface' ? 'on' : ''}" data-mount="floor">Au sol</button>
        <button class="chip ${ct.mount === 'surface' ? 'on' : ''}" data-mount="surface">Posé sur un meuble</button>
        <button class="chip ${ct.mount === 'wall' ? 'on' : ''}" data-mount="wall">Accroché au mur</button>
      </div></div>
      ${existing ? '<button class="btn block" data-a="remove" style="color:#a23b2a">Supprimer ce meuble de mes créations</button>' : ''}
      <p class="hint">L'avant du meuble est tourné vers toi (vers l'avant de la grille). Les tailles pourront encore être ajustées une fois le meuble posé dans l'appart.</p>`;

    // éditeur de matière
    let editKey = panel.dataset.edit || 'main';
    if (!usedParts.includes(editKey)) editKey = usedParts[0] || 'main';
    const matWrap = panel.querySelector('.ws-mat');
    matWrap.appendChild(api.materialEditor(ct.parts[editKey], MATERIALS, () => rebuild(), () => drawPanelKeepScroll()));

    panel.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      const base = ct.shapes[sel];
      const n = { k: b.dataset.add, p: base?.p || 'main', w: 0.3, d: 0.3, h: 0.3, x: 0, y: base ? +(base.y + base.h).toFixed(2) : 0, z: 0, ry: 0, r: 0 };
      ct.shapes.push(n); sel = ct.shapes.length - 1; rebuild(); drawPanel();
    });
    panel.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { sel = +b.dataset.sel; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { s.k = b.dataset.kind; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { s.p = b.dataset.part; panel.dataset.edit = s.p; rebuild(); drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { panel.dataset.edit = b.dataset.edit; drawPanelKeepScroll(); });
    panel.querySelectorAll('[data-mount]').forEach(b => b.onclick = () => { ct.mount = b.dataset.mount; drawPanelKeepScroll(); });
    panel.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k;
      let v = (+inp.value || 0) / 100;
      if ('wdh'.includes(k)) v = Math.max(0.01, v);
      if (k === 'y') v = Math.max(0, v);
      s[k] = v; rebuild();
    });
    panel.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
      const k = b.dataset.step;
      let v = s[k] + (+b.dataset.d) / 100;
      if ('wdh'.includes(k)) v = Math.max(0.01, v);
      if (k === 'y') v = Math.max(0, v);
      s[k] = +v.toFixed(3);
      panel.querySelector(`input[data-k=${k}]`).value = cm(s[k]);
      rebuild();
    });
    const rr = panel.querySelector('[data-round]');
    if (rr) rr.oninput = () => { s.r = rr.value / 100; rebuild(); };
    panel.querySelectorAll('[data-a]').forEach(b => b.onclick = () => action(b.dataset.a));
  }
  function drawPanelKeepScroll() { const st = panel.scrollTop; drawPanel(); panel.scrollTop = st; }
  function action(a) {
    const s = ct.shapes[sel];
    if (a === 'dup' && s) { ct.shapes.push({ ...s, x: +(s.x + 0.1).toFixed(3) }); sel = ct.shapes.length - 1; }
    else if (a === 'mirror' && s) { ct.shapes.push({ ...s, x: -s.x, ry: -(s.ry || 0) }); sel = ct.shapes.length - 1; }
    else if (a === 'rot' && s) s.ry = ((s.ry || 0) + 90) % 360;
    else if (a === 'del' && s) { if (ct.shapes.length === 1) return; ct.shapes.splice(sel, 1); sel = Math.max(0, sel - 1); }
    else if (a === 'close') { if (confirm('Quitter l\'atelier sans enregistrer ?')) close(); return; }
    else if (a === 'remove') { if (api.remove(ct.id) !== false) close(); return; }
    else if (a === 'save') { save(); return; }
    rebuild(); drawPanelKeepScroll();
  }
  function save() {
    ct.label = root.querySelector('.ws-name').value.trim() || 'Mon meuble';
    // recentrer : centre en x/z, bas à y = 0, et calcul des dimensions
    group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    group.children.forEach(m => box.expandByObject(m));
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    for (const s of ct.shapes) { s.x = +(s.x - c.x).toFixed(3); s.z = +(s.z - c.z).toFixed(3); s.y = +(s.y - box.min.y).toFixed(3); }
    ct.dims = [+size.x.toFixed(3), +size.z.toFixed(3), +size.y.toFixed(3)];
    const used = new Set(ct.shapes.map(s => s.p));
    for (const k of PART_KEYS) if (!used.has(k)) delete ct.parts[k];
    api.save(ct);
    close();
  }
  function close() {
    alive = false; ro.disconnect();
    controls.dispose(); renderer.dispose(); renderer.forceContextLoss();
    root.remove(); ui = null;
  }

  root.querySelectorAll('.ws-top [data-a]').forEach(b => b.onclick = () => action(b.dataset.a));
  rebuild(); resize(); drawPanel();
  ui = { close };
}
