import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as projects from './projects.js';
import { CATALOG, CATEGORIES, BRANDS, NO_PARTNER, FIXED, buildFurniture, catalogSections, registerCustom, unregisterCustom } from './catalog.js';
import { MATERIALS, FLOOR_MATERIALS, WALL_MATERIALS, SURFACE_GROUPS, PATTERN_KEYS, PALETTE, makeMaterial, colorName, texturePreview, patternPreview, describeSurface, cellSize, WOODS, lookOf, setLook, sameLook, describeLook } from './materials.js';
import { hiddenNames } from './search-names.js';
import { ACCENT, LIFT } from './theme.js';
import { icon } from './icons.js';
import { buildApartment, DEFAULT_WALL, polygonArea, planBounds, openingKey } from './apartment.js';
import { createNavigation } from './navigation.js';
import { walkMap } from './walk.js';
import { openWorkshop } from './workshop.js';
import { openPlanEditor, isEditable } from './plan-editor.js';
import { GROUND, SLAB, levelsOf, levelName, levelTag } from './plan-draw.js';
import { gapsAround, collision, PASSAGE } from './distances.js';
import { prepareShot, isSeen, placeText, isRug, rugNotes } from './photo.js';
import { suggestionsFor, SHOP_TYPES } from './suggestions.js';
import { openCompare } from './compare.js';
import { openGuide } from './guide.js';
import { hasClaude, openClaude, openWaiting, catchLink, watchHomes } from './from-claude.js';
import { createWalls } from './walls.js';
import { canRestore, restore } from './plan-edit.js';
import { createSync } from './sync.js';
import { clean } from './clean.js';
import * as cloud from './cloud.js';
import * as update from './update.js';
import * as install from './install.js';

const { PLAN } = projects; // le plan du projet ouvert
// Les étages, du plus bas au plus haut (un seul pour un appartement). `level` est celui qu'on regarde et qu'on
// aménage : son sol est toujours à la hauteur 0, les étages d'en dessous sont montrés plus bas.
const LEVELS = levelsOf(PLAN), ROOMS = LEVELS.flatMap(l => l.rooms);
let level = LEVELS.find(l => l.id === GROUND);
const levelIdOf = item => item.level ?? GROUND; // un meuble dont l'étage n'existe plus reste enregistré, sans être montré
const isHere = item => levelIdOf(item) === level.id;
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
  for (const r of ROOMS) f[r.id] = { gloss: 0.3, ...r.floor };
  return f;
}
function newItem(type, o = {}, wallHeight = PLAN.wallHeight) {
  const def = CATALOG[type];
  const [w, d, h] = def.dims;
  const parts = {};
  for (const [k, p] of Object.entries(def.parts)) parts[k] = { mat: p.mat, color: p.color, gloss: p.gloss ?? 0.3 };
  const it = { id: uid(), type, x: 0, z: 0, y: def.y ?? (def.mount === 'ceiling' ? wallHeight - h : 0), rot: 0, w, d, h, parts };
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
const { SCHEMA } = projects;
const BACKUP_KEY = projects.backupKey();
function migrate(st) {
  const from = st.schema || 1;
  if (from < SCHEMA) {
    try { localStorage.setItem(`${BACKUP_KEY}-schema${from}`, JSON.stringify(st)); } catch {}
  }
  // schéma 1 → 2 : champs ajoutés au fil du temps (portes, sols, murs, créations)
  st.customTypes = clean(st.customTypes || []);
  st.versions = st.versions.map(v => migrateVersion(v, from));
  st.schema = SCHEMA;
  return st;
}
// Une version seule (aussi utilisée pour celles qui arrivent de la base en ligne)
function migrateVersion(v, from = 1) {
  v = clean(v); // elle peut venir d'un projet partagé ou d'un fichier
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
let saveTimer = null, saveFailed = false; // saveFailed : le travail n'existe qu'à l'écran, ne pas recharger
function writeStore() {
  saveTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(store)); saveFailed = false; }
  catch (e) { saveFailed = true; toast('Sauvegarde impossible (mémoire pleine ?)'); }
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
const itemById = id => moving?.item.id === id ? moving.item : cur().items.find(i => i.id === id);

// --- Annuler ---
let undoStack = [], lastSnap = null;
function resetHistory() { undoStack = []; lastSnap = JSON.stringify({ ...cur(), updated: 0 }); updateUndo(); }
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
  if (moving) return endDraft(false);
  if (walls.draft) return walls.end(false);
  if (!undoStack.length) return;
  const prev = undoStack.pop();
  if (prev.plan) { changePlan(prev.plan); updateUndo(); refreshSheet(); toast('Annulé'); return; }
  if (prev.model) { undoModel(prev); refreshSheet(); toast('Annulé'); return; }
  lastSnap = prev;
  const v = JSON.parse(prev); v.updated = Date.now();
  const before = new Map(cur().items.map(i => [i.id, JSON.stringify(i)])), after = new Set(v.items.map(i => i.id));
  const touched = v.items.find(i => before.get(i.id) !== JSON.stringify(i)) || cur().items.find(i => !after.has(i.id));
  store.versions[store.versions.findIndex(x => x.id === v.id)] = v;
  saveStore();
  if (!touched || isHere(touched) || !showLevel(levelIdOf(touched))) rebuildScene(); // on montre l'étage où ça change
  updateUndo();
  if (sheetState.mode === 'item' && !itemById(selectedId)) closeSheet(); else refreshSheet();
  toast('Annulé');
}
// --- Le plan change (murs, portes, fenêtres : voir walls.js) ---
// Affiche un plan sans rien enregistrer ; seuls les étages différents sont reconstruits.
function showPlan(plan) {
  const next = levelsOf(plan), seen = focused?.id;
  for (const k of Object.keys(PLAN)) delete PLAN[k];
  Object.assign(PLAN, plan);
  for (const l of LEVELS) {
    const n = next.find(q => q.id === l.id), same = JSON.stringify([l.rooms, l.walls]) === JSON.stringify([n.rooms, n.walls]);
    Object.assign(l, n); if (same) continue;
    scene.remove(l.apt.group); l.apt.group.traverse(o => o.geometry?.dispose());
    for (const w of l.apt.walls) if (!w.data.railing) { w.arr[4].dispose(); w.arr[5].dispose(); }
    l.apt = buildApartment(l); l.apt.group.visible = false; scene.add(l.apt.group);
  }
  apt = level.apt;
  ROOMS.splice(0, Infinity, ...LEVELS.flatMap(l => l.rooms)); allDoors.splice(0, Infinity, ...LEVELS.flatMap(l => l.apt.doors));
  bounds.copy(planBounds({ rooms: ROOMS })); spots.clear(); labelled = null;
  focused = ROOMS.find(r => r.id === seen) || null;
  layoutLevels(); applySurfaces();
  for (const d of allDoors) d.pivot.rotation.y = d.target; // une porte fermée le reste
}
// Garde un nouveau plan, dans l'appareil et en ligne. Les rideaux suivent leur fenêtre, dans toutes les versions.
function changePlan(plan) {
  const old = { ...PLAN };
  try { projects.updateProject(projects.currentId, { plan }); }
  catch (e) { console.warn('plan', e); toast('Enregistrement impossible (mémoire pleine ?)', 4000); return null; }
  const spot = (levels, item) => {
    for (const [i, w] of (levels.find(l => l.id === levelIdOf(item))?.walls || []).entries()) {
      const o = w.openings?.find((o, k) => openingKey(o, i, k) === item.win); if (!o) continue;
      const L = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]); return [0, 1].map(k => w.from[k] + (w.to[k] - w.from[k]) * o.at / L);
    }
  };
  const before = levelsOf(old); showPlan(plan);
  for (const v of store.versions) for (const it of v.items) if (it.win) {
    const a = spot(before, it), b = spot(LEVELS, it); if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) continue;
    it.x = round3(it.x + b[0] - a[0]); it.z = round3(it.z + b[1] - a[1]); v.updated = Date.now();
  }
  lastSnap = JSON.stringify({ ...cur(), updated: 0 });
  saveStore(); projectSync.localChange(); rebuildScene();
  return old;
}
function keepPlan(plan, msg) {
  commit(); const old = changePlan(plan); if (!old) return;
  undoStack.push({ plan: old }); updateUndo(); toast(msg, 5000, true);
}
function updateUndo() { $('#btn-undo').hidden = !undoStack.length; }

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
scene.background = new THREE.Color('#ffffff');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const bounds = planBounds({ rooms: ROOMS });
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
const controls = createNavigation(camera, canvas, { // les gestes : voir navigation.js
  onStart() { setFresh(false); },
  onArrive() { stepMark.visible = false; showCeiling(); if (sheetState.mode) keepInView(); },
});
const stepMark = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
stepMark.visible = false; stepMark.raycast = () => {};
scene.add(stepMark); // en visite : là où on va

for (const l of LEVELS) { l.apt = buildApartment(l); l.apt.group.visible = false; scene.add(l.apt.group); }
let apt = level.apt;
const allDoors = LEVELS.flatMap(l => l.apt.doors);
const itemsGroup = new THREE.Group();
scene.add(itemsGroup);
const belowGroup = new THREE.Group(); // escaliers des étages d'en dessous, vus par leur trémie
scene.add(belowGroup);
// Le terrain cache le sous-sol quand on regarde un étage au-dessus du sol
const ground = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: scene.background, toneMapped: false }));
ground.visible = false; scene.add(ground);
const grid = new THREE.GridHelper(Math.ceil(Math.max(size.x, size.y)) + 4, Math.ceil(Math.max(size.x, size.y)) + 4, '#c4c6cc', '#dfe0e4');
grid.position.set(Math.round(center.x), 0.006, Math.round(center.y));
grid.material.transparent = true; grid.material.opacity = 0.5; grid.material.depthWrite = false;
grid.visible = false;
scene.add(grid);

let dirty = true;
let compare = null; // écran « Comparer » ouvert (compare.js)
let homeTheta = 0; // rotation de la vue bien droite, repère de la boussole
let viewFresh = false; // la vue n'a pas encore été bougée à la main depuis le dernier cadrage
function setFresh(on) { viewFresh = on; $('#btn-recenter').classList.toggle('off', on); }
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (compare) { renderer.setSize(w, h, false); camera.aspect = compare.aspect(); camera.updateProjectionMatrix(); dirty = true; return; }
  const oldAspect = camera.aspect;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (camera.view?.enabled) applyShift();
  dirty = true;
  // téléphone tourné : on recadre si la vue n'a pas été touchée
  if (viewFresh && view !== 'eye' && (oldAspect < 1) !== (camera.aspect < 1)) setView(view, focused, 0);
  if (view === 'eye' && (oldAspect < 1) !== (camera.aspect < 1)) controls.setFov(eyeFov());
}
addEventListener('resize', resize);
new ResizeObserver(resize).observe(canvas);
visualViewport?.addEventListener('resize', resize);

// --- Vues ---
let view = '3d', focused = null; // focused : la pièce dont on s'est approché
let wallMode = localStorage.getItem('sajun-home:walls') || 'auto';

function roomBox(room) {
  const b = new THREE.Box2();
  for (const [x, z] of room.polygon) b.expandByPoint(new THREE.Vector2(x, z));
  return b;
}
function roomAt(x, z) {
  return level.rooms.find(r => inPolygon(r.polygon, x, z));
}
function inPolygon(p, x, z) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  }
  return inside;
}

function nearestRoom(x, z) { // la pièce qu'on regarde
  return roomAt(x, z) || [...level.rooms].sort((a, b) => roomBox(a).distanceToPoint(new THREE.Vector2(x, z)) - roomBox(b).distanceToPoint(new THREE.Vector2(x, z)))[0];
}
// Recule jusqu'à ce que tout le logement tienne dans l'écran, coins de devant et haut des murs compris
function wholeDistance(b, target, dir, dist, fov) {
  const cam = new THREE.PerspectiveCamera(fov, camera.aspect, 0.05, 200), p = new THREE.Vector3();
  const corners = [b.min.x, b.max.x].flatMap(x => [b.min.y, b.max.y].flatMap(z => [0, level.wallHeight].map(y => [x, y, z])));
  for (let i = 0; i < 20; i++, dist *= 1.04) {
    cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld();
    if (corners.every(c => Math.abs(p.set(...c).project(cam).x) < 0.98)) break;
  }
  return dist;
}
// Dans une pièce : un champ large, encore plus quand le téléphone est debout (sinon on regarde par une fente)
const eyeFov = () => THREE.MathUtils.clamp(2 * Math.atan(Math.tan(28 * DEG) / camera.aspect) / DEG, 62, 82);
// Le plafond, seulement quand on est dans une pièce (une fois arrivé)
function showCeiling() { for (const l of LEVELS) l.apt.ceiling.visible = l === level && view === 'eye'; dirty = true; }
// On « vole » d'une vue à l'autre pour ne pas perdre ses repères ; ms = 0 : sans animation
function setView(mode, room = null, ms = 700) {
  view = mode; focused = mode === 'eye' ? null : room; walking = null;
  if (mode !== 'eye') showCeiling();
  updateChrome();
  const b = room ? roomBox(room) : bounds;
  const c = b.getCenter(new THREE.Vector2()), s = b.getSize(new THREE.Vector2());
  // téléphone en portrait + appart plus large que profond : on le présente « debout »
  const turn = camera.aspect < 0.9 && s.x > s.y * 1.15;
  const sw = turn ? s.y : s.x, sd = turn ? s.x : s.y; // largeur / profondeur à l'écran
  const fov = mode === 'eye' ? eyeFov() : 50, tanH = Math.tan(fov * DEG / 2);
  const target = new THREE.Vector3(c.x, 0, c.y), position = target.clone();
  grid.visible = mode === 'plan';
  if (mode !== 'eye') { // on peut s'éloigner un peu plus que la vue d'ensemble, mais pas perdre l'appart
    const all = bounds.getSize(new THREE.Vector2());
    controls.limits.maxR = Math.max(all.x, all.y) / Math.min(camera.aspect, 1) / (2 * tanH) * 1.5 + 3;
    controls.limits.area = bounds.clone().expandByScalar(0.5);
  }
  if (mode === 'plan') {
    const dist = Math.max(sw / camera.aspect, sd) / (2 * tanH) * 1.12 + 0.5;
    position.add(new THREE.Vector3(turn ? 0.001 : 0, dist, turn ? 0 : 0.001));
  } else if (mode === '3d') {
    const dist = Math.max(sw / Math.min(camera.aspect, 1.6), sd) / (2 * tanH) * (turn ? 1.16 : 1.02) * (compare ? 1.2 : 1) + (turn ? 1.8 : 2);
    const dir = (turn ? new THREE.Vector3(0.9, 1, -0.12) : new THREE.Vector3(0.12, 1, 0.9)).normalize();
    position.addScaledVector(dir, room ? dist : wholeDistance(b, target, dir, dist, fov));
  } else {
    const r = room || nearestRoom(controls.target.x, controls.target.z);
    const rc = roomBox(r).getCenter(new THREE.Vector2()), [px, pz] = floorMap().start(r);
    position.set(px, 1.55, pz);
    target.set(rc.x + (rc.x - px) * 0.2, 1.15, rc.y + (rc.y - pz) * 0.2);
    hintOnce('visite', 'Glisse pour regarder autour de toi. Garde le doigt sur « Avancer » pour marcher.');
  }
  $('#btn-forward').hidden = mode !== 'eye';
  homeTheta = controls.go(mode, position, target, fov, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);
  setFresh(!room); // dans une pièce, la boussole ramène à tout l'appart
  dirty = true;
}
// Où l'on peut marcher à cet étage, avec les meubles tels qu'ils sont maintenant (voir walk.js)
function floorMap() {
  const below = levelAt(-1);
  const items = cur().items.filter(i => CATALOG[i.type] && levelIdOf(i) === level.id).filter(i => { // ce qui gêne un corps debout : ni les tapis, ni les plafonniers, ni ce qui est plat contre un mur
    const def = CATALOG[i.type], y = i.y || 0;
    return !def.window && !def.stairs && def.mount !== 'ceiling' && y + i.h > 0.12 && y < 1.7 && !(def.mount === 'wall' && i.d < 0.3);
  });
  const leaves = apt.doors.map(d => { const b = new THREE.Box3().setFromObject(d.pivot), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); return { x: c.x, z: c.z, w: s.x, d: s.z }; });
  return walkMap({ leaves, rooms: level.rooms, walls: level.walls, wallThickness: level.wallThickness, items: [...items, ...stairsOf(level)], holes: below ? stairsOf(below).map(stairWell) : [] });
}
// En visite : le bouton « Avancer » fait marcher droit devant tant qu'on appuie (un petit pas si on le touche)
let walking = null;
function walkStep() {
  const now = performance.now(), dt = Math.min(now - walking.last, 60); walking.last = now;
  if (walking.released && now - walking.t0 > 450) { walking = null; return; }
  const p = camera.position, d = 1.5 * Math.min(1, (now - walking.t0 + 60) / 250) * dt / 1000; // on démarre en douceur
  const [x, z] = walking.map.step(p.x, p.z, -Math.sin(controls.theta) * d, -Math.cos(controls.theta) * d);
  if (x === p.x && z === p.z) return;
  controls.moveBy(x - p.x, z - p.z); setFresh(false);
}
// En visite : marcher jusqu'au point touché, en contournant les meubles
function walkTo(p) {
  const path = floorMap().path([camera.position.x, camera.position.z], [p.x, p.z]), end = path.at(-1);
  if (!end || Math.hypot(end[0] - camera.position.x, end[1] - camera.position.z) < 0.1) return;
  stepMark.position.set(end[0], p.y + 0.02, end[1]); stepMark.visible = true;
  setFresh(false);
  controls.walkAlong(path);
}
// En marchant, les portes fermées s'ouvrent devant soi et se referment derrière. Rien n'est enregistré.
function passDoors() {
  for (const d of apt.doors) {
    const q = d.pivot.getWorldPosition(new THREE.Vector3()), far = Math.hypot(q.x - camera.position.x, q.z - camera.position.z);
    if (view !== 'eye' || far > 1.7) d.passing = false; else if (far < 1.4 && (walking || controls.walking)) d.passing = true;
  }
}
// Les boutons autour de l'appart suivent la vue : tout l'appart, une pièce, ou la visite
const HOME = LEVELS.length > 1 ? 'la maison' : 'l\'appart';
const wholeName = () => LEVELS.length > 1 ? 'Toute la maison' : 'Tout l\'appart';
function updateChrome() {
  const back = $('#btn-back'), plan = $('#btn-plan');
  back.hidden = view !== 'eye' && !focused; $('#btn-versions').hidden = !back.hidden;
  back.textContent = view === 'eye' ? '‹ Sortir' : `‹ ${wholeName()}`;
  plan.hidden = view === 'eye'; plan.classList.toggle('on', view === 'plan');
  plan.textContent = view === 'plan' ? '3D' : 'Plan';
  plan.setAttribute('aria-label', view === 'plan' ? 'Revenir à la vue 3D' : 'Voir le plan de dessus');
}
function goBack() {
  if (view === 'eye') { const r = nearestRoom(camera.position.x, camera.position.z); view = '3d'; openRoom(r); }
  else { closeSheet(); setView(view); }
}
// Le point d'une pièce le plus loin de ses murs : c'est là qu'on écrit son nom
const spots = new Map();
function roomSpot(room) {
  if (!spots.has(room)) {
    const b = roomBox(room), p = room.polygon, N = 14; let best = null;
    for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
      const x = b.min.x + (b.max.x - b.min.x) * i / N, z = b.min.y + (b.max.y - b.min.y) * j / N;
      if (roomAt(x, z) !== room) continue;
      let d = Infinity;
      p.forEach(([ax, az], k) => { const [bx, bz] = p[(k + 1) % p.length], L = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L)); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); });
      d -= Math.hypot(x - (b.min.x + b.max.x) / 2, z - (b.min.y + b.max.y) / 2) * 0.05; // à égalité, vers le milieu
      if (!best || d > best.d) best = { d, x, z };
    }
    const c = b.getCenter(new THREE.Vector2());
    spots.set(room, best ? new THREE.Vector3(best.x, 0, best.z) : new THREE.Vector3(c.x, 0, c.y));
  }
  return spots.get(room);
}
let labelled = null; // étage dont les noms sont affichés
function updateLabels() {
  const el = $('#labels'), show = view !== 'eye' && !selectedId && [null, 'room'].includes(sheetState.mode);
  el.hidden = !show; if (!show) return;
  if (labelled !== level) {
    labelled = level;
    el.innerHTML = level.rooms.map(r => `<button data-room="${esc(r.id)}">${esc(r.name)}</button>`).join('');
    el.querySelectorAll('button').forEach((b, i) => { b.onclick = () => openRoom(level.rooms[i]); b.area = roomArea(level.rooms[i]); });
  }
  const W = canvas.clientWidth, H = canvas.clientHeight, placed = [], p = new THREE.Vector3();
  const list = [...el.children].map((b, i) => ({ b, room: level.rooms[i] })).sort((x, y) => y.b.area - x.b.area);
  for (const { b, room } of list) {
    p.copy(roomSpot(room)).project(camera);
    const w = b.w ||= b.offsetWidth || 60, h = 30, x = (p.x + 1) / 2 * W - w / 2, y0 = (1 - p.y) / 2 * H - h / 2;
    const free = y => placed.every(q => x + w < q.x || q.x + q.w < x || y + h < q.y || q.y + h < y);
    const y = [y0, y0 - 32, y0 + 32].find(free); // deux noms qui se gênent s'écartent un peu ; sinon le plus petit s'efface
    b.hidden = y === undefined || p.z > 1 || room === focused;
    if (b.hidden) continue;
    placed.push({ x, y, w }); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}
function labelAt(e) {
  if ($('#labels').hidden) return null;
  const b = [...$('#labels').children].find(b => { if (b.hidden) return false; const q = b.getBoundingClientRect(); return e.clientX > q.left - 6 && e.clientX < q.right + 6 && e.clientY > q.top - 8 && e.clientY < q.bottom + 8; });
  return b && level.rooms.find(r => r.id === b.dataset.room);
}
// Un petit rappel la première fois qu'on ouvre une vue
function hintOnce(key, msg) {
  if (localStorage.getItem('sajun-home:hint:' + key)) return;
  localStorage.setItem('sajun-home:hint:' + key, '1'); setTimeout(() => toast(msg, 5000), 500);
}

// --- Étages ---
function stairWell(item) { // contour du trou qu'un escalier perce dans l'étage du dessus
  const a = (item.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a);
  return CATALOG[item.type].stairs(item.w, item.d).map(([x, z]) => [item.x + x * c + z * s, item.z - x * s + z * c]);
}
// En haut, l'escalier doit arriver dans une seule pièce, pas à travers un mur (vrai s'il n'y a pas d'étage au-dessus)
const landsWell = item => !levelAt(1) || levelAt(1).rooms.some(r => stairWell(item).every(([x, z]) => inPolygon(r.polygon, x, z)));
// Le meuble est-il posé au-dessus du trou d'un escalier ?
function overWell(item) {
  const below = levelAt(-1); if (!below || CATALOG[item.type].mount || item.type === 'guardrail') return false;
  const a = (item.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a), K = [-0.45, -0.25, 0, 0.25, 0.45];
  return stairsOf(below).map(stairWell).some(well => K.flatMap(i => K.map(j => [i * item.w, j * item.d]))
    .filter(([x, z]) => inPolygon(well, item.x + x * c + z * s, item.z - x * s + z * c)).length > 2);
}
const stairsOf = l => cur().items.filter(i => levelIdOf(i) === l.id && CATALOG[i.type]?.stairs);
const levelAt = d => LEVELS[LEVELS.indexOf(level) + d]; // étage voisin : +1 au-dessus, -1 en dessous
function layoutLevels() {
  if (LEVELS.length < 2) { apt.group.visible = true; return; }
  const here = LEVELS.indexOf(level);
  for (const o of [...belowGroup.children]) { belowGroup.remove(o); disposeObj(o); }
  LEVELS.forEach((l, i) => {
    const { group, walls, roof } = l.apt;
    group.visible = i <= here; group.position.y = l.y - level.y;
    roof.visible = i < here;
    if (i > here) return;
    if (i === here) l.apt.cutCeiling(LEVELS[i + 1] ? stairsOf(l).map(stairWell) : []);
    l.apt.cutFloor(i ? stairsOf(LEVELS[i - 1]).map(stairWell) : []);
    if (i === here) return;
    walls.forEach(w => scaleWall(w, 1));
    const stairs = stairsOf(l);
    l.apt.cutRoof(stairs.map(stairWell));
    for (const it of stairs) {
      const o = makeItemObj(it); o.position.y += l.y - level.y; o.userData.levelId = l.id; belowGroup.add(o);
    }
  });
  ground.visible = level.n >= 0 && LEVELS[0].n < 0;
  if (ground.visible) {
    const c = bounds.getCenter(new THREE.Vector2()), R = 300, under = LEVELS.filter(l => l.n < 0).at(-1);
    const shape = new THREE.Shape([[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, z]) => new THREE.Vector2(c.x + x, z - c.y)));
    for (const it of stairsOf(under)) shape.holes.push(new THREE.Path(stairWell(it).map(([x, z]) => new THREE.Vector2(x, -z))));
    ground.geometry.dispose(); ground.geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    ground.position.y = -level.y - 0.16;
  }
}
// Montre un autre étage, sans bouger la vue. Renvoie faux s'il n'existe pas.
function showLevel(id) {
  const next = LEVELS.find(l => l.id === id);
  if (!next) return false;
  if (next === level) return true;
  if (['item', 'surface', 'wall', 'opening', 'room'].includes(sheetState.mode)) closeSheet();
  selectedId = null; walking = null;
  level = next; apt = level.apt;
  if (focused) focused = nearestRoom(controls.target.x, controls.target.z); // la vue ne bouge pas : la pièce à cet endroit
  rebuildScene(); drawLevelPicker();
  if (view === 'eye') setView('eye', null, 0);
  return true;
}
function drawLevelPicker() {
  const el = $('#levels'); el.hidden = LEVELS.length < 2;
  if (el.hidden) return;
  el.innerHTML = [...LEVELS].reverse().map(l => `<button data-level="${esc(l.id)}" class="${l === level ? 'on' : ''}" aria-pressed="${l === level}" aria-label="${esc(levelName(l))}" title="${esc(levelName(l))}">${levelTag(l)}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { showLevel(b.dataset.level); toast(levelName(level), 1500); });
}

// --- Murs qui s'effacent devant la caméra ---
function scaleWall(w, sy) {
  if (w.group.scale.y !== sy) {
    w.group.scale.y = sy;
    w.group.children.forEach(m => { if (m.userData.kind === 'opening') m.visible = sy === 1; });
  }
  w.low = sy < 0.2;
}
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
  const whole = walls.index;
  for (const w of apt.walls) {
    if (w.data.railing) continue;
    let sy = 1;
    if (view !== 'plan' && w.index !== whole) {
      if (wallMode === 'low') sy = 0.36;
      else if (wallMode === 'auto') {
        const a = { x: w.data.a[0], z: w.data.a[1] }, b = { x: w.data.b[0], z: w.data.b[1] };
        if (view !== 'eye') { // en visite on est dans la pièce : les murs restent entiers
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
    scaleWall(w, sy);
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
  return setLook(own, partSpec(item, basePart(def))); // la partie reprend la couleur de base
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
// Un meuble fait dans l'atelier suit son modèle (« Mes créations ») pour la forme, et pour chaque couleur ou taille
// restée identique à celle du modèle. Ce qui a été changé sur ce meuble-là est à lui : le modèle n'y touche plus.
const modelOf = item => store.customTypes.find(c => 'custom:' + c.id === item.type);
const samePart = (a, b) => !!a && !!b && !a.base && sameLook(a, b);
const ownColors = (item, ct = modelOf(item)) => Object.keys(ct.parts).filter(k => !samePart(partSpec(item, k), ct.parts[k]));
const copiesOf = ct => store.versions.flatMap(v => v.items.filter(it => it.type === 'custom:' + ct.id));
function putModel(ct) {
  const i = store.customTypes.findIndex(c => c.id === ct.id);
  if (i >= 0) store.customTypes[i] = ct; else store.customTypes.push(ct);
  registerCustom(ct); thumbs.delete('custom:' + ct.id);
}
// Change un modèle déjà posé : ses exemplaires suivent, dans toutes les versions, et on peut annuler.
function changeModel(ct) {
  commit();
  const old = store.customTypes.find(c => c.id === ct.id), items = copiesOf(ct), before = items.map(it => [it.id, JSON.stringify([it.parts, it.w, it.d, it.h])]);
  let kept = 0;
  for (const it of items) {
    if (ownColors(it, old).length) kept++;
    for (const [k, p] of Object.entries(ct.parts)) if (!it.parts[k] || samePart(it.parts[k], old.parts[k])) it.parts[k] = lookOf(p);
    for (const k of Object.keys(it.parts)) if (!ct.parts[k]) delete it.parts[k];
    ['w', 'd', 'h'].forEach((k, i) => { if (Math.abs(it[k] - old.dims[i]) < 0.002) it[k] = ct.dims[i]; });
  }
  putModel(ct); undoStack.push({ model: old, before }); modelChanged(items);
  return { count: items.length, kept };
}
function modelChanged(items) {
  for (const v of store.versions) if (v.items.some(it => items.includes(it))) v.updated = Date.now();
  lastSnap = JSON.stringify({ ...cur(), updated: 0 });
  saveStore(); rebuildScene(); updateUndo();
}
function undoModel({ model, before }) {
  const was = new Map(before), items = copiesOf(model).filter(it => was.has(it.id));
  for (const it of items) [it.parts, it.w, it.d, it.h] = JSON.parse(was.get(it.id));
  putModel(model); modelChanged(items);
}
function disposeObj(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
  });
  for (const m of Object.values(obj.userData.mats || {})) m.dispose();
}
function createItemObj(item) {
  if (!isHere(item)) return;
  if (!CATALOG[item.type]) { console.warn('type inconnu', item.type); return; }
  const obj = makeItemObj(item);
  itemsGroup.add(obj);
  itemObjs.set(item.id, obj);
  return obj;
}
function makeItemObj(item) {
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
      rebuildItem(item); commit(); refreshSheet(); toast('Photo ajoutée');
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
  const v = cur(), shown = LEVELS.slice(0, LEVELS.indexOf(level) + 1).map(l => l.apt);
  for (const w of shown.flatMap(a => a.walls)) {
    if (w.data.railing) continue;
    for (const [side, idx] of [['a', 4], ['b', 5]]) {
      const spec = v.walls[w.keys[side]] || v.walls['*'] || DEFAULT_WALL;
      const old = w.arr[idx];
      w.arr[idx] = makeMaterial(spec, 'wall');
      old.dispose();
    }
  }
  for (const f of shown.flatMap(a => a.floors)) {
    const spec = v.floors[f.userData.roomId] || defaultFloors()[f.userData.roomId];
    f.material.dispose();
    f.material = makeMaterial(spec, 'floor');
  }
  applyDoors();
  dirty = true;
}
function applyDoors() {
  const closed = cur().doors || {};
  for (const d of allDoors) d.target = closed[d.key] ? 0 : d.openAngle;
  dirty = true;
}
function toggleDoor(key) {
  for (const d of allDoors) d.passing = false;
  const v = cur(); v.doors ||= {};
  if (v.doors[key]) delete v.doors[key]; else v.doors[key] = true;
  applyDoors(); commit();
  toast(v.doors[key] ? 'Porte fermée' : 'Porte ouverte', 2500, true);
}
function setAllDoors(closed) {
  const v = cur(); v.doors = {};
  if (closed) for (const d of allDoors) v.doors[d.key] = true;
  applyDoors(); commit();
}
function rebuildScene() {
  for (const obj of itemObjs.values()) { itemsGroup.remove(obj); disposeObj(obj); }
  itemObjs.clear();
  cur().items.forEach(createItemObj);
  layoutLevels();
  applySurfaces();
  if (selectedId && !itemById(selectedId)) selectedId = null;
  showOutline();
  $('#version-name').textContent = cur().name;
  checkMissing();
}
// Des meubles inconnus de cette copie de l'app : le navigateur a gardé une ancienne version en mémoire.
// On va chercher la nouvelle, une seule fois, puis on prévient au lieu de les cacher en silence.
const REFRESHED = 'sajun-home:refreshed';
async function checkMissing() {
  const n = cur().items.filter(i => !CATALOG[i.type] && !i.type.startsWith('custom:')).length;
  if (!n) { sessionStorage.removeItem(REFRESHED); return; }
  if (!sessionStorage.getItem(REFRESHED)) {
    sessionStorage.setItem(REFRESHED, '1');
    try { await fetch(location.href, { cache: 'reload' }); if (!isBusy()) return location.reload(); } catch {} // hors ligne
  }
  toast(n > 1 ? `${n} meubles ne s'affichent pas encore : recharge Kutcho dans quelques minutes` : "Un meuble ne s'affiche pas encore : recharge Kutcho dans quelques minutes", 6000);
}

// --- Sélection ---
let selectedId = null, outline = null;
const outlineMat = new THREE.LineBasicMaterial({ color: ACCENT, depthTest: false, transparent: true });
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
const handleMat = new THREE.MeshBasicMaterial({ color: ACCENT, depthTest: false, transparent: true });
const handleMatY = new THREE.MeshBasicMaterial({ color: LIFT, depthTest: false, transparent: true });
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
// Déplacer, tourner ou changer la taille se fait sur un brouillon : rien n'est gardé avant « C'est bon ».
let moving = null; // { item (le brouillon), isNew }
function startDraft(item, isNew = false) {
  moving = { item: isNew ? item : JSON.parse(JSON.stringify(item)), isNew };
  document.body.classList.add('drafting');
  if (view !== 'eye' && !focused) { const room = roomAt(item.x, item.z); if (room) setView(view, room); } // de près, on place mieux
}
function endDraft(keep) {
  const { item, isNew } = moving, v = cur(), at = v.items.findIndex(i => i.id === item.id);
  moving = null; tool = null; drag = null; controls.enabled = true;
  document.body.classList.remove('drafting');
  if (keep) { if (isNew) v.items.push(item); else if (at >= 0) v.items[at] = item; }
  else if (isNew) { const o = itemObjs.get(item.id); if (o) { itemsGroup.remove(o); disposeObj(o); itemObjs.delete(item.id); } }
  else if (at >= 0) rebuildItem(v.items[at]);
  if (keep && CATALOG[item.type].stairs) layoutLevels();
  commit(); dirty = true;
  if (!itemById(item.id)) select(null); else { showOutline(); if (sheetState.mode === 'item') openItemSheet(); }
}
// Distances autour du meuble qu'on place, écrites sur le sol, et un mot dans le panneau
const BESIDE = 0.12; // plus près que ça, les meubles sont côte à côte : ce n'est pas un passage
const SEAT = /chaise|tabouret|banc|pouf/i, TABLE = /table|bureau|bar|îlot|mange-debout/i;
function measure(item) {
  const def = CATALOG[item.type];
  if (def.mount === 'surface' || def.mount === 'ceiling') return null;
  const y0 = item.y || 0, rug = i => i.h < 0.05;
  const others = rug(item) ? [] : cur().items.filter(i => i.id !== item.id && isHere(i) && CATALOG[i.type] && !rug(i) && CATALOG[i.type].mount !== 'surface'
    && Math.min((i.y || 0) + i.h, y0 + item.h) - Math.max(i.y || 0, y0) > 0.02);
  const walls = apt.walls.map(w => w.data), name = o => CATALOG[o.type].label;
  const hit = collision(item, walls, others.filter(o => !(SEAT.test(def.label) && TABLE.test(name(o))) && !(TABLE.test(def.label) && SEAT.test(name(o)))), def.mount === 'wall' ? 0.08 : 0.03);
  const flat = rug(item), hole = overWell(item), stuck = !!def.stairs && !landsWell(item);
  const gaps = gapsAround(item, walls, others).filter(g => g.gap >= 0.05);
  const cm = v => `${Math.round(v * 100)} cm`, least = !flat && gaps.filter(g => g.gap > BESIDE) // on marche sur un tapis : jamais de passage étroit
    .sort((a, b) => a.gap - b.gap)[0];
  const note = hit ? `Trop serré : ${cm(hit.depth)} ${hit.what ? `dans « ${name(hit.what)} »` : 'dans le mur'}`
    : hole ? 'Au-dessus du trou de l\'escalier'
    : stuck ? `${levelName(levelAt(1))} : l'escalier arrive dans un mur ou hors d'une pièce`
    : !least ? '' : least.gap < PASSAGE ? `Passage étroit : ${cm(least.gap)} ${least.what ? `avec « ${name(least.what)} »` : 'jusqu\'au mur'}` : `Il reste au moins ${cm(least.gap)} pour passer autour`;
  return { gaps, note, flat, tight: !!hit || hole || stuck || (!!least && least.gap < PASSAGE) };
}
function updateGaps() {
  const el = $('#gaps'), m = moving && measure(moving.item), note = $('#gap-note'), y = 0.03 + (moving?.item.y || 0);
  if (note) { note.textContent = m?.note || ''; note.classList.toggle('tight', !!m?.tight); }
  const lines = m ? m.gaps.map(g => ({ ...g, from: [g.from[0], y, g.from[1]], to: [g.to[0], y, g.to[1]], tight: !m.flat && g.gap > BESIDE && g.gap < PASSAGE })) : walls.gaps();
  if (!lines.length) { if (el.firstChild) el.innerHTML = ''; return; }
  const W = canvas.clientWidth, H = canvas.clientHeight;
  const px = ([x, y, z]) => { const p = new THREE.Vector3(x, y, z).project(camera); return p.z > 1 ? null : [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  el.innerHTML = lines.map(g => {
    const a = px(g.from), b = px(g.to); if (!a || !b) return '';
    const t = `${Math.round(g.gap * 100)} cm`, w = t.length * 7.5 + 12, x = (a[0] + b[0]) / 2, yy = (a[1] + b[1]) / 2;
    return `<g class="${g.tight ? 'tight' : ''}"><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><rect x="${x - w / 2}" y="${yy - 11}" width="${w}" height="22" rx="11"/><text x="${x}" y="${yy + 4.5}">${t}</text></g>`;
  }).join('');
}
function select(id, withTool = null) {
  if (id !== selectedId) tool = withTool || (id && tool === 'color' ? 'color' : null); // colorier plusieurs meubles à la suite
  selectedId = id;
  showOutline(); updateGaps();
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
  const pw = level.walls[s.wall.index];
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
    else { item.w = +(o.width + 0.5).toFixed(2); item.h = +Math.min(level.wallHeight - 0.04, top + 0.3).toFixed(2); item.y = 0; }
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
    if (it.id === self.id || it.h < 0.03 || !isHere(it)) continue; // les tapis n'attirent pas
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
// --- Murs en biais ---
const slantedWalls = () => apt.walls.filter(w => !w.data.railing && Math.min(Math.abs(w.data.u[0]), Math.abs(w.data.u[1])) > 0.01);
// Écart entre un angle et la direction d'un mur, à un quart de tour près (de -45° à 45°)
const offWall = (rot, w) => { const d = ((rot + Math.atan2(w.data.u[1], w.data.u[0]) / DEG) % 90 + 90) % 90; return d > 45 ? d - 90 : d; };
// Angle pendant qu'on tourne : tous les 15°, ou pile dans le sens d'un mur en biais proche du meuble
function snapAngle(r, item) {
  if (!snapOn) return Math.round(r);
  const step = Math.round(r / 15) * 15, reach = Math.hypot(item.w, item.d) / 2 + 0.6;
  for (const w of slantedWalls()) {
    const { a, u, L } = w.data, t = Math.max(0, Math.min(L, (item.x - a[0]) * u[0] + (item.z - a[1]) * u[1])), off = offWall(r, w);
    if (Math.abs(off) < 6 && Math.abs(off) <= Math.abs(r - step) + 3 && Math.hypot(item.x - a[0] - u[0] * t, item.z - a[1] - u[1] * t) < reach) return +(r - off).toFixed(1);
  }
  return step;
}
// Meuble tourné dans le sens d'un mur en biais : il se colle contre lui. Vrai s'il a trouvé son mur.
function slantPull(item) {
  let best = null;
  for (const w of slantedWalls()) {
    if (Math.abs(offWall(item.rot || 0, w)) > 2) continue;
    const { a, u, n, L, T } = w.data, rx = item.x - a[0], rz = item.z - a[1], t = rx * u[0] + rz * u[1], off = rx * n[0] + rz * n[1];
    const th = (item.rot || 0) * DEG, side = Math.abs(Math.cos(th) * u[0] - Math.sin(th) * u[1]) > 0.7; // sa largeur est le long du mur
    const half = (side ? item.d : item.w) / 2, long = (side ? item.w : item.d) / 2;
    if (t + long < 0.12 || t - long > L - 0.12) continue;
    const gap = Math.abs(off) - T / 2 - half; if (gap > WALL_SNAP || gap < -Math.min(half + 0.06, 0.4)) continue;
    if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, n, s: Math.sign(off) || 1 };
  }
  if (!best) return false;
  item.x = round3(item.x - best.n[0] * best.s * best.gap); item.z = round3(item.z - best.n[1] * best.s * best.gap);
  return true;
}
function applySnap(item, wallsOnly = false) {
  const f = footprint(item);
  if (!f) { if (!slantPull(item) && !wallsOnly) { item.x = round3(Math.round(item.x * 20) / 20); item.z = round3(Math.round(item.z * 20) / 20); } return; }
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
function setSnap(on) { snapOn = on; localStorage.setItem('sajun-home:snap', on ? '1' : '0'); }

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
  const b = planBounds(level);
  p.x = THREE.MathUtils.clamp(p.x, b.min.x + 0.4, b.max.x - 0.4);
  p.z = THREE.MathUtils.clamp(p.z, b.min.y + 0.4, b.max.y - 0.4);
  return p;
}
// Un escalier va jusqu'au sol de l'étage du dessus
const dimsOf = type => { const [w, d, h] = CATALOG[type].dims; return { w, d, h: CATALOG[type].stairs ? round3(level.wallHeight + SLAB) : h }; };
function addItem(type, size = {}) {
  const stairs = CATALOG[type].stairs;
  const item = newItem(type, { ...(level.id === GROUND ? {} : { level: level.id }), ...(stairs ? dimsOf(type) : {}), ...size }, level.wallHeight);
  const p = freePlace(item, viewCenterPoint());
  item.x = p.x; item.z = p.z;
  startDraft(item, true);
  createItemObj(item);
  placeItem(item, p.x, p.z);
  select(item.id, 'move');
}
// Première place libre autour du point visé, dans la même pièce ; à défaut, le point lui-même
function freePlace(item, p) {
  if (CATALOG[item.type].mount) return p;
  const room = roomAt(p.x, p.z), walls = apt.walls.map(w => w.data);
  const others = cur().items.filter(i => isHere(i) && i.h >= 0.05 && (i.y || 0) < item.h);
  if (!room || item.h < 0.05) return p;
  const tries = [];
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) tries.push({ x: p.x + i * 0.25, z: p.z + j * 0.25, d: Math.hypot(i, j) });
  const free = tries.sort((a, b) => a.d - b.d).filter(q => roomAt(q.x, q.z) === room && !collision({ ...item, x: q.x, z: q.z }, walls, others) && !overWell({ ...item, x: q.x, z: q.z }));
  return (CATALOG[item.type].stairs && free.find(q => landsWell({ ...item, x: q.x, z: q.z }))) || free[0] || p;
}

// =============================================================================
//  INTERACTIONS TACTILES
// =============================================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const walls = createWalls({
  camera, canvas, toast, preview: showPlan, keep: keepPlan, toggleDoor,
  sheet: { open: openSheet, close: closeSheet, refresh: refreshSheet },
  plan: () => ({ ...PLAN }), level: () => level, levelId: () => level.id, levelWalls: () => level.walls, apt: () => apt, roomAt,
  keyOf: (index, i) => openingKey(level.walls[index].openings[i], index, i),
  isClosed: key => !!cur().doors?.[key], versions: () => store.versions.length,
  ray(e) { setRay(e); return raycaster; }, redraw() { dirty = true; if (sheetState.mode) keepInView(); },
  paint: (key, point) => openSurfaceSheet({ kind: 'wall', key, point }),
  approach(room, outside) { if (view === 'eye' ? outside : room && focused !== room) setView(view === 'eye' ? '3d' : view, room); }, // on ne pousse pas un mur depuis l'intérieur
});
function setRay(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function isShown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
function firstHit(e) {
  setRay(e);
  const targets = [...itemsGroup.children, ...belowGroup.children, ...apt.floors, ...apt.walls.filter(w => !w.low).map(w => w.group)];
  for (const h of raycaster.intersectObjects(targets, true)) {
    let o = h.object;
    if (!o.visible) continue;
    const k = o.userData.kind;
    if (k === 'door') { if (o.parent?.parent?.visible === false || !isShown(o)) continue; return { type: 'door', key: o.userData.key }; }
    if (k === 'opening' && o.userData.key && isShown(o)) return { type: 'opening', key: o.userData.key };
    if (k === 'opening' || k === 'arc') continue;
    if (k === 'floor') return { type: 'floor', roomId: o.userData.roomId, point: h.point };
    if (k === 'wall') {
      let side = h.face?.materialIndex === 4 ? 'a' : h.face?.materialIndex === 5 ? 'b' : null;
      const w = apt.walls[o.userData.index];
      if (!side) {
        const { a, n } = w.data;
        side = ((camera.position.x - a[0]) * n[0] + (camera.position.z - a[1]) * n[1]) >= 0 ? 'a' : 'b';
      }
      return { type: 'wall', key: w.keys[side], index: w.index, point: h.point };
    }
    while (o && !o.userData.itemId) o = o.parent;
    if (o?.userData.levelId) return { type: 'level', id: o.userData.levelId, point: h.point };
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
// Le meuble choisi est-il sous le doigt ? Même un peu caché derrière un autre, c'est lui qu'on attrape.
function selectedUnder(e) {
  const obj = itemObjs.get(selectedId); if (!obj) return null;
  setRay(e);
  const point = raycaster.ray.intersectBox(_box.setFromObject(obj.children[0]), new THREE.Vector3());
  if (point) return { id: selectedId, point };
  return nearItem(e) === selectedId ? { id: selectedId, point: obj.position.clone() } : null;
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

// Toucher un meuble le choisit, sans rien changer. Il ne bouge que si on a choisi un outil dans son panneau :
// null (aucun : le doigt fait tourner la vue), 'move' (déplacer), 'rotate' (tourner), 'scale' (taille), 'color' (couleurs)
let tool = null;
function setTool(t) {
  if (['move', 'rotate', 'scale'].includes(t) && !moving) startDraft(itemById(selectedId));
  tool = t;
  updateHandleScale(); dirty = true;
  if (sheetState.mode === 'item') { refreshSheet(); $('#sheet-body').scrollTop = 0; }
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
let drag = null, tap = null;
canvas.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
  if (walls.draft) {
    if (walls.pointerDown(e)) { controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
    return;
  }
  // sans outil choisi, le doigt fait tourner la vue : un meuble ne bouge jamais par erreur
  if (!selectedId || (tool !== 'move' && tool !== 'rotate')) return;
  const hit = selectedUnder(e);
  if (hit && tool === 'move') startDrag(hit, e);
  else if (hit) startSpin(hit.id, e);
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
  if (walls.grabbing) return walls.pointerMove(e);
  if (!drag) return;
  const item = itemById(drag.id); if (!item) return;
  if (drag.resize) { if (e.pointerId === drag.pointerId) applyResize(e, item); return; }
  if (drag.spin) {
    if (e.pointerId !== drag.pointerId) return;
    const S = drag.spin;
    if (!drag.moved && Math.hypot(e.clientX - tap?.x, e.clientY - tap?.y) < 4) return;
    const r = S.r0 - (Math.atan2(e.clientY - S.c.y, e.clientX - S.c.x) - S.a0) / DEG;
    item.rot = +(((snapAngle(r, item) + 540) % 360) - 180).toFixed(1);
    placeObj(itemObjs.get(item.id), item);
    drag.moved = true;
    toast(`${item.rot}°`, 900);
    return;
  }
  if (drag.twist && pointers.size >= 2) {
    const [p1, p2] = [...pointers.values()];
    const a = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const r = drag.twist.r0 - (a - drag.twist.a0) / DEG;
    item.rot = +(((snapAngle(r, item) + 540) % 360) - 180).toFixed(1);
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
  const wasTap = tap && pointers.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 600;
  pointers.delete(e.pointerId);
  if (walls.grabbing) { if (walls.pointerUp(e)) { controls.enabled = true; tap = null; } return; }
  if (drag) {
    if (pointers.size === 0) {
      controls.enabled = true;
      const { moved } = drag;
      drag = null;
      if (moved) { dirty = true; refreshSheet(); }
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
  if (compare) return;
  if (moving) { if (selectedUnder(e) === null) toast('Termine avec « C\'est bon » ou « Annuler »'); return; }
  if (walls.draft) return;
  const named = labelAt(e); if (named) return openRoom(named);
  const hit = firstHit(e);
  if (view === 'eye' && !selectedId) { // en visite, toucher le sol (ou un tapis) fait avancer
    const flat = hit?.type === 'item' && itemById(hit.id).h < 0.05 && hit.point.y < 0.1;
    if (hit?.type === 'floor' || flat) { closeSheet(); walkTo(hit.point); return; }
  }
  if (hit?.type === 'door' && view === 'eye') { toggleDoor(hit.key); return; } // en visite, une porte s'ouvre
  if (hit?.type === 'item') { select(hit.id); return; }
  if (hit?.type === 'level') { showLevel(hit.id); toast(levelName(level), 1500); return; } // l'escalier qui descend
  if (!hit || hit.type === 'floor') { const near = nearItem(e); if (near && near !== selectedId) { select(near); return; } }
  if (selectedId) { select(null); return; }
  if (hit?.type === 'door' || hit?.type === 'opening') walls.tapOpening(hit.key);
  else if (hit?.type === 'wall') { // en train de peindre : on passe d'un mur à l'autre
    if (sheetState.mode === 'surface' && sheetState.surface.kind === 'wall') openSurfaceSheet({ kind: 'wall', key: hit.key, point: hit.point });
    else walls.tapWall(hit.index, hit.point);
  }
  else if (hit?.type === 'floor') { // le sol, c'est la pièce ; il ne change de couleur que si on a déjà choisi « Sol »
    if (sheetState.mode === 'surface' && sheetState.surface.kind === 'floor') openSurfaceSheet({ kind: 'floor', key: hit.roomId, point: hit.point });
    else openRoom(ROOMS.find(r => r.id === hit.roomId));
  } else closeSheet();
}

// =============================================================================
//  INTERFACE
// =============================================================================
let toastTimer;
// undoable : ajoute un bouton « Annuler » dans le message
function toast(msg, ms = 2400, undoable = false) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show'); t.classList.toggle('undoable', undoable);
  if (undoable) {
    const b = document.createElement('button'); b.textContent = 'Annuler'; b.onclick = undo; t.append(b);
  }
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show', 'undoable'), ms);
}

const sheetState = { mode: null, render: null, subject: null, part: 'main', cat: null, query: '', surface: null };
// subject : ce que montre le panneau (un meuble, un mur…) ; un autre panneau s'ouvre toujours en haut
function openSheet(mode, title, render, subject = mode) {
  const fresh = sheetState.mode !== mode || sheetState.subject !== subject;
  if (!['wall', 'opening', 'draft'].includes(mode)) walls.clear();
  Object.assign(sheetState, { mode, render, subject });
  const sh = $('#sheet'), body = $('#sheet-body');
  sh.dataset.mode = mode; sh.classList.remove('busy');
  sh.classList.remove('hidden');
  $('.bottombar').classList.add('hide'); $('#btn-forward').classList.add('off');
  $('#sheet-title').textContent = title;
  render(body);
  if (fresh) body.scrollTop = 0;
  keepInView();
}
function refreshSheet() {
  if (!sheetState.mode) return;
  if (sheetState.mode === 'item') { if (selectedId) openItemSheet(); return; }
  const body = $('#sheet-body'), st = body.scrollTop;
  sheetState.render(body); body.scrollTop = st;
}
function closeSheet() {
  if (moving) endDraft(false); // fermer sans « C'est bon », c'est annuler
  if (walls.draft) return walls.end(false);
  walls.clear();
  const wasItem = sheetState.mode === 'item';
  sheetState.mode = null;
  $('#sheet').classList.add('hidden');
  if ($('#sheet').contains(document.activeElement)) document.activeElement.blur(); // ferme le clavier
  $('.bottombar').classList.remove('hide'); $('#btn-forward').classList.remove('off');
  if (wasItem && selectedId) { selectedId = null; tool = null; showOutline(); }
  keepInView();
}
$('#sheet-close').addEventListener('click', e => { e.stopPropagation(); closeSheet(); });
// Glisser le haut du panneau vers le bas pour le fermer (comme les panneaux d'iOS)
let sheetSwipe = null;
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
function endSheetSwipe() {
  if (!sheetSwipe) return;
  const { dy } = sheetSwipe; sheetSwipe = null;
  const sh = $('#sheet'); sh.style.transition = ''; sh.style.transform = '';
  if (dy >= 60) closeSheet();
}
sheetHead.addEventListener('pointerup', endSheetSwipe);
sheetHead.addEventListener('pointercancel', endSheetSwipe);

// Le panneau ne doit pas cacher ce qu'on modifie : on décale l'image (sans toucher à la caméra)
// pour ramener le meuble ou la surface dans la partie visible de l'écran.
const shift = { x: 0, y: 0, tx: 0, ty: 0 };
function applyShift() {
  if (shift.x || shift.y) camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, shift.x, shift.y, canvas.clientWidth, canvas.clientHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();
  dirty = true;
}
function keepInView() {
  if (drag || walls.grabbing) return; // rien ne doit glisser sous le doigt ; on recadre quand il se lève
  const W = canvas.clientWidth, H = canvas.clientHeight, p = new THREE.Vector3();
  const obj = sheetState.mode === 'item' && itemObjs.get(selectedId), surf = sheetState.mode === 'surface' ? sheetState.surface : sheetState.mode === 'room' && {}, wall = walls.center();
  shift.tx = shift.ty = 0;
  if ((obj || surf || wall) && W && H) {
    if (wall) p.copy(wall);
    else if (obj) new THREE.Box3().setFromObject(obj.children[0]).getCenter(p);
    else p.copy(surf.point || controls.target);
    camera.updateMatrixWorld();
    if (p.clone().applyMatrix4(camera.matrixWorldInverse).z < 0) { // devant la caméra
      p.project(camera);
      const px = (p.x + 1) / 2 * W + shift.x, py = (1 - p.y) / 2 * H + shift.y; // position sans décalage
      const sh = $('#sheet'), side = sh.offsetWidth < W * 0.7;
      const x1 = side ? sh.offsetLeft : W, edge = wall ? 90 : 40, y1 = side ? H : sh.offsetTop, y0 = side ? 0 : 110; // sous les boutons du haut
      if (px < edge || px > x1 - edge) shift.tx = px - x1 / 2;
      if (py < y0 + 30 || py > y1 - 50 || sheetState.mode === 'room') shift.ty = py - (y0 + y1) / 2;
    }
  }
  dirty = true;
}
let shiftAt = 0;
function moveShift() { // une étape de l'animation, appelée à chaque image
  const now = performance.now(), k = 1 - Math.exp(-Math.min(now - shiftAt, 200) / 70); // même durée sur un téléphone lent
  shiftAt = now;
  const dx = shift.tx - shift.x, dy = shift.ty - shift.y;
  if (!dx && !dy) return;
  const end = Math.abs(dx) + Math.abs(dy) < 1;
  shift.x = end ? shift.tx : shift.x + dx * k; shift.y = end ? shift.ty : shift.y + dy * k;
  applyShift();
}

function openModal(title, html, onMount) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
  onMount?.($('#modal-body'));
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; }
$('#modal-close').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// Pastilles de couleur, avec le choix libre à la fin
function swatches(color = '') {
  const c = color.toLowerCase(), isPal = PALETTE.some(([h]) => h === c);
  return PALETTE.map(([h, n]) => `<button class="sw ${h === c ? 'on' : ''}" style="background:${h}" data-color="${h}" title="${n}" aria-label="${n}"></button>`).join('')
    + `<label class="sw custom ${isPal || !c ? '' : 'on'}" title="Autre couleur"><input type="color" value="${esc(c || '#888888')}"></label>`;
}

// Ce qui est choisi dans une rangée qui défile est visible dès l'ouverture
function showChosen(wrap) {
  wrap.querySelectorAll('.mats, .motifs').forEach(m => { const on = m.querySelector('.on'); if (on) m.scrollLeft = on.offsetLeft - m.offsetLeft - 40; });
}
// Le bois d'un meuble : quelles veines, leur taille et leur sens
function grainSection(spec) {
  const pic = (k, w) => {
    const on = k === (WOODS[spec.wood] ? spec.wood : ''), color = on || !k ? spec.color : w.color;
    return `<button class="motif ${on ? 'on' : ''}" data-wood="${k}" aria-pressed="${on}"><span class="pic" style="background-color:${esc(color)};background-image:url(${patternPreview(w, { color })})"></span>${esc(w.label)}</button>`;
  };
  return `<div class="section"><h3>Veines du bois</h3>
      <div class="motifs">${pic('', { label: 'Simple', tex: MATERIALS.bois.tex, scale: 1, view: 0.6 })}${Object.entries(WOODS).map(([k, w]) => pic(k, w)).join('')}</div>
      <label class="slider"><span>Fines</span><input type="range" min="-100" max="100" step="10" data-size aria-label="Taille des veines" value="${Math.round(Math.log(spec.size || 1) / Math.log(SIZE_MAX) * 100)}"><span>Larges</span></label>
      <div class="row" role="group" aria-label="Sens des veines">${[[0, 'Horizontales'], [90, 'Verticales']].map(([a, l]) => `<button class="chip ${(spec.angle || 0) === a ? 'on' : ''}" data-angle="${a}" aria-pressed="${(spec.angle || 0) === a}">${l}</button>`).join('')}</div></div>`;
}
// --- Éditeur de matière / couleur / brillance d'un meuble (aussi dans l'atelier) ---
function materialEditor(spec, table, onChange, onCommit) {
  const wrap = document.createElement('div');
  const done = () => { onChange(); onCommit(); draw(); };
  const draw = () => {
    const strips = ['.mats', '.motifs'].map(c => wrap.querySelector(c)?.scrollLeft);
    wrap.innerHTML = `
      <div class="section"><h3>Couleur <span style="text-transform:none;letter-spacing:0">· ${esc(colorName(spec.color))}</span></h3><div class="swatches">
        ${swatches(spec.color)}
      </div></div>
      <div class="section"><h3>Matière</h3><div class="row scroll mats">${Object.entries(table).map(([k, m]) =>
        `<button class="chip ${spec.mat === k ? 'on' : ''}" data-mat="${k}"><span class="tex" style="background-color:${esc(spec.color)};${m.tex ? `background-image:url(${texturePreview(m.tex)})` : ''}"></span>${m.label}</button>`).join('')}</div></div>
      ${spec.mat === 'bois' ? grainSection(spec) : ''}
      <div class="section"><h3>Reflets</h3><div class="slider"><span>Mat</span><input type="range" min="0" max="100" data-gloss value="${Math.round((spec.gloss ?? 0.3) * 100)}"><span>Brillant</span></div></div>`;
    ['.mats', '.motifs'].forEach((c, i) => { const el = wrap.querySelector(c); if (el && strips[i]) el.scrollLeft = strips[i]; });
    wrap.querySelectorAll('[data-mat]').forEach(b => b.onclick = () => { setLook(spec, { ...spec, mat: b.dataset.mat }); done(); });
    wrap.querySelectorAll('[data-wood]').forEach(b => b.onclick = () => {
      const k = b.dataset.wood; if (k === (spec.wood || '')) return;
      if (k) { spec.wood = k; spec.color = WOODS[k].color; } else delete spec.wood;
      done();
    });
    wrap.querySelectorAll('[data-angle]').forEach(b => b.onclick = () => { if (+b.dataset.angle) spec.angle = 90; else delete spec.angle; done(); });
    const size = wrap.querySelector('[data-size]');
    if (size) {
      size.oninput = () => { if (+size.value) spec.size = +(SIZE_MAX ** (size.value / 100)).toFixed(3); else delete spec.size; onChange(); };
      size.onchange = () => onCommit();
    }
    wrap.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { spec.color = b.dataset.color; onChange(); onCommit(); draw(); });
    const ci = wrap.querySelector('input[type=color]');
    ci.oninput = () => { spec.color = ci.value; onChange(); };
    ci.onchange = () => { onCommit(); draw(); };
    const gl = wrap.querySelector('[data-gloss]');
    gl.oninput = () => { spec.gloss = gl.value / 100; onChange(); };
    gl.onchange = () => onCommit();
  };
  draw();
  requestAnimationFrame(() => showChosen(wrap));
  return wrap;
}

// --- Éditeur d'un sol ou d'un mur : motif, couleurs (fond et joints / motif), taille, sens ---
const SIZE_MAX = 3; // le curseur va de 3 fois plus petit à 3 fois plus grand
function surfaceEditor(spec, table, onChange, onCommit) {
  const wrap = document.createElement('div');
  const defOf = k => table[k] || Object.values(table)[0];
  let group = defOf(spec.mat).group, second = false; // second : la palette règle la 2e couleur
  const draw = () => {
    const def = defOf(spec.mat), has2 = !!def.second;
    if (!has2) second = false;
    const strip = wrap.querySelector('.motifs')?.scrollLeft, sameGroup = wrap.dataset.group === group;
    wrap.dataset.group = group;
    const groups = [...new Set(Object.values(table).map(d => d.group))];
    const shown = Object.entries(table).filter(([, d]) => d.group === group);
    const shape = def.group === 'papier' || !def.nuance ? 'le motif' : def.group === 'bois' ? 'les lames' : 'les carreaux';
    const color = second ? spec.color2 : spec.color;
    wrap.innerHTML = `
      <div class="section"><h3>Motif</h3>
        <div class="row scroll groups" role="group" aria-label="Sorte de motif">${groups.map(k => `<button class="chip ${k === group ? 'on' : ''}" data-group="${k}" aria-pressed="${k === group}">${SURFACE_GROUPS[k]}</button>`).join('')}</div>
        <div class="motifs">${shown.map(([k, d]) => {
          const img = patternPreview(d, k === spec.mat ? spec : { color: spec.color });
          return `<button class="motif ${d === def ? 'on' : ''}" data-mat="${k}" aria-pressed="${d === def}"><span class="pic" style="background-color:${esc(spec.color)}${img ? `;background-image:url(${img})` : ''}"></span>${esc(d.label)}</button>`;
        }).join('')}</div></div>
      <div class="section"><h3>Couleur <span style="text-transform:none;letter-spacing:0">· ${color ? esc(colorName(color)) : 'automatique'}</span></h3>
        ${has2 ? `<div class="row two" role="group" aria-label="Couleur à changer">
          <button class="chip ${second ? '' : 'on'}" data-second="" aria-pressed="${!second}"><span class="dot" style="background:${esc(spec.color)}"></span>Fond</button>
          <button class="chip ${second ? 'on' : ''}" data-second="1" aria-pressed="${second}">${spec.color2 ? `<span class="dot" style="background:${esc(spec.color2)}"></span>` : ''}${esc(def.second === 'Fond' ? 'Entre les lattes' : def.second)}</button>
          ${second && spec.color2 ? '<button class="chip" data-auto="1">Automatique</button>' : ''}</div>` : ''}
        <div class="swatches">${swatches(color)}</div></div>
      ${def.cell ? `<div class="section"><h3>Personnaliser le motif</h3>
        <label class="slider"><span class="lbl">${esc(def.unit)}</span><input type="range" min="-100" max="100" step="2" data-size value="${Math.round(Math.log(spec.size || 1) / Math.log(SIZE_MAX) * 100)}"><b class="val">${cellSize(def, spec)} cm</b></label>
        ${def.nuance ? `<label class="slider"><span class="lbl">Teintes</span><span>Unies</span><input type="range" min="0" max="200" data-nuance value="${Math.round((spec.nuance ?? 1) * 100)}"><span>Nuancées</span></label>` : ''}
        <div class="row" role="group" aria-label="Sens du motif">${[[0, 'Normal'], [45, 'En diagonale'], [90, 'Quart de tour']].map(([a, l]) => `<button class="chip ${(spec.angle || 0) === a ? 'on' : ''}" data-angle="${a}" aria-pressed="${(spec.angle || 0) === a}">${l}</button>`).join('')}</div>
        ${PATTERN_KEYS.some(k => k in spec) ? `<button class="btn block" data-reset="1">${icon('reset')}Remettre ${shape} d'origine</button>` : ''}</div>` : ''}
      <div class="section"><h3>Reflets</h3><div class="slider"><span>Mat</span><input type="range" min="0" max="100" data-gloss value="${Math.round((spec.gloss ?? 0.3) * 100)}"><span>Brillant</span></div></div>`;
    const m = wrap.querySelector('.motifs');
    if (sameGroup && strip !== undefined) m.scrollLeft = strip;
    const done = () => { onChange(); onCommit(); draw(); };
    const setColor = c => { spec[second ? 'color2' : 'color'] = c; };
    const each = (name, fn) => wrap.querySelectorAll(`[data-${name}]`).forEach(b => { b.onclick = () => fn(b.dataset[name]); });
    each('group', k => { group = k; draw(); });
    each('mat', k => {
      if (k === spec.mat) return;
      // une taille ou des joints choisis pour un motif n'ont pas de sens sur un autre
      if (defOf(k).second !== def.second) delete spec.color2;
      delete spec.size; delete spec.angle; delete spec.nuance;
      spec.mat = k; done();
    });
    each('second', v => { second = !!v; draw(); });
    each('color', c => { setColor(c); done(); });
    each('auto', () => { delete spec.color2; done(); });
    each('angle', a => { if (+a) spec.angle = +a; else delete spec.angle; done(); });
    each('reset', () => { for (const k of PATTERN_KEYS) delete spec[k]; done(); });
    const ci = wrap.querySelector('input[type=color]');
    ci.oninput = () => { setColor(ci.value); onChange(); };
    ci.onchange = done;
    const range = (name, fn) => { const r = wrap.querySelector(`[data-${name}]`); if (r) { r.oninput = () => { fn(+r.value); onChange(); }; r.onchange = done; } };
    range('gloss', v => { spec.gloss = v / 100; });
    range('nuance', v => { if (v === 100) delete spec.nuance; else spec.nuance = v / 100; });
    range('size', v => {
      if (v) spec.size = +(SIZE_MAX ** (v / 100)).toFixed(3); else delete spec.size;
      wrap.querySelector('.val').textContent = `${cellSize(def, spec)} cm`;
    });
  };
  draw();
  requestAnimationFrame(() => showChosen(wrap));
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
    const TOOLS = [['move', 'Déplacer'], ['rotate', 'Tourner'], ['color', 'Couleurs'], ['more', 'Plus']];
    const custom = !!def.custom;
    const panels = {
      none: '',
      move: `<p class="gap-note" id="gap-note" role="status"></p><div class="move-row"><p class="hint">Fais glisser le meuble avec le doigt.${def.mount === 'wall' ? ' Il se colle tout seul au mur le plus proche.' : def.mount === 'surface' ? ' Il se pose tout seul sur le meuble en dessous.' : ''}</p>${def.mount === 'wall' ? '' : `<button class="btn" data-a="rot90">${icon('turn')}Quart de tour</button>`}</div>`,
      rotate: `<p class="hint tool-hint">Fais tourner ton doigt autour du meuble, ou utilise les boutons.</p>
        <div class="actions">
          <button class="act" data-a="rotL"><b>${icon('reset')}</b>Un peu</button>
          <button class="act" data-a="rotR"><b>${icon('turn')}</b>Un peu</button>
          <button class="act" data-a="rot90"><b>${icon('turn')}</b>Quart de tour</button>
        </div>
        <label class="slider"><span id="rot-val">${Math.round(item.rot || 0)}°</span><input type="range" min="-180" max="180" step="5" data-pos="rot" value="${Math.round(item.rot || 0)}" aria-label="Rotation"></label>`,
      scale: `<p class="hint tool-hint">Tire les ronds de couleur (celui du dessus règle la hauteur), ou écris les mesures.</p>
        <div class="dims">
          <label class="field">Largeur (cm)<input type="number" inputmode="numeric" data-dim="w" value="${Math.round(item.w * 100)}"></label>
          <label class="field">Profondeur (cm)<input type="number" inputmode="numeric" data-dim="d" value="${Math.round(item.d * 100)}"></label>
          <label class="field">Hauteur (cm)<input type="number" inputmode="numeric" data-dim="h" value="${Math.round(item.h * 100)}"></label>
          <label class="field" style="grid-column: 1 / -1">Distance du sol (cm)<input type="number" inputmode="numeric" data-pos="y" value="${Math.round((item.y || 0) * 100)}"></label>
        </div>
        <button class="btn block" data-a="resetSize">${icon('reset')}Taille d'origine</button>`,
      more: `<div class="actions main">
          <button class="act" data-tool="scale"><b>${icon('size')}</b>Taille</button>
          <button class="act" data-a="dup"><b>${icon('copy')}</b>Dupliquer</button>
          <button class="act" data-a="${custom ? 'workshop' : 'copyWorkshop'}"><b>${icon('shape')}</b>Forme</button>
          <button class="act danger" data-a="del"><b>${icon('bin')}</b>Supprimer</button>
        </div>`,
      color: `
        ${parts.length ? '<p class="hint first" id="scope"></p>' : ''}
        ${parts.length > 1 ? `<div class="part-list" role="group" aria-label="Quelle partie ?">${parts.map(p => {
          const spec = partSpec(item, p), isBase = p === base;
          return `<button class="part ${p === sheetState.part ? 'on' : ''}" data-part="${esc(p)}" aria-pressed="${p === sheetState.part}">
            <span class="dot" style="background:${esc(spec.color)}"></span>
            <span class="pname">${isBase ? 'Couleur de base' : esc(partLabel(item, p))}<small>${isBase ? esc(partLabel(item, p)) : followsBase(item, p) ? 'Comme la base' : esc(colorName(spec.color))}</small></span></button>`;
        }).join('')}</div>` : ''}
        <div id="mat-ed">${parts.length ? '' : '<p class="hint">Les couleurs de ce meuble ne se changent pas.</p>'}</div>
        ${same > 1 && parts.length && !custom ? `<button class="btn block" data-a="applySame">Mettre ces couleurs sur les ${same} « ${esc(def.label)} »</button>` : ''}
        ${hasHandles ? `<div class="section"><h3>Poignées</h3><div class="row" role="group" aria-label="Poignées">
          <button class="chip ${item.noHandles ? '' : 'on'}" data-handles="1" aria-pressed="${!item.noHandles}">Avec</button>
          <button class="chip ${item.noHandles ? 'on' : ''}" data-handles="0" aria-pressed="${!!item.noHandles}">Sans</button>
          ${others ? `<button class="chip" data-a="sameHandles">Pareil sur les ${same} « ${esc(def.label)} »</button>` : ''}
        </div></div>` : ''}
        ${parts.length ? '<div class="section" id="scope-model"></div>' : ''}`,
    };
    const tools = TOOLS.map(([k, l]) => `<button data-tool="${k}" class="${tool === k ? 'on' : !tool && k === 'move' ? 'go' : ''}" aria-pressed="${tool === k}">${l}</button>`).join('');
    body.innerHTML = moving ? `${panels[tool]}<div class="ends"><button class="btn" data-end="">Annuler</button><button class="btn primary" data-end="1">C'est bon</button></div>`
      : `<div class="tools" role="group" aria-label="Que veux-tu faire ?">${tools}</div>
      ${panels[tool || 'none']}
      ${!tool && def.stairs && levelAt(1) ? `<button class="btn block primary" data-a="upstairs">${icon('up')}Monter : ${esc(levelName(levelAt(1)))}</button>` : ''}
      ${!tool && def.stairs && !levelAt(1) && isEditable(PLAN) ? '<p class="hint">Il n\'y a pas encore d\'étage au-dessus. Pour en ajouter un : ton initiale en haut à droite, puis « Modifier le plan ».</p>' : ''}
      ${!tool && def.photo ? `<div class="row photo-row"><button class="btn" style="flex:1" data-a="photo">${icon('image')}${item.photo ? 'Changer la photo' : 'Mettre ma photo'}</button>${item.photo ? '<button class="btn" data-a="nophoto">Retirer</button>' : ''}</div>` : ''}`;
    body.querySelectorAll('[data-end]').forEach(b => b.onclick = () => endDraft(!!b.dataset.end));
    const strip = body.querySelector('.part-list'), chosen = strip?.querySelector('.on');
    if (chosen) strip.scrollLeft = chosen.offsetLeft - strip.offsetLeft - 40;
    const ed = body.querySelector('#mat-ed');
    if (ed && parts.length) {
      const part = sheetState.part, spec = item.parts[part] ||= { ...partSpec(item, part) };
      const follows = followsBase(item, part), o = def.parts[part];
      if (parts.length > 1) {
        const name = esc(partLabel(item, part));
        const intro = document.createElement('div'); intro.className = 'part-mode';
        intro.innerHTML = part === base
          ? ''
          : `<div class="row" role="group" aria-label="${name}">
              <button class="chip ${follows ? 'on' : ''}" data-base="1" aria-pressed="${follows}">Comme la base</button>
              <button class="chip ${follows ? '' : 'on'}" data-base="0" aria-pressed="${!follows}">Autre couleur</button></div>
            ${follows ? '<p class="hint">Si tu changes la couleur de base, cette partie change aussi.</p>' : ''}`;
        ed.appendChild(intro);
        intro.querySelectorAll('[data-base]').forEach(b => b.onclick = () => {
          if (b.dataset.base === '1') spec.base = true; else delete spec.base;
          applyPart(item, part); commit(); refreshSheet();
        });
      }
      if (!follows) {
        ed.appendChild(materialEditor(spec, MATERIALS, () => applyPart(item, part), () => { commit(); refreshPartList(item); }));
        const back = document.createElement('button');
        back.className = 'btn block'; back.id = 'part-origin'; back.innerHTML = icon('reset') + (custom ? 'Remettre la couleur du modèle' : "Remettre la couleur d'origine");
        back.onclick = () => { setLook(spec, o); applyPart(item, part); commit(); refreshSheet(); };
        ed.appendChild(back);
        refreshPartList(item);
      }
    }
    drawScope(item);
    body.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(tool === b.dataset.tool ? null : b.dataset.tool));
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
    if (yIn) yIn.onchange = () => { item.y = Math.max(0, +yIn.value || 0) / 100; placeObj(itemObjs.get(item.id), item); commit(); };
    const rIn = body.querySelector('[data-pos=rot]');
    if (rIn) rIn.oninput = () => { item.rot = +rIn.value; body.querySelector('#rot-val').textContent = item.rot + '°'; placeObj(itemObjs.get(item.id), item); };
    if (rIn) rIn.onchange = () => commit();
  }, selectedId);
  $('#sheet').classList.toggle('busy', !!tool); // un outil est ouvert : le titre laisse la place
  $('#sheet-title').innerHTML = `${esc(def.label)}<small>${[item.w, item.d, item.h].map(x => Math.round(x * 100)).join(' × ')} cm</small>`;
  dirty = true;
}
// « Couleurs » : en haut, ce qui va changer ; tout en bas, pour un meuble de l'atelier, le lien avec son modèle
function drawScope(item) {
  const top = $('#scope'), el = $('#scope-model'); if (!top) return;
  const ct = modelOf(item), own = ct && ownColors(item).length;
  el.innerHTML = '';
  top.innerHTML = !ct ? 'Tu changes <b>ce meuble seulement</b>.'
    : own ? 'Il a <b>ses propres couleurs</b>, différentes du modèle.' : 'Il a les <b>couleurs du modèle</b>. Ici, tu changes <b>ce meuble seulement</b>.';
  if (!own) return;
  const others = copiesOf(ct).length - 1;
  el.innerHTML = `<h3>Le modèle «\u00a0${esc(ct.label)}\u00a0»</h3>
      <button class="btn block" data-model="take">Reprendre les couleurs du modèle</button><button class="btn block" data-model="give">Donner ces couleurs au modèle</button>
      ${others ? `<p class="hint">Donner ces couleurs au modèle change aussi ${others > 1 ? `les ${others} autres` : 'l\'autre'}, sauf ${others > 1 ? 'ceux qui ont' : 's\'il a'} ${others > 1 ? 'leurs' : 'ses'} propres couleurs.</p>` : ''}`;
  el.querySelectorAll('[data-model]').forEach(b => b.onclick = () => {
    if (b.dataset.model === 'take') {
      for (const [k, p] of Object.entries(ct.parts)) item.parts[k] = lookOf(p);
      for (const k of Object.keys(ct.parts)) setPartMaterial(item, k);
      commit(); refreshSheet(); toast('Couleurs du modèle remises', 4000, true);
    } else {
      const next = JSON.parse(JSON.stringify(ct));
      for (const k of Object.keys(next.parts)) setLook(next.parts[k], partSpec(item, k));
      changeModel(next); refreshSheet(); toast(`Le modèle « ${ct.label} » a ces couleurs`, 4000, true);
    }
  });
}
// Met à jour les pastilles et les noms de couleur sans redessiner (ni faire défiler) le panneau.
function refreshPartList(item) {
  const def = CATALOG[item.type];
  drawScope(item);
  document.querySelectorAll('#sheet-body .part').forEach(b => {
    const p = b.dataset.part, spec = partSpec(item, p);
    b.querySelector('.dot').style.background = spec.color;
    if (p !== basePart(def) && !followsBase(item, p)) b.querySelector('small').textContent = colorName(spec.color);
  });
  const s = item.parts[sheetState.part], o = def.parts[sheetState.part], btn = $('#part-origin');
  if (btn && s && o) btn.hidden = sameLook(s, o);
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
  if (a === 'upstairs') { showLevel(levelAt(1).id); toast(levelName(level), 1500); }
  else if (a === 'rotL') rotate(item, 15);
  else if (a === 'rotR') rotate(item, -15);
  else if (a === 'rot90') rotate(item, -90);
  else if (a === 'dup') {
    const copy = JSON.parse(JSON.stringify(item)); copy.id = uid();
    const off = 0.3; copy.x += off; copy.z += off;
    startDraft(copy, true); createItemObj(copy); placeItem(copy, copy.x, copy.z); select(copy.id, 'move');
  } else if (a === 'del') {
    v.items = v.items.filter(i => i.id !== item.id);
    const obj = itemObjs.get(item.id); itemsGroup.remove(obj); disposeObj(obj); itemObjs.delete(item.id);
    commit(); select(null); toast('Meuble supprimé', 5000, true);
  } else if (a === 'applySame') {
    for (const o of v.items) if (o.type === item.type && o !== item) {
      o.parts = JSON.parse(JSON.stringify(item.parts));
      for (const p of Object.keys(o.parts)) setPartMaterial(o, p);
    }
    commit(); toast('Couleurs appliquées', 3000, true);
  } else if (a === 'sameHandles') {
    for (const o of v.items) if (o.type === item.type && o !== item) setHandles(o, !item.noHandles);
    commit(); refreshSheet(); toast(item.noHandles ? 'Poignées enlevées partout' : 'Poignées remises partout');
  } else if (a === 'resetSize') {
    Object.assign(item, dimsOf(item.type));
    rebuildItem(item); commit(); refreshSheet();
  } else if (a === 'workshop') {
    const ct = store.customTypes.find(c => 'custom:' + c.id === item.type);
    if (ct) startWorkshop(ct, { item });
  } else if (a === 'photo') { pickPhoto(item);
  } else if (a === 'nophoto') { delete item.photo; rebuildItem(item); commit(); refreshSheet();
  } else if (a === 'copyWorkshop') {
    const def = CATALOG[item.type];
    const parts = {};
    for (const [k, p] of Object.entries(def.parts)) { const { base, ...spec } = partSpec(item, k); parts[k] = spec; }
    const ct = { id: uid(), label: def.label + ' (perso)', y: def.y, mount: def.mount === 'wall' || def.mount === 'surface' ? def.mount : 'floor', parts,
      shapes: [{ k: 'cat', t: item.type, p: 'main', ...(item.noHandles ? { noHandles: true } : {}), w: item.w, d: item.d, h: item.h, x: 0, y: 0, z: 0, ry: 0 }] };
    startWorkshop(ct, { replaceItemId: item.id, isNew: true, from: def.label });
  }
}

// --- Panneau mur / sol ---
function openSurfaceSheet(s) {
  sheetState.surface = s;
  const v = cur();
  const isWall = s.kind === 'wall';
  const room = !isWall && ROOMS.find(r => r.id === s.key);
  const title = isWall ? (s.key === '*' ? 'Tous les murs' : s.keys ? `Murs — ${s.name}` : 'Mur') : `Sol — ${room.name}`;
  openSheet('surface', title, body => {
    const getSpec = () => isWall ? (v.walls[s.key] ||= { ...(v.walls['*'] || DEFAULT_WALL) }) : (v.floors[s.key] ||= { ...defaultFloors()[s.key] });
    const spec = getSpec();
    body.innerHTML = '';
    body.appendChild(surfaceEditor(spec, isWall ? WALL_MATERIALS : FLOOR_MATERIALS, () => {
      if (isWall && s.key === '*') { for (const k of Object.keys(v.walls)) if (k !== '*') delete v.walls[k]; }
      for (const k of s.keys || []) if (k !== s.key) v.walls[k] = { ...spec };
      applySurfaces();
    }, commit));
    const b = document.createElement('button');
    b.className = 'btn block';
    if (isWall && s.key !== '*') {
      b.textContent = 'Mettre sur tous les murs';
      b.onclick = () => { v.walls = { '*': { ...spec } }; applySurfaces(); commit(); toast('Tous les murs sont modifiés', 4000, true); };
    } else if (!isWall) {
      b.textContent = 'Mettre sur tous les sols';
      b.onclick = () => { for (const r of ROOMS) v.floors[r.id] = { ...spec }; applySurfaces(); commit(); toast('Tous les sols sont modifiés', 4000, true); };
    }
    if (b.textContent) body.appendChild(b);
    const hint = document.createElement('p'); hint.className = 'hint';
    hint.textContent = isWall ? s.keys ? 'Pour un seul mur, touche-le directement dans la 3D.' : 'Chaque face de mur se peint séparément. Touche un autre mur pour le peindre aussi.' : 'Touche un autre sol pour le modifier.';
    body.appendChild(hint);
  }, `${s.kind}:${s.keys ? 'pièce ' : ''}${s.key}`);
}

// --- Catalogue ---
function openCatalog() {
  sheetState.cat = null; sheetState.query = '';
  openSheet('catalog', 'Ajouter', body => {
    body.innerHTML = `
      <div class="search">${icon('search')}<input type="search" id="cat-q" placeholder="Canapé, lampe, frigo…" aria-label="Chercher un meuble" autocomplete="off" autocorrect="off" enterkeyhint="search" value="${esc(sheetState.query)}"></div>
      <div id="cat-list"></div>`;
    const list = body.querySelector('#cat-list'), q = body.querySelector('#cat-q');
    const card = ([t, d]) => `<button class="card" data-type="${esc(t)}"><img alt="" data-thumb="${esc(t)}"><span>${esc(d.label)}<small>${d.dims.map(x => Math.round(x * 100)).join(' × ')} cm${BRANDS.has(d.cat) && sheetState.cat !== d.cat ? `<br>${esc(BRANDS.get(d.cat)[0])}` : ''}</small></span></button>`;
    const draw = () => {
      const cat = sheetState.cat, query = sheetState.query.trim();
      thumbQueue = []; // les vignettes de la page d'avant ne servent plus
      if (query) {
        const found = searchCatalog(query);
        list.innerHTML = found.length ? `${found.some(x => x.byName) ? `<p class="hint first">Meubles aux mesures proches. ${NO_PARTNER}</p>` : ''}<div class="grid">${found.map(x => card(x.e)).join('')}</div>`
          : `<p class="hint">Rien trouvé pour « ${esc(query)} ». Essaie un mot plus simple, ou fabrique-le toi-même.</p><button class="btn block" data-new="1">${icon('shape')}Créer un meuble</button>`;
      } else if (!cat) {
        const cats = [...CATEGORIES.filter(([k]) => k !== 'perso' && !BRANDS.has(k)), CATEGORIES.find(([k]) => k === 'perso')], brands = CATEGORIES.filter(([k]) => BRANDS.has(k));
        const catCard = ([k, l]) => `<button class="card" data-cat="${k}">${k === 'perso' ? `<div class="ph">${icon('shape')}</div>` : `<img alt="" data-thumb="${CAT_IMG[k]}">`}<span>${l}</span></button>`;
        const room = focused || roomAt(controls.target.x, controls.target.z), ideas = room ? suggestionsFor(room, PLAN.draw).filter(t => CATALOG[t]) : [];
        // Les catégories d'abord ; « une pièce » tient en une ligne au-dessus, pour qu'on la trouve sans défiler
        list.innerHTML = `${isEditable(PLAN) ? `<button class="add-room" data-newroom>${icon('plan')}<span>Ajouter une pièce au plan</span><b class="caret">›</b></button>` : ''}
          <div class="section"><h3>Par style de magasin</h3></div><div class="grid cats">${brands.map(catCard).join('')}</div><p class="hint">${NO_PARTNER}</p>
          <div class="section"><h3>Par pièce</h3></div><div class="grid cats">${cats.map(catCard).join('')}</div>
          <div class="section"><h3>Autrement</h3></div>
          <button class="shop" data-shop><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4"/></svg><span>Un meuble vu en magasin ?<small>Donne ses mesures et essaie-le ici</small></span><b class="caret">›</b></button>
          <button class="shop" data-guide>${icon('camera')}<span>Mes meubles actuels<small>Des photos et ton appli d'IA les remettent en place</small></span><b class="caret">›</b></button>
          ${isEditable(PLAN) ? '' : `<div class="shop plain off">${icon('plan')}<span>Une pièce<small>Pas possible ici : ce plan n'a pas été dessiné dans Kutcho</small></span></div>`}
          ${ideas.length ? `<div class="section"><h3>Idées · ${esc(room.name)}</h3></div><div class="grid">${ideas.map(t => card([t, CATALOG[t]])).join('')}</div>` : ''}`;
      } else {
        const sections = catalogSections(cat);
        list.innerHTML = `<div class="cat-head"><button class="btn back" data-cat="">‹ Catégories</button><h3>${CATEGORIES.find(([k]) => k === cat)[1]}</h3></div>
          ${BRANDS.has(cat) ? `<p class="hint first">${NO_PARTNER}</p>` : ''}
          ${sections.length > 1 ? `<div class="row scroll jump">${sections.map(([title], i) => `<button class="chip" data-jump="${i}">${esc(title)}</button>`).join('')}</div>` : ''}
          <div class="grid">
            ${cat === 'perso' ? `<button class="card" data-new="1"><div class="ph">${icon('shape')}</div><span>Créer un meuble</span></button>` : ''}
            ${sections.map(([title, types], i) => (title ? `<h3 class="grid-title" data-sec="${i}">${esc(title)}</h3>` : '') + types.map(card).join('')).join('')}
          </div>
          ${cat === 'perso' ? '<p class="hint">Assemble des formes simples pour créer un meuble qui n\'est pas dans le catalogue.</p>' : ''}`;
      }
      list.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { sheetState.cat = b.dataset.cat || null; draw(); body.scrollTop = 0; });
      list.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { closeSheet(); addItem(b.dataset.type); });
      list.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
        const title = list.querySelector(`[data-sec="${b.dataset.jump}"]`), bar = list.querySelector('.jump');
        body.scrollTo({ top: body.scrollTop + title.getBoundingClientRect().top - body.getBoundingClientRect().top - bar.offsetHeight - body.querySelector('.search').offsetHeight - 6, behavior: 'smooth' });
      });
      list.querySelector('[data-newroom]')?.addEventListener('click', () => editPlan('rooms'));
      list.querySelector('[data-guide]')?.addEventListener('click', findFurniture);
      list.querySelector('[data-shop]')?.addEventListener('click', () => openMeasures());
      list.querySelector('[data-new]')?.addEventListener('click', () => startWorkshop(null));
      list.querySelectorAll('img[data-thumb]').forEach(img => requestThumb(img.dataset.thumb, url => { img.src = url; }));
    };
    q.oninput = () => { sheetState.query = q.value; draw(); body.scrollTop = 0; };
    q.onkeydown = e => { if (e.key === 'Enter') q.blur(); };
    draw();
  });
}
// Un meuble vu en magasin : le type le plus proche, ses mesures, et on l'essaie
function openMeasures(type = null, size = null) {
  const room = focused || roomAt(controls.target.x, controls.target.z);
  openSheet('measures', type ? CATALOG[type].label : 'Quel meuble as-tu vu ?', body => {
    if (!type) {
      body.innerHTML = `<div class="grid">${SHOP_TYPES.filter(t => CATALOG[t]).map(t => `<button class="card" data-type="${t}"><img alt="" data-thumb="${t}"><span>${esc(CATALOG[t].label)}</span></button>`).join('')}</div><button class="btn block" data-back>‹ Retour au catalogue</button>`;
      body.querySelectorAll('[data-type]').forEach(b => b.onclick = () => openMeasures(b.dataset.type));
      body.querySelectorAll('img[data-thumb]').forEach(img => requestThumb(img.dataset.thumb, url => { img.src = url; }));
      body.querySelector('[data-back]').onclick = openCatalog;
      return;
    }
    const dims = size || CATALOG[type].dims.map(v => Math.round(v * 100));
    body.innerHTML = `<p class="hint first">Recopie les mesures de l'étiquette ou du site.</p>
      <div style="display:grid;gap:10px">${['Largeur', 'Profondeur', 'Hauteur'].map((l, i) => `<div class="field"><span>${l}</span><div class="cm"><button data-by="-5" data-i="${i}" aria-label="${l} : enlever 5 cm">−</button><label><input type="text" inputmode="decimal" data-i="${i}" value="${dims[i]}" aria-label="${l} en cm"> cm</label><button data-by="5" data-i="${i}" aria-label="${l} : ajouter 5 cm">＋</button></div></div>`).join('')}</div>
      <div class="ends"><button class="btn" data-back>‹ Autre meuble</button><button class="btn primary" data-try>L'essayer${room ? ' ici' : ''}</button></div>`;
    const ins = [...body.querySelectorAll('input[data-i]')], read = i => Math.round(Math.max(1, Math.min(1000, parseFloat(ins[i].value.replace(',', '.')) || dims[i])) * 10) / 10;
    ins.forEach((el, i) => { el.onchange = () => { el.value = read(i); }; });
    body.querySelectorAll('[data-by]').forEach(b => b.onclick = () => { const i = +b.dataset.i; ins[i].value = Math.max(5, read(i) + +b.dataset.by); });
    body.querySelector('[data-back]').onclick = () => openMeasures();
    body.querySelector('[data-try]').onclick = () => { const [w, d, h] = [0, 1, 2].map(i => read(i) / 100); closeSheet(); addItem(type, { w, d, h }); };
  }, 'measures:' + type);
}
// Recherche : sans accents ni pluriel ; chaque mot doit commencer un mot du nom, de la rubrique ou d'un synonyme
const plain = t => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const wordsOf = t => plain(t).split(/[^a-z0-9]+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/[sx]$/, '') : w);
const SYNONYMS = [ // [mots tapés, débuts de noms du catalogue]
  ['frigo frigidaire', 'refrigerateur'], ['sofa divan clic-clac bz', 'canape'], ['tele tv ecran', 'television|ecran'], ['lampe luminaire lumiere eclairage', 'lampe|lampadaire|suspension|plafonnier|applique|rail de spots'],
  ['toilettes cuvette', 'wc'], ['machine a laver lessive', 'lave-linge|colonne lave-linge'], ['lavabo evier', 'meuble vasque|meuble double vasque|lave-mains|evier'], ['placard penderie dressing', 'armoire|placard|dressing'], ['matelas couchage', 'lit'],
  ['berceau', 'lit bebe'], ['gaziniere four feux', 'cuisiniere|plaque'], ['bbq', 'barbecue'], ['transat chaise longue', 'bain de soleil|chilienne'], ['cadre photo peinture', 'tableau|affiche|toile'],
  ['marches monter etage', 'escalier'], ['rambarde balustrade', 'garde-corps'], ['moquette carpette', 'tapis'], ['bibliotheque livres rangement', 'etagere'], ['table de nuit', 'table de chevet|chevet'], ['pc ordi', 'ordinateur|ecran'], ['cloison mur separation', 'panneau|paravent'], ['chauffage', 'radiateur|poele'],
  ['fleurs arbre verdure', 'grande plante|petite plante|plante|palmier|olivier|monstera'], ['hamac balancoire', 'fauteuil suspendu'], ['dechets', 'poubelle'], ['glace', 'miroir'], ['sommier', 'lit'],
].map(([typed, names]) => [wordsOf(typed), names.split('|')]);
let searchIndex = null;
function searchCatalog(query) {
  searchIndex ||= CATEGORIES.filter(([k]) => k !== 'perso').flatMap(([k, label]) => catalogSections(k).flatMap(([title, types]) => types.map(([t, d]) => {
    const name = wordsOf(d.label);
    return { e: [t, d], name, hidden: wordsOf(hiddenNames(t, k)), other: [...wordsOf(title), ...wordsOf(label)], syn: SYNONYMS.flatMap(([typed, names]) => names.some(n => new RegExp(`^${n}s?\\b`).test(plain(d.label))) ? typed : []) };
  })));
  const mine = (catalogSections('perso')[0]?.[1] || []).map(e => ({ e, name: wordsOf(e[1].label), hidden: [], other: ['perso'], syn: [] }));
  const small = new Set(['a', 'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'd', 'l', 'pour', 'en', 'et']);
  const asked = wordsOf(query).filter((w, i, all) => !small.has(w) || all.length === 1);
  if (!asked.length) return [];
  const find = near => [...mine, ...searchIndex].map(x => {
    let score = 0, byName = false;
    for (const w of asked) {
      const i = x.name.findIndex(n => n.startsWith(w));
      if (i >= 0) score += i ? 2 : 3; else if (x.syn.some(n => n.startsWith(w))) score += 2.5; else if (x.other.some(n => n.startsWith(w))) score += 1;
      else if (x.hidden.some(n => n === w || w.length > 3 && n.startsWith(w))) { score += 1; byName = true; }
      else if (near && [...x.name, ...x.other].some(n => closeTo(w, n))) score += 0.5;
      else if (near && x.hidden.some(n => closeTo(w, n))) { score += 0.5; byName = true; } else return null;
    }
    return { e: x.e, score, byName };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  const exact = find(false);
  return exact.length ? exact : find(true); // rien trouvé : on accepte une faute de frappe
}
// Une lettre d'écart, ou deux dans un mot d'au moins 6 lettres
function closeTo(a, b) {
  const max = a.length < 4 ? 0 : a.length < 6 ? 1 : 2;
  if (!max || Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce((next, up, j) => [...next, j ? Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])) : i], []);
  return row[b.length] <= max;
}
const CAT_IMG = { salon: 'sofa3', repas: 'diningTable', chambre: 'bedDouble', bureau: 'desk', cuisine: 'fridge', sdb: 'bathFree', rangement: 'coatRack', deco: 'floorLamp', rideaux: 'curtain', plantes: 'monstera', exterieur: 'parasol', escaliers: 'stairTurn', formes: 'genericBox' };

for (const [cat, [, pic]] of BRANDS) CAT_IMG[cat] = pic;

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
  if (room) showLevel(LEVELS.find(l => l.rooms.includes(room)).id);
  setView(view === 'plan' ? 'plan' : view, room);
}
const isOutside = r => LEVELS.some(l => l.outdoor.includes(r.id)) || (!PLAN.draw && /balcon|terrasse|loggia/i.test(r.name)); // ne compte pas dans la surface, comme dans l'éditeur de plan
const roomArea = r => r.area ?? polygonArea(r.polygon); // plan dessiné : surface entre les murs
function floorOf(id) {
  const c = roomBox(ROOMS.find(r => r.id === id)).getCenter(new THREE.Vector2());
  return { kind: 'floor', key: id, point: new THREE.Vector3(c.x, 0, c.y) };
}
const m2 = a => `${a.toFixed(1).replace('.', ',')} m²`;
// Les faces de murs qui donnent dans une pièce
function facesOf(room) {
  return apt.walls.filter(w => !w.data.railing).flatMap(w => ['a', 'b'].filter(side => {
    const { a, u, n, L, T } = w.data, off = (T / 2 + 0.06) * (side === 'a' ? 1 : -1);
    return [0.1, 0.3, 0.5, 0.7, 0.9].some(t => roomAt(a[0] + u[0] * L * t + n[0] * off, a[1] + u[1] * L * t + n[1] * off) === room);
  }).map(side => w.keys[side]));
}
// Une pièce : on s'en approche, et tout ce qu'on peut y faire est là
function openRoom(room) {
  focusRoom(room);
  openSheet('room', room.name, body => {
    const faces = facesOf(room);
    body.innerHTML = `
      <div class="ends"><button class="btn primary" data-r="add">＋ Ajouter ici</button><button class="btn" data-r="enter">Entrer</button></div>
      <div class="ends">${faces.length ? `<button class="btn" data-r="walls">${icon('paint')}Murs</button>` : ''}<button class="btn" data-r="floor">${icon('paint')}Sol</button></div>`;
    const on = (k, fn) => { const b = body.querySelector(`[data-r=${k}]`); if (b) b.onclick = fn; };
    on('add', openCatalog);
    on('enter', () => { closeSheet(); setView('eye', room); });
    on('walls', () => openSurfaceSheet({ kind: 'wall', key: faces[0], keys: faces, name: room.name }));
    on('floor', () => openSurfaceSheet(floorOf(room.id)));
  }, 'room:' + room.id);
  $('#sheet-title').innerHTML = `${esc(room.name)}<small>${m2(roomArea(room))}</small>`;
}

// --- Montrer : image, invitation, photo réaliste, liste des meubles ---
function openShow() {
  const row = (k, i, t, s) => `<button class="li" data-s="${k}">${icon(i)}<span class="grow"><span class="t">${t}</span><span class="s">${s}</span></span><span class="caret">›</span></button>`;
  openSheet('show', 'Montrer', body => {
    body.innerHTML = `<div class="list">
      ${row('image', 'image', 'Envoyer une image', 'Ce que tu vois en ce moment')}
      ${row('invite', 'people', 'Inviter quelqu\'un', `Pour voir et changer ${HOME} avec toi`)}
      ${row('photo', 'camera', 'Photo réaliste', 'Une IA transforme ton image en vraie photo')}
      ${row('list', 'list', 'Liste des meubles', 'Avec leurs mesures, pour les achats')}</div>`;
    const on = { image: sendImage, invite: () => shareProject(projects.current()), photo: openCapture, list: openList };
    body.querySelectorAll('[data-s]').forEach(b => b.onclick = on[b.dataset.s]);
  });
}
const shotName = () => `amenagement-${cur().name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.jpg`;
async function sendImage() {
  const blob = await (await fetch(captureImage())).blob(), file = new File([blob], shotName(), { type: 'image/jpeg' });
  if (!navigator.canShare?.({ files: [file] })) { downloadBlob(blob, shotName()); return toast('Image enregistrée'); }
  try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('Partage impossible pour le moment'); }
}
function openList() {
  const groups = new Map(); // pièce → meubles identiques regroupés
  for (const it of cur().items) {
    const def = CATALOG[it.type]; if (!def) continue;
    const l = LEVELS.find(l => l.id === levelIdOf(it)); if (!l) continue;
    const room = l.rooms.find(r => inPolygon(r.polygon, it.x, it.z))?.name || 'Ailleurs', dims = [it.w, it.d, it.h].map(x => Math.round(x * 100)).join(' × ') + ' cm';
    if (!groups.has(room)) groups.set(room, new Map());
    const g = groups.get(room), k = `${def.label}|${dims}`; g.set(k, { label: def.label, dims, n: (g.get(k)?.n || 0) + 1 });
  }
  const rooms = [...groups].map(([name, g]) => [name, [...g.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr'))]);
  const line = x => `${x.n > 1 ? `${x.n} × ` : ''}${x.label}`;
  openSheet('list', 'Liste des meubles', body => {
    body.innerHTML = rooms.length ? `<p class="hint first">Largeur × profondeur × hauteur.</p>
      ${rooms.map(([name, list]) => `<div class="section"><h3>${esc(name)}</h3><div class="list buy">${list.map(x => `<div class="li"><div class="grow"><div class="t">${esc(line(x))}</div><div class="s">${x.dims}</div></div></div>`).join('')}</div></div>`).join('')}
      <button class="btn block primary" data-send>Envoyer la liste</button>` : '<p class="hint first">Cette version n\'a pas encore de meuble.</p>';
    const b = body.querySelector('[data-send]');
    if (b) b.onclick = async () => {
      const text = `${cur().name}\n` + rooms.map(([name, list]) => `\n${name}\n${list.map(x => `- ${line(x)} : ${x.dims}`).join('\n')}`).join('\n');
      if (navigator.share) { try { return await navigator.share({ title: 'Liste des meubles', text }); } catch (e) { if (e.name === 'AbortError') return; } }
      toast(await copyText(text) ? 'Liste copiée' : 'Copie impossible');
    };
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
// « Salon » → « Salon v2 » → « Salon v3 »
function nextName(name) {
  const [, base, n] = name.match(/^(.*?)(?: v(\d+))?$/), names = new Set(store.versions.map(v => v.name));
  for (let i = +(n || 1) + 1; ; i++) { const s = ` v${i}`, next = base.slice(0, 60 - s.length) + s; if (!names.has(next)) return next; }
}
// Petit menu « ⋯ » d'une ligne : une seule ligne ouverte à la fois
function bindMenus(body) {
  body.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => { sheetState.menu = sheetState.menu === b.dataset.menu ? null : b.dataset.menu; refreshSheet(); });
}
const menuButton = id => `<button class="ib" data-menu="${esc(id)}" aria-label="Plus d'actions" aria-expanded="${sheetState.menu === id}">${icon('more')}</button>`;
function openVersions() {
  sheetState.menu = null;
  openSheet('versions', 'Mes versions', body => {
    const list = [...store.versions].sort((a, b) => b.updated - a.updated);
    body.innerHTML = `
      <div class="list">${list.map(v => `
        <div class="li ${v.id === store.currentId ? 'on' : ''}" data-open="${esc(v.id)}">
          <div class="grow"><div class="t">${v.id === store.currentId ? '✓ ' : ''}${esc(v.name)}</div><div class="s">${v.items.length} meuble${v.items.length > 1 ? 's' : ''} · ${fmtDate(v.updated)}</div></div>
          ${menuButton(v.id)}
        </div>
        ${sheetState.menu === v.id ? `<div class="menu">
          <button class="btn" data-ren="${esc(v.id)}">${icon('pen')}Renommer</button><button class="btn" data-dup="${esc(v.id)}">${icon('copy')}Copier</button>
          <button class="btn" data-exp="${esc(v.id)}">${icon('send')}Envoyer en fichier</button><button class="btn danger" data-del="${esc(v.id)}">${icon('bin')}Supprimer</button></div>` : ''}`).join('')}</div>
      <div class="section"><h3>Nouvelle version</h3>
        <button class="btn block primary" data-new="dup">${icon('copy')}Copier la version actuelle</button>
        <div class="row" style="margin-top:8px">
          ${PLAN.furniture.length ? '<button class="btn" style="flex:1" data-new="plan">Appart de départ</button>' : ''}
          <button class="btn" style="flex:1" data-new="empty">Sans meubles</button></div>
        <p class="hint">Essaie une autre idée sans perdre celle-ci. Tout s'enregistre tout seul.</p>
      </div>`;
    bindMenus(body);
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
      store.versions.push(c); sheetState.menu = null; saveStore(); refreshSheet(); toast('Version copiée');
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
      const def = kind === 'dup' ? nextName(cur().name) : kind === 'plan' ? 'Appart actuel' : 'Nouvelle version';
      const n = prompt('Nom de la nouvelle version :', uniqueName(def));
      if (!n) return;
      let v;
      if (kind === 'dup') { v = JSON.parse(JSON.stringify(cur())); v.id = uid(); v.created = v.updated = Date.now(); }
      else v = newVersion('', kind === 'plan');
      v.name = n.trim().slice(0, 60) || def;
      store.versions.push(v); switchVersion(v.id); closeSheet(); toast(`Version « ${v.name} » créée`);
    });
    body.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportFile([store.versions.find(x => x.id === b.dataset.exp)]));
  });
}
// --- Comparer deux versions ---
function copyVersion() { // une copie pour essayer autre chose ; l'originale ne bouge plus
  const v = JSON.parse(JSON.stringify(cur()));
  v.id = uid(); v.created = v.updated = Date.now(); v.name = nextName(cur().name);
  store.versions.push(v); switchVersion(v.id);
  return v;
}
function startCompare() {
  $('#toast').classList.remove('show', 'undoable');
  if (store.versions.length < 2) {
    openSheet('compare', 'Comparer deux idées', body => {
      body.innerHTML = `<p class="hint first" style="font-size:14.5px">Tu n'as qu'une version. Fais-en une copie, change ce que tu veux dedans, puis reviens ici pour voir les deux l'une au-dessus de l'autre.</p>
        <button class="btn block primary" data-copy>Faire une copie et essayer autre chose</button>`;
      body.querySelector('[data-copy]').onclick = () => { const v = copyVersion(); closeSheet(); toast(`Tu es dans la copie « ${v.name} ». L'originale est gardée.`, 4500); };
    });
    return;
  }
  closeSheet();
  const here = store.currentId, other = store.versions.filter(v => v.id !== here).sort((a, b) => b.updated - a.updated)[0].id;
  shift.x = shift.y = shift.tx = shift.ty = 0; applyShift();
  document.body.classList.add('comparing');
  if (view === 'eye') view = '3d';
  compare = openCompare({
    renderer, scene, camera, canvas, versions: () => store.versions, take: id => takeScene(id, here),
    frame() { dirty = true; },
    done(id) {
      compare = null; controls.areaAt = null; document.body.classList.remove('comparing');
      if (id && id !== here) { switchVersion(id); toast(`On continue avec « ${cur().name} ». L'autre est gardée.`, 3500); }
      else rebuildScene();
      allDoors.forEach(d => { d.pivot.rotation.y = d.target; });
      resize(); setView(view, focused, 0);
    },
  }, [here, other]);
  controls.areaAt = compare.areaAt;
  resize(); setView(view, focused, 0);
}
// Fabrique la scène d'une version et la met de côté : show() la remet en place sans rien reconstruire
function takeScene(id, back) {
  const blank = () => new THREE.MeshBasicMaterial();
  selectedId = null; store.currentId = id; rebuildScene(); store.currentId = back;
  // tous les étages visibles, et leurs trous d'escalier, qui changent d'une version à l'autre
  const seen = LEVELS.slice(0, LEVELS.indexOf(level) + 1).map(l => l.apt), seenWalls = seen.flatMap(a => a.walls).filter(w => !w.data.railing), seenFloors = seen.flatMap(a => a.floors);
  const objs = [...itemObjs.values()], floors = seenFloors.map(f => f.material), walls = seenWalls.map(w => [w.arr[4], w.arr[5]]);
  const doors = allDoors.map(d => d.target), below = [...belowGroup.children];
  const cut = LEVELS.length < 2 ? [] : [ground, ...seen.flatMap(a => [...a.floors, ...a.slabs, ...a.roof.children])].map(mesh => ({ mesh, geometry: mesh.geometry }));
  // les prochains changements ne doivent pas jeter ce qu'on garde
  const clear = () => {
    itemsGroup.clear(); belowGroup.clear();
    seenFloors.forEach(f => { f.material = blank(); }); seenWalls.forEach(w => { w.arr[4] = blank(); w.arr[5] = blank(); });
    cut.forEach(c => { c.mesh.geometry = new THREE.BufferGeometry(); });
  };
  clear(); itemObjs.clear();
  return {
    show() {
      itemsGroup.clear(); objs.forEach(o => itemsGroup.add(o)); belowGroup.clear(); below.forEach(o => belowGroup.add(o));
      seenFloors.forEach((f, i) => { f.material = floors[i]; });
      seenWalls.forEach((w, i) => { [w.arr[4], w.arr[5]] = walls[i]; });
      cut.forEach(c => { c.mesh.geometry = c.geometry; });
      allDoors.forEach((d, i) => { d.target = d.pivot.rotation.y = doors[i]; });
    },
    dispose() {
      clear(); [...objs, ...below].forEach(disposeObj);
      [...floors, ...walls.flat()].forEach(m => m.dispose()); cut.forEach(c => c.geometry.dispose());
    },
  };
}
function bindFiles(body) { // sauvegarde dans un fichier, en plus de l'enregistrement en ligne
  body.querySelector('[data-x=export]').onclick = () => exportFile(store.versions);
  body.querySelector('[data-x=import]').onclick = () => $('#file-import').click();
  const rs = body.querySelector('[data-x=restore]');
  if (rs) rs.onclick = () => {
    try { const n = importData(JSON.parse(localStorage.getItem(BACKUP_KEY)), ' (récupérée)'); refreshSheet(); toast(n ? `${n} version(s) récupérée(s)` : 'Tout est déjà là, rien à récupérer'); }
    catch { toast('Sauvegarde illisible'); }
  };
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
// main.js ne s'ouvre qu'avec un compte (voir start.js). La connexion est revérifiée ici, sans attendre : hors ligne on continue.
let cloudUser = null, cloudStatus = navigator.onLine === false ? 'offline' : 'syncing';
const STATUS = {
  syncing: ['', 'Enregistrement en ligne…'],
  ok: ['', '✓ Tout est enregistré en ligne'],
  offline: ['!', 'Hors ligne : tout est gardé dans le téléphone, l\'envoi reprendra tout seul'],
  denied: ['!', 'Ce compte n\'a plus accès à ce projet. Il reste dans ce téléphone.'],
  lost: ['!', 'Ce projet n\'est plus partagé avec toi. Il reste dans ce téléphone, sans être enregistré en ligne.'],
  other: ['!', 'Ce projet appartient à un autre compte. Il n\'est pas enregistré en ligne avec celui-ci.'],
  tooNew: ['!', 'L\'app a été mise à jour : ferme-la et rouvre-la pour continuer à enregistrer en ligne'],
  error: ['!', 'Problème d\'enregistrement en ligne. Tout est gardé dans le téléphone, nouvel essai bientôt.'],
};
// Une seule action à la fois : on n'applique pas ce qui arrive d'ailleurs pendant qu'un doigt est posé.
const pressing = new Set();
addEventListener('pointerdown', e => pressing.add(e.pointerId), true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => pressing.delete(e.pointerId), true);

const isBusy = () => !!drag || !!compare || !!moving || !!walls.draft || pressing.size > 0 || !!document.querySelector('.ws, .pe') // atelier, éditeur de plan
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
const announced = new Set(); // partages déjà signalés depuis l'ouverture
const projectSync = projects.createProjectSync({
  schema: SCHEMA, isBusy,
  status(s) { cloudStatus = s; if (['lost', 'other'].includes(s)) sync.stop(); showCloud(); },
  changed() {
    if (['projects', 'share'].includes(sheetState.mode)) refreshSheet();
    showCloud();
    const fresh = projectSync.invitations().filter(p => !announced.has(p.id)); if (!fresh.length) return;
    fresh.forEach(p => announced.add(p.id));
    if (sheetState.mode !== 'projects') toast(`${fresh[0].proprietaire} partage un projet avec toi. Touche ton initiale en haut à droite pour répondre.`, 6000);
  },
  ready: () => sync.start(),
  leave: id => goToProject(id),
}, cloud);
async function flushAll() {
  flushSave();
  await Promise.race([sync.flush(), new Promise(r => setTimeout(r, 4000))]); // finir l'envoi en cours, sans bloquer hors ligne
  flushSave();
}
update.configure({ blocked: () => isBusy() || saveFailed, flush: flushAll });
async function goToProject(id) {
  await flushAll();
  if (id) projects.openProject(id); else location.reload();
}
// Le contenu d'une version sans ses identifiants ni ses dates, pour reconnaître l'appart de départ
function bareVersion(v) {
  return JSON.stringify([v.items.map(({ id, ...it }) => it), v.walls, v.floors, v.doors]);
}
function showCloud() {
  // rien à signaler quand tout va bien ; le détail est dans le panneau du profil
  $('#cloud-state').textContent = STATUS[cloudStatus]?.[0] || projectSync.invitations().length || '';
  $('#avatar').textContent = (cloudUser?.name || projects.account || '?').trim()[0].toUpperCase();
  const el = $('#sheet-body .account');
  if (el) el.outerHTML = accountHtml();
}
function accountHtml() {
  return `<div class="account"><div class="grow"><div class="t">${esc(cloudUser?.name || projects.account)}</div>
    <div class="s">${STATUS[cloudStatus]?.[1] || ''}</div>${['denied', 'lost', 'other'].includes(cloudStatus) ? `<div class="s">${esc(projects.account)}</div>` : ''}</div></div>`;
}
function bindAccount(body) {
  body.querySelector('[data-cloud=out]').onclick = async () => {
    if (!confirm('Se déconnecter ? Il faudra te reconnecter pour utiliser Kutcho. Tes projets sont conservés.')) return;
    flushSave();
    await Promise.race([sync.flush(), new Promise(r => setTimeout(r, 4000))]);
    cloud.signOut().catch(() => toast('Déconnexion impossible, vérifie ta connexion', 3500));
  };
}
let cloudStarting = false;
async function startCloud() {
  if (cloudStarting || cloudUser) return;
  cloudStarting = true;
  try {
    await cloud.watchUser(u => {
      sync.stop(); projectSync.stop();
      if (u?.email !== projects.account) { // déconnecté, ou autre compte : on repasse par l'accueil
        flushSave(); projects.setAccount(u?.email); location.reload(); return;
      }
      cloudUser = u; projectSync.start(u.email); showCloud();
    });
  } catch (e) { console.warn('connexion', e); cloudStatus = 'offline'; showCloud(); setTimeout(startCloud, 15000); }
  cloudStarting = false;
}
addEventListener('online', () => { if (cloudUser) { sync.stop(); projectSync.start(cloudUser.email); } else startCloud(); });
addEventListener('offline', () => { cloudStatus = 'offline'; showCloud(); });

// --- Projets ---
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function openProjects() {
  sheetState.menu = null; updateState = update.available() ? 'Nouvelle version disponible' : '';
  openSheet('projects', 'Projets et réglages', body => {
    const info = p => {
      const others = (p.membres?.length || 1) - 1, a = projectSync.access(p);
      return a === 'local' ? 'Sur ce téléphone seulement' : a === 'lost' ? 'N\'est plus partagé avec toi'
        : !projectSync.isOwner(p) ? `Partagé par ${p.proprietaire}` : others ? `Partagé avec ${others} personne${others > 1 ? 's' : ''}` : 'Enregistré en ligne';
    };
    body.innerHTML = `${accountHtml()}${projects.invitationsHtml(projectSync.invitations())}
      <div class="section"><h3>Mes projets</h3>
      <div class="list">${projects.allProjects().filter(p => p.plan && projects.isMine(p)).map(p => `
        <div class="li ${p.id === projects.currentId ? 'on' : ''}" data-p="${esc(p.id)}">
          <div class="grow"><div class="t">${p.id === projects.currentId ? '✓ ' : ''}${esc(p.nom)}</div><div class="s">${esc(info(p))}</div></div>
          <button class="btn small" data-act="share">${icon('people')}Partager</button>${menuButton(p.id)}
        </div>
        ${sheetState.menu === p.id ? `<div class="menu" data-p="${esc(p.id)}">
          <button class="btn" data-act="rename">${icon('pen')}Renommer</button><button class="btn danger" data-act="del">${projectSync.isOwner(p) ? 'Supprimer' : 'Quitter'}</button></div>` : ''}`).join('')}</div>
      <button class="btn block" data-newproj>＋ Nouveau projet</button>
      <p class="hint">Un projet = un appartement ou une maison.</p></div>
      <div class="section"><h3>${LEVELS.length > 1 ? 'Cette maison' : 'Cet appartement'} · ${m2(ROOMS.filter(r => !isOutside(r)).reduce((a, r) => a + roomArea(r), 0))}</h3>
        ${isEditable(PLAN) ? '<button class="btn block" data-editplan>Modifier le plan</button><p class="hint">Pièces, portes, fenêtres et étages. Tes meubles et tes couleurs sont conservés.</p>' : ''}
        <p class="hint">Pour déplacer un mur, une porte ou une fenêtre, touche-le dans la 3D.</p>
        ${canRestore(PLAN) ? '<button class="btn block" data-origin>Revenir aux murs d\'origine</button>' : ''}
        <p class="hint" style="margin:12px 0 6px">Murs à l'écran</p>
        <div class="row" role="group" aria-label="Hauteur des murs à l'écran">
          ${[['auto', 'Automatiques'], ['high', 'Hauts'], ['low', 'Bas']].map(([k, l]) => `<button class="chip ${wallMode === k ? 'on' : ''}" data-wm="${k}" aria-pressed="${wallMode === k}">${l}</button>`).join('')}</div>
        <p class="hint" style="margin:12px 0 6px">Toutes les portes</p>
        <div class="row"><button class="chip" data-doors="open">Ouvrir</button><button class="chip" data-doors="close">Fermer</button></div></div>
      <div class="section"><h3>Réglages</h3>
        <label class="li switch"><span class="grow"><span class="t">Aimant</span><span class="s">Les meubles se collent aux murs et s'alignent</span></span><input type="checkbox" role="switch" data-snap ${snapOn ? 'checked' : ''}></label>
        <div class="set-install" hidden><button class="btn block" data-install>${icon('save')}Installer l'appli</button></div>
        <button class="btn block" data-shareapp>${icon('send')}Partager l'appli</button><p class="hint" style="margin-bottom:12px">Envoie le lien de Kutcho. Tes projets restent à toi.</p>
        <button class="btn block" data-help>${icon('help')}Mode d'emploi</button>
        <div class="li app-version"><div class="grow"><div class="t">Version de l'app</div><div class="s">${esc(update.label())}</div><div class="s" data-update-state role="status">${updateState}</div></div>
          <button class="btn small" data-update>Mettre à jour</button></div></div>
      <details class="section more-files"><summary>Sauvegarde dans un fichier</summary>
        <p class="hint">Tout est déjà enregistré en ligne. Un fichier sert à garder une copie ou à l'envoyer.</p>
        <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" data-x="export">Exporter</button><button class="btn" style="flex:1" data-x="import">Importer</button></div>
        ${localStorage.getItem(BACKUP_KEY) ? '<button class="btn block" data-x="restore">Récupérer la dernière session</button>' : ''}
        <p class="hint">Importer ou récupérer ajoute des versions, sans rien effacer.</p></details>
        <p class="hint">${NO_PARTNER}</p>
      <button class="btn block" data-cloud="out" style="margin-top:18px">Se déconnecter</button>`;
    projects.bindInvitations(body, projectSync, msg => toast(msg, 3500));
    bindMenus(body); bindFiles(body); install.offer(body.querySelector('.set-install'));
    body.querySelector('[data-snap]').onchange = e => setSnap(e.target.checked);
    const og = body.querySelector('[data-origin]'); if (og) og.onclick = () => { closeSheet(); keepPlan(restore(PLAN), 'Les murs d\'origine sont revenus'); };
    const ep = body.querySelector('[data-editplan]'); if (ep) ep.onclick = () => editPlan();
    body.querySelectorAll('[data-wm]').forEach(b => b.onclick = () => { wallMode = b.dataset.wm; localStorage.setItem('sajun-home:walls', wallMode); dirty = true; refreshSheet(); });
    body.querySelectorAll('[data-doors]').forEach(b => b.onclick = () => { setAllDoors(b.dataset.doors === 'close'); toast(b.dataset.doors === 'close' ? 'Portes fermées' : 'Portes ouvertes', 3000, true); });
    body.querySelector('[data-shareapp]').onclick = shareApp;
    body.querySelector('[data-help]').onclick = openHelp;
    body.querySelector('[data-update]').onclick = updateNow;
    bindAccount(body);
    body.querySelector('[data-newproj]').onclick = newProject;
    body.querySelectorAll('[data-p]').forEach(el => el.onclick = e => {
      const p = projects.project(el.dataset.p), btn = e.target.closest('button'), act = btn?.dataset.act;
      if (btn && !act || el.matches('.menu') && !act) return;
      if (act === 'rename') {
        const n = prompt('Nom du projet :', p.nom)?.trim().slice(0, 60);
        if (n) { projects.updateProject(p.id, { name: n }); projectSync.localChange(); refreshSheet(); }
      } else if (act === 'del') removeProject(p);
      else if (act === 'share') {
        shareProject(p);
      } else if (p.id === projects.currentId) closeSheet();
      else goToProject(p.id);
    });
  });
}
let updateState = '';
function setUpdateState(s) { updateState = s; const el = $('[data-update-state]'); if (el) el.textContent = s; }
async function updateNow() {
  setUpdateState('Recherche…');
  try {
    if (!await update.check()) return setUpdateState('Kutcho est à jour');
    if (saveFailed && !confirm('Tes derniers changements ne sont pas enregistrés sur ce téléphone (mémoire pleine). Mettre à jour quand même ?')) return setUpdateState('Nouvelle version disponible');
    setUpdateState('Mise à jour…');
    if (!await update.apply()) setUpdateState('La nouvelle version arrive, réessaie dans une minute');
  } catch { setUpdateState('Vérification impossible, regarde ta connexion internet'); }
}
function newProject() {
  closeModal(); closeSheet();
  openPlanEditor({ toast, onSave(plan, name) { const id = projects.createProject({ name, plan }); sessionStorage.setItem(NEW, id); return goToProject(id); } });
}
// Retrouver ses meubles avec des photos : avec Claude (from-claude.js), ou avec une autre appli d'IA (guide.js)
function findFurniture() {
  closeModal(); closeSheet();
  if (!hasClaude || !PLAN.draw) return photoGuide();
  openModal('Mes meubles actuels', `<button class="btn block primary" data-m="claude">Avec Claude</button><p class="hint">Le plus précis : il place tes meubles, compare avec tes photos et se corrige.</p>
    <button class="btn block" data-m="guide">${icon('camera')}Avec une autre appli d'IA</button><p class="hint">Tu photographies chaque mur, puis tu colles sa réponse dans Kutcho.</p>`, body => {
    body.querySelector('[data-m=claude]').onclick = () => { closeModal(); openClaude({ id: projects.currentId, name: projects.current().nom, draw: PLAN.draw }); };
    body.querySelector('[data-m=guide]').onclick = photoGuide;
  });
}
function photoGuide() {
  closeModal();
  openGuide({
    id: projects.currentId, levels: LEVELS.map(l => ({ ...l, name: levelName(l) })).sort((a, b) => (a.n < 0) - (b.n < 0) || a.n - b.n), catalog: CATALOG, toast, copyText, downloadBlob,
    furnished: cur().items.length > 0, place: placeFound,
  });
}
// Pose les meubles trouvés. S'il y a déjà des meubles, on travaille dans une copie : la version actuelle ne bouge pas.
function placeFound(found, roomIds) {
  const copied = cur().items.length > 0;
  if (copied) {
    copyVersion();
    const redone = item => { const l = LEVELS.find(l => l.id === levelIdOf(item)); return roomIds.includes(l?.rooms.find(r => inPolygon(r.polygon, item.x, item.z))?.id); };
    cur().items = cur().items.filter(i => CATALOG[i.type]?.stairs || !redone(i)); // les pièces photographiées repartent de zéro
  }
  const top = new Set(['tvUnit', 'sideboard', 'console', 'dresser', 'desk', 'storageUnit']);
  for (const f of found) {
    const def = CATALOG[f.type], l = LEVELS.find(l => l.id === f.level), o = { x: f.x, z: f.z, rot: f.rot, w: f.w, d: f.d };
    if (l.id !== GROUND) o.level = l.id;
    if (f.color && !def.mount) o.parts = { [basePart(def)]: { color: f.color } };
    if (f.type === 'tv') { // sur son meuble, sinon au mur
      const under = found.find(u => top.has(u.type) && u.level === f.level && Math.hypot(u.x - f.x, u.z - f.z) < 0.7);
      o.y = under ? under.h : 0.9;
    }
    cur().items.push(newItem(f.type, o, l.wallHeight));
  }
  const first = found[0]?.level;
  if (!first || first === level.id || !showLevel(first)) rebuildScene();
  if (copied) resetHistory(); else commit();
  saveStore(); setView('3d');
  toast(copied ? `${found.length} meubles posés dans « ${cur().name} ». Ta version d'avant est gardée.` : `${found.length} meubles posés`, 5000, !copied);
}
// Juste après le dessin d'un nouveau logement
const NEW = 'sajun-home:nouveau';
function openMoveIn() {
  openModal('Tes murs sont prêts', `<p class="hint first">Il ne manque que les meubles. Tu peux faire les deux, dans l'ordre que tu veux.</p>
    <button class="btn block primary" data-m="guide">${icon('camera')}Retrouver mes meubles actuels</button><p class="hint">${hasClaude ? 'Avec des photos de chaque pièce et ton appli d\'IA.' : 'Tu photographies chaque mur, ton appli d\'IA reconnaît les meubles et Kutcho les place.'}</p>
    <button class="btn block" data-m="catalog">Choisir dans le catalogue</button>`, body => {
    body.querySelector('[data-m=guide]').onclick = findFurniture;
    body.querySelector('[data-m=catalog]').onclick = () => { closeModal(); openCatalog(); };
  });
}
function editPlan(step) {
  closeSheet();
  openPlanEditor({
    plan: PLAN, name: projects.current().nom, step, level: level.id, toast,
    onSave(plan, name) { projects.updateProject(projects.currentId, { plan, name }); return goToProject(projects.currentId); },
  });
}
function removeProject(p) {
  const online = cloudUser && projectSync.access(p) === 'ok';
  if (p.rev && !cloudUser) return toast('Il faut internet pour supprimer un projet enregistré en ligne', 3500);
  const others = online && p.membres.length > 1;
  if (!confirm(!online ? `Supprimer « ${p.nom} » et toutes ses versions de ce téléphone ?`
    : !projectSync.isOwner(p) ? `Quitter le projet « ${p.nom} » ? Les autres personnes le gardent.`
    : `Supprimer « ${p.nom} » et toutes ses versions${others ? ', pour toutes les personnes du projet' : ', sur tous tes appareils'} ?`)) return;
  projectSync.remove(p.id).catch(e => { console.warn('projets', e); toast('Suppression impossible, vérifie ta connexion', 3500); });
}
function shareProject(p) {
  const a = projectSync.access(p);
  if (!cloudUser) toast('Il faut internet pour partager un projet', 3500);
  else if (a === 'ok') openShare(p.id);
  else if (a === 'local') toast(p.id === projects.currentId ? 'Le projet s\'enregistre en ligne, réessaie dans un instant' : 'Ouvre d\'abord ce projet pour l\'enregistrer en ligne', 3500);
  else toast('Ce projet n\'est pas accessible avec ce compte', 3500);
}
// Le lien de Kutcho, sans rien du projet ouvert
function shareApp() {
  const url = location.origin + location.pathname, copy = () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast('Lien copié'), () => toast(url, 6000)) : toast(url, 6000);
  if (!navigator.share) return copy();
  navigator.share({ title: 'Kutcho', text: 'Dessine ton logement et imagine son aménagement en 3D.', url }).catch(e => { if (e.name !== 'AbortError') copy(); });
}
function openShare(id) {
  openSheet('share', 'Partager le projet', body => {
    const p = projects.project(id); if (!p) return closeSheet();
    const owner = projectSync.isOwner(p);
    body.innerHTML = `
      <p class="hint" style="margin:0 0 10px">Ces personnes voient et modifient « ${esc(p.nom)} » avec toi. Elles se connectent avec l'adresse Google indiquée ici.</p>
      <div class="list">${p.membres.map(m => `<div class="li"><div class="grow"><div class="t">${esc(m)}</div><div class="s">${m === p.proprietaire ? 'A créé le projet' : 'Peut modifier'}</div></div>
        ${owner && m !== p.proprietaire ? `<button class="ib" data-rm="${esc(m)}" title="Retirer">${icon('close')}</button>` : ''}</div>`).join('')}</div>
      ${owner ? '<button class="btn block primary" data-add>＋ Ajouter une personne</button>' : '<p class="hint">Seule la personne qui a créé le projet peut ajouter ou retirer quelqu\'un.</p>'}
      <button class="btn block" data-link>${icon('link')}Envoyer le lien de l'app</button>`;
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
    body.querySelector('[data-link]').onclick = shareApp;
  });
}

// --- Atelier ---
function startWorkshop(ct, opts = {}) {
  closeSheet();
  openWorkshop(ct, {
    isNew: opts.isNew, from: opts.from,
    count: ct && !opts.isNew ? copiesOf(ct).length : 0, own: !!opts.item && ownColors(opts.item).length > 0,
    save(newCt) {
      const known = store.customTypes.some(c => c.id === newCt.id);
      const old = opts.replaceItemId && cur().items.find(it => it.id === opts.replaceItemId);
      if (known) {
        const { count, kept } = changeModel(newCt);
        toast(count < 2 && !kept ? 'Meuble mis à jour' : `Modèle mis à jour${kept ? `, ${kept > 1 ? `${kept} gardent leurs` : 'un garde ses'} couleurs` : ` : ${count} meubles ont changé`}`, 5000, true);
        return;
      }
      putModel(newCt);
      if (old) { // la copie remplace le meuble d'origine, au même endroit
        const fresh = newItem('custom:' + newCt.id);
        Object.assign(old, { type: fresh.type, w: fresh.w, d: fresh.d, h: fresh.h, parts: fresh.parts });
        delete old.noHandles; // repris dans les formes de l'atelier
        saveStore(); rebuildScene(); commit(); select(old.id);
        toast(`« ${newCt.label} » enregistré dans Mes créations`);
      } else {
        saveStore(); rebuildScene();
        addItem('custom:' + newCt.id); toast(`« ${newCt.label} » ajouté — il est aussi dans Mes créations`);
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
  return `${label.toLowerCase()} en ${describeLook(spec)}`;
}
const cm = v => Math.round(v * 100);
const sizeText = it => `${cm(it.w)}×${cm(it.d)} cm${it.h > 0.03 ? `, ${cm(it.h)} cm de haut` : ''}`;
// Ce qu'on voit vraiment sur la photo, du plus grand au plus petit : [{ it, def, place }]
const inShot = places => cur().items.filter(it => isSeen(places.get(it.id)))
  .map(it => ({ it, def: CATALOG[it.type], place: places.get(it.id) })).sort((a, b) => b.place.share - a.place.share);
function rugText(rug, seen) {
  const others = seen.filter(o => o.it !== rug.it && !isRug(o.it, o.def) && (o.it.y || 0) < 0.1).map(o => ({ name: o.def.label.toLowerCase(), item: o.it }));
  return rugNotes(rug.it, others, /rond/i.test(rug.def.label));
}
function buildPrompt(style, light, places) {
  const v = cur(), seen = inShot(places);
  const room = view === 'eye' || focused ? focused || roomAt(camera.position.x, camera.position.z) : null;
  const lines = new Map();
  for (const o of seen) {
    const { it, def } = o;
    const parts = itemParts(it).map(p => describeSpec(partLabel(it, p), partSpec(it, p)));
    if (it.noHandles) parts.push('façades lisses sans poignées');
    const rug = isRug(it, def) && rugText(o, seen);
    const key = `${def.label} (${sizeText(it)})${parts.length ? ' : ' + parts.join(', ') : ''}${rug ? `. ${rug[0].toUpperCase()}${rug.slice(1)}` : ''}`;
    if (!lines.has(key)) lines.set(key, []);
    lines.get(key).push(placeText(o.place));
  }
  const floorSpec = room ? v.floors[room.id] || room.floor : null;
  const wallSpec = v.walls['*'] || DEFAULT_WALL;
  const wallCounts = {};
  const faces = new Set(apt.walls.flatMap(w => [w.keys.a, w.keys.b])); // les murs de cet étage
  for (const [k, s] of Object.entries(v.walls)) if (faces.has(k)) { const d = describeSurface(s, WALL_MATERIALS, 0.1); wallCounts[d] = (wallCounts[d] || 0) + 1; }
  const out = [];
  out.push(`Retouche cette image 3D${room ? ` (la pièce « ${room.name} »)` : ''} pour qu'elle ressemble à une vraie photo. C'est un plan à l'échelle : les tailles sont justes et servent à choisir de vrais meubles.`);
  out.push('');
  out.push('Règle la plus importante, avant le style : ne change aucune taille.');
  out.push('- Garde le même format d\'image, le même cadrage et la même perspective, sans zoomer ni élargir.');
  out.push('- Chaque meuble et chaque tapis garde ses contours exacts : même largeur, même longueur, même hauteur, même place, même orientation.');
  out.push('- N\'agrandis pas un tapis pour remplir le sol ou passer sous les meubles. Laisse visible le sol qui est visible.');
  out.push('- Même si un meuble te paraît trop petit, trop grand ou mal placé, laisse-le tel quel.');
  out.push('- N\'ajoute, ne retire et ne remplace aucun meuble, tapis, mur, porte ou fenêtre.');
  out.push('Change seulement les matières, la lumière, les ombres et les petits détails (plis, coutures, veines du bois).');
  if (view !== 'eye') out.push(`L'image est une vue en coupe sans plafond (comme une maison de poupée) : garde ce principe.`);
  else out.push(`C'est une vue à hauteur d'yeux : si le plafond apparaît, il est blanc.`);
  out.push('');
  if (style) out.push(`Style souhaité : ${style}. Il joue sur les matières et l'ambiance, jamais sur les tailles.`);
  out.push(`Lumière : ${LIGHTS[light]}.`);
  out.push('');
  out.push('Ce qu\'on voit, avec les vraies mesures (largeur × profondeur) et la place dans l\'image (0 % = à gauche et en haut) :');
  if (floorSpec) out.push(`- Sol${view === 'eye' ? '' : ' de cette pièce'} : ${describeSurface(floorSpec, FLOOR_MATERIALS)}`);
  else out.push('- Sols : chaque pièce garde le sien, comme sur l\'image');
  out.push(`- Murs : ${describeSurface(wallSpec, WALL_MATERIALS, 0.1)}${Object.keys(wallCounts).length ? ` (avec un ou plusieurs murs : ${Object.keys(wallCounts).join(' ; ')})` : ''}`);
  for (const [k, at] of lines) out.push(`- ${at.length > 1 ? at.length + ' × ' : ''}${k}. Place : ${at.join(' ; ')}`);
  out.push('');
  out.push('Si je joins d\'autres photos (meubles précis, ambiance), prends-y l\'aspect des objets, mais garde les tailles de cette image.');
  out.push('Avant de répondre, compare ton image à la mienne et corrige tout meuble ou tapis dont les bords ont bougé.');
  return out.join('\n');
}
// À coller à la suite, quand l'IA a quand même changé une taille
function buildFix(places) {
  const seen = inShot(places), rugs = seen.filter(o => isRug(o.it, o.def)), big = seen.filter(o => !rugs.includes(o)).slice(0, 8);
  return ['Des tailles ont changé. Repars de ma première image, pas de la tienne, et refais la photo avec le même cadrage.',
    'Garde les matières et l\'ambiance de ta réponse, mais remets chaque meuble et chaque tapis exactement à sa place et à sa taille :',
    ...[...rugs, ...big].map(o => `- ${o.def.label} (${sizeText(o.it)}) : ${placeText(o.place)}`)].join('\n');
}
// Image pour l'IA : au format qu'elle sait rendre, avec la place de chaque meuble
function photoShot() {
  const W = canvas.clientWidth, H = canvas.clientHeight, was = [outline?.visible, grid.visible];
  if (outline) outline.visible = false;
  grid.visible = false;
  updateWalls();
  const pr = renderer.getPixelRatio();
  try {
    const { camera: cam, frame, places } = prepareShot({ renderer, scene, camera, objs: itemObjs, hidden: [ground], W, H, tight: view !== 'eye' });
    renderer.setPixelRatio(1);
    renderer.setSize(frame.outW, frame.outH, false);
    renderer.render(scene, cam);
    return { url: renderer.domElement.toDataURL('image/jpeg', 0.92), places };
  } finally {
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    if (outline) outline.visible = was[0];
    grid.visible = was[1];
    dirty = true;
  }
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
  if (camera.view?.enabled) camera.clearViewOffset();
  updateWalls();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  renderer.setPixelRatio(pr);
  renderer.setSize(w0, h0, false);
  if (outline) outline.visible = hadOutline;
  grid.visible = gridWas;
  applyShift();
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
  const { url, places } = photoShot();
  let style = localStorage.getItem('sajun-home:style') || '', light = 'jour';
  openModal('Photo réaliste', `
    <img class="shot" src="${url}" alt="Capture">
    <p class="hint">${view !== 'eye' ? 'Encore mieux en entrant dans une pièce : touche son nom, puis « Entrer ».' : 'Une appli d\'IA transforme cette image en vraie photo.'}</p>
    <div class="section"><h3>Style</h3><div class="row scroll">${STYLES.map(s => `<button class="chip ${s === style ? 'on' : ''}" data-style="${s}">${s || 'Libre'}</button>`).join('')}</div></div>
    <div class="section"><h3>Lumière</h3><div class="row"><button class="chip on" data-light="jour">${icon('sun')}Jour</button><button class="chip" data-light="soir">${icon('moon')}Soir</button></div></div>
    <button class="btn block primary" id="cap-share" style="margin-top:14px">${icon('send')}Envoyer l'image</button>
    <ol class="steps">
      <li>Choisis ton appli d'IA dans la liste (ou ajoute l'image toi-même dans l'appli).</li>
      <li>Colle le texte : il est déjà copié.</li>
      <li>Demande des retouches : « un canapé en velours », « plus de plantes »…</li>
      <li>Un meuble ou un tapis a changé de taille ? <button class="btn" id="cap-fix">Copier la correction</button> et colle-la à la suite.</li>
    </ol>
    <details class="section"><summary>Voir le texte et l'image</summary>
      <textarea id="prompt" aria-label="Texte pour l'IA" style="margin-top:8px"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" id="cap-copy">Copier le texte</button><button class="btn" style="flex:1" id="cap-dl">Garder l'image</button></div>
    </details>`, body => {
    const ta = body.querySelector('#prompt');
    const regen = () => { ta.value = buildPrompt(style, light, places); };
    regen();
    body.querySelector('#cap-fix').onclick = async () => toast(await copyText(buildFix(places)) ? 'Correction copiée : colle-la dans l\'appli' : 'Copie impossible pour le moment');
    body.querySelectorAll('[data-style]').forEach(b => b.onclick = () => {
      style = b.dataset.style; localStorage.setItem('sajun-home:style', style);
      body.querySelectorAll('[data-style]').forEach(x => x.classList.toggle('on', x === b)); regen();
    });
    body.querySelectorAll('[data-light]').forEach(b => b.onclick = () => {
      light = b.dataset.light; body.querySelectorAll('[data-light]').forEach(x => x.classList.toggle('on', x === b)); regen();
    });
    const blobP = fetch(url).then(r => r.blob());
    const fname = shotName();
    body.querySelector('#cap-copy').onclick = async () => toast(await copyText(ta.value) ? 'Texte copié' : 'Copie impossible : sélectionne le texte à la main');
    body.querySelector('#cap-dl').onclick = async () => downloadBlob(await blobP, fname);
    body.querySelector('#cap-share').onclick = async () => {
      const copied = await copyText(ta.value);
      const file = new File([await blobP], fname, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text: ta.value }); toast(copied ? 'Le texte est copié : colle-le dans l\'appli' : 'Image partagée'); }
        catch (e) { if (e.name !== 'AbortError') toast('Partage impossible, enregistre l\'image'); }
      } else {
        downloadBlob(await blobP, fname);
        toast(copied ? 'Image enregistrée et texte copié' : 'Image enregistrée');
      }
    };
  });
}

// =============================================================================
//  AIDE
// =============================================================================
function openTips() { // au premier lancement
  openModal('Bienvenue dans Kutcho', `<div class="tips">
    <div><b>${icon('map')}</b><p><strong>Bouge la vue comme une carte</strong>Un doigt pour te déplacer, deux doigts pour zoomer et tourner.</p></div>
    <div><b>${icon('touch')}</b><p><strong>Touche ce que tu veux changer</strong>Le nom d'une pièce, un meuble, un mur ou une porte. Un meuble ne bouge que si tu choisis « Déplacer ».</p></div>
    <div><b>＋</b><p><strong>Ajoute un meuble</strong>Avec le bouton « Ajouter », en bas. Tu peux le chercher par son nom, ou donner les mesures d'un meuble vu en magasin.</p></div>
    </div><button class="btn block primary" id="tips-ok">C'est parti</button>`, body => { body.querySelector('#tips-ok').onclick = closeModal; });
}
function openHelp() {
  openModal('Mode d\'emploi', `<div class="help">
    <p><b>Bouger la vue</b>, comme dans Google Earth : un doigt pour te déplacer, deux doigts pour zoomer et tourner. Glisse deux doigts ensemble vers le haut pour voir de côté, vers le bas pour voir de dessus.</p>
    <p><b>Une pièce</b> : touche son nom pour t'en approcher, y ajouter un meuble, changer les murs ou le sol. <b>Entrer</b> te met debout dans la pièce : glisse un doigt pour regarder autour de toi, garde le doigt sur « Avancer » pour marcher.</p>
    <p><b>Plan</b> (à droite) : ${HOME} vu${LEVELS.length > 1 ? 'e' : ''} de dessus, pour placer précisément. La <b>boussole</b> remet la vue bien droite.</p>
    <p><b>Ajouter une pièce</b> : « Ajouter », puis « Ajouter une pièce au plan ». Tes meubles restent en place.</p>
    <p><b>Étages</b> : ajoute-les avec ton initiale, puis « Modifier le plan ». Pose ensuite un escalier avec « Ajouter ». Pour changer d'étage, touche son numéro à droite, ou l'escalier.</p>
    <p><b>Déplacer un meuble</b> : touche-le, choisis <b>Déplacer</b>, fais-le glisser, puis <b>C'est bon</b>. Les distances s'affichent autour. Tant que tu n'as pas choisi, il ne bouge pas.</p>
    <p><b>Murs et portes</b> : touche un mur pour changer sa couleur, le déplacer ou y poser une porte ou une fenêtre. Touche une porte ou une fenêtre pour la changer. Le plan change alors dans toutes tes versions.</p>
    <p><b>Couleurs ou forme ?</b> « Couleurs » change le meuble touché, et lui seul. « Plus », puis « Forme » ouvre l'atelier : tu y changes le modèle, et tous ses exemplaires suivent, sauf les couleurs que tu as choisies pour un seul.</p>
    <p><b>Versions</b> (en haut à gauche) : garde plusieurs idées du même logement. <b>Comparer</b> les montre l'une au-dessus de l'autre.</p>
    <p><b>Montrer</b> : envoie une image, invite quelqu'un, prépare une photo réaliste ou la liste des meubles.</p>
    <p><b>Ton initiale</b> (en haut à droite) : tes projets, le plan, l'aimant et ton compte.</p>
    <p><b>Meuble introuvable ?</b> « Ajouter », puis « Mes créations » : assemble des formes simples.</p>
    <p>${icon('undo')} annule la dernière action. Tout s'enregistre tout seul.</p>
  </div>`);
}

// =============================================================================
//  DÉMARRAGE
// =============================================================================
{
  const b = $('#btn-forward'), stop = () => { if (walking) walking.released = true; };
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {}
    const now = performance.now(); walking = { t0: now, last: now, map: floorMap() };
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, stop);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
$('#btn-recenter').onclick = () => setView(view, focused);
$('#btn-plan').onclick = () => setView(view === 'plan' ? '3d' : 'plan', focused);
$('#btn-back').onclick = goBack;
$('#btn-catalog').onclick = openCatalog;
$('#btn-compare').onclick = startCompare;
$('#btn-show').onclick = openShow;
$('#btn-versions').onclick = openVersions;
$('#btn-undo').onclick = undo;
$('#btn-profile').onclick = openProjects;
addEventListener('keydown', e => {
  if (e.target.matches('input, textarea')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !moving) itemAction(itemById(selectedId), 'del');
  if (e.key === 'Escape') { if (compare) return compare.close(); closeModal(); closeSheet(); }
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
drawLevelPicker();
setView('3d', null, 0);
startCloud();
install.offer($('#install-bar'), { bar: true });
if (update.justUpdated()) toast('Kutcho a été mis à jour');
const claudeHost = { create: (plan, name) => goToProject(projects.createProject({ name, plan })) };
if (sessionStorage.getItem(NEW) === projects.currentId) { sessionStorage.removeItem(NEW); setTimeout(openMoveIn, 600); }
else if (openWaiting(claudeHost)) {} // une maison préparée avec Claude
else if (!localStorage.getItem('sajun-home:seen2')) { localStorage.setItem('sajun-home:seen2', '1'); setTimeout(openTips, 600); }
watchHomes(claudeHost, () => !!document.querySelector('.ws, .cmp, .drafting, .modal:not(.hidden)')); // celle que Claude vient de finir

addEventListener('hashchange', async () => {
  if (!catchLink()) return;
  if (document.querySelector('.ws')) return toast('Termine ton meuble, puis rouvre Kutcho : ta maison t\'attend', 5000);
  await flushAll(); location.reload();
});

let lastFrame = 0, slowFrames = 0;
(function loop() {
  requestAnimationFrame(loop);
  moveShift();
  if (walking) walkStep();
  const moved = controls.update();
  if (moved) passDoors();
  for (const d of allDoors) {
    const r = d.pivot.rotation.y, to = d.passing ? d.openAngle : d.target, diff = to - r;
    if (Math.abs(diff) > 0.002) { d.pivot.rotation.y = r + diff * 0.25; dirty = true; }
    else if (diff !== 0) { d.pivot.rotation.y = to; dirty = true; }
  }
  if ((dirty || moved) && handles.length) updateHandleScale();
  if (moved) $('#btn-recenter svg').style.transform = `rotate(${((controls.theta - homeTheta) / DEG).toFixed(1)}deg)`;
  if (compare) { if (dirty || moved) { dirty = false; updateWalls(); compare.render(); } }
  else if (dirty || moved) { dirty = false; updateWalls(); renderer.render(scene, camera); updateLabels(); updateGaps(); adaptQuality(); }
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
window.app = { sync, projects, projectSync, scene, camera, controls, store: () => store, cur, setView, CATALOG, PLAN, THREE, select, addItem, placeItem, apt: () => apt, openSurfaceSheet, showLevel, level: () => level, LEVELS, walls, showPlan };
