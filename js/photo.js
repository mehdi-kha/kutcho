// =============================================================================
//  PHOTO RÉALISTE : ce qui aide l'IA à garder les vraies tailles.
// -----------------------------------------------------------------------------
//  - un cadrage au format que les IA d'images savent rendre (sinon elles recadrent ou étirent)
//  - la place exacte de chaque meuble dans l'image, et seulement de ceux qu'on y voit vraiment
//  - pour les tapis, ce qui est posé dessus ou à côté : c'est la taille que les IA changent le plus
//  La géométrie est testée par tests/photo.test.mjs.
// =============================================================================
import * as THREE from 'three';
import { corners } from './distances.js';

const RATIOS = [2 / 3, 1, 3 / 2]; // portrait, carré, paysage : les formats communs aux IA d'images
const LONG = 1536; // le grand côté ; 1024 pour le petit, des multiples de 16

// Cadre au bon format autour de box = { x0, y0, x1, y1 } (pixels). Il contient toujours toute la boîte.
export function frameFor(box) {
  const w = box.x1 - box.x0, h = box.y1 - box.y0, a = w / h;
  const ratio = RATIOS.reduce((p, r) => Math.abs(Math.log(r / a)) < Math.abs(Math.log(p / a)) ? r : p);
  const W = Math.max(w, h * ratio), H = W / ratio;
  return {
    x: (box.x0 + box.x1 - W) / 2, y: (box.y0 + box.y1 - H) / 2, w: W, h: H,
    outW: Math.round(ratio >= 1 ? LONG : LONG * ratio), outH: Math.round(ratio >= 1 ? LONG / ratio : LONG),
  };
}

// Lit une image où chaque meuble a sa couleur : numéro → { n, x0, y0, x1, y1 } en pixels depuis le haut à gauche.
// 0 = le vide autour du logement, 1 = murs et sols, puis les meubles.
export function readIds(px, W, H) {
  const out = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((H - 1 - y) * W + x) * 4, id = px[i] + px[i + 1] * 256; // WebGL range les lignes de bas en haut
    if (!id) continue;
    const b = out.get(id);
    if (!b) out.set(id, { n: 1, x0: x, y0: y, x1: x + 1, y1: y + 1 });
    else { b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x + 1); b.y1 = y + 1; }
  }
  return out;
}

const flat = id => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((id % 256) / 255, (id >> 8) / 255, 0), side: THREE.DoubleSide, toneMapped: false, fog: false });
// Dessine la scène en couleurs de repérage. objs = Map(clé → objet 3D) ; hidden = objets à ne pas compter (le fond).
function idPass(renderer, scene, camera, objs, hidden, W, H) {
  const keys = [...objs.keys()], byObj = new Map(keys.map((k, i) => [objs.get(k), flat(i + 2)])), rest = flat(1), undo = [];
  const visit = (o, mat) => {
    if (!o.visible) return;
    mat = byObj.get(o) || mat;
    if (hidden.includes(o)) { o.visible = false; undo.push(() => { o.visible = true; }); return; }
    if (o.material) {
      const m = o.material, first = Array.isArray(m) ? m[0] : m;
      if (!o.isMesh || (first.transparent && first.opacity < 0.9)) { const was = o.layers.mask; o.layers.mask = 0; undo.push(() => { o.layers.mask = was; }); } // vitres, traits
      else { o.material = mat; undo.push(() => { o.material = m; }); }
    }
    o.children.forEach(c => visit(c, mat));
  };
  const target = new THREE.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4);
  const bg = scene.background, shadows = renderer.shadowMap.autoUpdate, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  try {
    visit(scene, rest);
    scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
  } finally {
    renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha); renderer.shadowMap.autoUpdate = shadows; scene.background = bg;
    undo.reverse().forEach(f => f()); target.dispose(); rest.dispose(); byObj.forEach(m => m.dispose());
  }
  return { keys, seen: readIds(px, W, H) };
}

// Prépare la prise de vue. Rend { camera, frame, places } ; places = Map(clé → { share, x0, y0, x1, y1 }) en parts de l'image.
//  tight : resserrer sur le logement (vues de dessus), au lieu de garder tout l'écran.
export function prepareShot({ renderer, scene, camera, objs, hidden, W, H, tight }) {
  const cam = camera.clone(); cam.clearViewOffset(); cam.updateMatrixWorld();
  let box = { x0: 0, y0: 0, x1: W, y1: H };
  if (tight) {
    const { seen } = idPass(renderer, scene, cam, objs, hidden, W, H), all = [...seen.values()];
    if (all.length) {
      const m = 0.04 * Math.min(W, H), f = (k, g) => g(...all.map(b => b[k]));
      box = { x0: Math.max(0, f('x0', Math.min) - m), y0: Math.max(0, f('y0', Math.min) - m), x1: Math.min(W, f('x1', Math.max) + m), y1: Math.min(H, f('y1', Math.max) + m) };
    }
  }
  const frame = frameFor(box);
  cam.setViewOffset(W, H, frame.x, frame.y, frame.w, frame.h);
  const w = frame.outW / 2, h = frame.outH / 2, { keys, seen } = idPass(renderer, scene, cam, objs, hidden, w, h);
  const places = new Map();
  for (const [id, b] of seen) if (id > 1 && keys[id - 2] !== undefined) places.set(keys[id - 2], { share: b.n / (w * h), x0: b.x0 / w, y0: b.y0 / h, x1: b.x1 / w, y1: b.y1 / h });
  return { camera: cam, frame, places };
}

const MIN = 0.0005; // en dessous, on ne reconnaît plus le meuble : en parler pousserait l'IA à l'ajouter
export const isSeen = p => !!p && p.share >= MIN;
const pc = v => Math.round(v * 100);
export function placeText(p) {
  const cut = [p.x0 <= 0.003 && 'à gauche', p.x1 >= 0.997 && 'à droite', p.y0 <= 0.003 && 'en haut', p.y1 >= 0.997 && 'en bas'].filter(Boolean);
  return `de ${pc(p.x0)} à ${pc(p.x1)} % de la largeur et de ${pc(p.y0)} à ${pc(p.y1)} % de la hauteur${cut.length ? ` (coupé par le bord ${cut.join(' et ')})` : ''}`;
}

// --- Tapis ---
export const isRug = (item, def) => def.dims[2] <= 0.03 && /tapis/i.test(def.label);
const local = (rug, [x, z]) => { // un point du sol dans le repère du tapis
  const t = (rug.rot || 0) * Math.PI / 180, dx = x - rug.x, dz = z - rug.z;
  return [dx * Math.cos(t) - dz * Math.sin(t), dx * Math.sin(t) + dz * Math.cos(t)];
};
// Part du meuble (vu de dessus) qui est au-dessus du tapis, de 0 à 1
export function onRug(rug, item, round = false) {
  const c = corners(item), N = 20; let n = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u = (i + 0.5) / N, v = (j + 0.5) / N;
    const p = [0, 1].map(k => c[0][k] + (c[1][k] - c[0][k]) * u + (c[3][k] - c[0][k]) * v), [x, z] = local(rug, p);
    if (round ? Math.hypot(x / (rug.w / 2), z / (rug.d / 2)) <= 1 : Math.abs(x) <= rug.w / 2 && Math.abs(z) <= rug.d / 2) n++;
  }
  return n / N / N;
}
// Phrases sur un tapis : ce qui tient dessus, ce qui dépasse, ce qui est à côté sans le toucher.
//  others = [{ name, item }] : les autres meubles visibles posés au sol
export function rugNotes(rug, others, round = false) {
  const inside = [], partly = [], beside = [], uniq = l => [...new Set(l)].join(', ');
  for (const { name, item } of others) {
    const k = onRug(rug, item, round);
    if (k > 0.97) inside.push(name);
    else if (k > 0.02) partly.push(name);
    else if (onRug({ ...rug, w: rug.w + 0.8, d: rug.d + 0.8 }, item, round) > 0) beside.push(name);
  }
  return [
    inside.length && `entièrement posé dessus : ${uniq(inside)}`,
    partly.length && `en partie dessus seulement : ${uniq(partly)}`,
    beside.length && `à côté, sans toucher le tapis : ${uniq(beside)}`,
  ].filter(Boolean).join(' ; ');
}
