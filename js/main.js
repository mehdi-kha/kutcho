import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as projects from './projects.js';
import { CATALOG, CATEGORIES, FIXED, buildFurniture, catalogSections, registerCustom, unregisterCustom } from './catalog.js';
import { MATERIALS, FLOOR_MATERIALS, WALL_MATERIALS, PALETTE, makeMaterial, colorName, glossName, texturePreview } from './materials.js';
import { buildApartment, DEFAULT_WALL, polygonArea, planBounds, openingKey } from './apartment.js';
import { openWorkshop } from './workshop.js';
import { openPlanEditor, isEditable } from './plan-editor.js';
import { createSync } from './sync.js';
import * as cloud from './cloud.js';

const { PLAN } = projects; // le plan du projet ouvert
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const DEG = Math.PI / 180;
const isTouch = matchMedia('(pointer: coarse)').matches;

// =============================================================================
//  DONNÉES : versions (sauvegardées dans le téléphone) + meubles perso
// =============================================================================
const KEY = projects.storeKey; // chaque projet a sa clé ; « sajun-home:v1 » pour le premier
let store;

function defaultFloors() {
  const f = {};
  for (const r of PLAN.rooms) f[r.id] = { gloss: 0.3, ...r.floor };
  return f;
}
function newItem(type, o = {}) {
  const def = CATALOG[type];
  const [w, d, h] = def.dims;
  const parts = {};
  for (const [k, p] of Object.entries(def.parts)) parts[k] = { mat: p.mat, color: p.color, gloss: p.gloss ?? 0.3 };
  const it = { id: uid(), type, x: 0, z: 0, y: def.y ?? (def.mount === 'ceiling' ? PLAN.wallHeight - h : 0), rot: 0, w, d, h, parts };
  if (o.parts) for (const [k, p] of Object.entries(o.parts)) it.parts[k] = { ...it.parts[k], ...p };
  const { parts: _p, ...rest } = o;
  return Object.assign(it, rest);
}
function newVersion(name, withFurniture = true) {
  return {
    id: uid(), name, created: Date.now(), updated: Date.now(),
    items: withFurniture ? PLAN.furniture.filter(f => CATALOG[f.type]).map(f => newItem(f.type, f)) : [],
    walls: {}, floors: defaultFloors(), doors: {},
  };
}
// Format des données enregistrées. Chaque nouvelle version de l'app doit savoir
// relire les anciens formats : on ne supprime jamais de données inconnues, et on
// garde une copie de secours avant toute conversion.
const SCHEMA = 2;
const BACKUP_KEY = projects.backupKey();
function migrate(st) {
  const from = st.schema || 1;
  if (from < SCHEMA) {
    try { localStorage.setItem(`${BACKUP_KEY}-schema${from}`, JSON.stringify(st)); } catch {}
  }
  // schéma 1 → 2 : champs ajoutés au fil du temps (portes, sols, murs, créations)
  st.customTypes ||= [];
  st.versions = st.versions.map(v => migrateVersion(v, from));
  st.schema = SCHEMA;
  return st;
}
// Une version seule (aussi utilisée pour celles qui arrivent de la base en ligne)
function migrateVersion(v, from = 1) {
  v.items ||= []; v.walls ||= {}; v.floors ||= defaultFloors(); v.doors ||= {};
  v.created ||= Date.now(); v.updated ||= v.created; v.name ||= 'Version';
  for (const it of v.items) { it.parts ||= {}; it.rot ||= 0; }
  return v;
}
function loadStore() {
  const raw = localStorage.getItem(KEY);
  try { store = JSON.parse(raw); } catch { store = null; }
  if (raw && (!store || !Array.isArray(store.versions))) {
    // données illisibles : on les met de côté au lieu de les écraser
    try { localStorage.setItem(`sajun-home:illisible-${Date.now()}`, raw); } catch {}
    store = null;
  }
  if (raw && store) { try { localStorage.setItem(BACKUP_KEY, raw); } catch {} } // copie de la session précédente
  if (!store || !store.versions.length) {
    store = { versions: [newVersion(PLAN.furniture.length ? 'Appart actuel' : 'Version 1')], customTypes: [] };
    store.currentId = store.versions[0].id;
  }
  migrate(store);
  store.customTypes.forEach(registerCustom);
  if (!store.versions.find(v => v.id === store.currentId)) store.currentId = store.versions[0].id;
}
let saveTimer = null;
function writeStore() {
  saveTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(store)); }
  catch (e) { toast('⚠️ Sauvegarde impossible (mémoire pleine ?)'); }
  sync.localChange(); projectSync.localChange();
}
function saveStore() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeStore, 150);
}
// Sur iPhone, Safari peut geler ou fermer l'onglet dès qu'on change d'app : on écrit tout de suite.
function flushSave() { if (saveTimer !== null) { clearTimeout(saveTimer); writeStore(); } }
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flushSave(); sync.flush(); } });
const cur = () => store.versions.find(v => v.id === store.currentId);
const itemById = id => cur().items.find(i => i.id === id);

// --- Annuler ---
let undoStack = [], lastSnap = null;
function resetHistory() { undoStack = []; lastSnap = JSON.stringify(cur()); updateUndo(); }
function commit() {
  const v = cur(); v.updated = Date.now();
  const snap = JSON.stringify({ ...v, updated: 0 });
  if (snap === lastSnap) return;
  if (lastSnap) undoStack.push(lastSnap);
  if (undoStack.length > 80) undoStack.shift();
  lastSnap = snap;
  saveStore(); updateUndo();
}
function undo() {
  if (!undoStack.length) return;
  const prev = undoStack.pop(); lastSnap = prev;
  const v = JSON.parse(prev); v.updated = Date.now();
  store.versions[store.versions.findIndex(x => x.id === v.id)] = v;
  saveStore(); rebuildScene(); updateUndo();
  if (sheetState.mode === 'item' && !itemById(selectedId)) closeSheet(); else refreshSheet();
  toast('Annulé');
}
function updateUndo() { $('#btn-undo').disabled = !undoStack.length; }

// =============================================================================
//  3D : rendu, caméra, lumière
// =============================================================================
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// Résolution : au plus 2× (les iPhone sont en 3×, invisible à l'œil mais 2× plus lourd),
// et on la baisse automatiquement si les images sont trop lentes (voir la boucle de rendu).
let pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
// iOS peut retirer le contexte WebGL (app en arrière-plan, mémoire) : on sauvegarde puis on recharge.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); flushSave(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7df');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const bounds = planBounds(PLAN);
const center = bounds.getCenter(new THREE.Vector2());
const size = bounds.getSize(new THREE.Vector2());

scene.add(new THREE.HemisphereLight('#fffaf0', '#cfc6b8', 0.9));
const sun = new THREE.DirectionalLight('#fff3e0', 1.7);
sun.position.set(center.x - 3, 12, center.y - 6);
sun.target.position.set(center.x, 0, center.y);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(isTouch ? 1024 : 2048);
const sr = Math.max(size.x, size.y) * 0.75 + 1;
Object.assign(sun.shadow.camera, { left: -sr, right: sr, top: sr, bottom: -sr, near: 1, far: 40 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.maxDistance = 40;

const apt = buildApartment(PLAN);
scene.add(apt.group);
const itemsGroup = new THREE.Group();
scene.add(itemsGroup);
const grid = new THREE.GridHelper(Math.ceil(Math.max(size.x, size.y)) + 4, Math.ceil(Math.max(size.x, size.y)) + 4, '#b9b0a3', '#d2cabe');
grid.position.set(Math.round(center.x), 0.006, Math.round(center.y));
grid.material.transparent = true; grid.material.opacity = 0.5; grid.material.depthWrite = false;
grid.visible = false;
scene.add(grid);

let dirty = true;
const markDirty = () => { dirty = true; };
controls.addEventListener('change', markDirty);

let viewFresh = false; // la vue n'a pas encore été bougée à la main depuis le dernier cadrage
controls.addEventListener('start', () => { viewFresh = false; });
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const oldAspect = camera.aspect;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  dirty = true;
  // téléphone tourné : on recadre si la vue n'a pas été touchée
  if (viewFresh && view !== 'eye' && (oldAspect < 1) !== (camera.aspect < 1)) setView(view);
}
addEventListener('resize', resize);
new ResizeObserver(resize).observe(canvas);
visualViewport?.addEventListener('resize', resize);

// --- Vues ---
let view = '3d';
let wallMode = localStorage.getItem('sajun-home:walls') || 'auto';

function roomBox(room) {
  const b = new THREE.Box2();
  for (const [x, z] of room.polygon) b.expandByPoint(new THREE.Vector2(x, z));
  return b;
}
function roomAt(x, z) {
  return PLAN.rooms.find(r => {
    let inside = false; const p = r.polygon;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    }
    return inside;
  });
}

function setView(mode, room = null) {
  view = mode;
  document.querySelectorAll('.views button').forEach(b => b.classList.toggle('on', b.dataset.view === mode));
  const b = room ? roomBox(room) : bounds;
  const c = b.getCenter(new THREE.Vector2()), s = b.getSize(new THREE.Vector2());
  // téléphone en portrait + appart plus large que profond : on le présente « debout »
  const turn = camera.aspect < 0.9 && s.x > s.y * 1.15;
  const sw = turn ? s.y : s.x, sd = turn ? s.x : s.y; // largeur / profondeur à l'écran
  camera.fov = mode === 'eye' ? 68 : 50; camera.updateProjectionMatrix();
  const tanH = Math.tan(camera.fov * DEG / 2);
  controls.minPolarAngle = 0;
  grid.visible = mode === 'plan';
  if (mode === 'plan') {
    controls.enableRotate = false;
    controls.touches.ONE = THREE.TOUCH.PAN;
    controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
    controls.screenSpacePanning = true;
    controls.maxPolarAngle = 0;
    controls.minDistance = 1;
    const dist = Math.max(sw / camera.aspect, sd) / (2 * tanH) * 1.12 + 0.5;
    controls.target.set(c.x, 0, c.y);
    camera.position.set(c.x + (turn ? 0.001 : 0), dist, c.y + (turn ? 0 : 0.001));
  } else {
    controls.enableRotate = true;
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    controls.screenSpacePanning = false;
    if (mode === '3d') {
      controls.maxPolarAngle = 1.4; controls.minDistance = 1;
      const dist = Math.max(sw / Math.min(camera.aspect, 1.6), sd) / (2 * tanH) * (turn ? 1.16 : 1.02) + (turn ? 1.8 : 2);
      controls.target.set(c.x, 0, c.y);
      camera.position.set(c.x, 0, c.y).add((turn ? new THREE.Vector3(0.9, 1, -0.12) : new THREE.Vector3(0.12, 1, 0.9)).normalize().multiplyScalar(dist));
    } else {
      controls.maxPolarAngle = Math.PI * 0.62; controls.minDistance = 0.2;
      const r = room || roomAt(controls.target.x, controls.target.z) || PLAN.rooms[0];
      const rb = roomBox(r), rc = rb.getCenter(new THREE.Vector2());
      // on cherche un point de vue libre (coins et milieux des côtés) d'où l'on voit le plus de la pièce
      const boxes = [...itemObjs.values()].map(o => new THREE.Box3().setFromObject(o).expandByScalar(0.25));
      const free = (x, z) => roomAt(x, z) === r && !boxes.some(b => b.containsPoint(new THREE.Vector3(x, 1.5, z)));
      let best = null;
      for (const fx of [0, 0.5, 1]) for (const fz of [0, 0.5, 1]) {
        if (fx === 0.5 && fz === 0.5) continue;
        for (const ins of [0.45, 0.8, 1.2]) {
          const x0 = THREE.MathUtils.lerp(rb.min.x, rb.max.x, fx), z0 = THREE.MathUtils.lerp(rb.min.y, rb.max.y, fz);
          const x = x0 + Math.sign(rc.x - x0) * ins, z = z0 + Math.sign(rc.y - z0) * ins;
          if (!free(x, z)) continue;
          const score = Math.hypot(x - rc.x, z - rc.y) + (fx !== 0.5 && fz !== 0.5 ? 0.8 : 0) - ins * 0.3;
          if (!best || score > best.score) best = { x, z, score };
          break;
        }
      }
      const [px, pz] = best ? [best.x, best.z] : [rc.x, rc.y + 0.5];
      camera.position.set(px, 1.55, pz);
      const tx = rc.x + (rc.x - px) * 0.2, tz = rc.y + (rc.y - pz) * 0.2;
      controls.target.set(tx, 1.15, tz);
    }
  }
  controls.update();
  viewFresh = mode !== 'eye';
  dirty = true;
}

// --- Murs qui s'effacent devant la caméra ---
function segInter(p1, p2, p3, p4) {
  const d = (p2.x - p1.x) * (p4.z - p3.z) - (p2.z - p1.z) * (p4.x - p3.x);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((p3.x - p1.x) * (p4.z - p3.z) - (p3.z - p1.z) * (p4.x - p3.x)) / d;
  const u = ((p3.x - p1.x) * (p2.z - p1.z) - (p3.z - p1.z) * (p2.x - p1.x)) / d;
  return t > 0 && t < 1 && u > 0 && u < 1;
}
function updateWalls() {
  const cam = camera.position, t = controls.target;
  const dx = t.x - cam.x, dz = t.z - cam.z, len = Math.hypot(dx, dz) || 1;
  const px = -dz / len, pz = dx / len;
  for (const w of apt.walls) {
    if (w.data.railing) continue;
    let sy = 1;
    if (view !== 'plan') {
      if (wallMode === 'low') sy = 0.36;
      else if (wallMode === 'auto') {
        const a = { x: w.data.a[0], z: w.data.a[1] }, b = { x: w.data.b[0], z: w.data.b[1] };
        if (view === 'eye') {
          if (segInter({ x: cam.x, z: cam.z }, { x: t.x, z: t.z }, a, b)) sy = 0.04;
        } else {
          // « maison de poupée » : on efface les murs de la moitié avant qui font face à la caméra
          const vx = -dx / len, vz = -dz / len; // direction cible → caméra
          const mx = (a.x + b.x) / 2 - t.x, mz = (a.z + b.z) / 2 - t.z;
          const front = mx * vx + mz * vz;
          const facing = Math.abs(w.data.n[0] * vx + w.data.n[1] * vz);
          if (front > 0.4 && facing > 0.45) sy = 0.04;
          else if (segInter({ x: cam.x, z: cam.z }, { x: t.x, z: t.z }, a, b)) sy = 0.04;
        }
      }
    }
    if (w.group.scale.y !== sy) {
      w.group.scale.y = sy;
      w.group.children.forEach(m => { if (m.userData.kind === 'opening') m.visible = sy === 1; });
    }
    w.low = sy < 0.2;
  }
}

// =============================================================================
//  MEUBLES dans la scène
// =============================================================================
const itemObjs = new Map();
const fixedCache = {};
function fixedMat(part) {
  if (!fixedCache[part]) {
    const f = FIXED[part];
    fixedCache[part] = f.emissive ? new THREE.MeshStandardMaterial({ color: f.emissive, emissive: f.emissive, emissiveIntensity: 1.2 }) : makeMaterial(f);
  }
  return fixedCache[part];
}
function partSpec(item, part) {
  const def = CATALOG[item.type];
  const own = { ...(def.parts[part] || {}), ...(item.parts?.[part] || {}) };
  if (!followsBase(item, part)) return own;
  const { mat, color, gloss } = partSpec(item, basePart(def)); // la partie reprend la couleur de base
  return { ...own, mat, color, gloss };
}
// Couleurs d'un meuble : une « couleur de base » (la partie principale) et, pour chaque
// autre partie, soit sa couleur à elle, soit { base: true } = « comme la couleur de base ».
// La couleur propre reste enregistrée à côté de base: true, pour pouvoir y revenir.
const basePart = def => 'main' in def.parts ? 'main' : Object.keys(def.parts)[0];
const followsBase = (item, part) => !!item.parts?.[part]?.base && part !== basePart(CATALOG[item.type]);
// Applique la couleur d'une partie, et celle des parties qui suivent la couleur de base.
function applyPart(item, part) {
  setPartMaterial(item, part);
  if (part === basePart(CATALOG[item.type])) for (const p of Object.keys(item.parts)) if (followsBase(item, p)) setPartMaterial(item, p);
}
// Zones à colorier : sans poignées, on cache la zone « Poignées » et on raccourcit « Pieds & poignées ».
function itemParts(item) {
  const all = Object.keys(CATALOG[item.type].parts);
  if (!item.noHandles) return all;
  const used = new Set();
  itemObjs.get(item.id)?.traverse(o => { if (o.isMesh) used.add(o.userData.part); });
  return all.filter(p => used.has(p));
}
function partLabel(item, part) {
  const l = CATALOG[item.type].parts[part].label;
  if (!item.noHandles) return l;
  const s = l.replace(/\s*&\s*poignées?$/i, '').replace(/^poignées?\s*&\s*/i, '');
  return s[0].toUpperCase() + s.slice(1);
}
function disposeObj(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
  });
  for (const m of Object.values(obj.userData.mats || {})) m.dispose();
}
function createItemObj(item) {
  if (!CATALOG[item.type]) { console.warn('type inconnu', item.type); return; }
  const def = CATALOG[item.type];
  const mats = {};
  const getMat = part => {
    if (!(part in def.parts) && FIXED[part]) return fixedMat(part);
    return mats[part] ||= makeMaterial(partSpec(item, part));
  };
  const obj = new THREE.Group();
  const built = buildFurniture(item.type, item.w, item.d, item.h, getMat, { handles: !item.noHandles });
  obj.add(built);
  obj.userData = { itemId: item.id, mats, hasHandles: !!built.userData.hasHandles };
  if (item.photo && def.photo) applyPhoto(obj, item, def.photo, mats);
  placeObj(obj, item);
  itemsGroup.add(obj);
  itemObjs.set(item.id, obj);
  return obj;
}
function placeObj(obj, item) {
  obj.position.set(item.x, item.y || 0, item.z);
  obj.rotation.y = (item.rot || 0) * DEG;
  dirty = true;
}
// --- Photos perso dans les cadres ---
const photoTex = new Map();
function getPhotoTexture(url, onReady) {
  let t = photoTex.get(url);
  if (!t) {
    t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace;
    const img = new Image();
    img.onload = () => { t.image = img; t.needsUpdate = true; t.userData.ready = true; t.userData.cbs?.forEach(f => f()); t.userData.cbs = []; };
    img.src = url; photoTex.set(url, t);
  }
  if (!t.userData.ready) (t.userData.cbs ||= []).push(onReady); else onReady();
  return t;
}
function applyPhoto(obj, item, part, mats) {
  getPhotoTexture(item.photo, () => {
    const base = getPhotoTexture(item.photo, () => {});
    obj.traverse(o => {
      if (!o.isMesh || o.userData.part !== part) return;
      const g = o.geometry; g.computeBoundingBox();
      const bb = g.boundingBox, sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y;
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
      uv.needsUpdate = true;
      const t = base.clone(); t.needsUpdate = true;
      const ia = base.image.width / base.image.height, pa = sx / sy;
      if (ia > pa) { t.repeat.set(pa / ia, 1); t.offset.set((1 - pa / ia) / 2, 0); } else { t.repeat.set(1, ia / pa); t.offset.set(0, (1 - ia / pa) / 2); }
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
      mats['__photo' + o.id] = m; o.material = m;
    });
    dirty = true;
  });
}
function pickPhoto(item) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 640, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      item.photo = c.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(url);
      rebuildItem(item); commit(); refreshSheet(); toast('Photo ajoutée 🖼️');
    };
    img.onerror = () => toast('Impossible de lire cette image');
    img.src = url;
  };
  inp.click();
}
function rebuildItem(item) {
  const old = itemObjs.get(item.id);
  if (old) { itemsGroup.remove(old); disposeObj(old); }
  createItemObj(item);
  if (selectedId === item.id) showOutline();
}
function setPartMaterial(item, part) {
  const obj = itemObjs.get(item.id); if (!obj) return;
  const m = makeMaterial(partSpec(item, part));
  const old = obj.userData.mats[part];
  obj.traverse(o => { if (o.isMesh && o.userData.part === part) o.material = m; });
  obj.userData.mats[part] = m;
  if (old) old.dispose();
  dirty = true;
}
function applySurfaces() {
  const v = cur();
  for (const w of apt.walls) {
    if (w.data.railing) continue;
    for (const [side, idx] of [['a', 4], ['b', 5]]) {
      const spec = v.walls[w.keys[side]] || v.walls['*'] || DEFAULT_WALL;
      const old = w.arr[idx];
      w.arr[idx] = makeMaterial(spec, 'wall');
      old.dispose();
    }
  }
  for (const f of apt.floors) {
    const spec = v.floors[f.userData.roomId] || defaultFloors()[f.userData.roomId];
    f.material.dispose();
    f.material = makeMaterial(spec, 'floor');
  }
  applyDoors();
  dirty = true;
}
function applyDoors() {
  const closed = cur().doors || {};
  for (const d of apt.doors) d.target = closed[d.key] ? 0 : d.openAngle;
  dirty = true;
}
function toggleDoor(key) {
  const v = cur(); v.doors ||= {};
  if (v.doors[key]) delete v.doors[key]; else v.doors[key] = true;
  applyDoors(); commit();
  toast(v.doors[key] ? 'Porte fermée' : 'Porte ouverte', 1200);
}
function setAllDoors(closed) {
  const v = cur(); v.doors = {};
  if (closed) for (const d of apt.doors) v.doors[d.key] = true;
  applyDoors(); commit();
}
function rebuildScene() {
  for (const obj of itemObjs.values()) { itemsGroup.remove(obj); disposeObj(obj); }
  itemObjs.clear();
  cur().items.forEach(createItemObj);
  applySurfaces();
  if (selectedId && !itemById(selectedId)) selectedId = null;
  showOutline();
  $('#version-name').textContent = cur().name;
}

// --- Sélection ---
let selectedId = null, outline = null;
const outlineMat = new THREE.LineBasicMaterial({ color: '#e0662f', depthTest: false, transparent: true });
function showOutline() {
  if (outline) { outline.parent?.remove(outline); outline.geometry.dispose(); outline = null; }
  handles = [];
  const item = selectedId && itemById(selectedId), obj = item && itemObjs.get(item.id);
  if (!obj) { dirty = true; return; }
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj.children[0]);
  const inv = obj.matrixWorld.clone().invert();
  box.applyMatrix4(inv);
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x + 0.04, s.y + 0.02, s.z + 0.04)), outlineMat);
  outline.position.copy(c);
  outline.renderOrder = 10;
  outline.raycast = () => {};
  obj.add(outline);
  // poignées pour étirer le meuble (milieux des bords du dessus + hauteur)
  const top = c.y + s.y / 2;
  for (const [axis, sign, pos] of [
    ['x', 1, new THREE.Vector3(c.x + s.x / 2, top, c.z)], ['x', -1, new THREE.Vector3(c.x - s.x / 2, top, c.z)],
    ['z', 1, new THREE.Vector3(c.x, top, c.z + s.z / 2)], ['z', -1, new THREE.Vector3(c.x, top, c.z - s.z / 2)],
    ['y', 1, new THREE.Vector3(c.x, top, c.z)],
  ]) {
    const hg = makeHandle(axis, sign, pos);
    outline.add(hg); hg.position.sub(c);
    hg.userData.base = hg.position.clone();
    handles.push(hg);
  }
  updateHandleScale();
  dirty = true;
}

// --- Poignées de redimensionnement ---
let handles = [];
const handleGeo = new THREE.SphereGeometry(1, 16, 12);
const handleMat = new THREE.MeshBasicMaterial({ color: '#e0662f', depthTest: false, transparent: true });
const handleMatY = new THREE.MeshBasicMaterial({ color: '#2e5d6b', depthTest: false, transparent: true });
const handleRingMat = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true });
const handleHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false });
function makeHandle(axis, sign, pos) {
  const g = new THREE.Group();
  g.position.copy(pos);
  const ring = new THREE.Mesh(handleGeo, handleRingMat); ring.scale.setScalar(1.4); ring.renderOrder = 11;
  const dot = new THREE.Mesh(handleGeo, axis === 'y' ? handleMatY : handleMat); dot.renderOrder = 12;
  const hit = new THREE.Mesh(handleGeo, handleHitMat); hit.scale.setScalar(2);
  for (const m of [ring, dot, hit]) m.userData.handle = { axis, sign };
  g.add(ring, dot, hit);
  g.userData.axis = axis; g.userData.sign = sign;
  return g;
}
function updateHandleScale() {
  handles = handles.filter(h => h.parent);
  const px = 2 * Math.tan(camera.fov * DEG / 2) / canvas.clientHeight;
  const wp = new THREE.Vector3();
  for (const h of handles) {
    h.getWorldPosition(wp);
    const sc = camera.position.distanceTo(wp) * px * 9;
    h.scale.setScalar(sc);
    // on décale la pastille vers l'extérieur du meuble pour laisser le centre libre pour le glisser
    const b = h.userData.base;
    if (h.userData.axis === 'x') h.position.set(b.x + h.userData.sign * sc * 1.6, b.y, b.z);
    else if (h.userData.axis === 'z') h.position.set(b.x, b.y, b.z + h.userData.sign * sc * 1.6);
    else h.position.set(b.x, b.y + sc * 2.2, b.z);
    h.visible = tool === 'scale' && !(h.userData.axis === 'y' && view === 'plan');
  }
}
function pickHandle(e) {
  if (!handles.length) return null;
  setRay(e);
  const meshes = handles.filter(h => h.visible).flatMap(h => h.children);
  const hit = raycaster.intersectObjects(meshes, false)[0];
  return hit ? { ...hit.object.userData.handle, point: hit.point } : null;
}
function select(id) {
  selectedId = id;
  showOutline();
  if (id) openItemSheet(); else if (sheetState.mode === 'item') closeSheet();
}

// --- Placement : murs, surfaces ---
function snapToWall(x, z, depth) {
  let best = null;
  for (const w of apt.walls) {
    const { a, u, n, L, T, railing } = w.data;
    if (railing) continue;
    const rx = x - a[0], rz = z - a[1];
    const t = Math.max(0, Math.min(L, rx * u[0] + rz * u[1]));
    const qx = a[0] + u[0] * t, qz = a[1] + u[1] * t;
    const dist = Math.hypot(x - qx, z - qz);
    if (dist < 0.8 && (!best || dist < best.dist)) {
      const side = Math.sign(rx * n[0] + rz * n[1]) || 1;
      const nx = n[0] * side, nz = n[1] * side, off = T / 2 + depth / 2 + 0.004;
      best = { dist, x: qx + nx * off, z: qz + nz * off, rot: Math.round(Math.atan2(nx, nz) / DEG), wall: w, t, nx, nz, off };
    }
  }
  return best;
}
// Rideaux et stores : se centrent sur la fenêtre la plus proche et prennent sa taille
function fitToWindow(item, def, s) {
  const pw = PLAN.walls[s.wall.index];
  let best = null;
  (pw?.openings || []).forEach((o, oi) => {
    if (o.type !== 'window') return;
    const d = Math.abs(o.at - s.t);
    if (d < o.width / 2 + 0.6 && (!best || d < best.d)) best = { d, o, key: openingKey(o, s.wall.index, oi) };
  });
  if (!best) { delete item.win; return; }
  const { o } = best, { a, u } = s.wall.data;
  item.x = +(a[0] + u[0] * o.at + s.nx * s.off).toFixed(3);
  item.z = +(a[1] + u[1] * o.at + s.nz * s.off).toFixed(3);
  if (item.win !== best.key) { // nouvelle fenêtre : adapter la taille
    item.win = best.key;
    const sill = o.sill ?? 0, top = sill + (o.height ?? 1.35);
    if (def.window === 'blind') { item.w = +(o.width + 0.04).toFixed(2); item.h = +(top - sill + 0.08).toFixed(2); item.y = +(sill - 0.02).toFixed(2); }
    else { item.w = +(o.width + 0.5).toFixed(2); item.h = +Math.min(PLAN.wallHeight - 0.04, top + 0.3).toFixed(2); item.y = 0; }
    rebuildItem(item);
  }
}
const downRay = new THREE.Raycaster();
function surfaceHeight(item) {
  downRay.set(new THREE.Vector3(item.x, 10, item.z), new THREE.Vector3(0, -1, 0));
  const self = itemObjs.get(item.id);
  const targets = [...itemObjs.values()].filter(o => o !== self);
  for (const h of downRay.intersectObjects(targets, true)) {
    if (!h.face) continue;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    if (n.y > 0.5) return Math.max(0, h.point.y);
  }
  return 0;
}
// --- Aimantation (murs, autres meubles, grille de 5 cm) ---
let snapOn = localStorage.getItem('sajun-home:snap') !== '0';
const SNAP = 0.1;       // attraction entre meubles, en mètres
const WALL_SNAP = 0.22; // attraction des murs : plus forte, et prioritaire sur les meubles
function footprint(it) {
  const r = (((Math.round(it.rot || 0) % 360) + 360) % 360);
  if (r % 90 !== 0) return null; // meuble en biais : pas d'alignement sur les bords
  const swap = r % 180 !== 0;
  return { hx: (swap ? it.d : it.w) / 2, hz: (swap ? it.w : it.d) / 2 };
}
const other = axis => axis === 'x' ? 'z' : 'x';
// Faces de murs perpendiculaires à l'axe et vraiment en face du meuble : { lo, hi } = les deux faces
function wallFaces(axis, lo, hi) {
  const ia = axis === 'x' ? 0 : 1, io = 1 - ia, out = [];
  const need = Math.min(0.12, (hi - lo) / 3); // ignore un mur qui touche seulement un coin du meuble
  for (const w of apt.walls) {
    const { a, b, T, railing } = w.data;
    if (railing || Math.abs(a[ia] - b[ia]) > 0.01) continue;
    const mn = Math.min(a[io], b[io]) - T / 2, mx = Math.max(a[io], b[io]) + T / 2;
    if (Math.min(mx, hi) - Math.max(mn, lo) < need) continue;
    out.push({ lo: a[ia] - T / 2, hi: a[ia] + T / 2 });
  }
  return out;
}
// Déplacement qui colle le meuble (centre c, demi-taille ha) au mur le plus proche, ou null.
// Le meuble reste du côté du mur où se trouve son centre : il ne s'enfonce pas dedans.
function wallPull(axis, item, f) {
  const o = other(axis), c = item[axis], ha = f['h' + axis], ho = f['h' + o];
  let best = null;
  for (const w of wallFaces(axis, item[o] - ho, item[o] + ho)) {
    const before = c < (w.lo + w.hi) / 2;
    const d = before ? w.lo - (c + ha) : w.hi - (c - ha);
    const inside = before ? -d : d; // > 0 : le meuble déborde dans le mur
    if (inside > Math.min(ha + 0.06, 0.4) || inside < -WALL_SNAP) continue;
    if (best === null || Math.abs(d) < Math.abs(best)) best = d;
  }
  return best;
}
// Bords et centres des meubles voisins le long d'un axe
function neighbourTargets(axis, self, lo, hi) {
  const edges = [], centers = [], o = other(axis);
  for (const it of cur().items) {
    if (it.id === self.id || it.h < 0.03) continue; // les tapis n'attirent pas
    const f = footprint(it); if (!f) continue;
    if (it[o] + f['h' + o] < lo - 0.8 || it[o] - f['h' + o] > hi + 0.8) continue;
    edges.push(it[axis] - f['h' + axis], it[axis] + f['h' + axis]);
    centers.push(it[axis]);
  }
  return { edges, centers };
}
function neighbourPull(axis, item, f) {
  const o = other(axis), c = item[axis], ha = f['h' + axis], ho = f['h' + o];
  const { edges, centers } = neighbourTargets(axis, item, item[o] - ho, item[o] + ho);
  let best = null;
  const consider = d => { if (Math.abs(d) < SNAP && (best === null || Math.abs(d) < Math.abs(best))) best = d; };
  for (const t of edges) { consider(t - (c - ha)); consider(t - (c + ha)); }
  for (const t of centers) consider(t - c);
  return best;
}
const round3 = v => +v.toFixed(3);
function applySnap(item, wallsOnly = false) {
  const f = footprint(item);
  if (!f) { if (!wallsOnly) { item.x = round3(Math.round(item.x * 20) / 20); item.z = round3(Math.round(item.z * 20) / 20); } return; }
  // d'abord les murs (deux passages : le premier peut mettre le meuble en face d'un autre mur)…
  const stuck = {};
  for (let pass = 0; pass < 2; pass++) for (const axis of ['x', 'z']) {
    const d = wallPull(axis, item, f);
    if (d !== null) { item[axis] = round3(item[axis] + d); stuck[axis] = true; }
  }
  if (wallsOnly) return;
  // … puis, sur les axes libres, les meubles voisins ou la grille de 5 cm
  for (const axis of ['x', 'z']) if (!stuck[axis]) {
    const d = neighbourPull(axis, item, f);
    item[axis] = round3(d !== null ? item[axis] + d : Math.round(item[axis] * 20) / 20);
  }
}
// Aimante un bord en cours d'étirement (coordonnée monde le long d'un axe)
function snapEdge(axis, item, coord) {
  const f = footprint(item); if (!f) return Math.round(coord * 20) / 20;
  const o = other(axis), lo = item[o] - f['h' + o], hi = item[o] + f['h' + o];
  const nearest = (list, range) => list.reduce((best, t) => Math.abs(t - coord) < range && (best === null || Math.abs(t - coord) < Math.abs(best - coord)) ? t : best, null);
  const faces = wallFaces(axis, lo, hi).map(w => item[axis] < (w.lo + w.hi) / 2 ? w.lo : w.hi);
  return nearest(faces, SNAP) ?? nearest(neighbourTargets(axis, item, lo, hi).edges, SNAP) ?? Math.round(coord * 20) / 20;
}
function setSnap(on) {
  snapOn = on; localStorage.setItem('sajun-home:snap', on ? '1' : '0');
  $('#btn-snap').classList.toggle('on', on);
  $('#btn-snap').setAttribute('aria-pressed', on);
  toast(on ? '🧲 Aimantation activée' : 'Aimantation désactivée', 1400);
}

function placeItem(item, x, z, snap = false) {
  const def = CATALOG[item.type];
  item.x = +x.toFixed(3); item.z = +z.toFixed(3);
  if (snap && snapOn && def.mount !== 'wall') applySnap(item);
  if (def.mount === 'wall') {
    const s = snapToWall(x, z, item.d);
    if (s) { item.x = +s.x.toFixed(3); item.z = +s.z.toFixed(3); item.rot = s.rot; }
    if (s && def.window) fitToWindow(item, def, s);
    else if (s && snap && snapOn) { // le long du mur : s'aligne sur les meubles voisins
      const f = footprint(item), axis = item.rot % 180 === 0 ? 'x' : 'z';
      const d = f && neighbourPull(axis, item, f);
      if (d) item[axis] = round3(item[axis] + d);
    }
  }
  if (def.mount === 'surface') item.y = +surfaceHeight(item).toFixed(3);
  const obj = itemObjs.get(item.id); if (obj) placeObj(obj, item);
}
function viewCenterPoint() {
  const r = new THREE.Raycaster();
  r.setFromCamera(new THREE.Vector2(0, view === 'eye' ? -0.3 : 0), camera);
  const p = new THREE.Vector3();
  if (!r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) p.set(controls.target.x, 0, controls.target.z);
  p.x = THREE.MathUtils.clamp(p.x, bounds.min.x + 0.4, bounds.max.x - 0.4);
  p.z = THREE.MathUtils.clamp(p.z, bounds.min.y + 0.4, bounds.max.y - 0.4);
  return p;
}
function addItem(type) {
  if (!editMode) setEditMode(true, true);
  tool = 'move';
  const item = newItem(type);
  const p = viewCenterPoint();
  cur().items.push(item);
  createItemObj(item);
  placeItem(item, p.x, p.z);
  commit();
  select(item.id);
  toast(`${CATALOG[type].label} ajouté — touche-le et fais-le glisser`);
}

// =============================================================================
//  INTERACTIONS TACTILES
// =============================================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function setRay(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function isShown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
function firstHit(e) {
  setRay(e);
  const targets = [...itemsGroup.children, ...apt.floors, ...apt.walls.filter(w => !w.low).map(w => w.group)];
  for (const h of raycaster.intersectObjects(targets, true)) {
    let o = h.object;
    if (!o.visible) continue;
    const k = o.userData.kind;
    if (k === 'door') { if (o.parent?.parent?.visible === false || !isShown(o)) continue; return { type: 'door', key: o.userData.key }; }
    if (k === 'opening' || k === 'arc') continue;
    if (k === 'floor') return { type: 'floor', roomId: o.userData.roomId, point: h.point };
    if (k === 'wall') {
      let side = h.face?.materialIndex === 4 ? 'a' : h.face?.materialIndex === 5 ? 'b' : null;
      const w = apt.walls[o.userData.index];
      if (!side) {
        const { a, n } = w.data;
        side = ((camera.position.x - a[0]) * n[0] + (camera.position.z - a[1]) * n[1]) >= 0 ? 'a' : 'b';
      }
      return { type: 'wall', key: w.keys[side], point: h.point };
    }
    while (o && !o.userData.itemId) o = o.parent;
    if (o) return { type: 'item', id: o.userData.itemId, point: h.point };
  }
  return null;
}

// Meuble le plus proche du doigt (à l'écran) : les petits meubles sont durs à viser sur un téléphone.
const _box = new THREE.Box3(), _v = new THREE.Vector3();
function nearItem(e, maxPx = 34) {
  const r = canvas.getBoundingClientRect();
  let best = null;
  for (const [id, obj] of itemObjs) {
    if (!isShown(obj)) continue;
    _box.setFromObject(obj).getCenter(_v).project(camera);
    if (_v.z > 1 || _v.z < -1) continue;
    const d = Math.hypot((_v.x + 1) / 2 * r.width + r.left - e.clientX, (1 - _v.y) / 2 * r.height + r.top - e.clientY);
    if (d < maxPx && (!best || d < best.d)) best = { id, d };
  }
  return best?.id ?? null;
}
// Ce que le doigt vise : un meuble touché directement, sinon un meuble tout proche (si on vise le sol / le vide)
function itemUnder(e) {
  const hit = firstHit(e);
  if (hit?.type === 'item') return hit;
  if (hit && hit.type !== 'floor') return null;
  const id = nearItem(e);
  if (!id) return null;
  const obj = itemObjs.get(id);
  return { type: 'item', id, point: new THREE.Vector3(obj.position.x, obj.position.y, obj.position.z) };
}
function startDrag(hit, e) {
  setRay(e);
  const obj = itemObjs.get(hit.id);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y);
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(plane, p)) return false;
  controls.enabled = false;
  drag = { id: hit.id, plane, off: obj.position.clone().sub(p), moved: false, pointerId: e.pointerId };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  return true;
}

// Mode « Voir » : on se promène sans rien pouvoir modifier par erreur. Mode « Modifier » : on touche les meubles.
let editMode = localStorage.getItem('sajun-home:mode') === 'edit';
// Outil pour le meuble sélectionné : 'move' (déplacer), 'rotate' (tourner), 'scale' (taille)
let tool = 'move';
let viewHintAt = 0;
function setEditMode(on, quiet = false) {
  editMode = on; localStorage.setItem('sajun-home:mode', on ? 'edit' : 'view');
  document.querySelectorAll('.modes button').forEach(b => b.classList.toggle('on', (b.dataset.mode === 'edit') === on));
  if (!on) { if (selectedId) select(null); if (sheetState.mode === 'surface') closeSheet(); }
  if (!quiet) toast(on ? '✏️ Modifier : touche un meuble pour le choisir' : '👁️ Voir : promène-toi, rien ne bouge', 1800);
}
function setTool(t) {
  tool = t;
  updateHandleScale(); dirty = true;
  if (sheetState.mode === 'item') refreshSheet();
}
// Tourner au doigt : l'angle du doigt autour du centre du meuble (comme un bouton qu'on tourne)
function itemScreenCenter(id) {
  const r = canvas.getBoundingClientRect();
  _box.setFromObject(itemObjs.get(id)).getCenter(_v).project(camera);
  return { x: (_v.x + 1) / 2 * r.width + r.left, y: (1 - _v.y) / 2 * r.height + r.top };
}
function startSpin(id, e) {
  const item = itemById(id), c = itemScreenCenter(id);
  controls.enabled = false;
  drag = { id, spin: { c, a0: Math.atan2(e.clientY - c.y, e.clientX - c.x), r0: item.rot || 0 }, moved: false, pointerId: e.pointerId };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
}

const pointers = new Map();
let drag = null, tap = null, longPress = null;
function cancelLongPress() { clearTimeout(longPress); longPress = null; }
canvas.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  cancelLongPress();
  if (pointers.size > 1) {
    tap = null;
    if (drag && !drag.twist && !drag.resize) {
      const [p1, p2] = [...pointers.values()];
      const item = itemById(drag.id);
      drag.twist = { a0: Math.atan2(p2.y - p1.y, p2.x - p1.x), r0: item.rot || 0 };
    }
    return;
  }
  tap = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (!editMode) return; // mode « Voir » : seule la caméra bouge
  const hh = selectedId && tool === 'scale' && pickHandle(e);
  if (hh) {
    const item = itemById(selectedId);
    controls.enabled = false;
    const R = { axis: hh.axis, sign: hh.sign, w0: item.w, d0: item.d, h0: item.h, x0: item.x, z0: item.z, th: (item.rot || 0) * DEG, y0: e.clientY };
    R.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hh.point.y);
    R.mpp = 2 * camera.position.distanceTo(hh.point) * Math.tan(camera.fov * DEG / 2) / canvas.clientHeight;
    if (hh.axis !== 'y') {
      const p = new THREE.Vector3();
      raycaster.ray.intersectPlane(R.plane, p);
      const L = localAlong(R, p);
      R.off = hh.sign * (hh.axis === 'x' ? item.w : item.d) / 2 - L;
    }
    drag = { id: selectedId, resize: R, moved: false, pointerId: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  const hit = itemUnder(e);
  if (hit && hit.id === selectedId) {
    if (tool === 'move') startDrag(hit, e);
    else if (tool === 'rotate') startSpin(hit.id, e);
    return; // en mode « taille », le corps du meuble ne bouge pas : on tire les pastilles
  }
  // appui long sur un meuble non sélectionné : on le sélectionne et on peut le glisser sans lever le doigt
  if (hit) {
    const down = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId };
    longPress = setTimeout(() => {
      longPress = null;
      if (!tap || pointers.size !== 1 || drag) return;
      tap = null;
      tool = 'move'; selectedId = hit.id; showOutline(); openItemSheet();
      if (startDrag(hit, down)) { navigator.vibrate?.(12); toast('Fais glisser pour déplacer', 1300); }
    }, 380);
  }
}, { capture: true });

function localAlong(R, p) {
  const dx = p.x - R.x0, dz = p.z - R.z0, c = Math.cos(R.th), s = Math.sin(R.th);
  return R.axis === 'x' ? dx * c - dz * s : dx * s + dz * c;
}
function applyResize(e, item) {
  const R = drag.resize;
  if (R.axis === 'y') {
    item.h = Math.max(0.03, Math.min(4, Math.round((R.h0 - (e.clientY - R.y0) * R.mpp) * 100) / 100));
  } else {
    setRay(e);
    const p = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(R.plane, p)) return;
    const size0 = R.axis === 'x' ? R.w0 : R.d0, sg = R.sign, e0 = -sg * size0 / 2;
    let size = Math.max(0.05, Math.min(8, Math.round(sg * (localAlong(R, p) + R.off - e0) * 100) / 100));
    if (snapOn) {
      // bord mobile en coordonnées monde (seulement si le meuble est droit)
      const r = ((Math.round(R.th / DEG) % 360) + 360) % 360;
      if (r % 90 === 0) {
        const c = Math.cos(R.th), s = Math.sin(R.th), le = e0 + sg * size;
        const lx = R.axis === 'x' ? le : 0, lz = R.axis === 'z' ? le : 0;
        const wx = R.x0 + lx * c + lz * s, wz = R.z0 - lx * s + lz * c;
        const worldAxis = Math.abs(R.axis === 'x' ? c : s) > 0.5 ? 'x' : 'z';
        const cur0 = worldAxis === 'x' ? wx : wz;
        const snapped = snapEdge(worldAxis, { ...item, x: R.x0, z: R.z0, w: R.w0, d: R.d0 }, cur0);
        const dirW = worldAxis === 'x' ? (R.axis === 'x' ? c : s) : (R.axis === 'x' ? -s : c);
        size = Math.max(0.05, Math.round((size + sg * (snapped - cur0) / dirW) * 100) / 100);
      }
    }
    const shift = (e0 + sg * size + e0) / 2;
    const lx = R.axis === 'x' ? shift : 0, lz = R.axis === 'z' ? shift : 0;
    const c = Math.cos(R.th), s = Math.sin(R.th);
    item.x = +(R.x0 + lx * c + lz * s).toFixed(3);
    item.z = +(R.z0 - lx * s + lz * c).toFixed(3);
    item[R.axis === 'x' ? 'w' : 'd'] = size;
  }
  rebuildItem(item);
  drag.moved = true;
  toast(`${Math.round(item.w * 100)} × ${Math.round(item.d * 100)} cm · ${Math.round(item.h * 100)} cm de haut`, 1500);
}
canvas.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (longPress && tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) cancelLongPress();
  if (!drag) return;
  const item = itemById(drag.id); if (!item) return;
  if (drag.resize) { if (e.pointerId === drag.pointerId) applyResize(e, item); return; }
  if (drag.spin) {
    if (e.pointerId !== drag.pointerId) return;
    const S = drag.spin;
    if (!drag.moved && Math.hypot(e.clientX - tap?.x, e.clientY - tap?.y) < 4) return;
    let r = S.r0 - (Math.atan2(e.clientY - S.c.y, e.clientX - S.c.x) - S.a0) / DEG;
    const step = snapOn ? 15 : 1;
    r = Math.round(r / step) * step;
    item.rot = ((r + 540) % 360) - 180;
    placeObj(itemObjs.get(item.id), item);
    drag.moved = true;
    toast(`${item.rot}°`, 900);
    return;
  }
  if (drag.twist && pointers.size >= 2) {
    const [p1, p2] = [...pointers.values()];
    const a = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    let r = drag.twist.r0 - (a - drag.twist.a0) / DEG;
    const step = snapOn ? 15 : 1;
    r = Math.round(r / step) * step;
    item.rot = ((r + 540) % 360) - 180;
    placeObj(itemObjs.get(item.id), item);
    drag.moved = true;
    return;
  }
  if (e.pointerId !== drag.pointerId || drag.twist) return;
  setRay(e);
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(drag.plane, p)) return;
  if (!drag.moved && tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 4) return;
  placeItem(item, p.x + drag.off.x, p.z + drag.off.z, true);
  drag.moved = true;
});

function pointerEnd(e) {
  cancelLongPress();
  const wasTap = tap && pointers.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 600;
  pointers.delete(e.pointerId);
  if (drag) {
    if (pointers.size === 0) {
      controls.enabled = true;
      if (drag.moved) { commit(); refreshSheet(); }
      drag = null;
      tap = null;
    }
    return;
  }
  if (wasTap && e.type === 'pointerup') handleTap(e);
  tap = null;
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);

function handleTap(e) {
  const hit = firstHit(e);
  if (!editMode) {
    // petit rappel (pas trop souvent) si on touche un meuble en mode « Voir »
    if ((hit?.type === 'item' || hit?.type === 'door') && performance.now() - viewHintAt > 8000) {
      viewHintAt = performance.now(); toast('Pour modifier, passe en mode ✏️ Modifier (en bas)', 2200);
    }
    return;
  }
  if (hit?.type === 'door') { toggleDoor(hit.key); return; }
  if (hit?.type === 'item') { select(hit.id); return; }
  if (!hit || hit.type === 'floor') { const near = nearItem(e); if (near && near !== selectedId) { select(near); return; } }
  if (selectedId) { select(null); return; }
  if (hit?.type === 'wall') openSurfaceSheet({ kind: 'wall', key: hit.key });
  else if (hit?.type === 'floor') openSurfaceSheet({ kind: 'floor', key: hit.roomId });
  else if (sheetState.mode === 'surface') closeSheet();
}

// =============================================================================
//  INTERFACE
// =============================================================================
let toastTimer;
function toast(msg, ms = 2400) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

const sheetState = { mode: null, render: null, collapsed: true, part: 'main', cat: 'salon', surface: null };
function openSheet(mode, title, render) {
  sheetState.mode = mode; sheetState.render = render;
  $('#sheet').classList.remove('hidden');
  $('#sheet').classList.toggle('collapsed', mode === 'item' && sheetState.collapsed);
  $('.bottombar').classList.add('hide'); $('.modes').classList.add('hide');
  $('#sheet-title').textContent = title;
  render($('#sheet-body'));
}
function refreshSheet() {
  if (!sheetState.mode) return;
  if (sheetState.mode === 'item') { if (selectedId) openItemSheet(); return; }
  const body = $('#sheet-body'), st = body.scrollTop;
  sheetState.render(body); body.scrollTop = st;
}
function closeSheet() {
  const wasItem = sheetState.mode === 'item';
  sheetState.mode = null;
  $('#sheet').classList.add('hidden');
  $('.bottombar').classList.remove('hide'); $('.modes').classList.remove('hide');
  if (wasItem && selectedId) { selectedId = null; showOutline(); }
}
$('#sheet-close').addEventListener('click', e => { e.stopPropagation(); closeSheet(); });
// Glisser le haut du panneau vers le bas pour le réduire / le fermer (comme les panneaux d'iOS)
let sheetSwipe = null, sheetSwiped = false;
const sheetHead = $('#sheet .sheet-head');
sheetHead.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  sheetSwipe = { y: e.clientY, dy: 0, id: e.pointerId };
  try { sheetHead.setPointerCapture(e.pointerId); } catch {}
  $('#sheet').style.transition = 'none';
});
sheetHead.addEventListener('pointermove', e => {
  if (!sheetSwipe || e.pointerId !== sheetSwipe.id) return;
  sheetSwipe.dy = Math.max(0, e.clientY - sheetSwipe.y);
  $('#sheet').style.transform = sheetSwipe.dy ? `translateY(${sheetSwipe.dy}px)` : '';
});
const moreLabel = () => itemObjs.get(selectedId)?.userData.hasHandles ? 'Couleurs, poignées, taille ▾' : 'Couleurs, matière, taille ▾';
function endSheetSwipe() {
  if (!sheetSwipe) return;
  const { dy } = sheetSwipe; sheetSwipe = null;
  const sh = $('#sheet'); sh.style.transition = ''; sh.style.transform = '';
  sheetSwiped = dy > 12;
  if (dy < 60) return;
  if (sheetState.mode === 'item' && !sheetState.collapsed) {
    sheetState.collapsed = true; sh.classList.add('collapsed');
    const t = $('#sheet-body .more-toggle'); if (t) t.textContent = moreLabel();
  } else closeSheet();
}
sheetHead.addEventListener('pointerup', endSheetSwipe);
sheetHead.addEventListener('pointercancel', endSheetSwipe);

$('#sheet .sheet-head').addEventListener('click', () => {
  if (sheetSwiped) { sheetSwiped = false; return; }
  if (sheetState.mode !== 'item') return;
  sheetState.collapsed = !sheetState.collapsed;
  $('#sheet').classList.toggle('collapsed', sheetState.collapsed);
  const t = $('#sheet-body .more-toggle'); if (t) t.textContent = sheetState.collapsed ? moreLabel() : 'Réduire ▴';
});

function openModal(title, html, onMount) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
  onMount?.($('#modal-body'));
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; }
$('#modal-close').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// --- Éditeur de matière / couleur / brillance (réutilisé partout) ---
function materialEditor(spec, table, onChange, onCommit) {
  const wrap = document.createElement('div');
  const draw = () => {
    const isPal = PALETTE.some(([h]) => h.toLowerCase() === (spec.color || '').toLowerCase());
    wrap.innerHTML = `
      <div class="section"><h3>Matière</h3><div class="row ${table === WALL_MATERIALS ? '' : 'scroll'}">${Object.entries(table).map(([k, m]) =>
        `<button class="chip ${spec.mat === k ? 'on' : ''}" data-mat="${k}"><span class="tex" style="background-color:${spec.color};${m.tex ? `background-image:url(${texturePreview(m.tex)})` : ''}"></span>${m.label}</button>`).join('')}</div></div>
      <div class="section"><h3>Couleur <span style="text-transform:none;letter-spacing:0">· ${esc(colorName(spec.color))}</span></h3><div class="swatches">
        ${PALETTE.map(([h, n]) => `<button class="sw ${h.toLowerCase() === (spec.color || '').toLowerCase() ? 'on' : ''}" style="background:${h}" data-color="${h}" title="${n}" aria-label="${n}"></button>`).join('')}
        <label class="sw custom ${isPal ? '' : 'on'}" title="Autre couleur"><input type="color" value="${spec.color}"></label>
      </div></div>
      <div class="section"><h3>Reflets</h3><div class="slider"><span>Mat</span><input type="range" min="0" max="100" value="${Math.round((spec.gloss ?? 0.3) * 100)}"><span>Brillant</span></div></div>`;
    wrap.querySelectorAll('[data-mat]').forEach(b => b.onclick = () => { spec.mat = b.dataset.mat; onChange(); onCommit(); draw(); });
    wrap.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { spec.color = b.dataset.color; onChange(); onCommit(); draw(); });
    const ci = wrap.querySelector('input[type=color]');
    ci.oninput = () => { spec.color = ci.value; onChange(); };
    ci.onchange = () => { onCommit(); draw(); };
    const gl = wrap.querySelector('input[type=range]');
    gl.oninput = () => { spec.gloss = gl.value / 100; onChange(); };
    gl.onchange = () => onCommit();
  };
  draw();
  return wrap;
}

// --- Panneau d'un meuble ---
function openItemSheet() {
  const item = itemById(selectedId); if (!item) return;
  const def = CATALOG[item.type];
  openSheet('item', def.label, body => {
    const parts = itemParts(item);
    const hasHandles = itemObjs.get(item.id)?.userData.hasHandles;
    const others = cur().items.filter(i => i.type === item.type && !!i.noHandles !== !!item.noHandles).length;
    const base = basePart(def);
    if (!parts.includes(sheetState.part)) sheetState.part = base;
    const same = cur().items.filter(i => i.type === item.type).length;
    const toolHint = {
      move: 'Fais glisser le meuble avec le doigt.',
      rotate: 'Fais tourner ton doigt autour du meuble, ou utilise les boutons.',
      scale: 'Tire les pastilles orange (la bleue règle la hauteur).',
    }[tool];
    body.innerHTML = `
      <div class="tools" role="group" aria-label="Outil">
        <button data-tool="move" class="${tool === 'move' ? 'on' : ''}"><b>✥</b>Déplacer</button>
        <button data-tool="rotate" class="${tool === 'rotate' ? 'on' : ''}"><b>⟳</b>Tourner</button>
        <button data-tool="scale" class="${tool === 'scale' ? 'on' : ''}"><b>⤢</b>Taille</button>
      </div>
      <p class="hint tool-hint">${toolHint}</p>
      ${tool === 'rotate' ? `<div class="actions">
        <button class="act" data-a="rotL"><b>⟲</b>15°</button>
        <button class="act" data-a="rotR"><b>⟳</b>15°</button>
        <button class="act" data-a="rot90"><b>↻</b>90°</button>
      </div>` : ''}
      <div class="actions">
        <button class="act" data-a="dup"><b>⧉</b>Dupliquer</button>
        <button class="act" data-a="${def.custom ? 'workshop' : 'copyWorkshop'}"><b>🛠️</b>Atelier</button>
        <button class="act danger" data-a="del"><b>🗑</b>Supprimer</button>
      </div>
      ${def.photo ? `<div class="row" style="margin:2px 0 6px"><button class="btn" style="flex:1" data-a="photo">🖼️ ${item.photo ? 'Changer la photo' : 'Mettre ma photo'}</button>${item.photo ? '<button class="btn" data-a="nophoto">Retirer</button>' : ''}</div>` : ''}
      <button class="more-toggle">${sheetState.collapsed ? moreLabel() : 'Réduire ▴'}</button>
      <div class="more">
        ${hasHandles ? `<div class="section"><h3>Poignées</h3><div class="row" role="group" aria-label="Poignées">
          <button class="chip ${item.noHandles ? '' : 'on'}" data-handles="1" aria-pressed="${!item.noHandles}">Avec</button>
          <button class="chip ${item.noHandles ? 'on' : ''}" data-handles="0" aria-pressed="${!!item.noHandles}">Sans</button>
          ${others ? `<button class="chip" data-a="sameHandles">Pareil sur les ${same} « ${esc(def.label)} »</button>` : ''}
        </div></div>` : ''}
        ${parts.length > 1 ? `<div class="section"><h3>Couleurs du meuble</h3><div class="part-list">${parts.map(p => {
          const spec = partSpec(item, p), isBase = p === base;
          return `<button class="part ${p === sheetState.part ? 'on' : ''}" data-part="${p}" aria-pressed="${p === sheetState.part}">
            <span class="dot" style="background:${spec.color}"></span>
            <span class="pname">${isBase ? 'Couleur de base' : esc(partLabel(item, p))}<small>${isBase ? esc(partLabel(item, p)) : followsBase(item, p) ? 'Comme la couleur de base' : `Couleur différente · ${esc(colorName(spec.color))}`}</small></span></button>`;
        }).join('')}</div></div>` : ''}
        <div id="mat-ed"></div>
        ${same > 1 && parts.length ? `<button class="btn block" data-a="applySame">Mettre ces couleurs sur les ${same} « ${esc(def.label)} »</button>` : ''}
        <div class="section"><h3>Dimensions (cm)</h3><div class="dims">
          <label class="field">Largeur<input type="number" inputmode="numeric" data-dim="w" value="${Math.round(item.w * 100)}"></label>
          <label class="field">Profondeur<input type="number" inputmode="numeric" data-dim="d" value="${Math.round(item.d * 100)}"></label>
          <label class="field">Hauteur<input type="number" inputmode="numeric" data-dim="h" value="${Math.round(item.h * 100)}"></label>
        </div></div>
        <div class="section"><h3>Position</h3>
          <div class="dims">
            <label class="field">Hauteur du sol<input type="number" inputmode="numeric" data-pos="y" value="${Math.round((item.y || 0) * 100)}"></label>
            <label class="field" style="grid-column: span 2">Rotation : <b id="rot-val">${Math.round(item.rot || 0)}°</b><input type="range" min="-180" max="180" step="5" data-pos="rot" value="${Math.round(item.rot || 0)}" style="padding:0;border:0;background:none;accent-color:var(--accent)"></label>
          </div>
          ${def.mount === 'wall' ? '<p class="hint">Ce meuble se colle automatiquement au mur le plus proche quand tu le déplaces.</p>' : ''}
          ${def.mount === 'surface' ? '<p class="hint">Se pose automatiquement sur le meuble en dessous (table, commode…).</p>' : ''}
        </div>
        ${def.custom ? '<button class="btn block" data-a="workshop">🛠️ Modifier ce meuble dans l\'atelier</button>' : '<button class="btn block" data-a="copyWorkshop">🛠️ Modifier une copie dans l\'atelier</button>'}
        <button class="btn block" data-a="reset">Remettre la taille et les couleurs d'origine</button>
      </div>`;
    const ed = body.querySelector('#mat-ed');
    if (parts.length) {
      const part = sheetState.part, spec = item.parts[part] ||= { ...partSpec(item, part) };
      const follows = followsBase(item, part), o = def.parts[part];
      if (parts.length > 1) {
        const name = esc(partLabel(item, part));
        const intro = document.createElement('div'); intro.className = 'part-mode';
        intro.innerHTML = part === base
          ? '<p class="hint">Elle colore le meuble, sauf les parties qui ont une couleur différente.</p>'
          : `<h3>${name}</h3><div class="row" role="group" aria-label="${name}">
              <button class="chip ${follows ? 'on' : ''}" data-base="1" aria-pressed="${follows}">Comme la couleur de base</button>
              <button class="chip ${follows ? '' : 'on'}" data-base="0" aria-pressed="${!follows}">Couleur différente</button></div>
            <p class="hint">${follows ? 'Si tu changes la couleur de base, cette partie change aussi.' : 'Cette couleur remplace la couleur de base, seulement pour cette partie.'}</p>`;
        ed.appendChild(intro);
        intro.querySelectorAll('[data-base]').forEach(b => b.onclick = () => {
          if (b.dataset.base === '1') spec.base = true; else delete spec.base;
          applyPart(item, part); commit(); refreshSheet();
        });
      }
      if (!follows) {
        ed.appendChild(materialEditor(spec, MATERIALS, () => applyPart(item, part), () => { commit(); refreshPartList(item); }));
        const back = document.createElement('button');
        back.className = 'btn block'; back.id = 'part-origin'; back.textContent = "↺ Remettre la couleur d'origine";
        back.onclick = () => { Object.assign(spec, { mat: o.mat, color: o.color, gloss: o.gloss ?? 0.3 }); applyPart(item, part); commit(); refreshSheet(); };
        ed.appendChild(back);
        refreshPartList(item);
      }
    }
    body.querySelector('.more-toggle').onclick = () => $('#sheet .sheet-head').click();
    body.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
    body.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { sheetState.part = b.dataset.part; refreshSheet(); });
    body.querySelectorAll('[data-handles]').forEach(b => b.onclick = () => {
      setHandles(item, b.dataset.handles === '1'); commit(); refreshSheet();
    });
    body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => itemAction(item, b.dataset.a));
    body.querySelectorAll('[data-dim]').forEach(inp => inp.onchange = () => {
      const v = Math.max(1, Math.min(1000, +inp.value || 1)) / 100;
      item[inp.dataset.dim] = v; rebuildItem(item); commit();
    });
    const yIn = body.querySelector('[data-pos=y]');
    yIn.onchange = () => { item.y = Math.max(0, +yIn.value || 0) / 100; placeObj(itemObjs.get(item.id), item); commit(); };
    const rIn = body.querySelector('[data-pos=rot]');
    rIn.oninput = () => { item.rot = +rIn.value; body.querySelector('#rot-val').textContent = item.rot + '°'; placeObj(itemObjs.get(item.id), item); };
    rIn.onchange = () => commit();
  });
}
// Met à jour les pastilles et les noms de couleur sans redessiner (ni faire défiler) le panneau.
function refreshPartList(item) {
  const def = CATALOG[item.type];
  document.querySelectorAll('#sheet-body .part').forEach(b => {
    const p = b.dataset.part, spec = partSpec(item, p);
    b.querySelector('.dot').style.background = spec.color;
    if (p !== basePart(def) && !followsBase(item, p)) b.querySelector('small').textContent = `Couleur différente · ${colorName(spec.color)}`;
  });
  const s = item.parts[sheetState.part], o = def.parts[sheetState.part], btn = $('#part-origin');
  if (btn && s && o) btn.hidden = s.mat === o.mat && s.color === o.color && (s.gloss ?? 0.3) === (o.gloss ?? 0.3);
}
// noHandles est absent des anciennes sauvegardes : les meubles y gardent leurs poignées.
function setHandles(item, on) {
  if (on) delete item.noHandles; else item.noHandles = true;
  rebuildItem(item);
}
function rotate(item, deg) {
  item.rot = (((item.rot || 0) + deg + 540) % 360) - 180;
  if (snapOn && !CATALOG[item.type].mount) applySnap(item, true); // reste collé au mur après un quart de tour
  placeObj(itemObjs.get(item.id), item); commit();
  const r = $('#sheet-body [data-pos=rot]'); if (r) { r.value = item.rot; $('#rot-val').textContent = item.rot + '°'; }
}
function itemAction(item, a) {
  const v = cur();
  if (a === 'rotL') rotate(item, 15);
  else if (a === 'rotR') rotate(item, -15);
  else if (a === 'rot90') rotate(item, -90);
  else if (a === 'dup') {
    const copy = JSON.parse(JSON.stringify(item)); copy.id = uid();
    const off = 0.3; copy.x += off; copy.z += off;
    v.items.push(copy); createItemObj(copy); placeItem(copy, copy.x, copy.z); commit(); select(copy.id);
    toast('Copie créée');
  } else if (a === 'del') {
    v.items = v.items.filter(i => i.id !== item.id);
    const obj = itemObjs.get(item.id); itemsGroup.remove(obj); disposeObj(obj); itemObjs.delete(item.id);
    commit(); select(null); toast('Supprimé (↶ pour annuler)');
  } else if (a === 'applySame') {
    for (const o of v.items) if (o.type === item.type && o !== item) {
      o.parts = JSON.parse(JSON.stringify(item.parts));
      for (const p of Object.keys(o.parts)) setPartMaterial(o, p);
    }
    commit(); toast('Couleurs appliquées');
  } else if (a === 'sameHandles') {
    for (const o of v.items) if (o.type === item.type && o !== item) setHandles(o, !item.noHandles);
    commit(); refreshSheet(); toast(item.noHandles ? 'Poignées enlevées partout' : 'Poignées remises partout');
  } else if (a === 'reset') {
    delete item.noHandles;
    const fresh = newItem(item.type);
    Object.assign(item, { w: fresh.w, d: fresh.d, h: fresh.h, parts: fresh.parts });
    rebuildItem(item); commit(); refreshSheet();
  } else if (a === 'workshop') {
    const ct = store.customTypes.find(c => 'custom:' + c.id === item.type);
    if (ct) startWorkshop(ct);
  } else if (a === 'photo') { pickPhoto(item);
  } else if (a === 'nophoto') { delete item.photo; rebuildItem(item); commit(); refreshSheet();
  } else if (a === 'copyWorkshop') {
    const def = CATALOG[item.type];
    const parts = {};
    for (const [k, p] of Object.entries(def.parts)) { const { base, ...spec } = partSpec(item, k); parts[k] = spec; }
    const ct = { id: uid(), label: def.label + ' (perso)', y: def.y, mount: def.mount === 'wall' || def.mount === 'surface' ? def.mount : 'floor', parts,
      shapes: [{ k: 'cat', t: item.type, p: 'main', ...(item.noHandles ? { noHandles: true } : {}), w: item.w, d: item.d, h: item.h, x: 0, y: 0, z: 0, ry: 0 }] };
    startWorkshop(ct, { replaceItemId: item.id, isNew: true });
  }
}

// --- Panneau mur / sol ---
function openSurfaceSheet(s) {
  sheetState.surface = s;
  const v = cur();
  const isWall = s.kind === 'wall';
  const room = !isWall && PLAN.rooms.find(r => r.id === s.key);
  const title = isWall ? (s.key === '*' ? 'Tous les murs' : 'Mur') : `Sol — ${room.name}`;
  openSheet('surface', title, body => {
    const getSpec = () => isWall ? (v.walls[s.key] ||= { ...(v.walls['*'] || DEFAULT_WALL) }) : (v.floors[s.key] ||= { ...defaultFloors()[s.key] });
    const spec = getSpec();
    body.innerHTML = '';
    body.appendChild(materialEditor(spec, isWall ? WALL_MATERIALS : FLOOR_MATERIALS, () => {
      if (isWall && s.key === '*') { for (const k of Object.keys(v.walls)) if (k !== '*') delete v.walls[k]; }
      applySurfaces();
    }, commit));
    const b = document.createElement('button');
    b.className = 'btn block';
    if (isWall && s.key !== '*') {
      b.textContent = 'Appliquer à tous les murs';
      b.onclick = () => { v.walls = { '*': { ...spec } }; applySurfaces(); commit(); toast('Tous les murs sont modifiés'); };
    } else if (!isWall) {
      b.textContent = 'Appliquer à tous les sols';
      b.onclick = () => { for (const r of PLAN.rooms) v.floors[r.id] = { ...spec }; applySurfaces(); commit(); toast('Tous les sols sont modifiés'); };
    }
    if (b.textContent) body.appendChild(b);
    const hint = document.createElement('p'); hint.className = 'hint';
    hint.textContent = isWall ? 'Chaque face de mur se peint séparément : touche le mur depuis la pièce voulue.' : 'Touche un autre sol pour le modifier.';
    body.appendChild(hint);
  });
}

// --- Catalogue ---
function openCatalog() {
  openSheet('catalog', 'Ajouter un meuble', body => {
    const cats = CATEGORIES.filter(([k]) => k !== 'perso' || true);
    const sections = catalogSections(sheetState.cat);
    body.innerHTML = `
      <div class="row scroll">${cats.map(([k, l]) => `<button class="chip ${k === sheetState.cat ? 'on' : ''}" data-cat="${k}">${l}</button>`).join('')}</div>
      <div class="grid">
        ${sheetState.cat === 'perso' ? `<button class="card" data-new="1"><div class="ph" style="display:grid;place-items:center;font-size:36px">🛠️</div><span>Créer un meuble</span></button>` : ''}
        ${sections.map(([title, types]) => (title ? `<h3 class="grid-title">${esc(title)}</h3>` : '') + types.map(([t, d]) => `<button class="card" data-type="${esc(t)}"><img alt="" data-thumb="${esc(t)}"><span>${esc(d.label)}<small>${Math.round(d.dims[0] * 100)} × ${Math.round(d.dims[1] * 100)} × ${Math.round(d.dims[2] * 100)} cm</small></span></button>`).join('')).join('')}
      </div>
      ${sheetState.cat === 'perso' ? '<p class="hint">Assemble des blocs, cylindres et boules pour créer un meuble qui n\'est pas dans le catalogue.</p>' : ''}`;
    body.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { sheetState.cat = b.dataset.cat; refreshSheet(); body.scrollTop = 0; });
    body.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { closeSheet(); addItem(b.dataset.type); });
    body.querySelector('[data-new]')?.addEventListener('click', () => startWorkshop(null));
    body.querySelectorAll('img[data-thumb]').forEach(img => requestThumb(img.dataset.thumb, url => { img.src = url; }));
  });
}

// --- Vignettes du catalogue (rendues une fois) ---
const thumbs = new Map(); let thumbQueue = [], thumbBusy = false, thumbR, thumbScene, thumbCam;
function requestThumb(type, cb) {
  if (thumbs.has(type)) return cb(thumbs.get(type));
  thumbQueue.push([type, cb]);
  if (!thumbBusy) { thumbBusy = true; setTimeout(processThumbs, 30); }
}
export function invalidateThumb(type) { thumbs.delete(type); }
function processThumbs() {
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbR.setSize(176, 176); thumbR.toneMapping = THREE.NeutralToneMapping;
    thumbScene = new THREE.Scene();
    thumbScene.environment = new THREE.PMREMGenerator(thumbR).fromScene(new RoomEnvironment(), 0.04).texture;
    thumbScene.environmentIntensity = 0.7;
    const l = new THREE.DirectionalLight('#fff', 1.6); l.position.set(2, 4, 3); thumbScene.add(l, new THREE.HemisphereLight('#fff', '#ccc', 0.8));
    thumbCam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  }
  const t0 = performance.now();
  while (thumbQueue.length && performance.now() - t0 < 40) {
    const [type, cb] = thumbQueue.shift();
    if (!thumbs.has(type) && CATALOG[type]) {
      const def = CATALOG[type], mats = {};
      const g = buildFurniture(type, ...def.dims, part => (!(part in def.parts) && FIXED[part]) ? fixedMat(part) : (mats[part] ||= makeMaterial({ gloss: 0.3, ...def.parts[part] })));
      thumbScene.add(g);
      const sph = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
      const dir = new THREE.Vector3(0.75, 0.6, 1.25).normalize();
      thumbCam.position.copy(sph.center).addScaledVector(dir, sph.radius / Math.sin(15 * DEG) * 1.02);
      thumbCam.lookAt(sph.center);
      thumbR.render(thumbScene, thumbCam);
      thumbs.set(type, thumbR.domElement.toDataURL('image/png'));
      thumbScene.remove(g);
      g.traverse(o => o.geometry?.dispose()); Object.values(mats).forEach(m => m.dispose());
    }
    if (thumbs.has(type)) cb(thumbs.get(type));
  }
  if (thumbQueue.length) setTimeout(processThumbs, 16); else thumbBusy = false;
}

// --- Pièces & murs ---
function focusRoom(room) {
  setView(view === 'plan' ? 'plan' : view, room);
}
const roomArea = r => r.area ?? polygonArea(r.polygon); // plan dessiné : surface entre les murs
function openRooms() {
  openSheet('rooms', 'Pièces & murs', body => {
    body.innerHTML = `
      <div class="section" style="margin-top:4px"><h3>Aller dans une pièce</h3><div class="list">
        ${PLAN.rooms.map(r => `<div class="li"><div class="grow"><div class="t">${esc(r.name)}</div><div class="s">${roomArea(r).toFixed(1).replace('.', ',')} m²</div></div>
          <button class="ib" data-go="${r.id}" title="Voir">👁</button><button class="ib" data-floor="${r.id}" title="Sol">🎨</button></div>`).join('')}
        <div class="li"><div class="grow"><div class="t">Tout l'appartement</div><div class="s">${PLAN.rooms.reduce((a, r) => a + roomArea(r), 0).toFixed(1).replace('.', ',')} m² au total</div></div><button class="ib" data-go="*">👁</button></div>
      </div></div>
      ${isEditable(PLAN) ? '<button class="btn block" data-editplan>📐 Modifier le plan</button><p class="hint">Pièces, portes et fenêtres. Tes meubles et tes couleurs sont conservés.</p>' : ''}
      <div class="section"><h3>Hauteur des murs</h3><div class="row">
        ${[['auto', 'Auto'], ['high', 'Hauts'], ['low', 'Bas']].map(([k, l]) => `<button class="chip ${wallMode === k ? 'on' : ''}" data-wm="${k}">${l}</button>`).join('')}
      </div><p class="hint">« Auto » efface les murs qui se trouvent entre toi et la pièce.</p></div>
      <div class="section"><h3>Couleurs</h3>
        <button class="btn block" data-allwalls="1">🎨 Peindre tous les murs</button>
        <p class="hint">Pour un seul mur (peinture, papier peint, faïence…), ferme ce panneau et touche le mur. Chaque face se règle à part.</p>
      </div>
      <div class="section"><h3>Portes</h3>
        <div class="row"><button class="btn" style="flex:1" data-doors="open">🚪 Tout ouvrir</button><button class="btn" style="flex:1" data-doors="close">Tout fermer</button></div>
        <p class="hint">Touche une porte dans la vue 3D pour l'ouvrir ou la fermer.</p>
        <p class="hint">Astuce : touche directement un mur ou un sol dans la vue 3D pour changer sa couleur ou sa matière.</p>
      </div>`;
    const ep = body.querySelector('[data-editplan]'); if (ep) ep.onclick = editPlan;
    body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
      const r = PLAN.rooms.find(x => x.id === b.dataset.go);
      if (view === 'eye' && !r) setView('3d'); else focusRoom(r || null);
      closeSheet();
    });
    body.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => openSurfaceSheet({ kind: 'floor', key: b.dataset.floor }));
    body.querySelectorAll('[data-wm]').forEach(b => b.onclick = () => { wallMode = b.dataset.wm; localStorage.setItem('sajun-home:walls', wallMode); dirty = true; refreshSheet(); });
    body.querySelector('[data-allwalls]').onclick = () => openSurfaceSheet({ kind: 'wall', key: '*' });
    body.querySelectorAll('[data-doors]').forEach(b => b.onclick = () => { setAllDoors(b.dataset.doors === 'close'); toast(b.dataset.doors === 'close' ? 'Portes fermées' : 'Portes ouvertes'); });
  });
}

// --- Versions ---
const fmtDate = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function switchVersion(id) {
  store.currentId = id; saveStore();
  selectedId = null; rebuildScene(); resetHistory();
}
function uniqueName(base) {
  const names = new Set(store.versions.map(v => v.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} (${i})`)) return `${base} (${i})`;
}
function openVersions() {
  openSheet('versions', 'Mes versions', body => {
    const list = [...store.versions].sort((a, b) => b.updated - a.updated);
    body.innerHTML = `${accountHtml()}
      <button class="li proj" data-projects><span class="grow"><span class="s">Projet</span><span class="t">🏠 ${esc(projects.current().nom)}</span></span><span class="s">Mes projets ›</span></button>
      <div class="list">${list.map(v => `
        <div class="li ${v.id === store.currentId ? 'on' : ''}" data-open="${v.id}">
          <div class="grow"><div class="t">${esc(v.name)}</div><div class="s">${v.items.length} meubles · modifiée le ${fmtDate(v.updated)}</div></div>
          <button class="ib" data-ren="${v.id}" title="Renommer">✏️</button>
          <button class="ib" data-dup="${v.id}" title="Dupliquer">⧉</button>
          <button class="ib" data-exp="${v.id}" title="Exporter cette version">⬇️</button>
          <button class="ib" data-del="${v.id}" title="Supprimer">🗑</button>
        </div>`).join('')}</div>
      <div class="section"><h3>Nouvelle version</h3>
        <button class="btn block primary" data-new="dup">⧉ Copier la version actuelle</button>
        ${PLAN.furniture.length ? '<button class="btn block" data-new="plan">🏠 Repartir de l\'appart actuel</button>' : ''}
        <button class="btn block" data-new="empty">⬜ Appartement vide</button>
      </div>
      <div class="section"><h3>Sauvegarde & partage</h3>
        <div class="row"><button class="btn" data-x="export">⬇️ Tout exporter</button><button class="btn" data-x="import">⬆️ Importer</button></div>
        <p class="hint">Les versions sont enregistrées dans ce téléphone${cloudUser ? ' et en ligne' : ''}. « Exporter » crée un fichier à garder ou à envoyer (WhatsApp, Mail, AirDrop…). Le bouton ⬇️ d'une ligne n'exporte que cette version. « Importer » ajoute les versions du fichier sans rien effacer.</p>
        ${localStorage.getItem(BACKUP_KEY) ? '<button class="btn block" data-x="restore" style="margin-top:6px">🛟 Récupérer la sauvegarde automatique</button><p class="hint">L\'app garde une copie de ta dernière session. La récupérer ajoute ses versions, sans rien effacer.</p>' : ''}
      </div>`;
    bindAccount(body);
    body.querySelector('[data-projects]').onclick = openProjects;
    body.querySelectorAll('[data-open]').forEach(el => el.onclick = e => {
      if (e.target.closest('button')) return;
      switchVersion(el.dataset.open); closeSheet(); toast(`Version « ${cur().name} »`);
    });
    body.querySelectorAll('[data-ren]').forEach(b => b.onclick = () => {
      const v = store.versions.find(x => x.id === b.dataset.ren);
      const n = prompt('Nouveau nom de la version :', v.name);
      if (n && n.trim()) { v.name = n.trim().slice(0, 60); v.updated = Date.now(); saveStore(); $('#version-name').textContent = cur().name; refreshSheet(); }
    });
    body.querySelectorAll('[data-dup]').forEach(b => b.onclick = () => {
      const v = store.versions.find(x => x.id === b.dataset.dup);
      const c = JSON.parse(JSON.stringify(v)); c.id = uid(); c.name = uniqueName(v.name + ' – copie'); c.created = c.updated = Date.now();
      store.versions.push(c); saveStore(); refreshSheet(); toast('Version copiée');
    });
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      if (store.versions.length === 1) return toast('Il faut garder au moins une version');
      const v = store.versions.find(x => x.id === b.dataset.del);
      if (!confirm(`Supprimer la version « ${v.name} » ?`)) return;
      sync.noteDeleted('versions', v.id);
      store.versions = store.versions.filter(x => x.id !== v.id);
      if (store.currentId === v.id) switchVersion(store.versions[0].id);
      saveStore(); refreshSheet();
    });
    body.querySelectorAll('[data-new]').forEach(b => b.onclick = () => {
      const kind = b.dataset.new;
      const def = kind === 'dup' ? cur().name + ' v2' : kind === 'plan' ? 'Appart actuel' : 'Nouvelle version';
      const n = prompt('Nom de la nouvelle version :', uniqueName(def));
      if (!n) return;
      let v;
      if (kind === 'dup') { v = JSON.parse(JSON.stringify(cur())); v.id = uid(); v.created = v.updated = Date.now(); }
      else v = newVersion('', kind === 'plan');
      v.name = n.trim().slice(0, 60) || def;
      store.versions.push(v); switchVersion(v.id); closeSheet(); toast(`Version « ${v.name} » créée`);
    });
    body.querySelector('[data-x=export]').onclick = () => exportFile(store.versions);
    body.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportFile([store.versions.find(x => x.id === b.dataset.exp)]));
    const rs = body.querySelector('[data-x=restore]');
    if (rs) rs.onclick = () => {
      try { const n = importData(JSON.parse(localStorage.getItem(BACKUP_KEY)), ' (récupérée)'); refreshSheet(); toast(n ? `${n} version(s) récupérée(s)` : 'Tout est déjà là, rien à récupérer'); }
      catch { toast('Sauvegarde illisible'); }
    };
    body.querySelector('[data-x=import]').onclick = () => $('#file-import').click();
  });
}
function exportFile(versions) {
  const ids = new Set(versions.flatMap(v => v.items.map(i => i.type)));
  const customTypes = store.customTypes.filter(c => versions.length === store.versions.length || ids.has('custom:' + c.id));
  const data = JSON.stringify({ app: 'sajun-home', format: 1, schema: SCHEMA, exported: new Date().toISOString(), versions, customTypes }, null, 1);
  const blob = new Blob([data], { type: 'application/json' });
  const slug = versions.length === 1 ? versions[0].name.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 30) : 'amenagement';
  const name = `${slug || 'version'}-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], title: 'Aménagement' }).catch(() => {});
  } else downloadBlob(blob, name);
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// Ajoute les versions d'un fichier (ou d'une sauvegarde) sans rien effacer
function importData(data, suffix = ' (importée)') {
  if (!data || !Array.isArray(data.versions)) throw new Error('format');
  data = migrate(JSON.parse(JSON.stringify(data)));
  for (const ct of data.customTypes || []) {
    if (!store.customTypes.find(c => c.id === ct.id)) { store.customTypes.push(ct); registerCustom(ct); }
  }
  let n = 0;
  for (const v of data.versions) {
    const existing = store.versions.find(x => x.id === v.id);
    if (existing && JSON.stringify({ ...existing, updated: 0 }) === JSON.stringify({ ...v, updated: 0 })) continue;
    if (store.versions.some(x => x.id === v.id)) v.id = uid();
    v.name = uniqueName(v.name + (existing ? suffix : ''));
    store.versions.push(v); n++;
  }
  saveStore();
  return n;
}
$('#file-import').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (data.app !== 'sajun-home') throw new Error('format');
    const n = importData(data);
    refreshSheet();
    toast(n ? `${n} version(s) importée(s)` : 'Rien de nouveau dans ce fichier');
  } catch (err) { toast('Fichier non reconnu'); }
});

// --- Compte & sauvegarde en ligne ---
let cloudUser = null, cloudStatus = 'off', cloudReady = false;
const CLOUD_FLAG = 'sajun-home:cloud'; // « 1 » si quelqu'un s'est connecté sur cet appareil
const wasConnected = () => localStorage.getItem(CLOUD_FLAG) === '1';
const STATUS = {
  syncing: ['☁️ …', '🔄 Enregistrement en ligne…'],
  ok: ['☁️ ✓', '✓ Tout est enregistré en ligne'],
  offline: ['📴', '📴 Hors ligne : tout est gardé dans le téléphone, l\'envoi reprendra tout seul'],
  denied: ['⚠️', '⚠️ Ce compte n\'a plus accès à ce projet. Il reste dans ce téléphone.'],
  lost: ['⚠️', '⚠️ Ce projet n\'est plus partagé avec toi. Il reste dans ce téléphone, sans être enregistré en ligne.'],
  other: ['⚠️', '⚠️ Ce projet appartient à un autre compte. Il n\'est pas enregistré en ligne avec celui-ci.'],
  exemple: ['☁️', 'Cet exemple sera enregistré en ligne dès que tu le modifies'],
  tooNew: ['⚠️', '⚠️ L\'app a été mise à jour : ferme-la et rouvre-la pour continuer à enregistrer en ligne'],
  error: ['⚠️', '⚠️ Problème d\'enregistrement en ligne. Tout est gardé dans le téléphone, nouvel essai bientôt.'],
};
// Une seule action à la fois : on n'applique pas ce qui arrive d'ailleurs pendant qu'un doigt est posé.
const pressing = new Set();
addEventListener('pointerdown', e => pressing.add(e.pointerId), true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => pressing.delete(e.pointerId), true);

const isBusy = () => !!drag || pressing.size > 0 || !!document.querySelector('.ws, .pe') // atelier, éditeur de plan
  || !!document.activeElement?.matches?.('textarea, input:not([type=range]):not([type=color]):not([type=checkbox]):not([type=file])');

const sync = createSync({
  store: () => store, schema: SCHEMA, save: saveStore, migrateVersion, uid, uniqueName,
  isBusy,
  isDefault: v => bareVersion(v) === bareVersion(newVersion(v.name)),
  status(s) { cloudStatus = s; showCloud(); },
  changed({ versions, creations, copies }) {
    for (const id of creations) {
      const ct = store.customTypes.find(c => c.id === id);
      if (ct) registerCustom(ct); else unregisterCustom(id);
      thumbs.delete('custom:' + id);
    }
    for (const c of copies) {
      if (c.type === 'creations') registerCustom(store.customTypes.find(x => x.id === c.to));
      else if (store.currentId === c.from) store.currentId = c.to; // on reste sur ce qu'on était en train de faire
      toast(`Modifié ailleurs en même temps : tes changements sont gardés dans « ${c.name} »`, 5000);
    }
    const gone = !cur();
    if (gone) {
      const last = [...store.versions].sort((a, b) => b.updated - a.updated)[0];
      store.currentId = last.id; saveStore();
      toast(`Version « ${last.name} »`);
    }
    if (gone || creations.size || versions.has(store.currentId) || copies.length) {
      rebuildScene(); resetHistory();
      if (sheetState.mode === 'item' && !selectedId) closeSheet();
    }
    if (versions.size || creations.size) refreshSheet();
  },
}, cloud.projectSpace(projects.currentId));
const projectSync = projects.createProjectSync({
  schema: SCHEMA, isBusy,
  untouched: () => store.versions.length === 1 && !store.customTypes.length
    && bareVersion(store.versions[0]) === bareVersion(newVersion('')),
  status(s) { cloudStatus = s; if (['lost', 'other'].includes(s)) sync.stop(); showCloud(); },
  changed() { if (['projects', 'share'].includes(sheetState.mode)) refreshSheet(); },
  ready: () => sync.start(),
  leave: id => goToProject(id),
}, cloud);
async function goToProject(id) {
  flushSave();
  await Promise.race([sync.flush(), new Promise(r => setTimeout(r, 4000))]); // finir l'envoi en cours, sans bloquer hors ligne
  flushSave();
  if (id) projects.openProject(id); else location.reload();
}
// Le contenu d'une version sans ses identifiants ni ses dates, pour reconnaître l'appart de départ
function bareVersion(v) {
  return JSON.stringify([v.items.map(({ id, ...it }) => it), v.walls, v.floors, v.doors]);
}
function showCloud() {
  $('#cloud-state').textContent = cloudUser ? ` · ${STATUS[cloudStatus]?.[0] || ''}` : wasConnected() && cloudReady ? ' · ⚠️' : '';
  const el = $('#sheet-body .account');
  if (el && ['versions', 'projects'].includes(sheetState.mode)) { el.outerHTML = accountHtml(); bindAccount($('#sheet-body')); }
}
function accountHtml() {
  if (!cloud.cloudAvailable()) return '';
  if (cloudUser) return `<div class="account"><div class="grow"><div class="t">☁️ ${esc(cloudUser.name)}</div>
    <div class="s">${STATUS[cloudStatus]?.[1] || ''}</div>${['denied', 'lost', 'other'].includes(cloudStatus) ? `<div class="s">${esc(cloudUser.email)}</div>` : ''}</div>
    <button class="btn" data-cloud="out">Se déconnecter</button></div>`;
  return `<div class="account col"><div class="t">☁️ ${wasConnected() && cloudReady ? 'Reconnecte-toi pour continuer à enregistrer en ligne' : 'Enregistrer en ligne'}</div>
    <div class="s">Retrouve tes projets sur tous tes appareils et partage-les. Ce qui est déjà dans ce téléphone est conservé.</div>
    <button class="btn block primary" data-cloud="in" ${cloudReady ? '' : 'disabled'}>${cloudReady ? 'Se connecter avec Google' : 'Un instant…'}</button></div>`;
}
function bindAccount(body) {
  if (!cloud.cloudAvailable()) return;
  if (!cloudReady) startCloud();
  const inn = body.querySelector('[data-cloud=in]'), out = body.querySelector('[data-cloud=out]');
  if (inn) inn.onclick = () => cloud.signIn().catch(e => {
    console.warn('connexion', e);
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(e.code)) return;
    toast(e.code === 'auth/popup-blocked' ? 'La fenêtre Google a été bloquée. Réessaie, ou autorise les pop-ups pour ce site.'
      : e.code === 'auth/network-request-failed' ? 'Pas de connexion internet'
      : `Connexion impossible (${e.code || 'erreur'})`, 5000);
  });
  if (out) out.onclick = () => {
    if (!confirm('Se déconnecter ? Les versions restent dans ce téléphone, mais ne seront plus enregistrées en ligne.')) return;
    localStorage.removeItem(CLOUD_FLAG);
    cloud.signOut().catch(() => toast('Déconnexion impossible, réessaie'));
  };
}
let cloudStarting = false;
async function startCloud() {
  if (cloudStarting || cloudReady) return;
  cloudStarting = true;
  try {
    await cloud.watchUser(u => {
      cloudUser = u; cloudReady = true;
      sync.stop(); projectSync.stop();
      if (u) { localStorage.setItem(CLOUD_FLAG, '1'); projectSync.start(u.email); } else cloudStatus = 'off';
      showCloud();
    });
  } catch (e) { console.warn('connexion', e); setTimeout(startCloud, 15000); } // hors ligne au démarrage
  cloudStarting = false;
}
addEventListener('online', () => { if (cloudUser) { sync.stop(); projectSync.start(cloudUser.email); } else if (wasConnected()) startCloud(); });
addEventListener('offline', () => { if (cloudUser) { cloudStatus = 'offline'; showCloud(); } });

// --- Projets ---
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function openProjects() {
  openSheet('projects', 'Mes projets', body => {
    const info = p => {
      const others = (p.membres?.length || 1) - 1, a = cloudUser ? projectSync.access(p) : p.rev ? 'ok' : 'local';
      return a === 'local' ? 'Sur ce téléphone seulement' : a === 'other' ? 'Lié à un autre compte' : a === 'lost' ? 'N\'est plus partagé avec toi'
        : others ? `Partagé · ${others + 1} personnes` : 'Enregistré en ligne';
    };
    body.innerHTML = `${accountHtml()}
      <div class="list">${projects.allProjects().map(p => `
        <div class="li ${p.id === projects.currentId ? 'on' : ''}" data-p="${esc(p.id)}">
          <div class="grow"><div class="t">${esc(p.nom)}</div><div class="s">${info(p)}</div></div>
          ${cloudUser ? '<button class="ib" data-act="share" title="Partager">👥</button>' : ''}
          <button class="ib" data-act="rename" title="Renommer">✏️</button>
          <button class="ib" data-act="del" title="Supprimer">🗑</button>
        </div>`).join('')}</div>
      <button class="btn block primary" data-newproj>＋ Nouveau projet</button>
      <p class="hint">Dessine le plan d'un autre appartement, à partir d'une photo du plan ou de ses mesures.</p>`;
    bindAccount(body);
    body.querySelector('[data-newproj]').onclick = newProject;
    body.querySelectorAll('[data-p]').forEach(el => el.onclick = e => {
      const p = projects.project(el.dataset.p), act = e.target.closest('button')?.dataset.act;
      if (act === 'rename') {
        const n = prompt('Nom du projet :', p.nom)?.trim().slice(0, 60);
        if (n) { projects.updateProject(p.id, { name: n }); projectSync.localChange(); refreshSheet(); }
      } else if (act === 'del') removeProject(p);
      else if (act === 'share') {
        if (projectSync.access(p) === 'ok') openShare(p.id);
        else if (projectSync.access(p) === 'local') toast('Ouvre d\'abord ce projet pour l\'enregistrer en ligne', 3500);
        else toast('Ce projet n\'est pas accessible avec ce compte', 3500);
      } else if (p.id === projects.currentId) closeSheet();
      else goToProject(p.id);
    });
  });
}
function newProject() {
  closeModal(); closeSheet();
  openPlanEditor({ toast, onSave: (plan, name) => goToProject(projects.createProject({ name, plan })) });
}
function editPlan() {
  closeSheet();
  openPlanEditor({
    plan: PLAN, name: projects.current().nom, toast,
    onSave(plan, name) { projects.updateProject(projects.currentId, { plan, name }); return goToProject(projects.currentId); },
  });
}
function removeProject(p) {
  if (projects.allProjects().length === 1) return toast('Il faut garder au moins un projet');
  const online = cloudUser && projectSync.access(p) === 'ok';
  if (p.rev && !cloudUser) return toast('Connecte-toi pour supprimer un projet enregistré en ligne', 3500);
  const others = online && p.membres.length > 1;
  if (!confirm(!online ? `Supprimer « ${p.nom} » et toutes ses versions de ce téléphone ?`
    : !projectSync.isOwner(p) ? `Quitter le projet « ${p.nom} » ? Les autres personnes le gardent.`
    : `Supprimer « ${p.nom} » et toutes ses versions${others ? ', pour toutes les personnes du projet' : ', sur tous tes appareils'} ?`)) return;
  projectSync.remove(p.id).catch(e => { console.warn('projets', e); toast('Suppression impossible, vérifie ta connexion', 3500); });
}
function openShare(id) {
  openSheet('share', 'Partager le projet', body => {
    const p = projects.project(id); if (!p) return closeSheet();
    const owner = projectSync.isOwner(p);
    body.innerHTML = `
      <p class="hint" style="margin:0 0 10px">Ces personnes voient et modifient « ${esc(p.nom)} » avec toi. Elles se connectent avec l'adresse Google indiquée ici.</p>
      <div class="list">${p.membres.map(m => `<div class="li"><div class="grow"><div class="t">${esc(m)}</div><div class="s">${m === p.proprietaire ? 'A créé le projet' : 'Peut modifier'}</div></div>
        ${owner && m !== p.proprietaire ? `<button class="ib" data-rm="${esc(m)}" title="Retirer">✕</button>` : ''}</div>`).join('')}</div>
      ${owner ? '<button class="btn block primary" data-add>＋ Ajouter une personne</button>' : '<p class="hint">Seule la personne qui a créé le projet peut ajouter ou retirer quelqu\'un.</p>'}
      <button class="btn block" data-link>🔗 Envoyer le lien de l'app</button>`;
    const act = p => p.then(() => refreshSheet(), e => { console.warn('projets', e); toast('Impossible pour le moment, vérifie ta connexion', 3500); });
    const add = body.querySelector('[data-add]');
    if (add) add.onclick = () => {
      if (p.membres.length >= 10) return toast('10 personnes au maximum');
      const m = prompt('Adresse Google de la personne :')?.trim().toLowerCase();
      if (!m) return;
      if (!EMAIL.test(m)) return toast('Cette adresse n\'a pas l\'air correcte');
      act(projectSync.invite(id, m).then(() => toast('Ajouté. Envoie-lui maintenant le lien de l\'app.', 3500)));
    };
    body.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      if (confirm(`Retirer ${b.dataset.rm} du projet ?`)) act(projectSync.removeMember(id, b.dataset.rm));
    });
    body.querySelector('[data-link]').onclick = () => {
      const url = location.origin + location.pathname;
      if (navigator.share) navigator.share({ title: document.title, url }).catch(() => {});
      else navigator.clipboard?.writeText(url).then(() => toast('Lien copié'), () => toast(url, 6000));
    };
  });
}

// --- Atelier ---
function startWorkshop(ct, opts = {}) {
  closeSheet();
  openWorkshop(ct, {
    isNew: opts.isNew,
    save(newCt) {
      const i = store.customTypes.findIndex(c => c.id === newCt.id);
      if (i >= 0) store.customTypes[i] = newCt; else store.customTypes.push(newCt);
      registerCustom(newCt);
      thumbs.delete('custom:' + newCt.id);
      // mettre à jour les meubles déjà posés (parties ajoutées / retirées)
      for (const v of store.versions) for (const it of v.items) if (it.type === 'custom:' + newCt.id) {
        for (const [k, p] of Object.entries(newCt.parts)) it.parts[k] ||= { mat: p.mat, color: p.color, gloss: p.gloss };
        for (const k of Object.keys(it.parts)) if (!newCt.parts[k]) delete it.parts[k];
      }
      const old = opts.replaceItemId && cur().items.find(it => it.id === opts.replaceItemId);
      if (old) { // la copie remplace le meuble d'origine, au même endroit
        const fresh = newItem('custom:' + newCt.id);
        Object.assign(old, { type: fresh.type, w: fresh.w, d: fresh.d, h: fresh.h, parts: fresh.parts });
        delete old.noHandles; // repris dans les formes de l'atelier
        saveStore(); rebuildScene(); commit(); select(old.id);
        toast(`« ${newCt.label} » enregistré dans Mes créations`);
      } else {
        saveStore(); rebuildScene();
        if (i < 0) { addItem('custom:' + newCt.id); toast(`« ${newCt.label} » ajouté — il est aussi dans Mes créations`); }
        else { commit(); toast('Meuble mis à jour'); }
      }
    },
    toast, requestThumb,
    remove(id) {
      const used = store.versions.some(v => v.items.some(it => it.type === 'custom:' + id));
      if (used && !confirm('Ce meuble est utilisé dans tes versions. Le supprimer partout ?')) return false;
      sync.noteDeleted('creations', id);
      store.customTypes = store.customTypes.filter(c => c.id !== id);
      for (const v of store.versions) v.items = v.items.filter(it => it.type !== 'custom:' + id);
      unregisterCustom(id); saveStore(); rebuildScene(); resetHistory();
      return true;
    },
    materialEditor,
  });
}

// =============================================================================
//  CAPTURE POUR L'IA
// =============================================================================
const STYLES = ['', 'scandinave', 'japandi', 'moderne et épuré', 'bohème chic', 'industriel', 'méditerranéen', 'classique chic / haussmannien', 'mid-century vintage', 'cosy et chaleureux'];
const LIGHTS = { jour: 'lumière naturelle douce de journée qui entre par les fenêtres', soir: 'ambiance du soir, lampes allumées, lumière chaude et tamisée' };

function describeSpec(label, spec) {
  const m = MATERIALS[spec.mat]?.label.toLowerCase() || spec.mat;
  return `${label.toLowerCase()} en ${m} ${colorName(spec.color)} ${glossName(spec.gloss ?? 0.3)}`;
}
function visibleItems() {
  camera.updateMatrixWorld();
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return cur().items.filter(it => {
    const o = itemObjs.get(it.id); if (!o) return false;
    return fr.intersectsBox(new THREE.Box3().setFromObject(o.children[0]));
  });
}
function buildPrompt(style, light) {
  const v = cur();
  const items = visibleItems();
  const room = roomAt(controls.target.x, controls.target.z);
  const lines = new Map();
  for (const it of items) {
    const def = CATALOG[it.type];
    const parts = itemParts(it).map(p => describeSpec(partLabel(it, p), partSpec(it, p)));
    if (it.noHandles) parts.push('façades lisses sans poignées');
    const dims = `${Math.round(it.w * 100)}×${Math.round(it.d * 100)} cm, ${Math.round(it.h * 100)} cm de haut`;
    const key = `${def.label} (${dims})${parts.length ? ' : ' + parts.join(', ') : ''}`;
    lines.set(key, (lines.get(key) || 0) + 1);
  }
  const floorSpec = room ? v.floors[room.id] || room.floor : null;
  const wallSpec = v.walls['*'] || DEFAULT_WALL;
  const wallCounts = {};
  for (const [k, s] of Object.entries(v.walls)) if (k !== '*') { const d = `${WALL_MATERIALS[s.mat]?.label.toLowerCase()} ${colorName(s.color)}`; wallCounts[d] = (wallCounts[d] || 0) + 1; }
  const out = [];
  out.push(`Transforme cette image 3D (une maquette simplifiée${room ? ` de la pièce « ${room.name} »` : ''}) en une photo d'intérieur photoréaliste.`);
  out.push(`Garde EXACTEMENT le même cadrage et le même point de vue, la même architecture (murs, portes, fenêtres) et la même place, taille et orientation pour chaque meuble. N'ajoute pas et ne retire pas de gros meubles.`);
  out.push(`Remplace chaque forme simplifiée par un vrai meuble du même type, en respectant les couleurs et matières indiquées.`);
  if (view !== 'eye') out.push(`L'image est une vue en coupe sans plafond (comme une maison de poupée) : garde ce principe et ce point de vue.`);
  else out.push(`C'est une vue à hauteur d'yeux : si le plafond devait apparaître, il est blanc.`);
  if (style) out.push(`Style de décoration souhaité : ${style}.`);
  out.push(`Lumière : ${LIGHTS[light]}.`);
  out.push('');
  out.push('Ce qu\'on voit sur l\'image :');
  if (floorSpec) out.push(`- Sol : ${FLOOR_MATERIALS[floorSpec.mat]?.label.toLowerCase()} ${colorName(floorSpec.color)} ${glossName(floorSpec.gloss ?? 0.3)}`);
  out.push(`- Murs : ${WALL_MATERIALS[wallSpec.mat]?.label.toLowerCase()} ${colorName(wallSpec.color)} ${glossName(wallSpec.gloss ?? 0.1)}${Object.keys(wallCounts).length ? ` (avec un ou plusieurs murs : ${Object.keys(wallCounts).join(', ')})` : ''}`);
  for (const [k, n] of lines) out.push(`- ${n > 1 ? n + ' × ' : ''}${k}`);
  out.push('');
  out.push('Si je joins d\'autres photos (meubles précis, ambiance), utilise-les pour les objets correspondants.');
  out.push('Rendu : photo de magazine de décoration, grand angle, textures réalistes, ombres douces, quelques petits objets de déco discrets.');
  return out.join('\n');
}
function captureImage() {
  const hadOutline = outline?.visible;
  if (outline) outline.visible = false;
  const gridWas = grid.visible; grid.visible = false;
  const w0 = canvas.clientWidth, h0 = canvas.clientHeight;
  const k = 1600 / Math.max(w0, h0);
  const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(w0 * k), Math.round(h0 * k), false);
  updateWalls();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  renderer.setPixelRatio(pr);
  renderer.setSize(w0, h0, false);
  if (outline) outline.visible = hadOutline;
  grid.visible = gridWas;
  dirty = true;
  return url;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
function openCapture() {
  const url = captureImage();
  let style = localStorage.getItem('sajun-home:style') || '', light = 'jour';
  openModal('Capture pour l\'IA', `
    <img class="shot" src="${url}" alt="Capture">
    ${view !== 'eye' ? '<p class="hint">💡 Pour un rendu plus réaliste, passe en vue « À hauteur » avant de capturer.</p>' : ''}
    <div class="section"><h3>Style</h3><div class="row scroll">${STYLES.map(s => `<button class="chip ${s === style ? 'on' : ''}" data-style="${s}">${s || 'Libre'}</button>`).join('')}</div></div>
    <div class="section"><h3>Lumière</h3><div class="row"><button class="chip on" data-light="jour">☀️ Jour</button><button class="chip" data-light="soir">🌙 Soir</button></div></div>
    <div class="section"><h3>Prompt (modifiable)</h3><textarea id="prompt"></textarea></div>
    <button class="btn block primary" id="cap-share">📤 Partager l'image (vers Gemini)</button>
    <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" id="cap-copy">📋 Copier le prompt</button><button class="btn" style="flex:1" id="cap-dl">⬇️ Enregistrer l'image</button></div>
    <div class="section"><h3>Comment faire</h3><ol class="steps">
      <li>Ouvre l'app <b>Gemini</b> (gratuite) et démarre une conversation.</li>
      <li>Ajoute l'image (bouton « Partager », ou depuis ta galerie).</li>
      <li>Colle le prompt (il est copié automatiquement quand tu partages).</li>
      <li>Option : ajoute des photos de meubles ou d'ambiances que tu aimes.</li>
      <li>Demande ensuite des retouches : « mets un canapé en velours », « plus de plantes »…</li>
    </ol></div>`, body => {
    const ta = body.querySelector('#prompt');
    const regen = () => { ta.value = buildPrompt(style, light); };
    regen();
    body.querySelectorAll('[data-style]').forEach(b => b.onclick = () => {
      style = b.dataset.style; localStorage.setItem('sajun-home:style', style);
      body.querySelectorAll('[data-style]').forEach(x => x.classList.toggle('on', x === b)); regen();
    });
    body.querySelectorAll('[data-light]').forEach(b => b.onclick = () => {
      light = b.dataset.light; body.querySelectorAll('[data-light]').forEach(x => x.classList.toggle('on', x === b)); regen();
    });
    const blobP = fetch(url).then(r => r.blob());
    const fname = `amenagement-${cur().name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.jpg`;
    body.querySelector('#cap-copy').onclick = async () => toast(await copyText(ta.value) ? 'Prompt copié ✔' : 'Copie impossible : sélectionne le texte à la main');
    body.querySelector('#cap-dl').onclick = async () => downloadBlob(await blobP, fname);
    body.querySelector('#cap-share').onclick = async () => {
      const copied = await copyText(ta.value);
      const file = new File([await blobP], fname, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text: ta.value }); toast(copied ? 'Le prompt est aussi copié : colle-le dans Gemini' : 'Image partagée'); }
        catch (e) { if (e.name !== 'AbortError') toast('Partage impossible, enregistre l\'image'); }
      } else {
        downloadBlob(await blobP, fname);
        toast(copied ? 'Image enregistrée + prompt copié ✔' : 'Image enregistrée');
      }
    };
  });
}

// =============================================================================
//  AIDE
// =============================================================================
function openHelp() {
  openModal('Mode d\'emploi', `<div class="help">
    <button class="btn block primary" data-newproj>📐 Créer le plan de mon appartement</button>
    <p><b>Bouger la vue</b> : glisse un doigt pour tourner, pince pour zoomer, deux doigts pour te déplacer.</p>
    <p><b>👁️ Voir / ✏️ Modifier</b> (en bas) : en mode <b>Voir</b>, tu te promènes sans risque de bouger un meuble par erreur. Passe en <b>Modifier</b> pour changer l'aménagement.</p>
    <p><b>Bouger un meuble</b> (mode Modifier) : touche-le pour le choisir (il s'entoure en orange), puis choisis l'outil dans le panneau : <b>✥ Déplacer</b> (fais-le glisser), <b>⟳ Tourner</b> (fais tourner ton doigt autour) ou <b>⤢ Taille</b> (tire les pastilles). Raccourci : garde le doigt appuyé sur un meuble une demi-seconde puis glisse-le.</p>
    <p><b>Panneau du bas</b> : fais glisser sa poignée vers le bas pour le réduire ou le fermer.</p>
    <p><b>🧲 Aimantation</b> : quand elle est activée (bouton en haut), les meubles se collent aux murs, s'alignent sur les autres meubles et avancent par pas de 5 cm. Désactive-la pour un placement libre.</p>
    <p><b>Changer la taille</b> : outil ⤢ Taille, puis tire les pastilles orange (la bleue règle la hauteur), ou tape les cotes dans le panneau.</p>
    <p><b>Portes</b> : touche une porte pour l'ouvrir ou la fermer.</p>
    <p><b>Couleurs & matières</b> : quand un meuble est sélectionné, ouvre « Couleurs, matière, taille ». Touche un mur ou un sol pour le repeindre.</p>
    <p><b>Vues</b> : « 3D » pour voir l'ensemble, « Plan » pour placer précisément, « À hauteur » pour se mettre dans la pièce.</p>
    <p><b>Versions</b> : le bouton « Version » en haut à gauche permet de créer plusieurs aménagements (« Salon v2 »…), de les copier et de les partager. Tout est enregistré automatiquement dans le téléphone.</p>
    ${cloud.cloudAvailable() ? '<p><b>☁️ En ligne</b> : dans « Version », connecte-toi avec ton compte Google pour retrouver les mêmes versions sur tous vos appareils.</p>' : ''}
    <p><b>Meuble introuvable ?</b> « Meubles » → « Mes créations » → « Créer un meuble » : assemble des formes simples.</p>
    <p><b>Rendu réaliste</b> : « Capture IA » crée une image et un texte à coller dans l'app Gemini (gratuite).</p>
    <p><b>↶</b> annule la dernière action.</p>
  </div>`, body => { body.querySelector('[data-newproj]').onclick = newProject; });
}

// =============================================================================
//  DÉMARRAGE
// =============================================================================
document.querySelectorAll('.views button').forEach(b => b.onclick = () => setView(b.dataset.view));
$('#btn-catalog').onclick = openCatalog;
$('#btn-rooms').onclick = openRooms;
$('#btn-capture').onclick = openCapture;
$('#btn-versions').onclick = openVersions;
$('#btn-undo').onclick = undo;
$('#btn-help').onclick = openHelp;
$('#btn-snap').onclick = () => setSnap(!snapOn);
document.querySelectorAll('.modes button').forEach(b => b.onclick = () => setEditMode(b.dataset.mode === 'edit'));
setEditMode(editMode, true);
$('#btn-snap').classList.toggle('on', snapOn);
addEventListener('keydown', e => {
  if (e.target.matches('input, textarea')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) itemAction(itemById(selectedId), 'del');
  if (e.key === 'Escape') { closeModal(); closeSheet(); }
});

// iPhone : Safari ignore « user-scalable=no ». On bloque nous-mêmes le zoom de la page au pincement
// (sinon toute l'interface grossit et on ne sait plus revenir) ; le pincement dans la 3D reste un zoom de la vue.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
// Un champ texte qui fait remonter la page (clavier iOS) : on la remet en place quand le clavier se ferme.
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input, textarea')) scrollTo(0, 0); }, 50));

loadStore();
resize();
rebuildScene();
resetHistory();
setView('3d');
if (cloud.cloudAvailable() && wasConnected()) startCloud();
if (!localStorage.getItem('sajun-home:seen')) { localStorage.setItem('sajun-home:seen', '1'); setTimeout(openHelp, 600); }

let lastFrame = 0, slowFrames = 0;
(function loop() {
  requestAnimationFrame(loop);
  const moved = controls.update();
  for (const d of apt.doors) {
    const r = d.pivot.rotation.y, diff = d.target - r;
    if (Math.abs(diff) > 0.002) { d.pivot.rotation.y = r + diff * 0.25; dirty = true; }
    else if (diff !== 0) { d.pivot.rotation.y = d.target; dirty = true; }
  }
  if ((dirty || moved) && handles.length) updateHandleScale();
  if (dirty || moved) { dirty = false; updateWalls(); renderer.render(scene, camera); adaptQuality(); }
  else lastFrame = 0;
})();
// Si l'appareil peine (images > ~30 ms pendant qu'on bouge la vue), on baisse un peu la résolution.
function adaptQuality() {
  const now = performance.now();
  if (lastFrame) {
    const dt = now - lastFrame;
    slowFrames = dt > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 25 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.25); slowFrames = 0;
      renderer.setPixelRatio(pixelRatio); resize();
    }
  }
  lastFrame = now;
}

// accès de débogage
window.app = { sync, projects, projectSync, scene, camera, controls, store: () => store, cur, setView, CATALOG, PLAN, THREE, select, addItem, placeItem, apt: () => apt, openSurfaceSheet };
