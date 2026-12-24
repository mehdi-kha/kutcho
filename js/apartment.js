// Construction 3D de l'appartement (sols, murs, portes, fenêtres) à partir de PLAN.
//
// Format d'un plan (fabriqué par plan-draw.js, enregistré dans le projet) :
//  Tout est en MÈTRES. Repère : x vers la droite (est), z vers le bas (sud)
//  quand on regarde le plan d'en haut. x = 0 et z = 0 : où l'on veut.
//
//  rooms : les pièces (pour le sol). polygon = liste des coins [x, z].
//  walls : les murs. from / to = extrémités [x, z].
//          height / thickness (optionnels) ; railing: true = garde-corps.
//          openings = portes et fenêtres posées sur ce mur :
//            at     = distance (m) entre le début du mur (from) et le CENTRE de l'ouverture
//            width  = largeur de l'ouverture
//            type   = 'door' (porte), 'window' (fenêtre) ou 'opening' (passage sans porte)
//            height = hauteur (par défaut 2.04 pour une porte, 1.35 pour une fenêtre)
//            sill   = hauteur de l'allège pour une fenêtre (0 = porte-fenêtre)
//            hinge  = 'start' | 'end' : côté des gonds de la porte
//            side   = 1 | -1 : côté vers lequel la porte s'ouvre
//  furniture : les meubles déjà présents (repris dans la version « Appart actuel »).
//          type = identifiant du catalogue (voir js/catalog.js)
//          x, z = position du centre, y = hauteur du sol, rot = rotation en degrés
//          w, d, h = largeur / profondeur / hauteur (sinon taille par défaut)
//          parts = couleurs/matières, ex. { main: { mat: 'tissu', color: '#8a9a7b' } }
import * as THREE from 'three';
import { makeMaterial, meterUV } from './materials.js';

const capMat = new THREE.MeshStandardMaterial({ color: '#f1eee9', roughness: 0.9 });
const topMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.9 });
const frameMat = new THREE.MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.5 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#cfe6f0', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
const leafMat = new THREE.MeshStandardMaterial({ color: '#faf9f6', roughness: 0.6 });
const arcMat = new THREE.MeshBasicMaterial({ color: '#9a948c', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });

export const DEFAULT_WALL = { mat: 'peinture', color: '#f3efe6', gloss: 0.1 };

export function polygonArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a / 2);
}

export function planBounds(plan) {
  const b = new THREE.Box2();
  for (const r of plan.rooms) for (const [x, z] of r.polygon) b.expandByPoint(new THREE.Vector2(x, z));
  return b;
}

// Clés sous lesquelles peintures et portes sont enregistrées : identifiants stables pour un plan
// dessiné (plan-draw.js), numéro de mur pour le plan d'origine (à ne jamais changer).
export const openingKey = (o, wall, i) => o.id ?? `${wall}:${i}`;

// Crée l'appartement. Retourne { group, walls[], floors[], update(version) }
export function buildApartment(plan) {
  const group = new THREE.Group();
  const T = plan.wallThickness;
  const floors = [], walls = [], doors = [];

  // --- Sols ---
  for (const room of plan.rooms) {
    const shape = new THREE.Shape(room.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    meterUV(geo);
    const mesh = new THREE.Mesh(geo, makeMaterial(room.floor, 'floor'));
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'floor', roomId: room.id };
    group.add(mesh);
    floors.push(mesh);
    // épaisseur de dalle sous le sol
    const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false });
    slabGeo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(slabGeo, topMat);
    slab.position.y = -0.152;
    group.add(slab);
  }

  // --- Murs ---
  const railMat = new THREE.MeshStandardMaterial({ color: '#3a3b3d', roughness: 0.5, metalness: 0.6 });
  plan.walls.forEach((w, index) => {
    const [ax, az] = w.from, [bx, bz] = w.to;
    const H = w.height ?? plan.wallHeight, T = w.thickness ?? plan.wallThickness;
    const L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    const g = new THREE.Group();
    g.position.set(ax, 0, az);
    g.rotation.y = Math.atan2(-uz, ux);
    g.userData = { kind: 'wallGroup', index, a: [ax, az], b: [bx, bz], L, u: [ux, uz], n: [-uz, ux], T, railing: !!w.railing };

    const matA = makeMaterial(DEFAULT_WALL, 'wall'), matB = makeMaterial(DEFAULT_WALL, 'wall');
    const mats = w.railing ? [railMat, railMat, railMat, railMat, railMat, railMat] : [capMat, capMat, topMat, capMat, matA, matB];
    const piece = (x0, x1, y0, y1) => {
      if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
      const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, T);
      geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
      meterUV(geo);
      const m = new THREE.Mesh(geo, mats);
      m.castShadow = true; m.receiveShadow = true;
      m.userData = { kind: w.railing ? 'opening' : 'wall', index };
      g.add(m);
    };
    const ext = T / 2 - 0.002;
    const ops = (w.openings || []).map((o, oi) => ({ ...o, key: openingKey(o, index, oi), s: o.at - o.width / 2, e: o.at + o.width / 2 })).sort((p, q) => p.s - q.s);
    let cur = -ext;
    for (const o of ops) {
      piece(cur, o.s, 0, H);
      const oh = o.height ?? (o.type === 'window' ? 1.35 : 2.04);
      const sill = o.type === 'window' ? (o.sill ?? 0.95) : 0;
      if (o.type === 'opening') piece(o.s, o.e, Math.min(H, oh + 0.06), H);
      else {
        piece(o.s, o.e, 0, sill);
        piece(o.s, o.e, sill + oh, H);
        const door = addOpening(g, o, sill, oh, T);
        if (door) doors.push(door);
      }
      cur = o.e;
    }
    piece(cur, L + ext, 0, H);
    walls.push({ group: g, arr: mats, index, data: g.userData, keys: { a: w.faces?.a ?? `${index}:a`, b: w.faces?.b ?? `${index}:b` } });
    group.add(g);
  });

  return { group, walls, floors, doors };
}

function addOpening(g, o, sill, oh, T) {
  const mk = (geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true;
    m.userData = { kind: 'opening' }; g.add(m); return m;
  };
  const fw = 0.05, fd = T + 0.02;
  // cadre
  const top = mk(new THREE.BoxGeometry(o.width, fw, fd), frameMat); top.position.set(o.at, sill + oh - fw / 2, 0);
  for (const s of [-1, 1]) { const side = mk(new THREE.BoxGeometry(fw, oh, fd), frameMat); side.position.set(o.at + s * (o.width / 2 - fw / 2), sill + oh / 2, 0); }
  if (o.type === 'window') {
    if (sill > 0) { const b = mk(new THREE.BoxGeometry(o.width + 0.08, 0.03, T + 0.08), frameMat); b.position.set(o.at, sill - 0.015, 0); }
    else { const b = mk(new THREE.BoxGeometry(o.width, fw, fd), frameMat); b.position.set(o.at, fw / 2, 0); }
    const glass = mk(new THREE.BoxGeometry(o.width - 2 * fw, oh - 2 * fw, 0.01), glassMat, false); glass.position.set(o.at, sill + oh / 2, 0);
    const mid = mk(new THREE.BoxGeometry(0.04, oh - 2 * fw, 0.05), frameMat); mid.position.set(o.at, sill + oh / 2, 0);
  } else {
    // porte sur gonds (pivot) : ouverte à 90° ou fermée dans l'épaisseur du mur + arc au sol
    const lw = o.width - 2 * fw, side = o.side ?? 1, hingeEnd = o.hinge === 'end';
    const hx = hingeEnd ? o.at + lw / 2 : o.at - lw / 2;
    const dir = hingeEnd ? -1 : 1;
    const pivot = new THREE.Group();
    pivot.position.set(hx, 0, 0);
    pivot.userData = { kind: 'opening' };
    g.add(pivot);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, oh - fw, 0.04), leafMat);
    leaf.position.set(dir * lw / 2, (oh - fw) / 2, 0);
    leaf.castShadow = true; leaf.receiveShadow = true;
    leaf.userData = { kind: 'door', key: o.key };
    pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: '#888', metalness: 1, roughness: 0.3 }));
    knob.position.set(dir * (lw / 2 - 0.08), 1.0 - (oh - fw) / 2, 0); // repère : le milieu du battant
    knob.userData = { kind: 'door', key: o.key };
    leaf.add(knob);
    const arc = mk(new THREE.RingGeometry(lw - 0.01, lw, 32, 1, 0, Math.PI / 2), arcMat, false);
    arc.userData.kind = 'arc';
    arc.rotation.x = -Math.PI / 2; arc.position.set(hx, 0.004, 0);
    // orienter le quart de cercle : du mur (direction vers le centre de la porte) vers le côté d'ouverture
    arc.rotation.z = hingeEnd ? (side > 0 ? Math.PI : Math.PI / 2) : (side > 0 ? -Math.PI / 2 : 0);
    const openAngle = hingeEnd ? side * Math.PI / 2 : -side * Math.PI / 2;
    pivot.rotation.y = openAngle;
    return { key: o.key, pivot, openAngle, target: openAngle };
  }
  return null;
}
