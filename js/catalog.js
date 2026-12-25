// =============================================================================
//  CATALOGUE DE MEUBLES (générés en 3D par du code, pas de fichiers à charger)
// -----------------------------------------------------------------------------
//  Chaque meuble : label, cat (catégorie), dims [largeur, profondeur, hauteur]
//  en mètres, mount ('floor' au sol, 'surface' posé sur un meuble,
//  'wall' accroché au mur, 'ceiling' suspendu), parts (zones personnalisables)
//  et build(k, w, d, h) qui dessine le meuble.
//  Repère local : origine au centre, au sol ; l'avant du meuble regarde +z.
// =============================================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { meterUV } from './materials.js';
import { ikeaModels, IKEA_SECTIONS } from './ikea.js';
import { frenchModels, FRENCH_BRANDS, FRENCH_SECTIONS } from './marques.js';
export { NO_PARTNER } from './marques.js';

export const CATEGORIES = [
  ['perso', 'Mes créations'],
  ['salon', 'Salon'], ['repas', 'Repas'], ['chambre', 'Chambre'], ['bureau', 'Bureau'],
  ['cuisine', 'Cuisine'], ['sdb', 'Salle de bain'], ['rangement', 'Rangement & entrée'],
  ['deco', 'Déco & lumières'], ['rideaux', 'Rideaux & stores'], ['plantes', 'Plantes'], ['exterieur', 'Balcon & jardin'], ['escaliers', 'Escaliers'], ['formes', 'Formes libres'],
];

// Matières fixes (non personnalisables) utilisées par certains détails.
export const FIXED = {
  black:    { mat: 'plastique', color: '#1b1b1c', gloss: 0.3 },
  screen:   { mat: 'laque', color: '#0b0c0f', gloss: 1 },
  chrome:   { mat: 'metal', color: '#d9dadc', gloss: 0.9 },
  white:    { mat: 'tissu', color: '#f4f2ee', gloss: 0 },
  mattress: { mat: 'tissu', color: '#f1efe9', gloss: 0 },
  glass:    { mat: 'verre', color: '#cfe3ea', gloss: 1 },
  mirror:   { mat: 'metal', color: '#eef2f4', gloss: 1 },
  soil:     { mat: 'pierre', color: '#4a3a2c', gloss: 0 },
  light:    { emissive: '#fff1cf' },
  book1:    { mat: 'plastique', color: '#8c3b2f', gloss: 0.2 },
  book2:    { mat: 'plastique', color: '#2e4a5e', gloss: 0.2 },
  book3:    { mat: 'plastique', color: '#d9c9a5', gloss: 0.2 },
  book4:    { mat: 'plastique', color: '#5d6b4a', gloss: 0.2 },
};

// Raccourcis de parties.
const P = {
  tissu: (color, label = 'Tissu') => ({ label, mat: 'tissu', color, gloss: 0 }),
  bois: (color = '#c49a6c', label = 'Bois') => ({ label, mat: 'bois', color, gloss: 0.3 }),
  metal: (color = '#2b2b2c', label = 'Métal') => ({ label, mat: 'metal', color, gloss: 0.4 }),
  laque: (color = '#f3efe6', label = 'Façades') => ({ label, mat: 'laque', color, gloss: 0.5 }),
  cera: (color = '#ffffff', label = 'Céramique') => ({ label, mat: 'ceramique', color, gloss: 0.8 }),
};

// ---------------------------------------------------------------------------
// Petit kit de construction : toutes les positions y sont « bas de l'objet ».
// ---------------------------------------------------------------------------
// handles: false → les poignées (k.handle) ne sont pas dessinées.
export function makeKit(group, getMat, { handles = true } = {}) {
  const add = (geo, part) => {
    meterUV(geo);
    const m = new THREE.Mesh(geo, getMat(part));
    m.castShadow = true; m.receiveShadow = true;
    m.userData.part = part;
    group.add(m);
    return m;
  };
  return {
    box(part, w, h, d, x = 0, y = 0, z = 0, r = 0) {
      let geo;
      const rr = Math.min(r, Math.min(w, h, d) / 2 - 0.001);
      if (rr > 0.002) geo = new RoundedBoxGeometry(w, h, d, 3, rr);
      else geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(x, y + h / 2, z);
      return add(geo, part);
    },
    // Poignée : un bloc que l'on peut masquer (réglage « Poignées » du meuble)
    handle(...args) {
      group.userData.hasHandles = true;
      return handles ? this.box(...args) : null;
    },
    cyl(part, rt, rb, h, x = 0, y = 0, z = 0, seg = 28, sz = 1) {
      const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (sz !== 1) geo.scale(1, 1, sz);
      geo.translate(x, y + h / 2, z);
      return add(geo, part);
    },
    sph(part, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
      const geo = new THREE.SphereGeometry(r, 20, 14);
      geo.scale(sx, sy, sz);
      geo.translate(x, y, z);
      return add(geo, part);
    },
    torus(part, R, r, x, y, z, rotX = Math.PI / 2) {
      const geo = new THREE.TorusGeometry(R, r, 10, 32);
      geo.rotateX(rotX);
      geo.translate(x, y, z);
      return add(geo, part);
    },
    // Disque (vertical, face vers +z) — hublots, horloges…
    disc(part, r, t, x, y, z) {
      const geo = new THREE.CylinderGeometry(r, r, t, 32);
      geo.rotateX(Math.PI / 2);
      geo.translate(x, y, z);
      return add(geo, part);
    },
    // Forme 2D (x, z) extrudée vers le haut sur une hauteur h
    extrude(part, shape, h, y = 0, bevel = 0) {
      const b = Math.min(bevel, h / 2 - 0.001);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - 2 * Math.max(b, 0)), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 32 });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, y + Math.max(b, 0), 0);
      return add(geo, part);
    },
    // Profil tourné autour de l'axe vertical : pts = [[rayon, hauteur], ...]
    lathe(part, pts, x = 0, y = 0, z = 0, seg = 32) {
      const geo = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(0.0005, r), h)), seg);
      geo.translate(x, y, z);
      return add(geo, part);
    },
    // Tige cylindrique entre deux points
    rod(part, r, p0, p1, seg = 10) {
      const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
      const len = a.distanceTo(b);
      const geo = new THREE.CylinderGeometry(r, r, len, seg);
      geo.translate(0, len / 2, 0);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      geo.translate(a.x, a.y, a.z);
      return add(geo, part);
    },
    add,
    group, getMat, handles,
  };
}

// --- Formes 2D utiles (coordonnées x, z ; l'avant du meuble est vers +z) ---
function shp(pts) { return new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); }
function roundRect(w, d, r, cx = 0, cz = 0) {
  r = Math.min(r, w / 2 - 0.001, d / 2 - 0.001);
  const s = new THREE.Shape(), x0 = cx - w / 2, y0 = -cz - d / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + d - r); s.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d);
  s.lineTo(x0 + r, y0 + d); s.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
// Bande en arc d'ellipse (dossier arrondi). a0..a1 en radians : 0 = droite, PI/2 = arrière
function arcBand(A, B, t, a0, a1, cz = 0) {
  const pts = [], n = 40;
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([A * Math.cos(a), cz - B * Math.sin(a)]); }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; pts.push([(A - t) * Math.cos(a), cz - (B - t) * Math.sin(a)]); }
  return shp(pts);
}
function ellipseShape(A, B, cz = 0) {
  const pts = [];
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push([A * Math.cos(a), cz - B * Math.sin(a)]); }
  return shp(pts);
}
function archShape(w, h) { // arche (rectangle + demi-cercle) dans le plan x / y, pour miroirs et têtes de lit
  const s = new THREE.Shape(), r = Math.max(0.01, Math.min(w / 2, h - 0.01));
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r);
  s.absarc(w / 2 - r, h - r, r, 0, Math.PI / 2, false); s.lineTo(-w / 2 + r, h);
  s.absarc(-w / 2 + r, h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-w / 2, 0);
  return s;
}

// Rideau plissé : bande ondulée extrudée vers le haut (x0 → x1, front vers +z)
function drape(k, part, x0, x1, h, y, z, amp = 0.035, period = 0.12) {
  if (x1 < x0) [x0, x1] = [x1, x0];
  const n = Math.max(8, Math.round((x1 - x0) / period * 8)), t = 0.008, pts = [];
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push([x, z + amp * Math.sin((x - x0) / period * Math.PI * 2)]); }
  for (let i = n; i >= 0; i--) { const x = x0 + (x1 - x0) * i / n; pts.push([x, z - t + amp * Math.sin((x - x0) / period * Math.PI * 2)]); }
  return k.extrude(part, shp(pts), h, y);
}
function curtainRod(k, w, h, part = 'second', z = 0.02) {
  const r = k.cyl(part, 0.01, 0.01, w + 0.16, 0, 0, 0, 8); r.rotation.z = Math.PI / 2; r.position.set((w + 0.16) / 2, h - 0.03, z);
  for (const s of [-1, 1]) k.sph(part, 0.018, s * (w / 2 + 0.09), h - 0.03 + 0.0, z);
}

// --- Gabarits réutilisés -----------------------------------------------------
function legs4(k, part, w, d, h, inset = 0.06, r = 0.022, round = true) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - inset), z = sz * (d / 2 - inset);
    if (round) k.cyl(part, r, r * 0.8, h, x, 0, z, 12);
    else k.box(part, r * 2, h, r * 2, x, 0, z);
  }
}

function sofa(k, w, d, h, { cushions, chaise = 0, side = 1, base = 0.95 } = {}) { // base : profondeur sans la méridienne
  const legH = 0.1, aw = Math.min(0.2, w * 0.12), seatTop = 0.44;
  const baseD = chaise ? Math.min(base, d) : d;
  const bz = -d / 2 + baseD / 2;
  legs4(k, 'second', w, d, legH, 0.07, 0.022);
  // méridienne : le pied avant du côté sans méridienne recule sous l'assise
  if (chaise) k.group.children.slice(-4).forEach(m => { const b = m.geometry; b.computeBoundingBox(); if (b.boundingBox.min.z > 0 && b.boundingBox.min.x * side < 0) m.position.z = baseD - d; });
  k.box('main', w, 0.2, baseD, 0, legH, bz, 0.03);
  const n = cushions || (w - 2 * aw > 1.7 ? 3 : w - 2 * aw > 0.9 ? 2 : 1);
  const inner = w - 2 * aw, cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    k.box('main', cw - 0.012, seatTop - legH - 0.2, baseD - 0.22, x, legH + 0.2, bz + 0.1, 0.05);
    k.box('main', cw - 0.03, Math.max(0.2, h - seatTop - 0.06), 0.16, x, seatTop, bz - baseD / 2 + 0.25, 0.06);
  }
  k.box('main', w, h - legH, 0.2, 0, legH, -d / 2 + 0.1, 0.05);
  for (const s of [-1, 1]) {
    const armD = (chaise && s === side) ? d : baseD;
    k.box('main', aw, 0.62 - legH, armD, s * (w / 2 - aw / 2), legH, -d / 2 + armD / 2, 0.05);
  }
  if (chaise) {
    const cwid = Math.min(0.9, w - 2 * aw), x = side * (w / 2 - aw - cwid / 2), cd = d - baseD;
    k.box('main', cwid, 0.2, cd, x, legH, d / 2 - cd / 2, 0.03);
    k.box('main', cwid - 0.012, seatTop - legH - 0.2, cd + 0.02, x, legH + 0.2, d / 2 - cd / 2 - 0.01, 0.05);
  }
}

function cabinet(k, w, d, h, { y0 = 0.1, doors = 2, drawers = 0, plinth = true, legs = false, handle = 'second' } = {}) {
  if (legs) legs4(k, 'second', w, d, y0, 0.05, 0.018);
  else if (plinth && y0 > 0) k.box('black', w - 0.04, y0, d - 0.06, 0, 0, -0.02);
  const bh = h - y0;
  k.box('main', w, bh, d - 0.02, 0, y0, -0.01);
  // façades (légèrement en saillie) avec joints
  const fz = d / 2 - 0.01;
  if (drawers) {
    const dh = bh / drawers;
    for (let i = 0; i < drawers; i++) {
      k.box('main', w - 0.01, dh - 0.008, 0.02, 0, y0 + i * dh + 0.004, fz, 0.004);
      k.handle(handle, Math.min(0.2, w * 0.3), 0.015, 0.02, 0, y0 + i * dh + dh * 0.6, fz + 0.02);
    }
  } else {
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      const x = -w / 2 + dw * (i + 0.5);
      k.box('main', dw - 0.008, bh - 0.008, 0.02, x, y0 + 0.004, fz, 0.004);
      const hx = doors === 1 ? x + dw / 2 - 0.05 : x + (i % 2 ? -1 : 1) * (dw / 2 - 0.04);
      k.handle(handle, 0.015, Math.min(0.18, bh * 0.25), 0.02, hx, y0 + bh * 0.5, fz + 0.02);
    }
  }
}

function kitchenRun(k, w, d, h) {
  // caisson + plan de travail ('second')
  const top = 0.04;
  k.box('black', w - 0.02, 0.1, d - 0.08, 0, 0, -0.04);
  k.box('main', w, h - top - 0.1, d - 0.03, 0, 0.1, -0.015);
  const fz = d / 2 - 0.02;
  k.box('main', w - 0.006, h - top - 0.11, 0.02, 0, 0.105, fz - 0.01, 0.004);
  k.handle('chrome', Math.min(0.3, w * 0.5), 0.015, 0.025, 0, h - top - 0.08, fz + 0.01);
  k.box('second', w, top, d, 0, h - top, 0);
}

function bed(k, w, d, h, pillows) {
  const frameTop = 0.32;
  legs4(k, 'main', w, d, 0.08, 0.06, 0.03, false);
  k.box('main', w, frameTop - 0.08, d - 0.06, 0, 0.08, 0.03, 0.03);
  k.box('main', w, h, 0.08, 0, 0, -d / 2 + 0.04, 0.03); // tête de lit
  const mw = w - 0.08, md = d - 0.16, mz = 0.04;
  k.box('mattress', mw, 0.2, md, 0, frameTop, mz, 0.06);
  k.box('second', mw + 0.03, 0.07, md * 0.68, 0, frameTop + 0.16, mz + md * 0.16 + 0.015, 0.03);
  k.box('second', mw + 0.03, 0.05, 0.25, 0, frameTop + 0.19, mz + md * 0.16 - md * 0.34 + 0.15, 0.025);
  const pw = (mw - 0.06) / pillows;
  for (let i = 0; i < pillows; i++) {
    k.box('white', pw - 0.04, 0.12, 0.4, -mw / 2 + 0.03 + pw * (i + 0.5), frameTop + 0.18, -d / 2 + 0.33, 0.05);
  }
}

function lampShade(k, rTop, rBot, hh, y) {
  k.cyl('main', rTop, rBot, hh, 0, y, 0, 32);
  k.cyl('light', rTop * 0.6, rBot * 0.6, 0.02, 0, y - 0.005, 0, 20);
}

function plant(k, w, d, h) {
  const potH = Math.max(0.18, h * 0.3), pr = Math.min(w, d) * 0.32;
  k.cyl('main', pr, pr * 0.78, potH, 0, 0, 0, 24);
  k.cyl('soil', pr * 0.92, pr * 0.92, 0.01, 0, potH - 0.02, 0, 20);
  const fh = h - potH, n = 7;
  k.cyl('second', 0.012, 0.015, fh * 0.6, 0, potH, 0, 6);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, rr = (i / n) * w * 0.28;
    const y = potH + fh * (0.45 + 0.45 * (i % 3) / 2);
    k.sph('second', w * 0.22, Math.cos(a) * rr, y, Math.sin(a) * rr, 1, 0.75, 1);
  }
}

// ---------------------------------------------------------------------------
export const CATALOG = {
  // ------------------------------- SALON ------------------------------------
  sofa2: { label: 'Canapé 2 places', cat: 'salon', dims: [1.6, 0.9, 0.85],
    parts: { main: P.tissu('#9fae95', 'Revêtement'), second: P.bois('#6b4a33', 'Pieds') },
    build: (k, w, d, h) => sofa(k, w, d, h) },
  sofa3: { label: 'Canapé 3 places', cat: 'salon', dims: [2.2, 0.95, 0.85],
    parts: { main: P.tissu('#cfcfcc', 'Revêtement'), second: P.bois('#6b4a33', 'Pieds') },
    build: (k, w, d, h) => sofa(k, w, d, h) },
  sofaL: { label: "Canapé d'angle", cat: 'salon', dims: [2.6, 1.65, 0.85],
    parts: { main: P.tissu('#8e8e8c', 'Revêtement'), second: P.metal('#1e1e1f', 'Pieds') },
    build: (k, w, d, h) => sofa(k, w, d, h, { chaise: 1 }) },
  armchair: { label: 'Fauteuil', cat: 'salon', dims: [0.8, 0.82, 0.85],
    parts: { main: P.tissu('#c2693f', 'Revêtement'), second: P.bois('#6b4a33', 'Pieds') },
    build: (k, w, d, h) => sofa(k, w, d, h, { cushions: 1 }) },
  loungeChair: { label: 'Fauteuil lounge', cat: 'salon', dims: [0.75, 0.8, 0.8],
    parts: { main: { ...P.tissu('#ebe0c8', 'Coussins'), mat: 'velours' }, second: P.bois('#a9784d', 'Structure') },
    build(k, w, d, h) {
      for (const s of [-1, 1]) {
        k.box('second', 0.04, 0.55, d * 0.9, s * (w / 2 - 0.02), 0, 0, 0.015);
        k.box('second', 0.04, 0.04, d * 0.85, s * (w / 2 - 0.02), 0.55, 0.02, 0.015);
      }
      k.box('second', w - 0.06, 0.04, 0.04, 0, 0.2, d * 0.4);
      k.box('second', w - 0.06, 0.04, 0.04, 0, 0.2, -d * 0.4);
      k.box('main', w - 0.1, 0.12, d * 0.75, 0, 0.28, 0.05, 0.05);
      const b = k.box('main', w - 0.1, h - 0.38, 0.12, 0, 0, 0, 0.05);
      b.geometry.translate(0, 0, 0); b.rotation.x = -0.25; b.position.set(0, 0.38, -d / 2 + 0.12);
    } },
  pouf: { label: 'Pouf', cat: 'salon', dims: [0.5, 0.5, 0.42],
    parts: { main: { ...P.tissu('#d6a23a', 'Revêtement'), mat: 'velours' } },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2 * 0.95, h, 0, 0, 0, 32, d / w); k.torus('main', w / 2 - 0.02, 0.025, 0, h - 0.02, 0); } },
  coffeeTable: { label: 'Table basse', cat: 'salon', dims: [1.1, 0.6, 0.4],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.01); k.box('main', w - 0.1, 0.02, d - 0.1, 0, 0.12, 0); legs4(k, 'second', w, d, h - 0.04, 0.04, 0.014); } },
  coffeeRound: { label: 'Table basse ronde', cat: 'salon', dims: [0.8, 0.8, 0.38],
    parts: { main: { label: 'Plateau', mat: 'marbre', color: '#ffffff', gloss: 0.6 }, second: P.metal('#c9a227', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 40, d / w); k.cyl('second', 0.06, 0.06, h - 0.03, 0, 0, 0); k.cyl('second', w * 0.3, w * 0.3, 0.02, 0, 0, 0, 32, d / w); } },
  sideTable: { label: 'Bout de canapé', cat: 'salon', dims: [0.42, 0.42, 0.55],
    parts: { main: P.bois('#6b4a33', 'Plateau'), second: P.metal('#1e1e1f', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.025, 0, h - 0.025, 0, 32, d / w); k.cyl('second', 0.018, 0.018, h - 0.025, 0, 0, 0, 10); k.cyl('second', w * 0.35, w * 0.35, 0.015, 0, 0, 0, 24, d / w); } },
  tvUnit: { label: 'Meuble TV', cat: 'salon', dims: [1.8, 0.4, 0.45],
    parts: { main: P.bois('#d8b98f', 'Caisson'), second: P.metal('#1e1e1f', 'Pieds & poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.12, doors: 3, legs: true }) },
  tv: { label: 'Télévision', cat: 'salon', mount: 'surface', dims: [1.23, 0.22, 0.78],
    parts: { main: { label: 'Cadre', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 } },
    build(k, w, d, h) {
      k.box('main', 0.35, 0.015, d, 0, 0, 0); k.box('main', 0.06, 0.08, 0.04, 0, 0.015, -0.02);
      k.box('main', w, h - 0.07, 0.04, 0, 0.07, -0.02, 0.005);
      k.box('screen', w - 0.02, h - 0.09, 0.005, 0, 0.08, 0.0);
    } },
  bookshelf: { label: 'Bibliothèque', cat: 'salon', dims: [1.0, 0.33, 2.0],
    parts: { main: P.bois('#f3efe6', 'Structure') },
    build(k, w, d, h) {
      k.box('main', 0.025, h, d, -w / 2 + 0.0125, 0, 0); k.box('main', 0.025, h, d, w / 2 - 0.0125, 0, 0);
      k.box('main', w, h, 0.01, 0, 0, -d / 2 + 0.005);
      const n = Math.max(2, Math.round(h / 0.38)), gap = (h - 0.025) / n;
      let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i <= n; i++) {
        const y = i * gap; k.box('main', w - 0.05, 0.025, d - 0.01, 0, y, 0.005);
        if (i < n && i > 0 && i !== n - 1 || (i === 0 && n > 3)) {
          let x = -w / 2 + 0.04; const end = w / 2 - 0.04 - (r() * w * 0.3);
          while (x < end) {
            const bw = 0.025 + r() * 0.03, bh = gap * (0.55 + r() * 0.3);
            k.box('book' + (1 + Math.floor(r() * 4)), bw, bh, d * 0.75, x + bw / 2, y + 0.025, 0.0);
            x += bw + 0.003;
          }
        }
      }
    } },
  cubeShelf: { label: 'Étagère à cases', cat: 'salon', dims: [1.12, 0.39, 0.77],
    parts: { main: P.bois('#f3efe6', 'Structure'), second: P.tissu('#9c8b7a', 'Paniers') },
    build(k, w, d, h) {
      const nx = Math.max(1, Math.round(w / 0.37)), ny = Math.max(1, Math.round(h / 0.37)), t = 0.02;
      for (let i = 0; i <= nx; i++) k.box('main', t, h, d, -w / 2 + t / 2 + i * (w - t) / nx, 0, 0);
      for (let j = 0; j <= ny; j++) k.box('main', w, t, d, 0, j * (h - t) / ny, 0);
      const cw = (w - t) / nx, ch = (h - t) / ny;
      k.box('second', cw - t - 0.02, ch - t - 0.03, d - 0.05, -w / 2 + t / 2 + cw / 2 + t / 2, t, 0.01, 0.02);
      if (nx > 1 && ny > 1) k.box('second', cw - t - 0.02, ch - t - 0.03, d - 0.05, w / 2 - cw / 2, ch + t, 0.01, 0.02);
    } },
  rug: { label: 'Tapis', cat: 'salon', dims: [2.0, 1.4, 0.012],
    parts: { main: { label: 'Tapis', mat: 'tissu', color: '#ebe0c8', gloss: 0 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0.001, 0, 0.004); } },
  rugRound: { label: 'Tapis rond', cat: 'salon', dims: [1.6, 1.6, 0.012],
    parts: { main: { label: 'Tapis', mat: 'tissu', color: '#b8807d', gloss: 0 } },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, h, 0, 0.001, 0, 48, d / w); } },

  // ------------------------------- REPAS ------------------------------------
  diningTable: { label: 'Table à manger', cat: 'repas', dims: [1.8, 0.9, 0.75],
    parts: { main: P.bois('#a9784d', 'Plateau'), second: P.bois('#a9784d', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.008); legs4(k, 'second', w, d, h - 0.04, 0.08, 0.03, false); k.box('second', w - 0.2, 0.08, 0.02, 0, h - 0.12, d / 2 - 0.09); k.box('second', w - 0.2, 0.08, 0.02, 0, h - 0.12, -d / 2 + 0.09); } },
  diningRound: { label: 'Table ronde', cat: 'repas', dims: [1.2, 1.2, 0.75],
    parts: { main: P.laque('#ffffff', 'Plateau'), second: P.bois('#d8b98f', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.035, 0, h - 0.035, 0, 48, d / w); k.cyl('second', 0.08, 0.12, h - 0.035, 0, 0, 0); k.cyl('second', w * 0.25, w * 0.26, 0.03, 0, 0, 0, 32); } },
  chair: { label: 'Chaise', cat: 'repas', dims: [0.46, 0.52, 0.82],
    parts: { main: P.bois('#d8b98f', 'Assise & dossier'), second: P.bois('#d8b98f', 'Pieds') },
    build(k, w, d, h) {
      const sy = 0.45;
      k.box('main', w, 0.035, d - 0.04, 0, sy - 0.035, 0.02, 0.01);
      legs4(k, 'second', w, d - 0.04, sy - 0.035, 0.03, 0.016);
      for (const s of [-1, 1]) k.box('second', 0.03, h - sy + 0.02, 0.03, s * (w / 2 - 0.03), sy - 0.02, -d / 2 + 0.035);
      k.box('main', w - 0.02, 0.18, 0.02, 0, h - 0.2, -d / 2 + 0.03, 0.008);
    } },
  stool: { label: 'Tabouret', cat: 'repas', dims: [0.35, 0.35, 0.45],
    parts: { main: P.bois('#c49a6c', 'Assise'), second: P.bois('#c49a6c', 'Pieds') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 28, d / w); legs4(k, 'second', w * 0.8, d * 0.8, h - 0.03, 0.03, 0.014); } },
  barStool: { label: 'Tabouret de bar', cat: 'repas', dims: [0.4, 0.4, 0.75],
    parts: { main: { ...P.tissu('#4a4b4d', 'Assise'), mat: 'cuir' }, second: P.metal('#1e1e1f', 'Structure') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2 * 0.9, 0.06, 0, h - 0.06, 0, 28); legs4(k, 'second', w * 0.85, d * 0.85, h - 0.06, 0.03, 0.012); k.torus('second', w * 0.36, 0.01, 0, 0.28, 0); } },
  bench: { label: 'Banc', cat: 'repas', dims: [1.4, 0.35, 0.46],
    parts: { main: P.bois('#a9784d', 'Assise'), second: P.bois('#a9784d', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.05, d, 0, h - 0.05, 0, 0.01); for (const s of [-1, 1]) k.box('second', 0.05, h - 0.05, d - 0.04, s * (w / 2 - 0.12), 0, 0); } },
  sideboard: { label: 'Buffet', cat: 'repas', dims: [1.8, 0.45, 0.8],
    parts: { main: P.bois('#6b4a33', 'Caisson'), second: P.metal('#c9a227', 'Pieds & poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.15, doors: 4, legs: true }) },

  // ------------------------------ CHAMBRE -----------------------------------
  bedSingle: { label: 'Lit simple (90×190)', cat: 'chambre', dims: [0.98, 2.0, 0.9],
    parts: { main: P.tissu('#cfcfcc', 'Structure & tête de lit'), second: P.tissu('#a9c8dc', 'Couette') },
    build: (k, w, d, h) => bed(k, w, d, h, 1) },
  bedDouble: { label: 'Lit double (140×190)', cat: 'chambre', dims: [1.48, 2.0, 1.0],
    parts: { main: P.tissu('#9c8b7a', 'Structure & tête de lit'), second: P.tissu('#f3efe6', 'Couette') },
    build: (k, w, d, h) => bed(k, w, d, h, 2) },
  bedQueen: { label: 'Lit 160×200', cat: 'chambre', dims: [1.68, 2.1, 1.05],
    parts: { main: P.tissu('#cfcfcc', 'Structure & tête de lit'), second: P.tissu('#9fae95', 'Couette') },
    build: (k, w, d, h) => bed(k, w, d, h, 2) },
  bedKing: { label: 'Lit 180×200', cat: 'chambre', dims: [1.88, 2.1, 1.05],
    parts: { main: P.tissu('#4a4b4d', 'Structure & tête de lit'), second: P.tissu('#ffffff', 'Couette') },
    build: (k, w, d, h) => bed(k, w, d, h, 2) },
  crib: { label: 'Lit bébé', cat: 'chambre', dims: [0.66, 1.26, 0.9],
    parts: { main: P.bois('#ffffff', 'Structure'), second: P.tissu('#e5c1bd', 'Matelas') },
    build(k, w, d, h) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.04, h, 0.04, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02));
      k.box('main', w - 0.04, 0.03, d - 0.04, 0, 0.25, 0);
      k.box('second', w - 0.08, 0.1, d - 0.08, 0, 0.28, 0, 0.03);
      for (const s of [-1, 1]) {
        k.box('main', 0.03, 0.04, d - 0.06, s * (w / 2 - 0.02), h - 0.06, 0);
        k.box('main', w - 0.06, 0.04, 0.03, 0, h - 0.06, s * (d / 2 - 0.02));
        k.box('main', w - 0.06, 0.4, 0.02, 0, 0.25, s * (d / 2 - 0.02));
        const n = Math.round(d / 0.08);
        for (let i = 1; i < n; i++) k.cyl('main', 0.01, 0.01, h - 0.3, s * (w / 2 - 0.02), 0.25, -d / 2 + i * d / n, 8);
      }
    } },
  nightstand: { label: 'Table de chevet', cat: 'chambre', dims: [0.45, 0.38, 0.5],
    parts: { main: P.bois('#d8b98f', 'Caisson'), second: P.metal('#1e1e1f', 'Pieds & poignée') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.15, drawers: 1, legs: true }) },
  dresser: { label: 'Commode', cat: 'chambre', dims: [1.0, 0.48, 0.85],
    parts: { main: P.laque('#f3efe6', 'Caisson'), second: P.bois('#c49a6c', 'Poignées & pieds') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.1, drawers: 3, legs: true }) },
  wardrobe: { label: 'Armoire', cat: 'chambre', dims: [1.5, 0.6, 2.2],
    parts: { main: P.laque('#ffffff', 'Caisson & portes'), second: P.metal('#1e1e1f', 'Poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.06, doors: w > 1.1 ? 3 : 2 }) },
  vanity: { label: 'Coiffeuse', cat: 'chambre', dims: [0.9, 0.45, 0.76],
    parts: { main: P.bois('#ffffff', 'Plateau'), second: P.metal('#c9a227', 'Pieds & poignée') },
    build(k, w, d, h) { k.box('main', w, 0.12, d, 0, h - 0.12, 0, 0.01); legs4(k, 'second', w, d, h - 0.12, 0.04, 0.014); k.handle('second', w * 0.4, 0.012, 0.015, 0, h - 0.07, d / 2 + 0.005); } },

  // ------------------------------- BUREAU -----------------------------------
  desk: { label: 'Bureau', cat: 'bureau', dims: [1.2, 0.6, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) {
      k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.006);
      for (const s of [-1, 1]) { k.box('second', 0.04, h - 0.03, 0.04, s * (w / 2 - 0.05), 0, d / 2 - 0.06); k.box('second', 0.04, h - 0.03, 0.04, s * (w / 2 - 0.05), 0, -d / 2 + 0.06); k.box('second', 0.04, 0.04, d - 0.1, s * (w / 2 - 0.05), 0.05, 0); }
    } },
  officeChair: { label: 'Chaise de bureau', cat: 'bureau', dims: [0.62, 0.62, 1.0],
    parts: { main: P.tissu('#4a4b4d', 'Assise & dossier'), second: P.metal('#1e1e1f', 'Piètement') },
    build(k, w, d, h) {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5, r = w / 2 - 0.04;
        const s = k.box('second', 0.03, 0.03, r, 0, 0.05, 0); s.geometry.translate(0, 0, r / 2); s.rotation.y = a;
        k.sph('black', 0.025, Math.sin(a) * r, 0.025, Math.cos(a) * r);
      }
      k.cyl('second', 0.025, 0.025, 0.35, 0, 0.08, 0, 12);
      k.box('main', 0.5, 0.08, 0.48, 0, 0.43, 0.02, 0.03);
      const b = k.box('main', 0.46, h - 0.55, 0.06, 0, 0, 0, 0.03); b.rotation.x = -0.12; b.position.set(0, 0.55, -0.23);
      for (const s of [-1, 1]) { k.box('black', 0.05, 0.03, 0.25, s * 0.27, 0.65, 0.02, 0.01); k.box('black', 0.02, 0.15, 0.02, s * 0.27, 0.5, 0.02); }
    } },
  wallShelf: { label: 'Étagère murale', cat: 'bureau', mount: 'wall', y: 1.5, dims: [0.8, 0.22, 0.03],
    parts: { main: P.bois('#a9784d', 'Planche'), second: P.metal('#1e1e1f', 'Équerres') },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); for (const s of [-1, 1]) k.box('second', 0.02, 0.12, 0.02, s * w * 0.35, -0.12, -d / 2 + 0.01); } },

  // ------------------------------ CUISINE -----------------------------------
  kitchenBase: { label: 'Meuble bas cuisine', cat: 'cuisine', dims: [0.6, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: P.bois('#c49a6c', 'Plan de travail') },
    build: (k, w, d, h) => kitchenRun(k, w, d, h) },
  kitchenSink: { label: 'Évier', cat: 'cuisine', dims: [0.8, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: P.bois('#c49a6c', 'Plan de travail') },
    build(k, w, d, h) {
      kitchenRun(k, w, d, h);
      k.box('chrome', w * 0.6, 0.006, d * 0.6, 0, h, 0.02);
      k.box('black', w * 0.55, 0.004, d * 0.5, 0, h + 0.004, 0.02);
      k.cyl('chrome', 0.015, 0.02, 0.3, 0, h, -d / 2 + 0.08, 12);
      const s = k.box('chrome', 0.025, 0.025, 0.18, 0, h + 0.28, -d / 2 + 0.17);
    } },
  kitchenCooktop: { label: 'Plaque & four', cat: 'cuisine', dims: [0.6, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façade'), second: P.bois('#c49a6c', 'Plan de travail') },
    build(k, w, d, h) {
      kitchenRun(k, w, d, h);
      k.box('screen', w * 0.9, 0.006, d * 0.8, 0, h, 0.0);
      k.box('black', w - 0.02, h * 0.55, 0.012, 0, 0.18, d / 2 + 0.005);
      k.box('screen', w * 0.75, h * 0.3, 0.005, 0, 0.26, d / 2 + 0.012);
      k.handle('chrome', w * 0.7, 0.02, 0.03, 0, 0.18 + h * 0.5, d / 2 + 0.03);
    } },
  kitchenWall: { label: 'Meuble haut cuisine', cat: 'cuisine', mount: 'wall', y: 1.45, dims: [0.6, 0.35, 0.7],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: P.metal('#c9c9c9', 'Poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0, doors: w > 0.7 ? 2 : 1 }) },
  hood: { label: 'Hotte à conduit', cat: 'cuisine', mount: 'wall', y: 1.55, dims: [0.6, 0.5, 0.9],
    parts: { main: { label: 'Hotte', mat: 'metal', color: '#cfcfcc', gloss: 0.6 } },
    build(k, w, d, h) { k.box('main', w, 0.12, d, 0, 0, 0); k.box('main', 0.26, h - 0.12, 0.26, 0, 0.12, -d / 2 + 0.13); } },
  fridge: { label: 'Réfrigérateur', cat: 'cuisine', dims: [0.6, 0.65, 1.85],
    parts: { main: P.laque('#e9e9e7', 'Carrosserie'), second: P.metal('#9a9a9a', 'Poignées') },
    build(k, w, d, h) {
      k.box('main', w, h, d - 0.04, 0, 0, -0.02, 0.02);
      k.box('main', w - 0.005, h * 0.64, 0.04, 0, h * 0.36, d / 2 - 0.02, 0.01);
      k.box('main', w - 0.005, h * 0.35 - 0.01, 0.04, 0, 0.01, d / 2 - 0.02, 0.01);
      k.handle('second', 0.02, 0.35, 0.03, w / 2 - 0.05, h * 0.4, d / 2 + 0.01);
      k.handle('second', 0.02, 0.25, 0.03, w / 2 - 0.05, h * 0.05 + 0.05, d / 2 + 0.01);
    } },
  dishwasher: { label: 'Lave-vaisselle', cat: 'cuisine', dims: [0.6, 0.62, 0.9],
    parts: { main: { label: 'Façade', mat: 'metal', color: '#cfcfcc', gloss: 0.5 }, second: P.bois('#c49a6c', 'Plan de travail') },
    build(k, w, d, h) { kitchenRun(k, w, d, h); k.box('black', w - 0.04, 0.04, 0.01, 0, h - 0.12, d / 2 - 0.005); } },
  island: { label: 'Îlot central', cat: 'cuisine', dims: [1.8, 0.95, 0.9],
    parts: { main: P.laque('#2e5d6b', 'Façades'), second: { label: 'Plan de travail', mat: 'marbre', color: '#ffffff', gloss: 0.6 } },
    build(k, w, d, h) {
      const cd = d - 0.3;
      k.box('black', w - 0.04, 0.1, cd - 0.06, 0, 0, d / 2 - cd / 2);
      k.box('main', w, h - 0.14, cd, 0, 0.1, d / 2 - cd / 2);
      const n = Math.max(1, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) k.box('main', w / n - 0.006, h - 0.15, 0.02, -w / 2 + (i + 0.5) * w / n, 0.105, d / 2 + 0.005, 0.004);
      k.box('second', w + 0.04, 0.04, d, 0, h - 0.04, 0);
    } },
  dinette: { label: 'Bar / desserte', cat: 'cuisine', dims: [1.2, 0.4, 1.05],
    parts: { main: P.bois('#a9784d', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.04, d, 0, h - 0.04, 0); legs4(k, 'second', w, d, h - 0.04, 0.04, 0.015); k.box('main', w - 0.08, 0.02, d - 0.06, 0, 0.3, 0); } },

  // ---------------------------- SALLE DE BAIN -------------------------------
  bathtub: { label: 'Baignoire', cat: 'sdb', dims: [1.7, 0.75, 0.58],
    parts: { main: P.cera('#ffffff', 'Baignoire') },
    build(k, w, d, h) {
      const t = 0.08;
      k.box('main', w, 0.12, d, 0, 0, 0, 0.03);
      k.box('main', w, h - 0.12, t, 0, 0.12, d / 2 - t / 2, 0.02); k.box('main', w, h - 0.12, t, 0, 0.12, -d / 2 + t / 2, 0.02);
      k.box('main', t * 1.5, h - 0.12, d, w / 2 - t * 0.75, 0.12, 0, 0.02); k.box('main', t * 1.5, h - 0.12, d, -w / 2 + t * 0.75, 0.12, 0, 0.02);
      k.cyl('chrome', 0.015, 0.015, 0.15, -w / 2 + 0.06, h, 0, 10);
    } },
  shower: { label: 'Douche', cat: 'sdb', dims: [0.9, 0.9, 2.0],
    parts: { main: P.cera('#ffffff', 'Receveur') },
    build(k, w, d, h) {
      k.box('main', w, 0.05, d, 0, 0, 0, 0.01);
      k.box('glass', w, h - 0.05, 0.008, 0, 0.05, d / 2 - 0.004);
      k.box('glass', 0.008, h - 0.05, d, w / 2 - 0.004, 0.05, 0);
      k.box('chrome', w, 0.02, 0.02, 0, h - 0.02, d / 2 - 0.01);
      k.cyl('chrome', 0.012, 0.012, 1.2, -w / 2 + 0.08, 0.8, -d / 2 + 0.05, 8);
      k.cyl('chrome', 0.1, 0.1, 0.015, -w / 2 + 0.25, h - 0.1, -d / 2 + 0.2);
    } },
  sinkUnit: { label: 'Meuble vasque', cat: 'sdb', dims: [0.8, 0.46, 0.85],
    parts: { main: P.bois('#a9784d', 'Meuble'), second: P.cera('#ffffff', 'Vasque') },
    build(k, w, d, h) {
      cabinet(k, w, d, h - 0.12, { y0: 0.2, drawers: 2, plinth: false, handle: 'chrome' });
      k.box('main', w, 0.02, d, 0, h - 0.14, 0);
      k.cyl('second', w * 0.3, w * 0.26, 0.12, 0, h - 0.12, 0.02, 32, (d * 0.8) / (w * 0.6));
      k.cyl('chrome', 0.014, 0.018, 0.2, 0, h - 0.12, -d / 2 + 0.06, 10);
    } },
  toilet: { label: 'WC', cat: 'sdb', dims: [0.38, 0.65, 0.8],
    parts: { main: P.cera('#ffffff', 'Céramique') },
    build(k, w, d, h) {
      k.cyl('main', w * 0.42, w * 0.3, 0.4, 0, 0, 0.06, 28, 1.35);
      k.cyl('main', w * 0.48, w * 0.48, 0.03, 0, 0.4, 0.06, 28, 1.3);
      k.box('main', w, h - 0.4, 0.17, 0, 0.4, -d / 2 + 0.085, 0.03);
      k.box('main', w * 0.6, 0.4, 0.2, 0, 0, -d / 2 + 0.14, 0.03);
      k.box('chrome', 0.08, 0.01, 0.05, 0, h, -d / 2 + 0.085);
    } },
  washer: { label: 'Lave-linge', cat: 'sdb', dims: [0.6, 0.6, 0.85],
    parts: { main: P.laque('#ffffff', 'Carrosserie') },
    build(k, w, d, h) {
      k.box('main', w, h, d, 0, 0, 0, 0.02);
      k.disc('chrome', w * 0.33, 0.03, 0, h * 0.45, d / 2);
      k.disc('screen', w * 0.26, 0.035, 0, h * 0.45, d / 2 + 0.005);
      k.box('black', w - 0.06, 0.08, 0.01, 0, h - 0.12, d / 2);
    } },
  towelRadiator: { label: 'Sèche-serviettes', cat: 'sdb', mount: 'wall', y: 0.4, dims: [0.5, 0.06, 1.2],
    parts: { main: P.laque('#ffffff', 'Radiateur') },
    build(k, w, d, h) { for (const s of [-1, 1]) k.box('main', 0.04, h, d, s * (w / 2 - 0.02), 0, 0); const n = Math.round(h / 0.08); for (let i = 0; i < n; i++) k.box('main', w - 0.04, 0.02, d * 0.5, 0, i * h / n + 0.03, 0); } },

  // ------------------------- RANGEMENT & ENTRÉE -----------------------------
  console: { label: 'Console', cat: 'rangement', dims: [1.0, 0.33, 0.8],
    parts: { main: P.bois('#6b4a33', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.03, d, 0, h - 0.03, 0); k.box('main', w - 0.06, 0.02, d - 0.04, 0, 0.18, 0); legs4(k, 'second', w, d, h - 0.03, 0.03, 0.012, false); } },
  coatRack: { label: 'Porte-manteau', cat: 'rangement', dims: [0.5, 0.5, 1.75],
    parts: { main: P.bois('#c49a6c', 'Mât'), second: P.bois('#c49a6c', 'Pieds & patères') },
    build(k, w, d, h) {
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const l = k.box('second', 0.03, 0.03, w / 2, 0, 0, 0); l.geometry.translate(0, 0, w / 4); l.rotation.y = a; }
      k.cyl('main', 0.02, 0.022, h, 0, 0, 0, 12);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const p = k.cyl('second', 0.012, 0.012, 0.14, 0, 0, 0, 8); p.geometry.translate(0, 0.07, 0); p.rotation.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9); p.position.set(0, h - 0.2, 0); }
    } },
  shoeCabinet: { label: 'Meuble à chaussures', cat: 'rangement', dims: [0.8, 0.3, 1.0],
    parts: { main: P.laque('#ffffff', 'Caisson'), second: P.bois('#c49a6c', 'Poignées & pieds') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.08, drawers: 2, legs: true }) },
  storageUnit: { label: 'Meuble de rangement', cat: 'rangement', dims: [0.8, 0.4, 1.2],
    parts: { main: P.bois('#d8b98f', 'Caisson'), second: P.metal('#1e1e1f', 'Poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0.05, doors: 2 }) },
  clothesRail: { label: 'Portant à vêtements', cat: 'rangement', dims: [1.2, 0.45, 1.6],
    parts: { main: P.metal('#1e1e1f', 'Structure'), second: P.tissu('#d9c4a3', 'Vêtements') },
    build(k, w, d, h) {
      for (const s of [-1, 1]) { k.box('main', 0.03, h, 0.03, s * (w / 2 - 0.015), 0, 0); k.box('main', 0.03, 0.03, d, s * (w / 2 - 0.015), 0, 0); }
      k.cyl('main', 0.012, 0.012, w, 0, 0, 0).rotation.z = Math.PI / 2;
      k.group.children.at(-1).position.set(w / 2, h - 0.03, 0);
      const n = Math.round(w / 0.12);
      for (let i = 0; i < n; i++) k.box('second', 0.04, 0.75 + (i % 3) * 0.1, d * 0.8, -w / 2 + 0.1 + i * (w - 0.2) / Math.max(1, n - 1), h - 0.85 - (i % 3) * 0.1, 0, 0.015);
    } },

  // --------------------------- DÉCO & LUMIÈRES ------------------------------
  floorLamp: { label: 'Lampadaire', cat: 'deco', dims: [0.4, 0.4, 1.65],
    parts: { main: P.tissu('#f3efe6', 'Abat-jour'), second: P.metal('#1e1e1f', 'Pied') },
    build(k, w, d, h) { k.cyl('second', w * 0.35, w * 0.37, 0.025, 0, 0, 0, 28); k.cyl('second', 0.012, 0.012, h - 0.3, 0, 0.025, 0, 10); lampShade(k, w * 0.35, w / 2, 0.3, h - 0.3); } },
  arcLamp: { label: 'Lampadaire arc', cat: 'deco', dims: [1.6, 0.4, 2.0],
    parts: { main: P.metal('#d9dadc', 'Abat-jour'), second: { label: 'Socle', mat: 'marbre', color: '#ffffff', gloss: 0.6 } },
    build(k, w, d, h) {
      k.box('second', 0.3, 0.25, 0.22, -w / 2 + 0.15, 0, 0, 0.01);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w / 2 + 0.15, 0.25, 0), new THREE.Vector3(-w / 2 + 0.15, h + 0.3, 0), new THREE.Vector3(w / 2 - 0.2, h - 0.15, 0));
      k.add(new THREE.TubeGeometry(curve, 32, 0.012, 8), 'main');
      const s = k.sph('main', 0.2, w / 2 - 0.2, h - 0.3, 0, 1, 0.6, 1);
      k.cyl('light', 0.12, 0.12, 0.01, w / 2 - 0.2, h - 0.42, 0, 20);
    } },
  tableLamp: { label: 'Lampe à poser', cat: 'deco', mount: 'surface', dims: [0.3, 0.3, 0.48],
    parts: { main: P.tissu('#f3efe6', 'Abat-jour'), second: P.cera('#9fae95', 'Pied') },
    build(k, w, d, h) { k.sph('second', w * 0.3, 0, w * 0.3, 0); k.cyl('second', 0.01, 0.01, h * 0.4, 0, w * 0.5, 0, 8); lampShade(k, w * 0.38, w / 2, h * 0.42, h * 0.58); } },
  pendant: { label: 'Suspension', cat: 'deco', mount: 'ceiling', dims: [0.45, 0.45, 0.9],
    parts: { main: P.metal('#1e1e1f', 'Abat-jour') },
    build(k, w, d, h) { k.cyl('black', 0.004, 0.004, h, 0, 0, 0, 6); k.cyl('black', 0.05, 0.05, 0.02, 0, h - 0.02, 0); const c = k.cyl('main', 0.04, w / 2, 0.25, 0, 0, 0, 32); c.material.side = THREE.DoubleSide; k.sph('light', 0.05, 0, 0.03, 0); } },
  plant: { label: 'Grande plante', cat: 'plantes', dims: [0.55, 0.55, 1.3],
    parts: { main: P.cera('#c2693f', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a45', gloss: 0.2 } },
    build: plant },
  plantSmall: { label: 'Petite plante', cat: 'plantes', mount: 'surface', dims: [0.25, 0.25, 0.4],
    parts: { main: P.cera('#f3efe6', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#5b8a4d', gloss: 0.2 } },
    build: plant },
  mirror: { label: 'Miroir mural', cat: 'deco', mount: 'wall', y: 1.0, dims: [0.6, 0.03, 0.9],
    parts: { main: P.metal('#c9a227', 'Cadre') },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, 0.01); k.box('mirror', w - 0.06, h - 0.06, 0.004, 0, 0.03, d / 2); } },
  floorMirror: { label: 'Miroir sur pied', cat: 'deco', dims: [0.5, 0.35, 1.7],
    parts: { main: P.bois('#1e1e1f', 'Cadre') },
    build(k, w, d, h) { const m = k.box('main', w, h, 0.03, 0, 0, 0, 0.01); const g = k.box('mirror', w - 0.05, h - 0.05, 0.004, 0, 0.025, 0.016); for (const o of [m, g]) { o.rotation.x = -0.12; } } },
  frame: { label: 'Tableau / cadre', cat: 'deco', mount: 'wall', y: 1.3, photo: 'second', dims: [0.7, 0.03, 0.5],
    parts: { main: P.bois('#1e1e1f', 'Cadre'), second: { label: 'Image', mat: 'plastique', color: '#a4522e', gloss: 0.1 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); k.box('white', w - 0.04, h - 0.04, d, 0, 0.02, 0.002); k.box('second', w * 0.7, h * 0.65, d, 0, h * 0.175, 0.004); } },
  poster: { label: 'Affiche encadrée', cat: 'deco', mount: 'wall', y: 1.2, photo: 'second', dims: [0.5, 0.025, 0.7],
    parts: { main: P.metal('#1e1e1f', 'Cadre fin'), second: { label: 'Image', mat: 'plastique', color: '#d9c4a3', gloss: 0.1 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); k.box('second', w - 0.02, h - 0.02, d, 0, 0.01, 0.003); } },
  canvasPrint: { label: 'Toile sur châssis', cat: 'deco', mount: 'wall', y: 1.2, photo: 'main', dims: [0.8, 0.035, 0.6],
    parts: { main: { label: 'Image', mat: 'tissu', color: '#9fae95', gloss: 0 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); } },
  photoShelf: { label: 'Cadre photo à poser', cat: 'deco', mount: 'surface', photo: 'second', dims: [0.2, 0.08, 0.25],
    parts: { main: P.bois('#d8b98f', 'Cadre'), second: { label: 'Photo', mat: 'plastique', color: '#cfc6b8', gloss: 0.1 } },
    build(k, w, d, h) {
      const f = k.box('main', w, h, 0.015, 0, 0, 0); const ph = k.box('second', w - 0.03, h - 0.03, 0.016, 0, 0.015, 0.001);
      for (const m of [f, ph]) m.rotation.x = -0.15;
      const st = k.box('main', 0.02, h * 0.7, 0.01, 0, 0, -d / 2 + 0.01); st.rotation.x = 0.35;
    } },
  curtain: { label: 'Rideaux ouverts', cat: 'rideaux', mount: 'wall', window: 'curtain', y: 0, dims: [1.6, 0.12, 2.45],
    parts: { main: { label: 'Rideau', mat: 'tissu', color: '#ebe0c8', gloss: 0 }, second: P.metal('#1e1e1f', 'Tringle') },
    build(k, w, d, h) {
      curtainRod(k, w, h);
      const pw = Math.min(0.45, w * 0.22);
      for (const s of [-1, 1]) drape(k, 'main', s * (w / 2 - pw), s * w / 2, h - 0.06, 0, 0.01, 0.045, 0.09);
    } },
  curtainClosed: { label: 'Rideaux fermés', cat: 'rideaux', mount: 'wall', window: 'curtain', y: 0, dims: [1.6, 0.12, 2.45],
    parts: { main: { label: 'Rideau', mat: 'velours', color: '#9fae95', gloss: 0.2 }, second: P.metal('#1e1e1f', 'Tringle') },
    build(k, w, d, h) {
      curtainRod(k, w, h);
      for (const s of [-1, 1]) drape(k, 'main', s * 0.01, s * w / 2, h - 0.06, 0, 0.01, 0.03, 0.16);
    } },
  sheer: { label: 'Voilage', cat: 'rideaux', mount: 'wall', window: 'curtain', y: 0, dims: [1.6, 0.1, 2.45],
    parts: { main: { label: 'Voilage', mat: 'voile', color: '#fbf8f2', gloss: 0 }, second: P.metal('#d9dadc', 'Tringle') },
    build(k, w, d, h) { curtainRod(k, w, h); drape(k, 'main', -w / 2, w / 2, h - 0.06, 0, 0.0, 0.025, 0.12); } },
  doubleCurtain: { label: 'Voilage + rideaux', cat: 'rideaux', mount: 'wall', window: 'curtain', y: 0, dims: [1.8, 0.16, 2.45],
    parts: { main: { label: 'Rideaux', mat: 'tissu', color: '#c8b28e', gloss: 0 }, second: { label: 'Voilage', mat: 'voile', color: '#fbf8f2', gloss: 0 }, third: P.metal('#1e1e1f', 'Tringles') },
    build(k, w, d, h) {
      curtainRod(k, w, h, 'third', -0.03); curtainRod(k, w, h, 'third', 0.04);
      drape(k, 'second', -w / 2 + 0.05, w / 2 - 0.05, h - 0.06, 0, -0.03, 0.02, 0.12);
      const pw = Math.min(0.45, w * 0.22);
      for (const s of [-1, 1]) drape(k, 'main', s * (w / 2 - pw), s * w / 2, h - 0.06, 0, 0.04, 0.045, 0.09);
    } },
  rollerBlind: { label: 'Store enrouleur', cat: 'rideaux', mount: 'wall', window: 'blind', y: 0.9, dims: [1.0, 0.07, 1.4],
    parts: { main: { label: 'Toile', mat: 'tissu', color: '#efe9df', gloss: 0 }, second: P.laque('#ffffff', 'Coffre') },
    build(k, w, d, h) {
      const c = k.cyl('second', 0.03, 0.03, w, 0, 0, 0, 16); c.rotation.z = Math.PI / 2; c.position.set(w / 2, h - 0.03, 0);
      const drop = h * 0.55;
      k.box('main', w - 0.04, drop, 0.004, 0, h - 0.04 - drop, 0.02);
      k.box('second', w - 0.04, 0.02, 0.015, 0, h - 0.05 - drop, 0.02);
    } },
  venetianBlind: { label: 'Store vénitien', cat: 'rideaux', mount: 'wall', window: 'blind', y: 0.9, dims: [1.0, 0.05, 1.4],
    parts: { main: P.bois('#d8b98f', 'Lames') },
    build(k, w, d, h) {
      k.box('main', w, 0.04, 0.05, 0, h - 0.04, 0);
      const n = Math.floor((h - 0.06) / 0.05);
      for (let i = 0; i < n; i++) { const b = k.box('main', w - 0.02, 0.003, 0.045, 0, h - 0.08 - i * 0.05, 0); b.rotation.x = 0.35; }
    } },
  clock: { label: 'Horloge murale', cat: 'deco', mount: 'wall', y: 1.7, dims: [0.35, 0.04, 0.35],
    parts: { main: P.metal('#1e1e1f', 'Cadre') },
    build(k, w, d, h) { k.disc('main', w / 2, d, 0, h / 2, 0); k.disc('white', w / 2 - 0.02, d, 0, h / 2, 0.003); k.box('black', 0.008, w * 0.3, 0.004, 0, h / 2, d / 2 + 0.004); } },
  radiator: { label: 'Radiateur', cat: 'deco', mount: 'wall', y: 0.15, dims: [1.0, 0.1, 0.6],
    parts: { main: P.laque('#ffffff', 'Radiateur') },
    build(k, w, d, h) { const n = Math.round(w / 0.06); for (let i = 0; i < n; i++) k.box('main', 0.045, h, d, -w / 2 + 0.03 + i * (w - 0.06) / Math.max(1, n - 1), 0, 0, 0.01); } },
  vase: { label: 'Vase', cat: 'deco', mount: 'surface', dims: [0.18, 0.18, 0.35],
    parts: { main: P.cera('#2e5d6b', 'Vase') },
    build(k, w, d, h) { const pts = [[0.0, 0], [0.45, 0], [0.5, 0.3], [0.32, 0.8], [0.28, 1]].map(([x, y]) => new THREE.Vector2(x * w, y * h)); k.add(new THREE.LatheGeometry(pts, 28), 'main'); } },
  books: { label: 'Pile de livres', cat: 'deco', mount: 'surface', dims: [0.3, 0.22, 0.12],
    parts: {},
    build(k, w, d, h) { const n = 4; for (let i = 0; i < n; i++) { const b = k.box('book' + (1 + i % 4), w * (0.85 + (i % 2) * 0.15), h / n - 0.002, d * (0.9 + (i % 3) * 0.05), (i % 2 - 0.5) * 0.02, i * h / n, 0); b.rotation.y = (i - 1.5) * 0.06; } } },

  // ---------------------------- FORMES LIBRES -------------------------------
  genericBox: { label: 'Bloc (forme libre)', cat: 'formes', dims: [1.0, 0.5, 0.5],
    parts: { main: { label: 'Bloc', mat: 'bois', color: '#d9c4a3', gloss: 0.3 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, 0.01); } },
  genericCyl: { label: 'Cylindre (forme libre)', cat: 'formes', dims: [0.5, 0.5, 0.5],
    parts: { main: { label: 'Cylindre', mat: 'bois', color: '#d9c4a3', gloss: 0.3 } },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, h, 0, 0, 0, 40, d / w); } },
  genericPanel: { label: 'Panneau / cloison', cat: 'formes', dims: [1.2, 0.05, 2.0],
    parts: { main: { label: 'Panneau', mat: 'bois', color: '#c49a6c', gloss: 0.3 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); } },
};

// Le kit a besoin d'accéder au groupe pour quelques cas particuliers.
const _makeKit = makeKit;
// opts.handles = false : sans poignées. group.userData.hasHandles dit si le meuble en a.
export function buildFurniture(type, w, d, h, getMat, opts) {
  const def = CATALOG[type];
  const group = new THREE.Group();
  const k = _makeKit(group, getMat, opts);
  k.group = group;
  def.build(k, w, d, h);
  return group;
}

// =============================================================================
//  CATALOGUE ÉTENDU — style déco actuel : courbes, bouclette, rotin & cannage,
//  pieds tulipe, bois clair, plantes, extérieur. Modèles génériques.
// =============================================================================
const TEAK = '#a9784d', CANE = '#d6b98a', BOUCLE = '#efe9df';
function vPanel(k, part, shape, depth, x, y, z, tiltX = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -depth / 2);
  const m = k.add(geo, part);
  m.position.set(x, y, z); m.rotation.x = tiltX;
  return m;
}
function ringOf(n, fn) { for (let i = 0; i < n; i++) fn(i * Math.PI * 2 / n, i); }
function canePanel(k, w, h, x, y, z) { // panneau cannage encadré (portes de buffet…)
  k.box('second', w - 0.03, h - 0.03, 0.012, x, y + 0.015, z);
  for (const s of [-1, 1]) { k.box('main', 0.02, h, 0.025, x + s * (w / 2 - 0.01), y, z); k.box('main', w, 0.02, 0.025, x, s < 0 ? y : y + h - 0.02, z); }
}
function foliage(k, part, cx, cy, cz, rad, n = 7, seed = 3) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) k.sph(part, rad * (0.45 + r() * 0.35), cx + (r() - 0.5) * rad * 1.2, cy + (r() - 0.5) * rad * 0.9, cz + (r() - 0.5) * rad * 1.2, 1, 0.8, 1);
}
function frond(k, part, len, x, y, z, yaw, tilt, width = 0.09) {
  const m = k.sph(part, 1, 0, 0, len / 2, width, 0.012, len / 2);
  m.rotation.order = 'YXZ'; m.rotation.set(-tilt, yaw, 0); m.position.set(x, y, z);
  return m;
}
function slats(k, part, w, d, y, n, t = 0.025, gapAxis = 'z') {
  for (let i = 0; i < n; i++) {
    if (gapAxis === 'z') k.box(part, w, t, d / n - 0.012, 0, y, -d / 2 + (i + 0.5) * d / n);
    else k.box(part, w / n - 0.012, t, d, -w / 2 + (i + 0.5) * w / n, y, 0);
  }
}

Object.assign(CATALOG, {
  // ------------------------------- SALON ------------------------------------
  curvedSofa: { label: 'Canapé arrondi', cat: 'salon', dims: [2.3, 1.0, 0.78],
    parts: { main: { label: 'Revêtement', mat: 'bouclette', color: BOUCLE, gloss: 0 } },
    build(k, w, d, h) {
      k.extrude('main', roundRect(w - 0.16, d - 0.1, d * 0.45, 0, 0.03), 0.28, 0.02, 0.03);
      k.extrude('main', roundRect(w - 0.36, d - 0.36, d * 0.3, 0, 0.12), 0.16, 0.28, 0.06);
      k.extrude('main', arcBand(w / 2, d * 0.92, 0.22, -0.12, Math.PI + 0.12, d * 0.45), h - 0.02, 0.02, 0.05);
    } },
  modularSofa: { label: 'Canapé modulable bas', cat: 'salon', dims: [2.6, 1.05, 0.7],
    parts: { main: { label: 'Revêtement', mat: 'velours', color: '#9fae95', gloss: 0.2 } },
    build(k, w, d, h) {
      const n = Math.max(2, Math.round(w / 0.9)), mw = w / n;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + mw * (i + 0.5);
        k.box('main', mw - 0.01, 0.4, d, x, 0, 0, 0.08);
        k.box('main', mw - 0.04, h - 0.38, 0.28, x, 0.38, -d / 2 + 0.14, 0.1);
      }
    } },
  boucleArmchair: { label: 'Fauteuil bouclette arrondi', cat: 'salon', dims: [0.8, 0.78, 0.75],
    parts: { main: { label: 'Revêtement', mat: 'bouclette', color: BOUCLE, gloss: 0 }, second: P.bois('#a9784d', 'Pieds') },
    build(k, w, d, h) {
      legs4(k, 'second', w * 0.8, d * 0.8, 0.1, 0.05, 0.02);
      k.extrude('main', ellipseShape(w / 2 - 0.02, d / 2 - 0.02), 0.32, 0.1, 0.05);
      k.extrude('main', ellipseShape(w / 2 - 0.12, d / 2 - 0.12, 0.05), 0.12, 0.38, 0.05);
      k.extrude('main', arcBand(w / 2, d / 2, 0.15, -0.35, Math.PI + 0.35), h - 0.1, 0.1, 0.05);
    } },
  rattanArmchair: { label: 'Fauteuil rotin dossier haut', cat: 'salon', dims: [0.95, 0.75, 1.25],
    parts: { main: { label: 'Rotin', mat: 'rotin', color: CANE, gloss: 0.2 }, second: P.tissu('#f3efe6', 'Coussin') },
    build(k, w, d, h) {
      k.cyl('main', w * 0.28, w * 0.35, 0.38, 0, 0, 0.05, 28);
      k.extrude('second', ellipseShape(w * 0.33, d * 0.38, 0.05), 0.1, 0.38, 0.04);
      const back = k.cyl('main', w / 2, w / 2, 0.04, 0, 0, 0, 40);
      back.rotation.x = Math.PI / 2 - 0.25; back.position.set(0, h - w / 2, -d / 2 + 0.12);
      back.scale.set(1, 1, (h - 0.35) / w);
    } },
  eggChair: { label: 'Fauteuil suspendu (œuf)', cat: 'salon', dims: [1.0, 1.0, 1.95],
    parts: { main: { label: 'Nacelle', mat: 'rotin', color: CANE, gloss: 0.2 }, second: P.metal('#1e1e1f', 'Pied'), third: P.tissu('#f3efe6', 'Coussin') },
    build(k, w, d, h) {
      k.cyl('second', w * 0.35, w * 0.38, 0.04, 0, 0, 0, 32);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.04, -d * 0.3), new THREE.Vector3(0, h + 0.15, -d * 0.45), new THREE.Vector3(0, h - 0.05, 0.05));
      k.add(new THREE.TubeGeometry(curve, 24, 0.025, 8), 'second');
      k.rod('second', 0.006, [0, h - 0.07, 0.05], [0, h - 0.4, 0.02]);
      const geo = new THREE.SphereGeometry(0.5, 28, 18, Math.PI * 0.15, Math.PI * 1.7, 0, Math.PI * 0.78);
      geo.rotateY(Math.PI / 2); geo.scale(w * 0.85, 1.15, d * 0.8); geo.translate(0, h * 0.45, 0.02);
      const shell = k.add(geo, 'main'); shell.material.side = THREE.DoubleSide;
      k.cyl('third', w * 0.3, w * 0.3, 0.08, 0, h * 0.45 - 0.42, 0.02, 24);
    } },
  beanBag: { label: 'Pouf poire', cat: 'salon', dims: [0.85, 0.85, 0.7],
    parts: { main: { label: 'Tissu', mat: 'velours', color: '#c2693f', gloss: 0.2 } },
    build(k, w, d, h) { k.sph('main', 0.5, 0, h * 0.42, 0, w, h * 0.85, d); k.sph('main', 0.5, 0, h * 0.62, -d * 0.18, w * 0.7, h * 0.6, d * 0.45); } },
  jutePouf: { label: 'Pouf en jute tressé', cat: 'salon', dims: [0.5, 0.5, 0.38],
    parts: { main: { label: 'Jute', mat: 'jute', color: '#c8ae86', gloss: 0 } },
    build(k, w, d, h) { k.lathe('main', [[0.001, 0], [w * 0.42, 0], [w / 2, h * 0.35], [w * 0.47, h * 0.85], [w * 0.38, h], [0.001, h]], 0, 0, 0, 36); } },
  floorCushion: { label: 'Coussin de sol', cat: 'salon', dims: [0.65, 0.65, 0.15],
    parts: { main: { label: 'Tissu', mat: 'tissu', color: '#d6a23a', gloss: 0 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, h * 0.45); } },
  nestingTables: { label: 'Tables gigognes', cat: 'salon', dims: [0.9, 0.6, 0.45],
    parts: { main: P.bois('#d8b98f', 'Plateaux'), second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) {
      const r1 = d / 2, r2 = d * 0.4;
      k.cyl('main', r1, r1, 0.025, -w / 2 + r1, h - 0.025, 0, 36);
      ringOf(3, a => k.rod('second', 0.01, [-w / 2 + r1 + Math.cos(a) * r1 * 0.8, 0, Math.sin(a) * r1 * 0.8], [-w / 2 + r1 + Math.cos(a) * r1 * 0.6, h - 0.025, Math.sin(a) * r1 * 0.6]));
      const x2 = w / 2 - r2, h2 = h * 0.78;
      k.cyl('main', r2, r2, 0.025, x2, h2 - 0.025, 0.04, 36);
      ringOf(3, a => k.rod('second', 0.01, [x2 + Math.cos(a + 1) * r2 * 0.8, 0, 0.04 + Math.sin(a + 1) * r2 * 0.8], [x2 + Math.cos(a + 1) * r2 * 0.6, h2 - 0.025, 0.04 + Math.sin(a + 1) * r2 * 0.6]));
    } },
  tulipSideTable: { label: "Table d'appoint pied tulipe", cat: 'salon', dims: [0.5, 0.5, 0.52],
    parts: { main: { label: 'Plateau', mat: 'marbre', color: '#ffffff', gloss: 0.6 }, second: P.laque('#ffffff', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.02, 0, h - 0.02, 0, 40); k.lathe('second', [[w * 0.32, 0], [w * 0.3, 0.02], [0.04, h * 0.3], [0.035, h * 0.6], [w * 0.18, h - 0.02], [0.001, h - 0.02]]); } },
  ladderShelf: { label: 'Étagère échelle', cat: 'salon', dims: [0.6, 0.38, 1.8],
    parts: { main: P.bois('#d8b98f', 'Bois') },
    build(k, w, d, h) {
      for (const s of [-1, 1]) k.rod('main', 0.02, [s * (w / 2 - 0.02), 0, d / 2 - 0.03], [s * (w / 2 - 0.02), h, -d / 2 + 0.03], 8);
      const n = 5;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.3) / n, y = t * h * 0.95, zf = d / 2 - 0.03 - t * (d - 0.06), depth = (1 - t) * (d - 0.06) + 0.1;
        k.box('main', w - 0.04, 0.02, depth, 0, y, zf - depth / 2 + 0.01);
      }
    } },
  caneSideboard: { label: 'Buffet cannage', cat: 'salon', dims: [1.6, 0.42, 0.78],
    parts: { main: P.bois('#c49a6c', 'Bois'), second: { label: 'Cannage', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) {
      const y0 = 0.15; legs4(k, 'main', w, d, y0, 0.06, 0.02);
      k.box('main', w, h - y0, d - 0.03, 0, y0, -0.015, 0.01);
      const n = Math.max(2, Math.round(w / 0.42)), dw = w / n;
      for (let i = 0; i < n; i++) canePanel(k, dw - 0.01, h - y0 - 0.05, -w / 2 + dw * (i + 0.5), y0 + 0.025, d / 2 - 0.01);
    } },
  caneTvUnit: { label: 'Meuble TV cannage', cat: 'salon', dims: [1.6, 0.4, 0.5],
    parts: { main: P.bois('#d8b98f', 'Bois'), second: { label: 'Cannage', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) {
      const y0 = 0.14; legs4(k, 'main', w, d, y0, 0.06, 0.02);
      k.box('main', w, h - y0, d - 0.03, 0, y0, -0.015, 0.01);
      canePanel(k, w * 0.3, h - y0 - 0.05, -w * 0.33, y0 + 0.025, d / 2 - 0.01);
      canePanel(k, w * 0.3, h - y0 - 0.05, w * 0.33, y0 + 0.025, d / 2 - 0.01);
      k.box('black', w * 0.34, h - y0 - 0.08, 0.01, 0, y0 + 0.04, d / 2 - 0.022);
    } },
  halfMoonConsole: { label: 'Console demi-lune', cat: 'rangement', dims: [0.9, 0.35, 0.78],
    parts: { main: P.bois('#c49a6c', 'Plateau'), second: P.metal('#c9a227', 'Pieds') },
    build(k, w, d, h) {
      const s = new THREE.Shape(); s.absarc(0, 0, 1, 0, Math.PI, true); s.lineTo(1, 0);
      const m = k.extrude('main', s, 0.03, h - 0.03); m.geometry.scale(w / 2, 1, d); m.geometry.translate(0, 0, -d / 2);
      for (const a of [0.35, Math.PI / 2, Math.PI - 0.35]) k.rod('second', 0.012, [Math.cos(a) * w * 0.42, 0, -d / 2 + Math.sin(a) * d * 0.8], [Math.cos(a) * w * 0.4, h - 0.03, -d / 2 + Math.sin(a) * d * 0.75]);
    } },
  decoCushions: { label: 'Coussins déco', cat: 'deco', mount: 'surface', dims: [0.9, 0.2, 0.45],
    parts: { main: { label: 'Coussin 1', mat: 'velours', color: '#d6a23a', gloss: 0.2 }, second: { label: 'Coussin 2', mat: 'bouclette', color: BOUCLE, gloss: 0 } },
    build(k, w, d, h) {
      const c1 = k.box('main', w * 0.48, h, d * 0.7, -w * 0.25, 0, 0, 0.06); c1.rotation.set(-0.25, 0.15, 0);
      const c2 = k.box('second', w * 0.44, h * 0.9, d * 0.7, w * 0.25, 0, 0, 0.06); c2.rotation.set(-0.25, -0.15, 0);
    } },
  basket: { label: 'Panier en osier', cat: 'deco', dims: [0.4, 0.4, 0.42],
    parts: { main: { label: 'Osier', mat: 'jute', color: '#c8ae86', gloss: 0 } },
    build(k, w, d, h) {
      const m = k.lathe('main', [[0.001, 0], [w * 0.4, 0], [w / 2, h], [w / 2 - 0.01, h], [w * 0.4 - 0.01, 0.015], [0.001, 0.015]], 0, 0, 0, 36);
      m.material.side = THREE.DoubleSide;
      for (const s of [-1, 1]) k.torus('main', 0.05, 0.008, s * (w / 2 - 0.01), h - 0.03, 0, 0);
    } },

  // ------------------------------- REPAS ------------------------------------
  tulipTable: { label: 'Table ronde pied tulipe', cat: 'repas', dims: [1.1, 1.1, 0.75],
    parts: { main: { label: 'Plateau', mat: 'marbre', color: '#ffffff', gloss: 0.6 }, second: P.laque('#ffffff', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 48, d / w); k.lathe('second', [[w * 0.27, 0], [w * 0.25, 0.025], [0.06, h * 0.3], [0.055, h * 0.6], [w * 0.16, h - 0.03], [0.001, h - 0.03]], 0, 0, 0, 40); } },
  compassTable: { label: 'Table ronde pieds compas', cat: 'repas', dims: [1.2, 1.2, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.bois('#d8b98f', 'Pieds') },
    build(k, w, d, h) {
      k.cyl('main', w / 2, w / 2, 0.035, 0, h - 0.035, 0, 48, d / w);
      ringOf(4, a => k.rod('second', 0.025, [Math.cos(a + 0.78) * w * 0.4, 0, Math.sin(a + 0.78) * d * 0.4], [Math.cos(a + 0.78) * w * 0.25, h - 0.035, Math.sin(a + 0.78) * d * 0.25], 10));
    } },
  oakTable: { label: 'Grande table bois massif', cat: 'repas', dims: [2.0, 0.95, 0.76],
    parts: { main: P.bois('#c49a6c', 'Plateau'), second: P.metal('#1e1e1f', 'Piétement') },
    build(k, w, d, h) {
      k.box('main', w, 0.05, d, 0, h - 0.05, 0, 0.01);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.25); k.box('second', 0.05, h - 0.05, 0.05, x, 0, 0); k.box('second', 0.05, 0.04, d - 0.15, x, 0, 0); k.box('second', 0.05, 0.04, d - 0.15, x, h - 0.09, 0); }
    } },
  caneChair: { label: 'Chaise cannage', cat: 'repas', dims: [0.46, 0.52, 0.8],
    parts: { main: P.bois('#a9784d', 'Bois'), second: { label: 'Cannage', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) {
      const sy = 0.46;
      k.box('main', w, 0.04, d - 0.04, 0, sy - 0.04, 0.02, 0.01); k.box('second', w - 0.06, 0.01, d - 0.1, 0, sy, 0.02);
      legs4(k, 'main', w, d - 0.04, sy - 0.04, 0.03, 0.017);
      for (const s of [-1, 1]) k.rod('main', 0.017, [s * (w / 2 - 0.03), sy - 0.04, -d / 2 + 0.05], [s * (w / 2 - 0.05), h, -d / 2 + 0.01]);
      const back = vPanel(k, 'second', archShape(w - 0.1, 0.32), 0.012, 0, h - 0.34, -d / 2 + 0.03, -0.08);
      k.box('main', w - 0.06, 0.03, 0.025, 0, h - 0.03, -d / 2 + 0.01);
    } },
  shellChair: { label: 'Chaise coque scandinave', cat: 'repas', dims: [0.47, 0.53, 0.82],
    parts: { main: { label: 'Coque', mat: 'plastique', color: '#f3efe6', gloss: 0.4 }, second: P.bois('#d8b98f', 'Pieds') },
    build(k, w, d, h) {
      const sy = 0.45;
      ringOf(4, a => k.rod('second', 0.015, [Math.cos(a + 0.78) * w * 0.45, 0, Math.sin(a + 0.78) * d * 0.42], [Math.cos(a + 0.78) * w * 0.25, sy - 0.03, Math.sin(a + 0.78) * d * 0.22], 8));
      k.extrude('main', roundRect(w - 0.02, d - 0.08, 0.12, 0, 0.03), 0.03, sy - 0.03, 0.012);
      k.extrude('main', arcBand(w / 2, d / 2 - 0.02, 0.025, -0.15, Math.PI + 0.15, 0.02), h - sy - 0.04, sy - 0.02, 0.01);
    } },
  velvetChair: { label: 'Chaise velours dossier arrondi', cat: 'repas', dims: [0.5, 0.55, 0.8],
    parts: { main: { label: 'Velours', mat: 'velours', color: '#2e5d6b', gloss: 0.3 }, second: P.metal('#c9a227', 'Pieds') },
    build(k, w, d, h) {
      const sy = 0.47;
      legs4(k, 'second', w - 0.04, d - 0.06, sy - 0.08, 0.04, 0.012);
      k.extrude('main', roundRect(w - 0.02, d - 0.06, 0.1, 0, 0.02), 0.09, sy - 0.09, 0.03);
      k.extrude('main', arcBand(w / 2, d / 2 - 0.01, 0.07, -0.1, Math.PI + 0.1, 0.02), h - sy + 0.05, sy - 0.04, 0.03);
    } },
  rattanBarStool: { label: 'Tabouret de bar rotin', cat: 'repas', dims: [0.45, 0.45, 0.95],
    parts: { main: { label: 'Assise', mat: 'rotin', color: CANE, gloss: 0.2 }, second: P.metal('#1e1e1f', 'Pieds') },
    build(k, w, d, h) {
      const sy = 0.66;
      ringOf(4, a => k.rod('second', 0.012, [Math.cos(a + 0.78) * w * 0.45, 0, Math.sin(a + 0.78) * d * 0.45], [Math.cos(a + 0.78) * w * 0.32, sy, Math.sin(a + 0.78) * d * 0.32]));
      k.torus('second', w * 0.36, 0.009, 0, 0.3, 0);
      k.extrude('main', ellipseShape(w / 2 - 0.02, d / 2 - 0.02), 0.05, sy, 0.015);
      k.extrude('main', arcBand(w / 2 - 0.01, d / 2 - 0.01, 0.03, 0.2, Math.PI - 0.2), h - sy - 0.04, sy + 0.04, 0.008);
    } },

  // ------------------------------ CHAMBRE -----------------------------------
  rattanHeadboard: { label: 'Tête de lit en rotin', cat: 'chambre', mount: 'wall', y: 0, dims: [1.6, 0.05, 1.3],
    parts: { main: { label: 'Rotin', mat: 'rotin', color: CANE, gloss: 0.2 }, second: P.bois(TEAK, 'Cadre') },
    build(k, w, d, h) {
      vPanel(k, 'second', archShape(w, h), d, 0, 0, 0);
      vPanel(k, 'main', archShape(w - 0.08, h - 0.08), d * 0.6, 0, 0.04, d * 0.3);
    } },
  canopyBed: { label: 'Lit à baldaquin 160', cat: 'chambre', dims: [1.7, 2.1, 2.1],
    parts: { main: P.bois(TEAK, 'Structure'), second: P.tissu('#ebe0c8', 'Linge de lit') },
    build(k, w, d, h) {
      bed(k, w, d, 1.0, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.05, h, 0.05, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025));
      for (const s of [-1, 1]) { k.box('main', w, 0.04, 0.04, 0, h - 0.04, s * (d / 2 - 0.025)); k.box('main', 0.04, 0.04, d, s * (w / 2 - 0.025), h - 0.04, 0); }
    } },
  upholsteredBed: { label: 'Lit tête de lit arrondie', cat: 'chambre', dims: [1.7, 2.15, 1.2],
    parts: { main: { label: 'Tête de lit & sommier', mat: 'bouclette', color: BOUCLE, gloss: 0 }, second: P.tissu('#c8b28e', 'Linge de lit') },
    build(k, w, d, h) {
      const fd = d - 0.12;
      k.box('main', w, 0.3, fd, 0, 0.05, 0.06, 0.06);
      legs4(k, 'black', w, fd, 0.05, 0.08, 0.02);
      vPanel(k, 'main', archShape(w, h), 0.12, 0, 0, -d / 2 + 0.06);
      const mw = w - 0.1, md = fd - 0.12;
      k.box('mattress', mw, 0.2, md, 0, 0.35, 0.1, 0.06);
      k.box('second', mw + 0.04, 0.07, md * 0.65, 0, 0.5, 0.1 + md * 0.17, 0.03);
      for (const s of [-1, 1]) k.box('white', mw / 2 - 0.08, 0.13, 0.4, s * mw / 4, 0.53, -d / 2 + 0.38, 0.05);
    } },
  bedBench: { label: 'Banc bout de lit', cat: 'chambre', dims: [1.2, 0.4, 0.46],
    parts: { main: { label: 'Assise', mat: 'bouclette', color: BOUCLE, gloss: 0 }, second: P.bois(TEAK, 'Pieds') },
    build(k, w, d, h) { legs4(k, 'second', w, d, h - 0.14, 0.05, 0.018); k.box('main', w, 0.14, d, 0, h - 0.14, 0, 0.05); } },
  vanityMirror: { label: 'Coiffeuse avec miroir', cat: 'chambre', dims: [0.9, 0.42, 1.4],
    parts: { main: P.bois('#d8b98f', 'Bois'), second: P.metal('#c9a227', 'Cadre du miroir') },
    build(k, w, d, h) {
      k.box('main', w, 0.14, d, 0, 0.62, 0, 0.01); legs4(k, 'main', w, d, 0.62, 0.04, 0.018);
      const fr = k.disc('second', Math.min(0.3, (h - 0.8) / 2), 0.02, 0, 0, 0); fr.position.set(0, 0.8 + Math.min(0.3, (h - 0.8) / 2), -d / 2 + 0.08);
      const mi = k.disc('mirror', Math.min(0.3, (h - 0.8) / 2) - 0.02, 0.022, 0, 0, 0); mi.position.copy(fr.position);
    } },

  // ------------------------------- BUREAU -----------------------------------
  trestleDesk: { label: 'Bureau tréteaux', cat: 'bureau', dims: [1.4, 0.7, 0.75],
    parts: { main: { label: 'Plateau', mat: 'laque', color: '#ffffff', gloss: 0.3 }, second: P.bois('#d8b98f', 'Tréteaux') },
    build(k, w, d, h) {
      k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.004);
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - 0.2);
        for (const sz of [-1, 1]) k.rod('second', 0.02, [x, 0, sz * (d / 2 - 0.05)], [x, h - 0.025, sz * 0.08], 8);
        k.box('second', 0.04, 0.03, d * 0.6, x, h * 0.45, 0);
      }
    } },
  rattanDeskChair: { label: 'Chaise de bureau rotin', cat: 'bureau', dims: [0.55, 0.55, 0.8],
    parts: { main: { label: 'Rotin', mat: 'rotin', color: CANE, gloss: 0.2 }, second: P.tissu('#f3efe6', 'Coussin') },
    build(k, w, d, h) {
      ringOf(4, a => k.rod('main', 0.018, [Math.cos(a + 0.78) * w * 0.44, 0, Math.sin(a + 0.78) * d * 0.44], [Math.cos(a + 0.78) * w * 0.4, 0.44, Math.sin(a + 0.78) * d * 0.4]));
      k.extrude('main', roundRect(w - 0.02, d - 0.04, 0.1), 0.04, 0.42, 0.01);
      k.extrude('second', roundRect(w - 0.1, d - 0.12, 0.08, 0, 0.03), 0.06, 0.46, 0.02);
      k.extrude('main', arcBand(w / 2, d / 2, 0.035, -0.25, Math.PI + 0.25), h - 0.46, 0.46, 0.01);
    } },

  // --------------------------- DÉCO & LUMIÈRES ------------------------------
  roundMirror: { label: 'Miroir rond', cat: 'deco', mount: 'wall', y: 1.1, dims: [0.7, 0.03, 0.7],
    parts: { main: P.metal('#c9a227', 'Cadre') },
    build(k, w, d, h) { k.disc('main', w / 2, d, 0, h / 2, 0); k.disc('mirror', w / 2 - 0.02, d + 0.004, 0, h / 2, 0.002); } },
  sunMirror: { label: 'Miroir soleil', cat: 'deco', mount: 'wall', y: 1.1, dims: [0.9, 0.04, 0.9],
    parts: { main: { label: 'Rayons', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) {
      const c = h / 2, r0 = w * 0.2;
      ringOf(24, a => k.rod('main', 0.006, [Math.cos(a) * r0, c + Math.sin(a) * r0, 0], [Math.cos(a) * w / 2, c + Math.sin(a) * h / 2, 0], 6));
      k.disc('main', r0 + 0.02, d, 0, c, 0); k.disc('mirror', r0 - 0.005, d + 0.004, 0, c, 0.002);
    } },
  archMirror: { label: 'Miroir arche sur pied', cat: 'deco', dims: [0.6, 0.35, 1.7],
    parts: { main: P.metal('#1e1e1f', 'Cadre') },
    build(k, w, d, h) {
      vPanel(k, 'main', archShape(w, h), 0.03, 0, 0, 0, -0.1);
      const m = vPanel(k, 'mirror', archShape(w - 0.05, h - 0.05), 0.033, 0, 0.025, 0.004, -0.1);
      k.rod('main', 0.012, [0, h * 0.55, -0.06], [0, 0, -d / 2 + 0.02]);
    } },
  rattanPendant: { label: 'Suspension rotin', cat: 'deco', mount: 'ceiling', dims: [0.45, 0.45, 0.9],
    parts: { main: { label: 'Abat-jour', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) { k.cyl('black', 0.004, 0.004, h, 0, 0, 0, 6); const s = k.sph('main', 0.5, 0, w * 0.4, 0, w, w * 0.8, d); s.material.side = THREE.DoubleSide; k.sph('light', 0.05, 0, w * 0.3, 0); } },
  globePendant: { label: 'Suspension globe opaline', cat: 'deco', mount: 'ceiling', dims: [0.35, 0.35, 0.8],
    parts: { main: { label: 'Globe', mat: 'ceramique', color: '#fbf8f2', gloss: 0.9 }, second: P.metal('#c9a227', 'Douille') },
    build(k, w, d, h) { k.cyl('second', 0.004, 0.004, h, 0, 0, 0, 6); k.cyl('second', 0.04, 0.03, 0.06, 0, w - 0.02, 0); const s = k.sph('main', w / 2, 0, w / 2, 0); s.material.emissive = new THREE.Color('#fff1cf'); s.material.emissiveIntensity = 0.35; } },
  wallSconce: { label: 'Applique murale', cat: 'deco', mount: 'wall', y: 1.6, dims: [0.2, 0.25, 0.3],
    parts: { main: P.metal('#c9a227', 'Métal'), second: P.tissu('#f3efe6', 'Abat-jour') },
    build(k, w, d, h) { k.disc('main', 0.05, 0.02, 0, h * 0.4, -d / 2 + 0.01); k.rod('main', 0.008, [0, h * 0.4, -d / 2 + 0.02], [0, h * 0.4, d * 0.15]); k.cyl('second', w * 0.35, w / 2, h * 0.55, 0, h * 0.3, d * 0.15, 28); k.cyl('light', w * 0.2, w * 0.3, 0.01, 0, h * 0.29, d * 0.15, 16); } },
  mushroomLamp: { label: 'Lampe champignon', cat: 'deco', mount: 'surface', dims: [0.3, 0.3, 0.35],
    parts: { main: { label: 'Lampe', mat: 'ceramique', color: '#efe9df', gloss: 0.6 } },
    build(k, w, d, h) {
      k.lathe('main', [[w * 0.3, 0], [w * 0.28, 0.02], [0.03, h * 0.15], [0.025, h * 0.55], [0.001, h * 0.55]]);
      const top = k.lathe('main', [[0.001, h], [w * 0.25, h * 0.97], [w * 0.45, h * 0.85], [w / 2, h * 0.6], [w * 0.47, h * 0.55], [0.001, h * 0.58]]);
      k.cyl('light', w * 0.35, w * 0.35, 0.005, 0, h * 0.555, 0, 24);
    } },
  tripodLamp: { label: 'Lampadaire trépied', cat: 'deco', dims: [0.55, 0.55, 1.55],
    parts: { main: P.tissu('#f3efe6', 'Abat-jour'), second: P.bois(TEAK, 'Trépied') },
    build(k, w, d, h) {
      ringOf(3, a => k.rod('second', 0.015, [Math.cos(a) * w * 0.45, 0, Math.sin(a) * d * 0.45], [0, h - 0.35, 0], 8));
      k.rod('second', 0.012, [0, h - 0.35, 0], [0, h - 0.2, 0]);
      lampShade(k, 0.2, 0.22, 0.32, h - 0.32);
    } },
  candles: { label: 'Bougies & plateau', cat: 'deco', mount: 'surface', dims: [0.3, 0.3, 0.2],
    parts: { main: P.metal('#c9a227', 'Plateau'), second: P.cera('#f3efe6', 'Bougies') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.015, 0, 0, 0, 32); [[0, 0, h], [-0.07, 0.05, h * 0.7], [0.07, 0.04, h * 0.5]].forEach(([x, z, hh]) => { k.cyl('second', 0.035, 0.035, hh - 0.02, x, 0.015, z, 20); k.sph('light', 0.008, x, hh + 0.002, z, 1, 2, 1); }); } },

  // ------------------------------- PLANTES ----------------------------------
  kentia: { label: 'Palmier (kentia)', cat: 'plantes', dims: [0.9, 0.9, 1.7],
    parts: { main: { label: 'Pot', mat: 'jute', color: '#c8ae86', gloss: 0 }, second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a45', gloss: 0.2 } },
    build(k, w, d, h) {
      const ph = 0.35;
      k.lathe('main', [[w * 0.18, 0], [w * 0.24, ph], [0.001, ph]], 0, 0, 0, 28);
      let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) {
        const top = ph + (h - ph) * (0.45 + r() * 0.35);
        k.rod('second', 0.008, [0, ph, 0], [Math.cos(i * 2.4) * 0.05, top, Math.sin(i * 2.4) * 0.05], 5);
        frond(k, 'second', w * 0.5, Math.cos(i * 2.4) * 0.05, top, Math.sin(i * 2.4) * 0.05, i * 2.4, 0.1 - r() * 0.5, 0.11);
      }
    } },
  oliveTree: { label: 'Olivier en pot', cat: 'plantes', dims: [0.7, 0.7, 1.6],
    parts: { main: P.cera('#c2693f', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#8a9a7b', gloss: 0.1 } },
    build(k, w, d, h) {
      const ph = 0.38;
      k.lathe('main', [[w * 0.22, 0], [w * 0.3, ph], [w * 0.32, ph], [0.001, ph]], 0, 0, 0, 28);
      k.rod('wood', 0.035, [0, ph, 0], [0.04, h * 0.6, 0.02], 8);
      foliage(k, 'second', 0.03, h * 0.78, 0.01, w * 0.42, 9, 11);
    } },
  monstera: { label: 'Monstera', cat: 'plantes', dims: [0.8, 0.8, 1.0],
    parts: { main: P.cera('#f3efe6', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#2f5a3a', gloss: 0.3 } },
    build(k, w, d, h) {
      const ph = 0.3;
      k.cyl('main', w * 0.2, w * 0.16, ph, 0, 0, 0, 28);
      let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, top = ph + (h - ph) * (0.4 + r() * 0.5), len = w * (0.18 + r() * 0.12);
        k.rod('second', 0.006, [0, ph, 0], [Math.cos(a) * w * 0.15, top, Math.sin(a) * w * 0.15], 5);
        const leaf = k.sph('second', 1, 0, 0, len, len * 0.85, 0.01, len);
        leaf.rotation.order = 'YXZ'; leaf.rotation.set(0.35, a, 0); leaf.position.set(Math.cos(a) * w * 0.15, top, Math.sin(a) * w * 0.15);
      }
    } },
  cactus: { label: 'Cactus', cat: 'plantes', dims: [0.35, 0.35, 0.9],
    parts: { main: P.cera('#d9c4a3', 'Pot'), second: { label: 'Cactus', mat: 'plastique', color: '#5b8a4d', gloss: 0.2 } },
    build(k, w, d, h) {
      const ph = 0.22;
      k.cyl('main', w * 0.42, w * 0.35, ph, 0, 0, 0, 24);
      k.cyl('second', 0.07, 0.08, h - ph - 0.07, 0, ph, 0, 16); k.sph('second', 0.07, 0, h - 0.07, 0);
      k.rod('second', 0.05, [0.06, ph + 0.3, 0], [0.15, ph + 0.33, 0]); k.cyl('second', 0.05, 0.05, 0.22, 0.15, ph + 0.33, 0, 14); k.sph('second', 0.05, 0.15, ph + 0.55, 0);
    } },
  plantStand: { label: 'Plante sur pied', cat: 'plantes', dims: [0.35, 0.35, 0.95],
    parts: { main: P.bois(TEAK, 'Support'), second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a45', gloss: 0.2 }, third: P.cera('#ffffff', 'Pot') },
    build(k, w, d, h) {
      const sh = h * 0.55;
      ringOf(4, a => k.rod('main', 0.012, [Math.cos(a + 0.78) * w * 0.45, 0, Math.sin(a + 0.78) * d * 0.45], [Math.cos(a + 0.78) * w * 0.3, sh, Math.sin(a + 0.78) * d * 0.3], 8));
      k.cyl('third', w * 0.3, w * 0.24, 0.2, 0, sh, 0, 24);
      foliage(k, 'second', 0, sh + 0.2 + (h - sh - 0.2) * 0.5, 0, w * 0.45, 7, 4);
    } },
  hangingPlant: { label: 'Plante suspendue', cat: 'plantes', mount: 'ceiling', dims: [0.4, 0.4, 0.9],
    parts: { main: { label: 'Suspension', mat: 'jute', color: '#e8dcc6', gloss: 0 }, second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a45', gloss: 0.2 } },
    build(k, w, d, h) {
      ringOf(3, a => k.rod('main', 0.004, [Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12], [0, h, 0], 4));
      k.sph('main', 0.13, 0, 0.3, 0, 1, 0.8, 1);
      for (let i = 0; i < 9; i++) k.sph('second', 0.06, Math.cos(i * 0.7) * 0.15, 0.32 - (i % 3) * 0.12, Math.sin(i * 0.7) * 0.15, 1, 1.6, 1);
    } },

  // --------------------------- BALCON & JARDIN ------------------------------
  gardenTable: { label: 'Table de jardin', cat: 'exterieur', dims: [1.4, 0.8, 0.74],
    parts: { main: P.bois(TEAK, 'Plateau en lattes'), second: P.metal('#3a3b3d', 'Structure') },
    build(k, w, d, h) { slats(k, 'main', w, d, h - 0.025, 6); legs4(k, 'second', w, d, h - 0.025, 0.05, 0.02, false); k.box('second', w - 0.08, 0.03, 0.03, 0, h - 0.06, d / 2 - 0.05); k.box('second', w - 0.08, 0.03, 0.03, 0, h - 0.06, -d / 2 + 0.05); } },
  gardenChair: { label: 'Chaise de jardin', cat: 'exterieur', dims: [0.55, 0.58, 0.85],
    parts: { main: P.bois(TEAK, 'Lattes'), second: P.metal('#3a3b3d', 'Structure') },
    build(k, w, d, h) {
      const sy = 0.44;
      legs4(k, 'second', w, d, sy, 0.03, 0.013, false);
      slats(k, 'main', w, d - 0.04, sy, 4);
      for (const s of [-1, 1]) { k.rod('second', 0.013, [s * (w / 2 - 0.03), sy, -d / 2 + 0.03], [s * (w / 2 - 0.03), h, -d / 2 - 0.04]); k.box('second', 0.03, 0.03, d - 0.1, s * (w / 2 - 0.02), 0.64, 0.0); }
      for (let i = 0; i < 3; i++) { const t = 0.3 + i * 0.25, b = k.box('main', w - 0.06, 0.08, 0.02, 0, 0, 0); b.position.set(0, sy + t * (h - sy), -d / 2 + 0.03 - t * 0.07); b.rotation.x = -0.18; }
    } },
  foldingChair: { label: 'Chaise pliante', cat: 'exterieur', dims: [0.45, 0.5, 0.82],
    parts: { main: { label: 'Toile', mat: 'tissu', color: '#2e5d6b', gloss: 0.1 }, second: P.metal('#2b2b2c', 'Armature') },
    build(k, w, d, h) {
      const sy = 0.45;
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02); k.rod('second', 0.01, [x, 0, d / 2 - 0.05], [x, h, -d / 2 + 0.04]); k.rod('second', 0.01, [x, 0, -d / 2 + 0.05], [x, sy, d / 2 - 0.08]); }
      k.box('main', w - 0.04, 0.02, d * 0.55, 0, sy - 0.02, 0.02);
      const b = k.box('main', w - 0.04, 0.28, 0.015, 0, 0, 0); b.position.set(0, h - 0.32, -d / 2 + 0.1); b.rotation.x = -0.22;
    } },
  lounger: { label: 'Bain de soleil', cat: 'exterieur', dims: [0.7, 1.95, 0.85],
    parts: { main: P.bois(TEAK, 'Bois'), second: P.tissu('#efe9df', 'Matelas') },
    build(k, w, d, h) {
      const ly = 0.3;
      legs4(k, 'main', w, d, ly, 0.05, 0.025, false);
      k.box('main', w, 0.05, d * 0.66, 0, ly, d / 2 - d * 0.33);
      k.box('second', w - 0.06, 0.07, d * 0.64, 0, ly + 0.05, d / 2 - d * 0.33, 0.03);
      const back = k.box('main', w, 0.05, d * 0.36, 0, 0, 0); back.geometry.translate(0, 0, -d * 0.18); back.position.set(0, ly + 0.02, -d / 2 + d * 0.34); back.rotation.x = 0.75;
      const cush = k.box('second', w - 0.06, 0.07, d * 0.34, 0, 0, 0, 0.03); cush.geometry.translate(0, 0.05, -d * 0.17); cush.position.copy(back.position); cush.rotation.x = 0.75;
    } },
  parasol: { label: 'Parasol', cat: 'exterieur', dims: [2.4, 2.4, 2.4],
    parts: { main: P.tissu('#efe9df', 'Toile'), second: P.bois(TEAK, 'Mât') },
    build(k, w, d, h) {
      k.cyl('black', 0.25, 0.27, 0.08, 0, 0, 0, 24);
      k.cyl('second', 0.02, 0.02, h, 0, 0, 0, 10);
      const c = k.cyl('main', 0.02, w / 2, 0.45, 0, h - 0.5, 0, 8); c.material.side = THREE.DoubleSide;
      const g = c.geometry; g.scale(1, 1, d / w);
    } },
  outdoorSofa: { label: 'Canapé de jardin', cat: 'exterieur', dims: [1.9, 0.85, 0.75],
    parts: { main: P.tissu('#cfcfcc', 'Coussins'), second: P.bois(TEAK, 'Structure') },
    build(k, w, d, h) {
      const ay = 0.62;
      legs4(k, 'second', w, d, 0.15, 0.04, 0.03, false);
      slats(k, 'second', w, d, 0.15, 5, 0.03);
      for (const s of [-1, 1]) { k.box('second', 0.06, ay - 0.15, d, s * (w / 2 - 0.03), 0.15, 0); for (let i = 0; i < 3; i++) k.box('second', 0.06, 0.03, 0.03, s * (w / 2 - 0.03), ay, 0); }
      k.box('second', w, h - 0.15, 0.05, 0, 0.15, -d / 2 + 0.025);
      const n = 2, cw = (w - 0.12) / n;
      for (let i = 0; i < n; i++) { const x = -w / 2 + 0.06 + cw * (i + 0.5); k.box('main', cw - 0.01, 0.14, d - 0.1, x, 0.18, 0.04, 0.04); k.box('main', cw - 0.03, 0.4, 0.14, x, 0.32, -d / 2 + 0.12, 0.05); }
    } },
  bistroTable: { label: 'Table bistrot', cat: 'exterieur', dims: [0.6, 0.6, 0.72],
    parts: { main: P.metal('#2e5d6b', 'Métal') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.02, 0, h - 0.02, 0, 40); ringOf(3, a => k.rod('main', 0.01, [Math.cos(a) * w * 0.35, 0, Math.sin(a) * d * 0.35], [Math.cos(a) * 0.04, h - 0.02, Math.sin(a) * 0.04])); } },
  planterBox: { label: 'Jardinière', cat: 'exterieur', dims: [1.0, 0.35, 0.6],
    parts: { main: P.bois(TEAK, 'Bac'), second: { label: 'Plantes', mat: 'plastique', color: '#5b8a4d', gloss: 0.2 } },
    build(k, w, d, h) { const bh = h * 0.55; k.box('main', w, bh, d, 0, 0, 0, 0.01); k.box('soil', w - 0.04, 0.01, d - 0.04, 0, bh - 0.02, 0); const n = Math.max(2, Math.round(w / 0.25)); for (let i = 0; i < n; i++) foliage(k, 'second', -w / 2 + (i + 0.5) * w / n, bh + (h - bh) * 0.45, 0, Math.min(d, w / n) * 0.55, 4, 7 + i); } },
  lantern: { label: 'Lanterne', cat: 'exterieur', dims: [0.25, 0.25, 0.5],
    parts: { main: P.metal('#1e1e1f', 'Métal') },
    build(k, w, d, h) {
      k.box('main', w, 0.03, d, 0, 0, 0); k.box('main', w, 0.03, d, 0, h - 0.08, 0);
      k.cyl('main', 0.02, w * 0.5, 0.06, 0, h - 0.06, 0, 4).rotation.y = Math.PI / 4; k.torus('main', 0.03, 0.005, 0, h, 0, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.015, h - 0.08, 0.015, sx * (w / 2 - 0.008), 0.03, sz * (d / 2 - 0.008));
      k.box('glass', w - 0.02, h - 0.11, d - 0.02, 0, 0.03, 0);
      k.cyl('white', 0.04, 0.04, 0.12, 0, 0.03, 0, 16); k.sph('light', 0.012, 0, 0.17, 0, 1, 2, 1);
    } },
  outdoorRug: { label: 'Tapis extérieur', cat: 'exterieur', dims: [1.6, 2.3, 0.01],
    parts: { main: { label: 'Tapis', mat: 'jute', color: '#d9c4a3', gloss: 0 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0.001, 0, 0.004); } },
});
FIXED.wood = { mat: 'bois', color: '#7a6450', gloss: 0.1 };

// =============================================================================
//  GABARITS — compléments pour couvrir les tailles courantes du commerce
//  (petits, standards, grands). Ici, pieds et poignées ont chacun leur couleur.
// =============================================================================
const PIEDS = (color = '#1e1e1f') => P.metal(color, 'Pieds');
const POIGNEES = (color = '#1e1e1f') => P.metal(color, 'Poignées');
const PLAN_TRAVAIL = () => P.bois('#c49a6c', 'Plan de travail');

// Caisson à colonnes. cols = [{ s: largeur relative, f: [[façade, hauteur relative], …] }],
// façades de haut en bas : 'drawer', 'door', 'doorL' (poignée à gauche), 'doors' (2 battants), 'glass', 'open' (niche).
// base : 'legs' (pieds), 'plinth' (socle) ou '' (posé / suspendu).
function unit(k, w, d, h, { y0 = 0.08, base = 'plinth', cols, legs = 'second', knob = 'third' }) {
  const t = 0.02, fz = d / 2 - 0.01, cd = d - 0.02;
  if (base === 'legs') legs4(k, legs, w, d, y0, 0.05, 0.018);
  else if (base === 'plinth') k.box('black', w - 0.04, y0, d - 0.06, 0, 0, -0.02);
  else y0 = 0;
  const bh = h - y0;
  k.box('main', w, bh, 0.01, 0, y0, -d / 2 + 0.005);
  for (const y of [y0, h - t]) k.box('main', w, t, cd, 0, y, -0.01);
  const total = cols.reduce((a, c) => a + (c.s || 1), 0);
  let x0 = -w / 2;
  k.box('main', t, bh, cd, -w / 2 + t / 2, y0, -0.01);
  cols.forEach((c, ci) => {
    const cw = w * (c.s || 1) / total, x = x0 + cw / 2;
    x0 += cw;
    k.box('main', t, bh, cd, ci === cols.length - 1 ? w / 2 - t / 2 : x0, y0, -0.01);
    const sum = c.f.reduce((a, f) => a + (f[1] || 1), 0);
    let top = h;
    c.f.forEach(([kind, share = 1], i) => {
      const ch = bh * share / sum, y = top - ch;
      top = y;
      if (i < c.f.length - 1) k.box('main', cw - t, t, cd - 0.01, x, y - t / 2, -0.01);
      if (kind === 'open') return;
      if (kind === 'drawer') {
        k.box('main', cw - 0.008, ch - 0.008, 0.02, x, y + 0.004, fz, 0.004);
        k.handle(knob, Math.min(0.2, cw * 0.35), 0.015, 0.02, x, y + ch * 0.62, fz + 0.02);
        return;
      }
      const n = kind === 'doors' ? 2 : 1, dw = cw / n;
      for (let j = 0; j < n; j++) {
        const dx = x - cw / 2 + dw * (j + 0.5);
        if (kind === 'glass') {
          for (const s of [-1, 1]) {
            k.box('main', 0.04, ch - 0.008, 0.02, dx + s * (dw / 2 - 0.024), y + 0.004, fz);
            k.box('main', dw - 0.008, 0.04, 0.02, dx, s < 0 ? y + 0.004 : y + ch - 0.044, fz);
          }
          k.box('glass', dw - 0.08, ch - 0.08, 0.005, dx, y + 0.04, fz);
          const ns = Math.max(1, Math.round(ch / 0.35));
          for (let q = 1; q < ns; q++) k.box('main', dw - t, 0.015, cd - 0.03, dx, y + q * ch / ns, -0.015);
        } else k.box('main', dw - 0.008, ch - 0.008, 0.02, dx, y + 0.004, fz, 0.004);
        const left = n === 2 ? j === 1 : kind === 'doorL'; // côté de la poignée
        const hl = Math.min(0.18, ch * 0.3);
        const hy = THREE.MathUtils.clamp(1, y + 0.06, Math.max(y + 0.06, y + ch - 0.06 - hl)); // à portée de main
        k.handle(knob, 0.015, hl, 0.02, dx + (left ? -1 : 1) * (dw / 2 - 0.04), hy, fz + 0.02);
      }
    });
  });
}
const rep = (n, f) => Array.from({ length: Math.max(1, n) }, () => ({ f }));

function kitchenUnit(k, w, d, h, cols) { // meuble bas avec plan de travail
  unit(k, w, d - 0.02, h - 0.04, { y0: 0.1, cols });
  k.box('second', w, 0.04, d, 0, h - 0.04, 0);
}
function shelves(k, w, d, h, nx, ny, { t = 0.022, back = false } = {}) { // étagère ouverte
  for (let i = 0; i <= nx; i++) k.box('main', t, h, d, -w / 2 + t / 2 + i * (w - t) / nx, 0, 0);
  for (let j = 0; j <= ny; j++) k.box('main', w - 0.002, t, d - 0.002, 0, j * (h - t) / ny, 0);
  if (back) k.box('main', w, h, 0.008, 0, 0, -d / 2 + 0.004);
}
function bookRow(k, x0, x1, y, gap, d, seed = 7) {
  let s = seed, x = x0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  while (x < x1 - 0.05) { const bw = 0.025 + r() * 0.03; k.box('book' + (1 + Math.floor(r() * 4)), bw, gap * (0.55 + r() * 0.3), d * 0.7, x + bw / 2, y, 0); x += bw + 0.003; }
}
function bedding(k, w, d, y, x = 0, z = 0, pillows = 1) { // matelas + couette + oreillers, tête vers -z
  k.box('mattress', w, 0.16, d, x, y, z, 0.05);
  k.box('second', w + 0.02, 0.06, d * 0.66, x, y + 0.12, z + d * 0.17, 0.025);
  const pw = w / pillows;
  for (let i = 0; i < pillows; i++) k.box('white', pw - 0.08, 0.1, 0.36, x - w / 2 + pw * (i + 0.5), y + 0.14, z - d / 2 + 0.24, 0.04);
}
function screenOn(k, w, d, h, wall) { // téléviseur ou écran, sur pied ou au mur
  if (wall) { k.box('main', w, h, d, 0, 0, 0, 0.005); k.box('screen', w - 0.02, h - 0.02, 0.004, 0, 0.01, d / 2); return; }
  k.box('main', w * 0.3, 0.015, d, 0, 0, 0); k.box('main', 0.06, 0.1, 0.04, 0, 0.01, -0.02);
  k.box('main', w, h - 0.07, 0.035, 0, 0.07, -0.01, 0.005); k.box('screen', w - 0.02, h - 0.09, 0.004, 0, 0.08, 0.009);
}
function hob(k, w, d, y) { // plaque de cuisson à 4 foyers
  k.box('screen', w, 0.008, d, 0, y, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.torus('chrome', Math.min(w, d) * 0.15, 0.002, sx * w * 0.24, y + 0.009, sz * d * 0.23);
}
function oven(k, w, h, y, z) { // façade de four
  k.box('black', w, h, 0.02, 0, y, z);
  k.box('screen', w * 0.8, h * 0.55, 0.005, 0, y + h * 0.12, z + 0.011);
  k.handle('chrome', w * 0.8, 0.018, 0.03, 0, y + h * 0.76, z + 0.025);
}
function flatHood(k, part, w, d, h) { // hotte plate : bandeau incliné devant, filtres dessous, pas de conduit
  const s = new THREE.Shape([[-d / 2, 0.01], [d / 2, 0.01], [d / 2, h * 0.4], [d * 0.22, h], [-d / 2, h]].map(([z, y]) => new THREE.Vector2(-z, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.rotateY(Math.PI / 2); geo.translate(-w / 2, 0, 0);
  k.add(geo, part);
  for (const x of [-1, 1]) { // deux filtres métalliques
    k.box('chrome', w * 0.44, 0.01, d * 0.7, x * w * 0.235, 0.002, -d * 0.08);
    for (let i = 0; i < 9; i++) k.box('black', w * 0.42, 0.003, 0.006, x * w * 0.235, 0, -d * 0.4 + i * d * 0.08);
  }
  k.box('light', w * 0.3, 0.004, 0.03, 0, 0.007, d * 0.36);
  k.box('black', w * 0.22, 0.01, 0.003, 0, h * 0.16, d / 2 + 0.001); // commandes
}
function hoodCase(k, w, d, h, y, z) { // meuble haut court, porte relevable, poignée horizontale en bas
  k.box('main', w, h, d - 0.02, 0, y, z - 0.01);
  k.box('main', w - 0.008, h - 0.006, 0.02, 0, y + 0.003, z + d / 2 - 0.01, 0.004);
  k.handle('third', w * 0.4, 0.015, 0.02, 0, y + 0.05, z + d / 2 + 0.01);
}
const TISSU = (color, label = 'Revêtement') => P.tissu(color, label);

Object.assign(CATALOG, {
  // ------------------------------- SALON ------------------------------------
  loveseat: { label: 'Petit canapé 2 places', cat: 'salon', dims: [1.35, 0.8, 0.8],
    parts: { main: TISSU('#d9c4a3'), second: P.bois('#6b4a33', 'Pieds') }, build: (k, w, d, h) => sofa(k, w, d, h, { cushions: 2 }) },
  sofa4: { label: 'Grand canapé 4 places', cat: 'salon', dims: [2.75, 1.0, 0.85],
    parts: { main: TISSU('#efe9df'), second: P.bois('#6b4a33', 'Pieds') }, build: (k, w, d, h) => sofa(k, w, d, h, { cushions: 4 }) },
  sofaLLeft: { label: "Canapé d'angle (à gauche)", cat: 'salon', dims: [2.6, 1.65, 0.85],
    parts: { main: TISSU('#8e8e8c'), second: PIEDS() }, build: (k, w, d, h) => sofa(k, w, d, h, { chaise: 1, side: -1 }) },
  sofaU: { label: 'Canapé panoramique en U', cat: 'salon', dims: [3.4, 1.7, 0.85],
    parts: { main: TISSU('#c8b28e'), second: PIEDS() },
    build(k, w, d, h) {
      const bd = Math.min(0.95, d), aw = 0.2, sd = Math.min(0.95, w * 0.3);
      legs4(k, 'second', w, d, 0.1, 0.07, 0.022);
      k.box('main', w, 0.2, bd, 0, 0.1, -d / 2 + bd / 2, 0.03);
      k.box('main', w, h - 0.1, 0.2, 0, 0.1, -d / 2 + 0.1, 0.05);
      const inner = w - 2 * aw, n = Math.max(2, Math.round(inner / 0.8)), cw = inner / n;
      for (let i = 0; i < n; i++) {
        const x = -inner / 2 + cw * (i + 0.5);
        k.box('main', cw - 0.012, 0.14, bd - 0.22, x, 0.3, -d / 2 + bd / 2 + 0.1, 0.05);
        k.box('main', cw - 0.03, h - 0.5, 0.16, x, 0.44, -d / 2 + 0.25, 0.06);
      }
      for (const s of [-1, 1]) {
        k.box('main', aw, 0.52, d, s * (w / 2 - aw / 2), 0.1, 0, 0.05);
        const l = Math.max(0.05, d - bd);
        k.box('main', sd - aw, 0.2, l, s * (w / 2 - (sd + aw) / 2), 0.1, d / 2 - l / 2, 0.03);
        k.box('main', sd - aw - 0.012, 0.14, l + 0.02, s * (w / 2 - (sd + aw) / 2), 0.3, d / 2 - l / 2 - 0.01, 0.05);
      }
    } },
  daybedChaise: { label: 'Méridienne', cat: 'salon', dims: [1.6, 0.75, 0.8],
    parts: { main: { label: 'Revêtement', mat: 'velours', color: '#2e5d6b', gloss: 0.2 }, second: P.bois('#6b4a33', 'Pieds') },
    build(k, w, d, h) {
      legs4(k, 'second', w, d, 0.16, 0.08, 0.02);
      k.box('main', w, 0.26, d, 0, 0.16, 0, 0.06);
      k.box('main', 0.18, h - 0.3, d, -w / 2 + 0.09, 0.3, 0, 0.08);
      k.box('main', w * 0.6, h - 0.42, 0.14, -w * 0.2, 0.38, -d / 2 + 0.07, 0.06);
    } },
  sofaBed: { label: 'Canapé convertible (ouvert)', cat: 'salon', dims: [1.9, 2.2, 0.85],
    parts: { main: TISSU('#8e8e8c'), second: P.tissu('#ffffff', 'Couette'), third: PIEDS() },
    build(k, w, d, h) {
      const bd = 0.9, aw = 0.18, mw = w - 2 * aw - 0.04;
      legs4(k, 'third', w, bd, 0.1, 0.07, 0.022); // pieds du canapé, ramenés sous le dossier
      k.group.children.slice(-4).forEach(m => m.position.z = -d / 2 + bd / 2);
      k.box('main', w, 0.18, bd, 0, 0.1, -d / 2 + bd / 2, 0.03);
      k.box('main', w, h - 0.1, 0.22, 0, 0.1, -d / 2 + 0.11, 0.06);
      for (const s of [-1, 1]) { k.box('main', aw, 0.5, bd, s * (w / 2 - aw / 2), 0.1, -d / 2 + bd / 2, 0.05); k.cyl('third', 0.018, 0.018, 0.28, s * (mw / 2 - 0.06), 0, d / 2 - 0.08, 10); }
      bedding(k, mw, d - 0.24, 0.28, 0, 0.12, 2);
    } },
  wingChair: { label: 'Fauteuil à oreilles', cat: 'salon', dims: [0.76, 0.85, 1.05],
    parts: { main: { label: 'Revêtement', mat: 'velours', color: '#5d6b4a', gloss: 0.2 }, second: P.bois('#6b4a33', 'Pieds') },
    build(k, w, d, h) {
      legs4(k, 'second', w, d, 0.17, 0.07, 0.02);
      k.box('main', w, 0.18, d, 0, 0.17, 0, 0.04); k.box('main', w - 0.26, 0.13, d - 0.18, 0, 0.34, 0.08, 0.05);
      k.box('main', w - 0.06, h - 0.3, 0.16, 0, 0.3, -d / 2 + 0.08, 0.06);
      for (const s of [-1, 1]) { k.box('main', 0.13, 0.3, d - 0.04, s * (w / 2 - 0.065), 0.32, 0, 0.05); k.box('main', 0.08, h - 0.66, 0.26, s * (w / 2 - 0.04), 0.6, -d / 2 + 0.17, 0.035); }
    } },
  reclinerChair: { label: 'Fauteuil relax (ouvert)', cat: 'salon', dims: [0.85, 1.6, 1.0],
    parts: { main: { label: 'Revêtement', mat: 'cuir', color: '#6b4a33', gloss: 0.3 }, second: PIEDS() },
    build(k, w, d, h) {
      const bz = -d / 2 + 0.55;
      k.box('second', w - 0.16, 0.08, 0.6, 0, 0, bz);
      k.box('main', w - 0.3, 0.32, 0.7, 0, 0.12, bz + 0.05, 0.06);
      for (const s of [-1, 1]) k.box('main', 0.16, 0.5, 0.8, s * (w / 2 - 0.08), 0.08, bz, 0.06);
      const bl = Math.max(0.3, (h - 0.42) / Math.cos(0.45)), b = k.box('main', w - 0.3, bl, 0.18, 0, 0, 0, 0.07);
      b.rotation.x = -0.45; b.position.set(0, 0.36, bz - 0.17);
      const l = Math.max(0.2, d / 2 - bz - 0.42);
      k.box('main', w - 0.32, 0.12, l, 0, 0.32, d / 2 - l / 2, 0.05); k.box('second', 0.05, 0.05, l * 0.7 + 0.2, 0, 0.27, d / 2 - l / 2 - 0.15);
    } },
  rockingChair: { label: 'Fauteuil à bascule', cat: 'salon', dims: [0.65, 0.85, 0.95],
    parts: { main: P.tissu('#efe9df', 'Coussins'), second: P.bois('#a9784d', 'Structure') },
    build(k, w, d, h) {
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - 0.025);
        const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.12, -d / 2 + 0.02), new THREE.Vector3(x, -0.08, 0), new THREE.Vector3(x, 0.12, d / 2 - 0.02));
        k.add(new THREE.TubeGeometry(c, 20, 0.018, 8), 'second');
        for (const z of [-0.24, 0.24]) k.rod('second', 0.016, [x, 0.04, z * d], [x, 0.6, z * d * 0.95]);
        k.box('second', 0.05, 0.03, d * 0.6, x, 0.59, 0, 0.01);
      }
      k.box('second', w - 0.05, 0.03, d * 0.55, 0, 0.36, 0.02); k.box('main', w - 0.1, 0.09, d * 0.55, 0, 0.39, 0.03, 0.035);
      const b = k.box('main', w - 0.1, h - 0.42, 0.09, 0, 0, 0, 0.035); b.rotation.x = -0.25; b.position.set(0, 0.42, -d * 0.22);
    } },
  footstool: { label: 'Repose-pieds rectangulaire', cat: 'salon', dims: [0.8, 0.5, 0.42],
    parts: { main: TISSU('#cfcfcc'), second: P.bois('#6b4a33', 'Pieds') },
    build(k, w, d, h) { legs4(k, 'second', w, d, 0.12, 0.06, 0.02); k.box('main', w, h - 0.12, d, 0, 0.12, 0, 0.05); } },
  coffeeSquare: { label: 'Table basse carrée à tiroirs', cat: 'salon', dims: [0.9, 0.9, 0.38],
    parts: { main: P.bois('#c49a6c', 'Caisson'), second: PIEDS(), third: POIGNEES() },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', cols: rep(2, [['open', 1], ['drawer', 1.2]]) }) },
  coffeeOval: { label: 'Table basse ovale', cat: 'salon', dims: [1.2, 0.6, 0.38],
    parts: { main: P.bois('#c49a6c', 'Plateau'), second: P.bois('#c49a6c', 'Pieds') },
    build(k, w, d, h) { k.extrude('main', ellipseShape(w / 2, d / 2), 0.035, h - 0.035); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod('second', 0.018, [sx * w * 0.34, 0, sz * d * 0.32], [sx * w * 0.27, h - 0.03, sz * d * 0.25]); } },
  liftCoffee: { label: 'Table basse en verre', cat: 'salon', dims: [1.2, 0.7, 0.42],
    parts: { main: { label: 'Plateau', mat: 'verre', color: '#cfe3ea', gloss: 1 }, second: PIEDS('#c9a227') },
    build(k, w, d, h) { k.box('main', w, 0.012, d, 0, h - 0.012, 0); legs4(k, 'second', w, d, h - 0.012, 0.02, 0.012, false); for (const s of [-1, 1]) { k.box('second', w - 0.03, 0.024, 0.024, 0, h - 0.036, s * (d / 2 - 0.02)); k.box('second', 0.024, 0.024, d - 0.03, s * (w / 2 - 0.02), h - 0.036, 0); } } },
  tvUnitSmall: { label: 'Petit meuble TV', cat: 'salon', dims: [1.2, 0.4, 0.5],
    parts: { main: P.bois('#d8b98f', 'Caisson'), second: PIEDS(), third: POIGNEES() },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.14, base: 'legs', cols: [{ f: [['door']] }, { s: 1.2, f: [['open'], ['open']] }, { f: [['doorL']] }] }) },
  tvUnitLong: { label: 'Grand meuble TV à tiroirs', cat: 'salon', dims: [2.4, 0.42, 0.4],
    parts: { main: P.laque('#f3efe6', 'Caisson'), third: POIGNEES() },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: rep(Math.round(w / 0.6), [['open', 0.7], ['drawer', 1]]) }) },
  tvUnitWall: { label: 'Meuble TV suspendu', cat: 'salon', mount: 'wall', y: 0.3, dims: [1.6, 0.38, 0.32],
    parts: { main: P.bois('#c49a6c', 'Caisson'), third: POIGNEES() },
    build: (k, w, d, h) => unit(k, w, d, h, { base: '', cols: rep(Math.round(w / 0.55), [['drawer']]) }) },
  tvWallUnit: { label: 'Mur TV avec rangements', cat: 'salon', dims: [2.7, 0.42, 2.0],
    parts: { main: P.laque('#ffffff', 'Caissons'), second: P.bois('#c49a6c', 'Fond'), third: POIGNEES() },
    build(k, w, d, h) {
      const cw = Math.min(0.5, w * 0.2), iw = w - 2 * cw;
      for (const s of [-1, 1]) {
        const n0 = k.group.children.length;
        unit(k, cw, d, h, { y0: 0.06, cols: [{ f: [[s < 0 ? 'door' : 'doorL', 1.2], ['open', 0.8], ['open', 0.8], [s < 0 ? 'door' : 'doorL', 1]] }] });
        k.group.children.slice(n0).forEach(m => { m.position.x += s * (w / 2 - cw / 2); });
      }
      unit(k, iw, d, 0.45, { y0: 0.06, cols: rep(Math.round(iw / 0.6), [['drawer']]) });
      k.box('second', iw, h - 0.45, 0.02, 0, 0.45, -d / 2 + 0.01);
      k.box('main', iw, 0.3, d * 0.75, 0, h - 0.3, -d * 0.125);
    } },
  tv43: { label: 'Télévision 43 pouces', cat: 'salon', mount: 'surface', dims: [0.96, 0.2, 0.62],
    parts: { main: { label: 'Cadre', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 } }, build: (k, w, d, h) => screenOn(k, w, d, h) },
  tv75: { label: 'Télévision 75 pouces', cat: 'salon', mount: 'surface', dims: [1.67, 0.32, 1.03],
    parts: { main: { label: 'Cadre', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 } }, build: (k, w, d, h) => screenOn(k, w, d, h) },
  tvWall: { label: 'Télévision murale 65 pouces', cat: 'salon', mount: 'wall', y: 0.95, dims: [1.45, 0.05, 0.83],
    parts: { main: { label: 'Cadre', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 } }, build: (k, w, d, h) => screenOn(k, w, d, h, true) },
  shelfNarrow: { label: 'Bibliothèque étroite', cat: 'salon', dims: [0.4, 0.28, 2.0],
    parts: { main: P.bois('#d8b98f', 'Structure') },
    build(k, w, d, h) { const n = Math.max(2, Math.round(h / 0.34)), g = h / n; shelves(k, w, d, h, 1, n, { back: true }); for (let i = 1; i < n - 1; i += 2) bookRow(k, -w / 2 + 0.03, w / 2 - 0.1, i * (h - 0.022) / n + 0.022, g, d, 5 + i); } },
  shelfLow: { label: 'Bibliothèque basse', cat: 'salon', dims: [1.2, 0.3, 0.85],
    parts: { main: P.bois('#f3efe6', 'Structure') },
    build(k, w, d, h) { const nx = Math.max(1, Math.round(w / 0.6)); shelves(k, w, d, h, nx, 2, { back: true }); for (let i = 0; i < nx; i++) bookRow(k, -w / 2 + 0.04 + i * w / nx, -w / 2 + (i + 0.75) * w / nx, 0.022 + (i % 2) * (h - 0.022) / 2, h / 2, d, 9 + i); } },
  shelfWide: { label: 'Grande bibliothèque', cat: 'salon', dims: [2.0, 0.35, 2.2],
    parts: { main: P.bois('#c49a6c', 'Structure'), third: POIGNEES() },
    build(k, w, d, h) {
      const nx = Math.max(2, Math.round(w / 0.5)), low = Math.min(0.6, h * 0.3);
      unit(k, w, d, low, { y0: 0.06, cols: rep(nx, [['door']]) });
      const n0 = k.group.children.length, uh = h - low, ny = Math.max(1, Math.round(uh / 0.35));
      shelves(k, w, d - 0.06, uh, nx, ny, { back: true });
      for (let i = 0; i < nx; i++) for (let j = i % 2; j < ny; j += 2) bookRow(k, -w / 2 + 0.03 + i * w / nx, -w / 2 + (i + 0.8) * w / nx, 0.022 + j * (uh - 0.022) / ny, uh / ny, d - 0.08, 3 + i * 5 + j);
      k.group.children.slice(n0).forEach(m => { m.position.y += low; m.position.z -= 0.03; });
    } },
  cubeShelfTall: { label: 'Étagère à cases haute', cat: 'salon', dims: [0.77, 0.39, 1.47],
    parts: { main: P.bois('#f3efe6', 'Structure'), second: P.tissu('#9c8b7a', 'Paniers') }, build: (k, w, d, h) => CATALOG.cubeShelf.build(k, w, d, h) },
  cubeShelfBig: { label: 'Étagère 16 cases (séparation)', cat: 'salon', dims: [1.47, 0.39, 1.47],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: P.tissu('#9c8b7a', 'Paniers') }, build: (k, w, d, h) => CATALOG.cubeShelf.build(k, w, d, h) },
  displayCabinet: { label: 'Vitrine', cat: 'salon', dims: [0.8, 0.4, 1.8],
    parts: { main: P.bois('#6b4a33', 'Caisson'), second: PIEDS('#c9a227'), third: POIGNEES('#c9a227') },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.14, base: 'legs', cols: rep(Math.round(w / 0.4), [['glass', 3], ['drawer', 0.8]]) }) },
  woodStove: { label: 'Poêle à bois', cat: 'salon', dims: [0.5, 0.45, 2.4],
    parts: { main: P.metal('#1e1e1f', 'Poêle') },
    build(k, w, d, h) { const b = Math.min(1.05, h * 0.6); legs4(k, 'main', w, d, 0.12, 0.05, 0.015); k.box('main', w, b - 0.12, d - 0.02, 0, 0.12, -0.01, 0.02); k.box('screen', w - 0.12, b * 0.42, 0.01, 0, b * 0.42, d / 2 - 0.02); k.box('light', w * 0.5, 0.06, 0.004, 0, b * 0.45, d / 2 - 0.014); k.cyl('main', 0.075, 0.075, h - b, 0, b, -d * 0.1, 20); } },
  piano: { label: 'Piano droit', cat: 'salon', dims: [1.5, 0.6, 1.2],
    parts: { main: P.laque('#1b1b1c', 'Piano') },
    build(k, w, d, h) {
      k.box('main', w, h, d * 0.55, 0, 0, -d * 0.225, 0.01); k.box('main', w, 0.1, d * 0.5, 0, 0.6, d * 0.2);
      for (const s of [-1, 1]) k.box('main', 0.06, 0.6, 0.06, s * (w / 2 - 0.03), 0, d / 2 - 0.05);
      k.box('white', w - 0.14, 0.015, 0.14, 0, 0.7, d / 2 - 0.09); const n = Math.round(w / 0.035); for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) k.box('black', 0.012, 0.012, 0.08, -w / 2 + 0.09 + i * (w - 0.18) / n, 0.715, d / 2 - 0.12);
    } },
  rugLarge: { label: 'Grand tapis', cat: 'salon', dims: [3.0, 2.0, 0.012],
    parts: { main: { label: 'Tapis', mat: 'tissu', color: '#d7d3cc', gloss: 0 } }, build(k, w, d, h) { k.box('main', w, h, d, 0, 0.001, 0, 0.004); } },
  rugRunner: { label: 'Tapis de couloir', cat: 'salon', dims: [0.8, 2.5, 0.012],
    parts: { main: { label: 'Tapis', mat: 'tissu', color: '#b8807d', gloss: 0 } }, build(k, w, d, h) { k.box('main', w, h, d, 0, 0.001, 0, 0.004); } },

  // ------------------------------- REPAS ------------------------------------
  tableSquare: { label: 'Petite table carrée', cat: 'repas', dims: [0.8, 0.8, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.bois('#d8b98f', 'Pieds') }, build: (k, w, d, h) => CATALOG.diningTable.build(k, w, d, h) },
  table4: { label: 'Table 4 personnes', cat: 'repas', dims: [1.2, 0.75, 0.75],
    parts: { main: P.bois('#c49a6c', 'Plateau'), second: PIEDS() }, build: (k, w, d, h) => CATALOG.diningTable.build(k, w, d, h) },
  table10: { label: 'Table 10 personnes', cat: 'repas', dims: [2.6, 1.0, 0.75],
    parts: { main: P.bois('#a9784d', 'Plateau'), second: PIEDS() }, build: (k, w, d, h) => CATALOG.oakTable.build(k, w, d, h) },
  tableExtend: { label: 'Table extensible (ouverte)', cat: 'repas', dims: [2.2, 0.9, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.laque('#ffffff', 'Pieds') },
    build(k, w, d, h) { const e = w * 0.2; k.box('main', w - 2 * e - 0.006, 0.03, d, 0, h - 0.03, 0); for (const s of [-1, 1]) k.box('main', e, 0.03, d, s * (w / 2 - e / 2), h - 0.03, 0); k.box('second', w - 2 * e, 0.08, d - 0.1, 0, h - 0.11, 0); legs4(k, 'second', w - 2 * e, d, h - 0.03, 0.05, 0.03, false); } },
  tableOval: { label: 'Table ovale', cat: 'repas', dims: [2.0, 1.0, 0.75],
    parts: { main: { label: 'Plateau', mat: 'marbre', color: '#ffffff', gloss: 0.6 }, second: P.bois('#a9784d', 'Pieds') },
    build(k, w, d, h) { k.extrude('main', ellipseShape(w / 2, d / 2), 0.035, h - 0.035); for (const s of [-1, 1]) k.cyl('second', 0.13, 0.15, h - 0.035, s * w * 0.22, 0, 0, 28); } },
  tableWall: { label: 'Table murale rabattable', cat: 'repas', mount: 'wall', y: 0, dims: [0.8, 0.5, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.metal('#1e1e1f', 'Équerres') },
    build(k, w, d, h) { k.box('main', w, 0.025, d, 0, h - 0.025, 0); k.box('main', w, 0.12, 0.02, 0, h - 0.145, -d / 2 + 0.01); for (const s of [-1, 1]) k.rod('second', 0.01, [s * w * 0.35, h - 0.3, -d / 2 + 0.01], [s * w * 0.35, h - 0.03, d * 0.2]); } },
  highTable: { label: 'Mange-debout', cat: 'repas', dims: [0.65, 0.65, 1.08],
    parts: { main: P.bois('#a9784d', 'Plateau'), second: P.metal('#1e1e1f', 'Pied') },
    build(k, w, d, h) { k.cyl('main', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 40, d / w); k.cyl('second', 0.03, 0.03, h - 0.03, 0, 0, 0, 14); k.cyl('second', w * 0.35, w * 0.36, 0.02, 0, 0, 0, 32, d / w); } },
  armChairDining: { label: 'Chaise avec accoudoirs', cat: 'repas', dims: [0.58, 0.56, 0.8],
    parts: { main: TISSU('#9c8b7a', 'Assise & dossier'), second: P.bois('#6b4a33', 'Pieds & accoudoirs') },
    build(k, w, d, h) {
      legs4(k, 'second', w, d, 0.42, 0.03, 0.016); k.box('main', w - 0.06, 0.08, d - 0.04, 0, 0.4, 0, 0.03);
      k.box('main', w - 0.06, Math.max(0.1, h - 0.5), 0.06, 0, 0.5, -d / 2 + 0.04, 0.025);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02); k.box('second', 0.035, 0.025, d - 0.08, x, 0.65, 0, 0.008); for (const z of [-1, 1]) k.cyl('second', 0.013, 0.013, 0.24, x, 0.42, z * (d / 2 - 0.06), 8); }
    } },
  highChair: { label: 'Chaise haute bébé', cat: 'repas', dims: [0.5, 0.55, 0.95],
    parts: { main: { label: 'Assise & tablette', mat: 'plastique', color: '#ffffff', gloss: 0.4 }, second: P.bois('#d8b98f', 'Pieds') },
    build(k, w, d, h) { const sy = h * 0.57; for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod('second', 0.015, [sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02)], [sx * w * 0.28, sy, sz * d * 0.25]); k.box('main', w * 0.66, 0.05, d * 0.6, 0, sy, 0, 0.02); k.box('main', w * 0.62, h - sy, 0.04, 0, sy, -d * 0.28, 0.015); k.box('main', w * 0.85, 0.025, d * 0.38, 0, sy + 0.18, d * 0.28, 0.01); for (const s of [-1, 1]) k.box('main', 0.03, 0.2, d * 0.5, s * w * 0.31, sy, 0, 0.01); k.box('second', w * 0.6, 0.02, 0.1, 0, sy * 0.45, d * 0.36); } },
  banquette: { label: 'Banquette de repas', cat: 'repas', dims: [1.4, 0.6, 0.9],
    parts: { main: { label: 'Revêtement', mat: 'velours', color: '#c2693f', gloss: 0.2 }, second: P.bois('#6b4a33', 'Socle') },
    build(k, w, d, h) { k.box('second', w, 0.36, d - 0.03, 0, 0, -0.015); k.box('main', w, 0.12, d, 0, 0.36, 0, 0.04); const n = Math.max(1, Math.round(w / 0.35)); for (let i = 0; i < n; i++) k.box('main', w / n - 0.006, h - 0.46, 0.12, -w / 2 + (i + 0.5) * w / n, 0.46, -d / 2 + 0.06, 0.04); } },
  sideboardSmall: { label: 'Petit buffet 2 portes', cat: 'repas', dims: [0.9, 0.42, 0.85],
    parts: { main: P.bois('#c49a6c', 'Caisson'), second: PIEDS(), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.14, base: 'legs', cols: [{ f: [['doors']] }] }) },
  sideboardMixed: { label: 'Buffet portes et tiroirs', cat: 'repas', dims: [1.6, 0.45, 0.8],
    parts: { main: P.laque('#f3efe6', 'Caisson'), second: P.bois('#c49a6c', 'Pieds'), third: POIGNEES('#c9a227') },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.14, base: 'legs', cols: [{ f: [['door']] }, { f: [['drawer'], ['drawer'], ['drawer']] }, { f: [['doorL']] }] }) },
  highboard: { label: 'Buffet haut', cat: 'repas', dims: [1.1, 0.42, 1.4],
    parts: { main: P.bois('#a9784d', 'Caisson'), second: PIEDS(), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.14, base: 'legs', cols: [{ f: [['doors', 2], ['drawer', 0.6], ['doors', 2]] }] }) },
  hutch: { label: 'Vaisselier', cat: 'repas', dims: [1.2, 0.45, 2.0],
    parts: { main: P.laque('#9fae95', 'Caisson'), third: POIGNEES('#c9a227') },
    build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: rep(Math.round(w / 0.6), [['glass', 2.6], ['open', 0.8], ['drawer', 0.5], ['doors', 1.6]]) }) },
  servingCart: { label: 'Desserte à roulettes', cat: 'repas', dims: [0.7, 0.4, 0.85],
    parts: { main: P.bois('#d8b98f', 'Plateaux'), second: P.metal('#1e1e1f', 'Structure') },
    build(k, w, d, h) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.sph('black', 0.03, sx * (w / 2 - 0.03), 0.03, sz * (d / 2 - 0.03)); k.cyl('second', 0.011, 0.011, h - 0.05, sx * (w / 2 - 0.03), 0.05, sz * (d / 2 - 0.03), 8); } for (const y of [0.14, 0.45, 0.76]) k.box('main', w - 0.05, 0.02, d - 0.05, 0, y * h / 0.85, 0); for (const s of [-1, 1]) k.box('second', 0.02, 0.02, d - 0.05, s * (w / 2 - 0.03), h - 0.02, 0); } },

  // ------------------------------ CHAMBRE -----------------------------------
  bed120: { label: 'Lit 120×190', cat: 'chambre', dims: [1.28, 2.0, 0.95],
    parts: { main: P.bois('#d8b98f', 'Structure & tête de lit'), second: P.tissu('#c8b28e', 'Couette') }, build: (k, w, d, h) => bed(k, w, d, h, 1) },
  bed200: { label: 'Lit 200×200', cat: 'chambre', dims: [2.08, 2.12, 1.1],
    parts: { main: P.tissu('#d9c4a3', 'Structure & tête de lit'), second: P.tissu('#ffffff', 'Couette') }, build: (k, w, d, h) => bed(k, w, d, h, 2) },
  bedStorage: { label: 'Lit coffre à tiroirs 160', cat: 'chambre', dims: [1.68, 2.1, 1.05],
    parts: { main: P.laque('#ffffff', 'Structure'), second: P.tissu('#9fae95', 'Couette'), third: POIGNEES() },
    build(k, w, d, h) {
      k.box('main', w, 0.36, d - 0.06, 0, 0, 0.03, 0.005); k.box('main', w, h, 0.06, 0, 0, -d / 2 + 0.03, 0.01);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
        const l = (d - 0.3) / 2, z = -d / 2 + 0.25 + l * (i + 0.5);
        k.box('main', 0.012, 0.27, l - 0.01, s * (w / 2 + 0.003), 0.04, z, 0.004); k.handle('third', 0.02, 0.015, 0.16, s * (w / 2 + 0.018), 0.22, z);
      }
      bedding(k, w - 0.08, d - 0.14, 0.34, 0, 0.03, 2);
    } },
  bunkBed: { label: 'Lits superposés', cat: 'chambre', dims: [0.98, 2.0, 1.65],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: P.tissu('#a9c8dc', 'Couettes') },
    build(k, w, d, h) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.06, h, 0.06, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
      const y2 = h * 0.68;
      for (const y of [0.24, y2]) {
        for (const s of [-1, 1]) { k.box('main', 0.03, 0.12, d - 0.06, s * (w / 2 - 0.03), y, 0); k.box('main', w - 0.06, 0.12, 0.03, 0, y, s * (d / 2 - 0.03)); k.box('main', w - 0.06, 0.08, 0.025, 0, y + 0.28, s * (d / 2 - 0.03)); }
        k.box('main', w - 0.08, 0.02, d - 0.08, 0, y + 0.04, 0); bedding(k, w - 0.1, d - 0.1, y + 0.06);
      }
      k.box('main', 0.025, 0.08, d - 0.06, -w / 2 + 0.03, h - 0.1, 0); k.box('main', 0.025, 0.08, d * 0.62, w / 2 - 0.03, h - 0.1, -d * 0.18);
      for (const z of [0.18, 0.44]) k.box('main', 0.03, h - 0.05, 0.03, w / 2 + 0.01, 0, d * z);
      for (let i = 1; i < 5; i++) k.box('main', 0.025, 0.03, d * 0.26, w / 2 + 0.01, i * y2 / 5, d * 0.31);
    } },
  loftBed: { label: 'Lit mezzanine 140', cat: 'chambre', dims: [1.48, 2.05, 2.05],
    parts: { main: P.metal('#1e1e1f', 'Structure'), second: P.tissu('#cfcfcc', 'Couette') },
    build(k, w, d, h) {
      const y = Math.max(0.5, h - 0.45);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.05, h, 0.05, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025));
      for (const s of [-1, 1]) for (const yy of [y, h - 0.04]) { k.box('main', 0.035, 0.04, d - 0.05, s * (w / 2 - 0.025), yy, 0); k.box('main', w - 0.05, 0.04, 0.035, 0, yy, s * (d / 2 - 0.025)); }
      k.box('main', w - 0.06, 0.02, d - 0.06, 0, y + 0.02, 0); bedding(k, w - 0.1, d - 0.1, y + 0.04, 0, 0, 2);
      for (const z of [0.2, 0.4]) k.box('main', 0.03, h - 0.02, 0.03, w / 2, 0, d * z);
      for (let i = 1; i < 6; i++) k.box('main', 0.03, 0.025, d * 0.2, w / 2, i * y / 6, d * 0.3);
    } },
  daybed: { label: 'Lit banquette 90', cat: 'chambre', dims: [2.0, 0.95, 0.85],
    parts: { main: P.bois('#ffffff', 'Structure'), second: P.tissu('#d6a23a', 'Couvre-lit'), third: POIGNEES() },
    build(k, w, d, h) {
      k.box('main', w, 0.34, d, 0, 0.02, 0, 0.005); k.box('main', w, h, 0.03, 0, 0, -d / 2 + 0.015); for (const s of [-1, 1]) k.box('main', 0.03, h * 0.85, d, s * (w / 2 - 0.015), 0, 0);
      for (const s of [-1, 1]) { k.box('main', w / 2 - 0.05, 0.26, 0.015, s * (w / 4 - 0.01), 0.05, d / 2 + 0.002, 0.004); k.handle('third', 0.16, 0.015, 0.02, s * w / 4, 0.22, d / 2 + 0.018); }
      k.box('mattress', w - 0.08, 0.14, d - 0.06, 0, 0.36, 0.01, 0.04); k.box('second', w - 0.07, 0.05, d - 0.05, 0, 0.47, 0.012, 0.02);
      for (const s of [-1, 0, 1]) k.box('white', w * 0.27, 0.32, 0.12, s * w * 0.3, 0.52, -d / 2 + 0.12, 0.05);
    } },
  houseBed: { label: 'Lit cabane enfant', cat: 'chambre', dims: [0.98, 1.9, 1.6],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: P.tissu('#e5c1bd', 'Couette') },
    build(k, w, d, h) {
      const p = h - w * 0.45;
      for (const sz of [-1, 1]) { const z = sz * (d / 2 - 0.025); for (const s of [-1, 1]) { k.box('main', 0.05, p, 0.05, s * (w / 2 - 0.025), 0, z); k.rod('main', 0.025, [s * (w / 2 - 0.025), p, z], [0, h - 0.025, z], 8); } k.box('main', w - 0.05, 0.2, 0.025, 0, 0.12, z); }
      for (const s of [-1, 1]) { k.box('main', 0.04, 0.04, d, s * (w / 2 - 0.025), p - 0.04, 0); k.box('main', 0.025, 0.18, d - 0.05, s * (w / 2 - 0.025), 0.12, 0); }
      k.box('main', 0.04, 0.04, d, 0, h - 0.05, 0); k.box('main', w - 0.06, 0.02, d - 0.06, 0, 0.14, 0); bedding(k, w - 0.1, d - 0.1, 0.16);
    } },
  nightstandOpen: { label: 'Chevet avec niche', cat: 'chambre', dims: [0.4, 0.35, 0.55],
    parts: { main: P.bois('#c49a6c', 'Caisson'), second: PIEDS(), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.16, base: 'legs', cols: [{ f: [['drawer', 1], ['open', 1.2]] }] }) },
  nightstandWall: { label: 'Chevet suspendu', cat: 'chambre', mount: 'wall', y: 0.4, dims: [0.4, 0.3, 0.18],
    parts: { main: P.bois('#d8b98f', 'Caisson'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { base: '', cols: [{ f: [['drawer']] }] }) },
  chiffonier: { label: 'Chiffonnier', cat: 'chambre', dims: [0.5, 0.42, 1.25],
    parts: { main: P.laque('#ffffff', 'Caisson'), second: P.bois('#c49a6c', 'Pieds'), third: POIGNEES('#c9a227') }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', cols: [{ f: Array.from({ length: 6 }, () => ['drawer']) }] }) },
  dresserWide: { label: 'Grande commode 6 tiroirs', cat: 'chambre', dims: [1.6, 0.48, 0.78],
    parts: { main: P.laque('#f3efe6', 'Caisson'), second: P.bois('#c49a6c', 'Pieds'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', cols: rep(2, [['drawer'], ['drawer'], ['drawer']]) }) },
  changingTable: { label: 'Commode à langer', cat: 'chambre', dims: [0.9, 0.55, 1.0],
    parts: { main: P.laque('#ffffff', 'Caisson'), second: P.tissu('#e5c1bd', 'Matelas à langer'), third: POIGNEES('#d8b98f') },
    build(k, w, d, h) { const b = h - 0.1; unit(k, w, d, b, { y0: 0.06, cols: [{ f: [['drawer'], ['drawer'], ['drawer']] }] }); k.box('second', w * 0.62, 0.05, d - 0.08, 0, b, 0, 0.02); for (const s of [-1, 1]) k.box('main', 0.02, 0.1, d, s * (w / 2 - 0.01), b, 0); k.box('main', w, 0.1, 0.02, 0, b, -d / 2 + 0.01); } },
  wardrobe1: { label: 'Armoire étroite 1 porte', cat: 'chambre', dims: [0.5, 0.58, 2.0],
    parts: { main: P.laque('#ffffff', 'Caisson & porte'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: [{ f: [['door']] }] }) },
  wardrobe2: { label: 'Armoire 2 portes', cat: 'chambre', dims: [1.0, 0.58, 2.0],
    parts: { main: P.bois('#d8b98f', 'Caisson & portes'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: [{ f: [['doors', 4], ['drawer', 0.6]] }] }) },
  wardrobe4: { label: 'Grande armoire 4 portes', cat: 'chambre', dims: [2.0, 0.6, 2.36],
    parts: { main: P.laque('#f3efe6', 'Caisson & portes'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: rep(Math.round(w), [['doors']]) }) },
  wardrobeSliding: { label: 'Armoire portes coulissantes', cat: 'chambre', dims: [2.0, 0.66, 2.36],
    parts: { main: P.laque('#ffffff', 'Caisson'), second: P.laque('#ffffff', 'Portes'), third: POIGNEES() },
    build(k, w, d, h) { k.box('main', w, h, d - 0.07, 0, 0, -0.035); for (const s of [-1, 1]) { const z = d / 2 - (s < 0 ? 0.05 : 0.02); k.box('second', w / 2 + 0.02, h - 0.08, 0.025, s * (w / 4 - 0.01), 0.04, z); k.handle('third', 0.02, h - 0.08, 0.012, s * (w / 2 - 0.015), 0.04, z + 0.015); } } },
  wardrobeMirror: { label: 'Armoire coulissante à miroir', cat: 'chambre', dims: [1.5, 0.66, 2.0],
    parts: { main: P.bois('#c49a6c', 'Caisson & porte'), third: POIGNEES() },
    build(k, w, d, h) { k.box('main', w, h, d - 0.07, 0, 0, -0.035); k.box('main', w / 2 + 0.02, h - 0.08, 0.025, -w / 4 + 0.01, 0.04, d / 2 - 0.05); k.box('black', w / 2 + 0.02, h - 0.08, 0.022, w / 4 - 0.01, 0.04, d / 2 - 0.02); k.box('mirror', w / 2 - 0.02, h - 0.12, 0.004, w / 4 - 0.01, 0.06, d / 2 - 0.008); k.handle('third', 0.02, 0.4, 0.012, -w / 2 + 0.05, h * 0.42, d / 2 - 0.032); } },
  openWardrobe: { label: 'Dressing ouvert', cat: 'chambre', dims: [2.0, 0.58, 2.36],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: P.tissu('#9c8b7a', 'Vêtements'), third: POIGNEES() },
    build(k, w, d, h) {
      const n = Math.max(2, Math.round(w / 0.67)), cw = w / n;
      unit(k, w, d, h, { y0: 0.06, cols: Array.from({ length: n }, (_, i) => i % 2 ? { f: [['open'], ['open'], ['open'], ['drawer', 0.7], ['drawer', 0.7], ['drawer', 0.7]] } : { f: [['open', 0.6], ['open', 3.4]] }) });
      for (let i = 0; i < n; i += 2) {
        const x = -w / 2 + cw * (i + 0.5), y = 0.06 + (h - 0.06) * 0.85 - 0.08;
        const r = k.cyl('chrome', 0.012, 0.012, cw - 0.03, 0, -(cw - 0.03) / 2, 0, 8); r.rotation.z = Math.PI / 2; r.position.set(x, y, 0);
        const m = Math.max(2, Math.round(cw / 0.09)); for (let j = 0; j < m; j++) { const l = Math.min(y - 0.1, 0.8 + (j % 3) * 0.12); k.box(j % 3 === 1 ? 'white' : 'second', 0.04, l, d * 0.7, x - cw / 2 + 0.07 + j * (cw - 0.14) / (m - 1), y - l - 0.03, 0, 0.015); }
      }
    } },
  storageChest: { label: 'Coffre / malle', cat: 'chambre', dims: [1.0, 0.45, 0.48],
    parts: { main: P.bois('#a9784d', 'Coffre'), second: P.metal('#c9a227', 'Ferrures') },
    build(k, w, d, h) { k.box('main', w, h * 0.72, d, 0, 0, 0, 0.008); k.box('main', w + 0.01, h * 0.27, d + 0.01, 0, h * 0.73, 0, 0.015); for (const s of [-1, 1]) k.box('second', 0.03, h * 0.98, d + 0.016, s * w * 0.33, 0.005, 0); k.handle('second', 0.08, 0.06, 0.02, 0, h * 0.66, d / 2 + 0.012); } },

  // ------------------------------- BUREAU -----------------------------------
  deskSmall: { label: 'Petit bureau à tiroir', cat: 'bureau', dims: [0.9, 0.48, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: P.bois('#d8b98f', 'Pieds'), third: POIGNEES() },
    build(k, w, d, h) { k.box('main', w, 0.14, d - 0.02, 0, h - 0.14, -0.01, 0.006); k.box('main', w - 0.1, 0.1, 0.015, 0, h - 0.12, d / 2 - 0.01, 0.003); legs4(k, 'second', w, d, h - 0.14, 0.05, 0.02); k.handle('third', w * 0.2, 0.015, 0.02, 0, h - 0.08, d / 2 + 0.005); } },
  deskLarge: { label: 'Grand bureau avec caisson', cat: 'bureau', dims: [1.6, 0.8, 0.75],
    parts: { main: P.bois('#c49a6c', 'Plateau & caisson'), second: PIEDS(), third: POIGNEES() },
    build(k, w, d, h) {
      k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.006); const cw = Math.min(0.42, w * 0.35), n0 = k.group.children.length;
      unit(k, cw, d - 0.08, h - 0.03, { y0: 0.05, cols: [{ f: [['drawer'], ['drawer'], ['drawer', 1.6]] }] });
      k.group.children.slice(n0).forEach(m => { m.position.x += w / 2 - cw / 2 - 0.02; });
      for (const s of [-1, 1]) k.box('second', 0.04, h - 0.03, 0.04, -w / 2 + 0.05, 0, s * (d / 2 - 0.06)); k.box('second', 0.04, 0.04, d - 0.1, -w / 2 + 0.05, 0.04, 0);
    } },
  deskCorner: { label: "Bureau d'angle", cat: 'bureau', dims: [1.6, 1.4, 0.75],
    parts: { main: P.bois('#d8b98f', 'Plateau'), second: PIEDS() },
    build(k, w, d, h) {
      const t = Math.min(0.6, w * 0.45, d * 0.45);
      k.extrude('main', shp([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, -d / 2 + t], [-w / 2 + t, -d / 2 + t], [-w / 2 + t, d / 2], [-w / 2, d / 2]]), 0.03, h - 0.03);
      const i = 0.05; for (const [x, z] of [[-w / 2 + i, -d / 2 + i], [w / 2 - i, -d / 2 + i], [w / 2 - i, -d / 2 + t - i], [-w / 2 + t - i, d / 2 - i], [-w / 2 + i, d / 2 - i], [-w / 2 + t - i, -d / 2 + t - i]]) k.box('second', 0.04, h - 0.03, 0.04, x, 0, z);
    } },
  deskStanding: { label: 'Bureau assis-debout', cat: 'bureau', dims: [1.4, 0.7, 1.1],
    parts: { main: P.bois('#a9784d', 'Plateau'), second: PIEDS() },
    build(k, w, d, h) { k.box('main', w, 0.028, d, 0, h - 0.028, 0, 0.006); for (const s of [-1, 1]) { const x = s * w * 0.36; k.box('second', 0.07, 0.03, d - 0.04, x, 0, 0, 0.01); k.box('second', 0.08, h * 0.55, 0.06, x, 0.03, 0); k.box('second', 0.06, h - 0.06, 0.045, x, 0.03, 0); } k.box('second', w * 0.72, 0.04, 0.05, 0, h - 0.07, 0); } },
  secretary: { label: 'Secrétaire mural', cat: 'bureau', mount: 'wall', y: 0.72, dims: [0.8, 0.45, 0.6],
    parts: { main: P.bois('#c49a6c', 'Caisson') },
    build(k, w, d, h) { const c = 0.2, z = -d / 2 + c / 2; for (const s of [-1, 1]) k.box('main', 0.02, h, c, s * (w / 2 - 0.01), 0, z); for (const y of [0, h * 0.5, h - 0.02]) k.box('main', w, 0.02, c, 0, y, z); k.box('main', w, h, 0.01, 0, 0, -d / 2 + 0.005); k.box('main', w - 0.04, 0.02, d - c, 0, 0, d / 2 - (d - c) / 2); bookRow(k, -w / 2 + 0.04, 0, h * 0.5 + 0.02, h * 0.45, c, 4); } },
  drawerPedestal: { label: 'Caisson à tiroirs', cat: 'bureau', dims: [0.4, 0.5, 0.58],
    parts: { main: P.laque('#ffffff', 'Caisson'), third: POIGNEES() },
    build(k, w, d, h) { const n0 = k.group.children.length; unit(k, w, d, h - 0.05, { base: '', cols: [{ f: [['drawer'], ['drawer'], ['drawer', 1.5]] }] }); k.group.children.slice(n0).forEach(m => { m.position.y += 0.05; }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.sph('black', 0.026, sx * (w / 2 - 0.05), 0.026, sz * (d / 2 - 0.06)); } },
  officeCabinet: { label: 'Armoire de bureau', cat: 'bureau', dims: [0.8, 0.4, 1.8],
    parts: { main: P.laque('#cfcfcc', 'Caisson'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.05, cols: [{ f: [['open'], ['open'], ['open'], ['doors', 2.4]] }] }) },
  gamingChair: { label: 'Fauteuil de bureau haut', cat: 'bureau', dims: [0.68, 0.68, 1.25],
    parts: { main: { label: 'Revêtement', mat: 'cuir', color: '#1e1e1f', gloss: 0.3 }, second: P.metal('#d9dadc', 'Piètement') },
    build(k, w, d, h) {
      ringOf(5, a => { const r = w / 2 - 0.04; k.rod('second', 0.016, [0, 0.1, 0], [Math.sin(a) * r, 0.06, Math.cos(a) * r]); k.sph('black', 0.028, Math.sin(a) * r, 0.028, Math.cos(a) * r); });
      k.cyl('second', 0.028, 0.028, 0.34, 0, 0.09, 0, 12); k.box('main', w - 0.14, 0.11, 0.5, 0, 0.42, 0.03, 0.045);
      const b = k.box('main', w - 0.16, h - 0.52, 0.1, 0, 0, 0, 0.045); b.rotation.x = -0.12; b.position.set(0, 0.52, -0.2);
      for (const s of [-1, 1]) { k.box('black', 0.07, 0.03, 0.27, s * (w / 2 - 0.045), 0.68, 0.02, 0.012); k.box('black', 0.03, 0.22, 0.04, s * (w / 2 - 0.045), 0.46, 0.02); }
    } },
  monitor: { label: "Écran d'ordinateur", cat: 'bureau', mount: 'surface', dims: [0.61, 0.2, 0.48],
    parts: { main: { label: 'Cadre', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 } }, build: (k, w, d, h) => screenOn(k, w, d, h) },
  laptop: { label: 'Ordinateur portable', cat: 'bureau', mount: 'surface', dims: [0.32, 0.3, 0.22],
    parts: { main: P.metal('#c9c9c9', 'Coque') },
    build(k, w, d, h) { const b = d * 0.74; k.box('main', w, 0.014, b, 0, 0, d / 2 - b / 2, 0.004); k.box('black', w - 0.04, 0.002, b * 0.45, 0, 0.014, d / 2 - b * 0.62); const s = k.box('main', w, h, 0.007, 0, 0, 0), p = k.box('screen', w - 0.014, h - 0.014, 0.002, 0, 0.007, 0.004); for (const m of [s, p]) { m.rotation.x = -0.25; m.position.set(0, 0.012, d / 2 - b); } } },
  deskLamp: { label: 'Lampe de bureau', cat: 'bureau', mount: 'surface', dims: [0.2, 0.4, 0.45],
    parts: { main: P.metal('#1e1e1f', 'Lampe') },
    build(k, w, d, h) { const z = -d / 2 + 0.1; k.cyl('main', 0.085, 0.09, 0.02, 0, 0, z, 24); k.rod('main', 0.008, [0, 0.02, z], [0, h * 0.62, z - 0.04]); k.rod('main', 0.008, [0, h * 0.62, z - 0.04], [0, h - 0.04, d / 2 - 0.1]); k.cyl('main', 0.03, 0.075, 0.1, 0, h - 0.13, d / 2 - 0.08, 24); k.cyl('light', 0.06, 0.06, 0.004, 0, h - 0.132, d / 2 - 0.08, 18); } },
  shelfTrio: { label: 'Étagères murales (lot de 3)', cat: 'bureau', mount: 'wall', y: 1.1, dims: [0.9, 0.24, 0.9],
    parts: { main: P.bois('#d8b98f', 'Planches'), second: P.metal('#1e1e1f', 'Montants') },
    build(k, w, d, h) { for (const s of [-1, 1]) k.box('second', 0.02, h, 0.015, s * w * 0.36, 0, -d / 2 + 0.008); for (let i = 0; i < 3; i++) { const y = 0.05 + i * (h - 0.1) / 2.4; k.box('main', w, 0.022, d, 0, y, 0); if (i < 2) bookRow(k, i ? -0.02 : -w / 2 + 0.05, i ? w / 2 - 0.05 : 0, y + 0.022, h / 2.8, d, 3 + i); } } },

  // ------------------------------ CUISINE -----------------------------------
  kitchenNarrow: { label: 'Meuble bas étroit 30', cat: 'cuisine', dims: [0.3, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: PLAN_TRAVAIL(), third: POIGNEES('#d9dadc') }, build: (k, w, d, h) => kitchenUnit(k, w, d, h, [{ f: [['door']] }]) },
  kitchenDrawers: { label: 'Meuble bas à tiroirs 80', cat: 'cuisine', dims: [0.8, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: PLAN_TRAVAIL(), third: POIGNEES('#d9dadc') }, build: (k, w, d, h) => kitchenUnit(k, w, d, h, [{ f: [['drawer', 0.6], ['drawer'], ['drawer']] }]) },
  kitchenDoors: { label: 'Meuble bas 2 portes 80', cat: 'cuisine', dims: [0.8, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: PLAN_TRAVAIL(), third: POIGNEES('#d9dadc') }, build: (k, w, d, h) => kitchenUnit(k, w, d, h, [{ f: [['drawer', 0.35], ['doors', 1]] }]) },
  kitchenCorner: { label: "Meuble bas d'angle", cat: 'cuisine', dims: [0.95, 0.95, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: PLAN_TRAVAIL(), third: POIGNEES('#d9dadc') },
    build(k, w, d, h) { // en L : le retour part vers l'avant, à gauche
      const t = Math.min(0.62, w * 0.7, d * 0.7), L = o => shp([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, -d / 2 + t - o], [-w / 2 + t - o, -d / 2 + t - o], [-w / 2 + t - o, d / 2], [-w / 2, d / 2]]);
      k.extrude('black', L(0.08), 0.1); k.extrude('main', L(0.03), h - 0.14, 0.1); k.extrude('second', L(0), 0.04, h - 0.04);
      const fw = w - t, fd = d - t, z = -d / 2 + t - 0.02, x = -w / 2 + t - 0.02;
      k.box('main', fw - 0.006, h - 0.15, 0.02, w / 2 - fw / 2, 0.105, z, 0.004); k.box('main', 0.02, h - 0.15, fd - 0.006, x, 0.105, d / 2 - fd / 2, 0.004);
      k.handle('third', 0.015, 0.18, 0.02, w / 2 - 0.05, h - 0.32, z + 0.02); k.handle('third', 0.02, 0.18, 0.015, x + 0.02, h - 0.32, d / 2 - 0.05);
    } },
  kitchenOvenTower: { label: 'Colonne four & micro-ondes', cat: 'cuisine', dims: [0.6, 0.62, 2.1],
    parts: { main: P.laque('#f3efe6', 'Façades'), third: POIGNEES('#d9dadc') },
    build(k, w, d, h) { unit(k, w, d, h, { y0: 0.1, cols: [{ f: [['door', 0.55], ['open', 0.4], ['open', 0.6], ['drawer', 0.45]] }] }); const s = (h - 0.1) / 2; oven(k, w - 0.03, s * 0.6 - 0.02, 0.1 + s * 0.45 + 0.01, d / 2 - 0.01); k.box('black', w - 0.03, s * 0.4 - 0.02, 0.02, 0, 0.1 + s * 1.05 + 0.01, d / 2 - 0.01); k.box('screen', w * 0.6, s * 0.28, 0.005, -w * 0.12, 0.1 + s * 1.1, d / 2 + 0.002); } },
  kitchenPantry: { label: 'Colonne garde-manger', cat: 'cuisine', dims: [0.6, 0.62, 2.1],
    parts: { main: P.laque('#f3efe6', 'Façades'), third: POIGNEES('#d9dadc') }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, cols: [{ f: [['door', 1.2], ['door', 1]] }] }) },
  kitchenWall80: { label: 'Meuble haut 80 vitré', cat: 'cuisine', mount: 'wall', y: 1.45, dims: [0.8, 0.35, 0.7],
    parts: { main: P.laque('#f3efe6', 'Façades'), third: POIGNEES('#d9dadc') }, build: (k, w, d, h) => unit(k, w, d, h, { base: '', cols: rep(2, [['glass']]) }) },
  kitchenShelf: { label: 'Étagère de cuisine murale', cat: 'cuisine', mount: 'wall', y: 1.4, dims: [0.8, 0.25, 0.5],
    parts: { main: P.bois('#c49a6c', 'Étagère') }, build: (k, w, d, h) => shelves(k, w, d, h, 1, 2) },
  fridgeUS: { label: 'Réfrigérateur américain', cat: 'cuisine', dims: [0.91, 0.75, 1.78],
    parts: { main: P.metal('#b9bbbd', 'Carrosserie'), second: P.metal('#7f8183', 'Poignées') },
    build(k, w, d, h) { k.box('main', w, h, d - 0.05, 0, 0, -0.025, 0.01); for (const s of [-1, 1]) { k.box('main', w / 2 - 0.004, h - 0.04, 0.05, s * w / 4, 0.03, d / 2 - 0.025, 0.012); k.handle('second', 0.022, h * 0.5, 0.035, s * 0.04, h * 0.32, d / 2 + 0.018); } k.box('black', w * 0.24, h * 0.2, 0.006, -w / 4, h * 0.52, d / 2 + 0.002); } },
  fridgeSmall: { label: 'Réfrigérateur sous plan', cat: 'cuisine', dims: [0.55, 0.58, 0.85],
    parts: { main: P.laque('#ffffff', 'Carrosserie'), second: P.metal('#9a9a9a', 'Poignée') }, build(k, w, d, h) { k.box('main', w, h, d - 0.04, 0, 0, -0.02, 0.01); k.box('main', w - 0.005, h - 0.05, 0.04, 0, 0.03, d / 2 - 0.02, 0.01); k.handle('second', 0.02, 0.2, 0.03, w / 2 - 0.05, h * 0.62, d / 2 + 0.01); } },
  rangeCooker: { label: 'Cuisinière', cat: 'cuisine', dims: [0.6, 0.6, 0.86],
    parts: { main: P.laque('#ffffff', 'Carrosserie') },
    build(k, w, d, h) { k.box('main', w, h - 0.01, d - 0.02, 0, 0, -0.01, 0.005); hob(k, w - 0.02, d - 0.06, h - 0.01); oven(k, w - 0.06, h * 0.55, h * 0.2, d / 2 - 0.015); for (let i = 0; i < 5; i++) k.disc('chrome', 0.018, 0.025, (i - 2) * w * 0.15, h - 0.08, d / 2 - 0.005); } },
  microwave: { label: 'Micro-ondes', cat: 'cuisine', mount: 'surface', dims: [0.48, 0.36, 0.28],
    parts: { main: P.metal('#c9c9c9', 'Carrosserie') }, build(k, w, d, h) { k.box('main', w, h, d - 0.02, 0, 0, -0.01, 0.008); k.box('screen', w * 0.7, h - 0.05, 0.015, -w * 0.12, 0.025, d / 2 - 0.02); k.disc('black', 0.02, 0.02, w * 0.38, h * 0.3, d / 2 - 0.015); k.handle('chrome', 0.012, h * 0.6, 0.02, w * 0.25, h * 0.2, d / 2 - 0.004); } },
  coffeeMaker: { label: 'Machine à café', cat: 'cuisine', mount: 'surface', dims: [0.2, 0.35, 0.32],
    parts: { main: { label: 'Machine', mat: 'plastique', color: '#8c3b2f', gloss: 0.6 } }, build(k, w, d, h) { k.box('main', w, h, d * 0.45, 0, 0, -d * 0.275, 0.02); k.box('main', w, h * 0.35, d * 0.75, 0, h * 0.65, -d * 0.125, 0.02); k.box('black', w * 0.9, 0.03, d * 0.55, 0, 0, d * 0.22, 0.005); k.cyl('chrome', 0.02, 0.015, 0.03, 0, h * 0.56, d * 0.1, 14); k.cyl('white', 0.03, 0.025, 0.06, 0, 0.03, d * 0.2, 18); } },
  kitchenBin: { label: 'Poubelle', cat: 'cuisine', dims: [0.3, 0.3, 0.65],
    parts: { main: P.metal('#c9c9c9', 'Poubelle') }, build(k, w, d, h) { k.cyl('main', w / 2, w / 2 * 0.95, h - 0.06, 0, 0, 0, 32, d / w); k.cyl('black', w / 2 * 0.98, w / 2, 0.06, 0, h - 0.06, 0, 32, d / w); } },
  islandSmall: { label: 'Petit îlot sur roulettes', cat: 'cuisine', dims: [1.0, 0.6, 0.9],
    parts: { main: P.laque('#9fae95', 'Façades'), second: PLAN_TRAVAIL(), third: POIGNEES('#c9a227') },
    build(k, w, d, h) { const n0 = k.group.children.length; unit(k, w - 0.06, d - 0.06, h - 0.12, { base: '', cols: [{ f: [['drawer', 0.4], ['doors', 1]] }, { s: 0.6, f: [['open'], ['open']] }] }); k.group.children.slice(n0).forEach(m => { m.position.y += 0.08; }); k.box('second', w, 0.04, d, 0, h - 0.04, 0, 0.005); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.sph('black', 0.04, sx * (w / 2 - 0.09), 0.04, sz * (d / 2 - 0.09)); } },

  // ---------------------------- ÉLECTROMÉNAGER ------------------------------
  hoodCombo: { label: 'Hotte plate + meuble au-dessus', cat: 'cuisine', mount: 'wall', y: 1.55, dims: [0.6, 0.48, 0.6],
    parts: { main: P.laque('#ffffff', 'Meuble'), second: { label: 'Hotte', mat: 'metal', color: '#c9c9c9', gloss: 0.6 }, third: POIGNEES('#c9a227') },
    build(k, w, d, h) {
      const hh = Math.min(0.12, h * 0.4), cd = Math.min(0.35, d);
      flatHood(k, 'second', w, d, hh);
      hoodCase(k, w, cd, h - hh, hh, -d / 2 + cd / 2);
    } },
  hoodFlat: { label: 'Hotte plate à filtre', cat: 'cuisine', mount: 'wall', y: 1.55, dims: [0.6, 0.48, 0.12],
    parts: { main: { label: 'Hotte', mat: 'metal', color: '#c9c9c9', gloss: 0.6 } }, build: (k, w, d, h) => flatHood(k, 'main', w, d, h) },
  hoodCabinet: { label: 'Meuble haut pour hotte', cat: 'cuisine', mount: 'wall', y: 1.67, dims: [0.6, 0.35, 0.48],
    parts: { main: P.laque('#ffffff', 'Meuble'), third: POIGNEES('#c9a227') }, build: (k, w, d, h) => hoodCase(k, w, d, h, 0, 0) },
  hoodIsland: { label: 'Hotte îlot (plafond)', cat: 'cuisine', mount: 'ceiling', dims: [0.9, 0.6, 0.95],
    parts: { main: { label: 'Hotte', mat: 'metal', color: '#cfcfcc', gloss: 0.6 } }, build(k, w, d, h) { k.box('main', w, 0.06, d, 0, 0, 0); k.box('black', w * 0.8, 0.004, d * 0.7, 0, -0.003, 0); k.box('main', 0.3, h - 0.06, 0.28, 0, 0.06, 0); } },
  hobOnly: { label: 'Plaque de cuisson seule', cat: 'cuisine', mount: 'surface', dims: [0.59, 0.52, 0.01], parts: {}, build: (k, w, d) => hob(k, w, d, 0) },
  ovenBase: { label: 'Four encastré sous plan', cat: 'cuisine', dims: [0.6, 0.62, 0.9],
    parts: { main: P.laque('#f3efe6', 'Façade'), second: PLAN_TRAVAIL() },
    build(k, w, d, h) { k.box('black', w - 0.02, 0.1, d - 0.08, 0, 0, -0.04); k.box('main', w, h - 0.14, d - 0.04, 0, 0.1, -0.02); oven(k, w - 0.01, h * 0.66, h - 0.05 - h * 0.66, d / 2 - 0.015); for (const s of [-1, 1]) k.disc('chrome', 0.02, 0.025, s * w * 0.3, h - 0.1, d / 2); k.box('second', w, 0.04, d, 0, h - 0.04, 0); } },
  dishwasherSlim: { label: 'Lave-vaisselle étroit 45', cat: 'cuisine', dims: [0.45, 0.6, 0.85],
    parts: { main: P.laque('#ffffff', 'Carrosserie') }, build(k, w, d, h) { k.box('main', w, h, d - 0.03, 0, 0, -0.015, 0.008); k.box('main', w - 0.01, h - 0.2, 0.03, 0, 0.08, d / 2 - 0.015, 0.008); k.box('black', w - 0.01, 0.09, 0.025, 0, h - 0.11, d / 2 - 0.015, 0.004); k.handle('chrome', w * 0.6, 0.015, 0.02, 0, h - 0.17, d / 2 + 0.008); } },
  freezerUpright: { label: 'Congélateur armoire', cat: 'cuisine', dims: [0.6, 0.63, 1.45],
    parts: { main: P.laque('#ffffff', 'Carrosserie'), second: P.metal('#9a9a9a', 'Poignée') }, build(k, w, d, h) { k.box('main', w, h, d - 0.04, 0, 0, -0.02, 0.01); k.box('main', w - 0.005, h - 0.04, 0.04, 0, 0.03, d / 2 - 0.02, 0.01); k.handle('second', 0.02, 0.3, 0.03, w / 2 - 0.05, h * 0.5, d / 2 + 0.01); } },
  freezerChest: { label: 'Congélateur coffre', cat: 'cuisine', dims: [0.95, 0.58, 0.85],
    parts: { main: P.laque('#ffffff', 'Carrosserie'), second: P.metal('#9a9a9a', 'Poignée') }, build(k, w, d, h) { k.box('main', w, h - 0.08, d - 0.02, 0, 0, -0.01, 0.015); k.box('main', w, 0.07, d, 0, h - 0.07, 0, 0.02); k.handle('second', 0.22, 0.02, 0.025, 0, h - 0.05, d / 2 + 0.01); } },
  wineFridge: { label: 'Cave à vin', cat: 'cuisine', dims: [0.6, 0.58, 0.82],
    parts: { main: P.metal('#1e1e1f', 'Carrosserie'), second: P.metal('#c9c9c9', 'Poignée') },
    build(k, w, d, h) { shelves(k, w, d - 0.02, h, 1, 5, { back: true }); k.box('glass', w - 0.05, h - 0.05, 0.008, 0, 0.025, d / 2 - 0.006); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) k.disc('book' + (1 + (i + j) % 2 * 3), 0.036, 0.04, -w / 2 + (i + 0.5) * w / 4, (j + 0.42) * h / 5, d / 2 - 0.05); k.handle('second', 0.015, h * 0.6, 0.025, w / 2 - 0.04, h * 0.2, d / 2 + 0.012); } },
  miniOven: { label: 'Mini-four à poser', cat: 'cuisine', mount: 'surface', dims: [0.48, 0.38, 0.29],
    parts: { main: P.metal('#4a4b4d', 'Carrosserie') }, build(k, w, d, h) { k.box('main', w, h - 0.015, d - 0.02, 0, 0.015, -0.01, 0.008); k.box('screen', w * 0.7, h * 0.72, 0.012, -w * 0.11, 0.045, d / 2 - 0.017); k.handle('chrome', w * 0.55, 0.012, 0.02, -w * 0.11, h * 0.8, d / 2 - 0.002); for (const y of [0.28, 0.52, 0.76]) k.disc('chrome', 0.018, 0.02, w * 0.38, h * y, d / 2 - 0.015); } },
  airFryer: { label: 'Friteuse à air', cat: 'cuisine', mount: 'surface', dims: [0.28, 0.33, 0.32],
    parts: { main: { label: 'Appareil', mat: 'plastique', color: '#1e1e1f', gloss: 0.4 } }, build(k, w, d, h) { k.box('main', w, h, d - 0.05, 0, 0, -0.025, 0.06); k.box('main', w * 0.85, h * 0.48, 0.03, 0, 0.03, d / 2 - 0.055, 0.012); k.handle('chrome', 0.035, 0.03, 0.05, 0, h * 0.34, d / 2 - 0.025); k.box('screen', w * 0.4, h * 0.16, 0.006, 0, h * 0.66, d / 2 - 0.049); } },
  kettle: { label: 'Bouilloire', cat: 'cuisine', mount: 'surface', dims: [0.22, 0.16, 0.24],
    parts: { main: P.metal('#c9c9c9', 'Bouilloire') }, build(k, w, d, h) { const r = d / 2, x = -w / 2 + r; k.cyl('black', r, r, 0.02, x, 0, 0); k.cyl('main', r * 0.72, r * 0.95, h - 0.05, x, 0.02, 0); k.sph('black', 0.014, x, h - 0.014, 0); k.cyl('main', r * 0.3, r * 0.72, 0.02, x, h - 0.03, 0); k.box('black', 0.018, h * 0.6, 0.022, w / 2 - 0.012, h * 0.25, 0, 0.006); for (const y of [0.25, 0.78]) k.box('black', w - 2 * r + 0.02, 0.018, 0.022, w / 2 - (w - 2 * r + 0.02) / 2, h * y, 0, 0.005); } },
  toaster: { label: 'Grille-pain', cat: 'cuisine', mount: 'surface', dims: [0.3, 0.18, 0.19],
    parts: { main: P.metal('#9fae95', 'Appareil') }, build(k, w, d, h) { k.box('main', w, h - 0.01, d, 0, 0.01, 0, 0.045); for (const s of [-1, 1]) k.box('black', w * 0.7, 0.003, 0.025, 0, h - 0.002, s * d * 0.18); k.box('black', 0.02, 0.018, 0.035, w / 2 + 0.006, h * 0.6, 0, 0.004); } },
  standMixer: { label: 'Robot pâtissier', cat: 'cuisine', mount: 'surface', dims: [0.24, 0.36, 0.36],
    parts: { main: P.laque('#8c3b2f', 'Robot') }, build(k, w, d, h) { k.box('main', w * 0.85, 0.04, d, 0, 0, 0, 0.018); k.box('main', w * 0.42, h * 0.65, d * 0.26, 0, 0.03, -d * 0.34, 0.03); k.box('main', w * 0.5, h * 0.3, d * 0.92, 0, h * 0.7, -d * 0.02, 0.045); k.lathe('chrome', [[0.05, 0], [w * 0.36, h * 0.14], [w * 0.42, h * 0.36], [w * 0.4, h * 0.36], [0.001, h * 0.05]], 0, 0.04, d * 0.17).material.side = THREE.DoubleSide; k.cyl('chrome', 0.012, 0.012, h * 0.2, 0, h * 0.5, d * 0.17, 10); } },
  dryer: { label: 'Sèche-linge', cat: 'sdb', dims: [0.6, 0.62, 0.85],
    parts: { main: P.laque('#ffffff', 'Carrosserie') }, build(k, w, d, h) { k.box('main', w, h, d - 0.02, 0, 0, -0.01, 0.02); k.disc('main', w * 0.36, 0.05, 0, h * 0.45, d / 2 - 0.02); k.disc('chrome', w * 0.27, 0.054, 0, h * 0.45, d / 2 - 0.02); k.disc('screen', w * 0.24, 0.058, 0, h * 0.45, d / 2 - 0.02); k.box('black', w * 0.35, 0.07, 0.01, w * 0.24, h - 0.11, d / 2 - 0.018); k.disc('chrome', 0.028, 0.03, 0, h - 0.075, d / 2 - 0.015); } },
  waterHeater: { label: 'Chauffe-eau', cat: 'sdb', mount: 'wall', y: 1.0, dims: [0.52, 0.54, 1.2],
    parts: { main: P.laque('#ffffff', 'Cuve') }, build(k, w, d, h) { k.cyl('main', w / 2, w / 2, h - 0.1, 0, 0.05, 0.01, 40, (d - 0.02) / w); for (const y of [0, h - 0.05]) k.cyl('main', w * (y ? 0.38 : 0.5), w * (y ? 0.5 : 0.38), 0.05, 0, y, 0.01, 40, (d - 0.02) / w); for (const s of [-1, 1]) k.cyl('chrome', 0.011, 0.011, 0.14, s * 0.08, -0.14, 0, 10); } },
  airCon: { label: 'Climatiseur mural', cat: 'deco', mount: 'wall', y: 2.1, dims: [0.85, 0.21, 0.29],
    parts: { main: { label: 'Climatiseur', mat: 'plastique', color: '#ffffff', gloss: 0.5 } }, build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, 0.035); k.box('black', w - 0.08, 0.012, 0.05, 0, 0.012, d / 2 - 0.045); const f = k.box('main', w - 0.08, 0.004, 0.07, 0, 0, 0); f.position.set(0, 0.004, d / 2 - 0.045); f.rotation.x = 0.25; } },
  vacuum: { label: 'Aspirateur balai', cat: 'rangement', dims: [0.26, 0.26, 1.15],
    parts: { main: { label: 'Aspirateur', mat: 'plastique', color: '#5b3a6e', gloss: 0.5 } }, build(k, w, d, h) { k.box('black', w, 0.06, 0.1, 0, 0, d / 2 - 0.05, 0.02); k.rod('chrome', 0.018, [0, 0.05, d / 2 - 0.06], [0, h - 0.28, -d * 0.2]); k.cyl('main', 0.055, 0.055, 0.2, 0, h - 0.32, -d * 0.2, 24); k.torus('black', 0.055, 0.014, 0, h - 0.07, -d * 0.2, Math.PI); } },

  // ---------------------------- SALLE DE BAIN -------------------------------
  sinkDouble: { label: 'Meuble double vasque', cat: 'sdb', dims: [1.2, 0.48, 0.85],
    parts: { main: P.bois('#c49a6c', 'Meuble'), second: P.cera('#ffffff', 'Vasques'), third: POIGNEES() },
    build(k, w, d, h) { const b = h - 0.12, n0 = k.group.children.length; unit(k, w, d, b - 0.25, { base: '', cols: rep(2, [['drawer'], ['drawer']]) }); k.group.children.slice(n0).forEach(m => { m.position.y += 0.25; }); for (const s of [-1, 1]) { k.cyl('second', w * 0.18, w * 0.15, 0.12, s * w / 4, b, 0.03, 32, (d * 0.7) / (w * 0.36)); k.cyl('chrome', 0.012, 0.016, 0.2, s * w / 4, b, -d / 2 + 0.05, 10); k.box('chrome', 0.018, 0.018, 0.1, s * w / 4, b + 0.18, -d / 2 + 0.1); } } },
  handBasin: { label: 'Lave-mains', cat: 'sdb', mount: 'wall', y: 0.72, dims: [0.4, 0.24, 0.13],
    parts: { main: P.cera('#ffffff', 'Vasque') }, build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, 0.02); k.box('screen', w * 0.62, 0.003, d * 0.6, -w * 0.08, h, 0.01).material = k.getMat('main'); k.box('black', 0.03, 0.002, 0.03, -w * 0.08, h + 0.003, 0.01); k.cyl('chrome', 0.012, 0.014, 0.13, w * 0.36, h, -d * 0.15, 10); k.box('chrome', 0.1, 0.016, 0.016, w * 0.26, h + 0.11, -d * 0.15); } },
  bathFree: { label: 'Baignoire îlot', cat: 'sdb', dims: [1.7, 0.8, 0.58],
    parts: { main: P.cera('#ffffff', 'Baignoire') },
    build(k, w, d, h) { const m = k.lathe('main', [[0.001, 0], [0.4, 0], [0.43, 0.05], [0.5, 1], [0.47, 1], [0.4, 0.2], [0.001, 0.18]], 0, 0, 0, 48); m.geometry.scale(w, h, d); m.material.side = THREE.DoubleSide; k.cyl('chrome', 0.015, 0.015, h + 0.3, 0, 0, -d / 2 + 0.03, 10); k.box('chrome', 0.022, 0.022, 0.18, 0, h + 0.28, -d / 2 + 0.11); } },
  showerWalkIn: { label: "Douche à l'italienne", cat: 'sdb', dims: [1.2, 0.8, 2.0],
    parts: { main: { label: 'Sol de douche', mat: 'pierre', color: '#8f8c87', gloss: 0.2 }, second: P.metal('#1e1e1f', 'Robinetterie & profilés') },
    build(k, w, d, h) { k.box('main', w, 0.02, d, 0, 0, 0); k.box('glass', w * 0.7, h - 0.02, 0.008, -w * 0.15, 0.02, d / 2 - 0.005); k.box('second', 0.02, h - 0.02, 0.02, -w / 2 + 0.01, 0.02, d / 2 - 0.01); k.box('second', w * 0.7, 0.02, 0.02, -w * 0.15, h - 0.02, d / 2 - 0.01); k.cyl('second', 0.012, 0.012, h - 0.95, 0, 0.9, -d / 2 + 0.03, 8); k.box('second', 0.02, 0.02, 0.3, 0, h - 0.06, -d / 2 + 0.17); k.cyl('second', 0.12, 0.12, 0.012, 0, h - 0.08, -d / 2 + 0.32, 28); k.box('second', 0.25, 0.04, 0.05, 0, 1.0, -d / 2 + 0.04); } },
  toiletWall: { label: 'WC suspendu', cat: 'sdb', dims: [0.5, 0.75, 1.1],
    parts: { main: P.cera('#ffffff', 'Céramique'), second: P.laque('#f3efe6', 'Coffrage') },
    build(k, w, d, h) { k.box('second', w, h, 0.2, 0, 0, -d / 2 + 0.1); const m = k.extrude('main', ellipseShape(0.18, (d - 0.22) / 2), 0.28, 0.14, 0.03); m.position.z = 0.1; k.box('main', 0.32, 0.26, (d - 0.2) / 2, 0, 0.15, -d / 2 + 0.2 + (d - 0.2) / 4, 0.03); const l = k.extrude('main', ellipseShape(0.185, (d - 0.21) / 2), 0.025, 0.425); l.position.z = 0.1; k.box('chrome', 0.22, 0.14, 0.008, 0, h - 0.25, -d / 2 + 0.204); } },
  bathColumn: { label: 'Colonne de salle de bain', cat: 'sdb', dims: [0.35, 0.33, 1.7],
    parts: { main: P.bois('#c49a6c', 'Meuble'), second: PIEDS(), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.12, base: 'legs', cols: [{ f: [['door', 1.3], ['open', 0.5], ['drawer', 0.4], ['door', 1.2]] }] }) },
  mirrorCabinet: { label: 'Armoire de toilette à miroir', cat: 'sdb', mount: 'wall', y: 1.2, dims: [0.8, 0.15, 0.7],
    parts: { main: P.laque('#ffffff', 'Caisson') }, build(k, w, d, h) { k.box('main', w, h, d - 0.02, 0, 0, -0.01); const n = Math.max(1, Math.round(w / 0.4)); for (let i = 0; i < n; i++) k.box('mirror', w / n - 0.005, h, 0.018, -w / 2 + (i + 0.5) * w / n, 0, d / 2 - 0.009); } },
  washerDryer: { label: 'Colonne lave-linge et sèche-linge', cat: 'sdb', dims: [0.6, 0.62, 1.72],
    parts: { main: P.laque('#ffffff', 'Carrosserie') }, build(k, w, d, h) { for (let i = 0; i < 2; i++) { const n0 = k.group.children.length; CATALOG.washer.build(k, w, d, h / 2 - 0.005); k.group.children.slice(n0).forEach(m => { m.position.y += i * h / 2; }); } } },
  washerTop: { label: 'Lave-linge top étroit', cat: 'sdb', dims: [0.4, 0.6, 0.88],
    parts: { main: P.laque('#ffffff', 'Carrosserie') }, build(k, w, d, h) { k.box('main', w, h - 0.04, d, 0, 0, 0, 0.015); k.box('main', w - 0.02, 0.03, d * 0.7, 0, h - 0.04, d * 0.13, 0.01); k.box('black', w - 0.02, 0.04, d * 0.24, 0, h - 0.04, -d * 0.36, 0.005); } },
  laundryBasket: { label: 'Panier à linge', cat: 'sdb', dims: [0.42, 0.32, 0.6],
    parts: { main: { label: 'Panier', mat: 'rotin', color: CANE, gloss: 0.2 } }, build(k, w, d, h) { k.extrude('main', roundRect(w - 0.02, d - 0.02, 0.05), h - 0.05); k.extrude('main', roundRect(w, d, 0.06), 0.045, h - 0.045, 0.01); } },

  // ------------------------- RANGEMENT & ENTRÉE -----------------------------
  shoeSlim: { label: 'Range-chaussures mural fin', cat: 'rangement', dims: [0.75, 0.18, 1.2],
    parts: { main: P.laque('#ffffff', 'Caisson'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.03, cols: [{ f: [['drawer'], ['drawer'], ['drawer']] }] }) },
  shoeBench: { label: "Banc d'entrée à chaussures", cat: 'rangement', dims: [1.0, 0.36, 0.48],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: TISSU('#9c8b7a', 'Coussin') }, build(k, w, d, h) { shelves(k, w, d, h - 0.06, Math.max(1, Math.round(w / 0.5)), 2); k.box('second', w - 0.01, 0.06, d - 0.01, 0, h - 0.06, 0, 0.025); } },
  hallUnit: { label: "Vestiaire d'entrée complet", cat: 'rangement', dims: [1.0, 0.4, 2.0],
    parts: { main: P.bois('#d8b98f', 'Structure'), second: P.metal('#1e1e1f', 'Patères'), third: POIGNEES() },
    build(k, w, d, h) { unit(k, w, d, 0.48, { y0: 0.05, cols: rep(2, [['drawer']]) }); k.box('main', w, h - 0.48, 0.02, 0, 0.48, -d / 2 + 0.01); k.box('main', w, 0.025, d * 0.75, 0, h - 0.22, -d * 0.125); const n = Math.max(2, Math.round(w / 0.2)); for (let i = 0; i < n; i++) k.rod('second', 0.009, [-w / 2 + (i + 0.5) * w / n, h - 0.4, -d / 2 + 0.02], [-w / 2 + (i + 0.5) * w / n, h - 0.37, -d / 2 + 0.1]); } },
  wallHooks: { label: 'Patères murales', cat: 'rangement', mount: 'wall', y: 1.6, dims: [0.8, 0.09, 0.12],
    parts: { main: P.bois('#a9784d', 'Planche'), second: P.metal('#1e1e1f', 'Crochets') }, build(k, w, d, h) { k.box('main', w, h, 0.02, 0, 0, -d / 2 + 0.01, 0.004); const n = Math.max(2, Math.round(w / 0.16)); for (let i = 0; i < n; i++) k.rod('second', 0.008, [-w / 2 + (i + 0.5) * w / n, h * 0.4, -d / 2 + 0.02], [-w / 2 + (i + 0.5) * w / n, h * 0.65, d / 2 - 0.005]); } },
  storageTall: { label: 'Placard haut 2 portes', cat: 'rangement', dims: [0.8, 0.42, 2.0],
    parts: { main: P.laque('#ffffff', 'Caisson'), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.05, cols: [{ f: [['doors', 0.6], ['doors', 1.4]] }] }) },
  storageLow: { label: 'Petit meuble 1 porte', cat: 'rangement', dims: [0.45, 0.38, 0.8],
    parts: { main: P.bois('#c49a6c', 'Caisson'), second: PIEDS(), third: POIGNEES() }, build: (k, w, d, h) => unit(k, w, d, h, { y0: 0.12, base: 'legs', cols: [{ f: [['drawer', 0.35], ['door', 1]] }] }) },
  metalShelf: { label: 'Étagère métallique', cat: 'rangement', dims: [0.9, 0.4, 1.8],
    parts: { main: P.metal('#8e8e8c', 'Structure'), second: P.bois('#d8b98f', 'Tablettes') }, build(k, w, d, h) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.03, h, 0.03, sx * (w / 2 - 0.015), 0, sz * (d / 2 - 0.015)); const n = Math.max(2, Math.round(h / 0.42)); for (let i = 0; i <= n; i++) k.box('second', w - 0.03, 0.02, d - 0.03, 0, 0.08 + i * (h - 0.12) / n, 0); } },
  wallCube: { label: 'Cube mural', cat: 'rangement', mount: 'wall', y: 1.3, dims: [0.35, 0.25, 0.35],
    parts: { main: P.bois('#d8b98f', 'Cube') }, build: (k, w, d, h) => shelves(k, w, d, h, 1, 1, { back: true }) },
  wineRack: { label: 'Casier à bouteilles', cat: 'rangement', dims: [0.5, 0.3, 0.85],
    parts: { main: P.bois('#a9784d', 'Casier') }, build(k, w, d, h) { const nx = Math.max(1, Math.round(w / 0.125)), ny = Math.max(1, Math.round(h / 0.14)); shelves(k, w, d, h, nx, ny, { t: 0.014 }); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if ((i * 3 + j) % 4) k.disc('black', 0.036, d - 0.02, -w / 2 + (i + 0.5) * w / nx, (j + 0.5) * h / ny - 0.005, 0); } },

  // --------------------------- DÉCO & LUMIÈRES ------------------------------
  ceilingLight: { label: 'Plafonnier', cat: 'deco', mount: 'ceiling', dims: [0.45, 0.45, 0.1],
    parts: { main: P.tissu('#f3efe6', 'Abat-jour') }, build(k, w, d, h) { k.cyl('main', w / 2, w / 2, h, 0, 0, 0, 40, d / w); k.cyl('light', w * 0.46, w * 0.46, 0.004, 0, -0.002, 0, 36, d / w); } },
  spotRail: { label: 'Rail de spots', cat: 'deco', mount: 'ceiling', dims: [1.2, 0.12, 0.2],
    parts: { main: P.metal('#1e1e1f', 'Rail & spots') }, build(k, w, d, h) { k.box('main', w, 0.03, 0.04, 0, h - 0.03, 0); const n = Math.max(2, Math.round(w / 0.4)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; k.cyl('main', 0.008, 0.008, 0.06, x, h - 0.08, 0, 8); k.cyl('main', 0.035, 0.035, h - 0.08, x, 0, 0, 20); k.cyl('light', 0.028, 0.028, 0.004, x, -0.002, 0, 16); } } },
  linearPendant: { label: 'Suspension longue (table)', cat: 'deco', mount: 'ceiling', dims: [1.2, 0.08, 0.95],
    parts: { main: P.bois('#a9784d', 'Barre') }, build(k, w, d, h) { k.box('main', w, 0.06, d, 0, 0, 0, 0.01); k.box('light', w - 0.04, 0.004, d * 0.6, 0, -0.003, 0); for (const s of [-1, 1]) k.cyl('black', 0.002, 0.002, h - 0.06, s * w * 0.38, 0.06, 0, 5); k.box('black', w * 0.8, 0.02, 0.05, 0, h - 0.02, 0); } },
  roomDivider: { label: 'Paravent', cat: 'deco', dims: [1.5, 0.35, 1.75],
    parts: { main: P.bois('#a9784d', 'Cadre'), second: { label: 'Panneaux', mat: 'rotin', color: CANE, gloss: 0.2 } },
    build(k, w, d, h) { const n = 4, dx = w / n, a = Math.atan2(d - 0.03, dx), l = Math.hypot(dx, d - 0.03); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * dx, r = i % 2 ? a : -a, ms = [k.box('second', l - 0.04, h - 0.12, 0.01, 0, 0.08, 0), k.box('main', l, 0.04, 0.025, 0, h - 0.04, 0), k.box('main', l, 0.04, 0.025, 0, 0.06, 0), k.box('main', 0.03, h, 0.025, -l / 2 + 0.015, 0, 0), k.box('main', 0.03, h, 0.025, l / 2 - 0.015, 0, 0)]; for (const m of ms) { m.rotation.y = r; m.position.x = x; } } } },
  catTree: { label: 'Arbre à chat', cat: 'deco', dims: [0.5, 0.45, 1.4],
    parts: { main: { label: 'Plateformes', mat: 'bouclette', color: '#d9c4a3', gloss: 0 }, second: { label: 'Poteaux', mat: 'jute', color: '#c8ae86', gloss: 0 } },
    build(k, w, d, h) { k.box('main', w, 0.05, d, 0, 0, 0, 0.015); for (const s of [-1, 1]) k.cyl('second', 0.045, 0.045, h * (s < 0 ? 0.92 : 0.55), s * w * 0.27, 0.05, 0, 16); k.box('main', w * 0.6, 0.3, d * 0.75, w * 0.18, h * 0.28, 0, 0.03); k.disc('black', 0.09, 0.01, w * 0.18, h * 0.28 + 0.15, d * 0.375); k.box('main', w * 0.55, 0.05, d * 0.8, w * 0.2, h * 0.58, 0, 0.015); k.cyl('main', w * 0.3, w * 0.26, 0.09, -w * 0.2, h - 0.09, 0, 28); } },
  petBed: { label: 'Panier pour animal', cat: 'deco', dims: [0.7, 0.55, 0.2],
    parts: { main: { label: 'Bord', mat: 'velours', color: '#8e8e8c', gloss: 0.1 }, second: P.tissu('#f3efe6', 'Coussin') }, build(k, w, d, h) { const m = k.torus('main', 0.4, 0.1, 0, 0.1, 0); m.geometry.scale(w, h / 0.2, d); k.cyl('second', w * 0.38, w * 0.38, 0.08, 0, 0.01, 0, 32, d / w); } },
  fan: { label: 'Ventilateur sur pied', cat: 'deco', dims: [0.42, 0.4, 1.25],
    parts: { main: { label: 'Ventilateur', mat: 'plastique', color: '#ffffff', gloss: 0.4 } }, build(k, w, d, h) { const r = w / 2, y = h - r; k.cyl('main', d * 0.42, d * 0.45, 0.03, 0, 0, 0, 32); k.cyl('main', 0.014, 0.018, y, 0, 0.03, -0.03, 12); k.disc('main', 0.05, 0.14, 0, y, -0.02); for (const z of [0.02, 0.1]) { k.torus('main', r - 0.006, 0.006, 0, y, z, 0); k.torus('main', r * 0.6, 0.003, 0, y, z, 0); } ringOf(12, a => k.rod('main', 0.002, [0, y, 0.105], [Math.cos(a) * r, y + Math.sin(a) * r, 0.1], 4)); ringOf(3, a => k.rod('main', 0.03, [0, y, 0.06], [Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, 0.06], 6)); } },

  // --------------------------- BALCON & JARDIN ------------------------------
  balconyTable: { label: 'Table de balcon à suspendre', cat: 'exterieur', dims: [0.6, 0.4, 0.95],
    parts: { main: P.bois(TEAK, 'Plateau'), second: P.metal('#3a3b3d', 'Support') }, build(k, w, d, h) { slats(k, 'main', w, d, h - 0.025, 4, 0.02); for (const s of [-1, 1]) { k.rod('second', 0.009, [s * w * 0.38, h - 0.03, d / 2 - 0.03], [s * w * 0.38, h - 0.32, -d / 2 + 0.01]); k.box('second', 0.02, 0.32, 0.015, s * w * 0.38, h - 0.34, -d / 2 + 0.008); } } },
  gardenArmchair: { label: 'Fauteuil de jardin bas', cat: 'exterieur', dims: [0.75, 0.8, 0.75],
    parts: { main: P.tissu('#cfcfcc', 'Coussins'), second: P.metal('#3a3b3d', 'Structure') }, build(k, w, d, h) { for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02); for (const z of [-1, 1]) k.box('second', 0.03, 0.6, 0.03, x, 0, z * (d / 2 - 0.03)); k.box('second', 0.05, 0.025, d, x, 0.59, 0); } k.box('second', w - 0.04, 0.03, d - 0.06, 0, 0.24, 0); k.box('second', w - 0.04, h - 0.34, 0.03, 0, 0.27, -d / 2 + 0.03); k.box('main', w - 0.1, 0.14, d - 0.1, 0, 0.27, 0.04, 0.045); k.box('main', w - 0.12, h - 0.4, 0.14, 0, 0.4, -d / 2 + 0.12, 0.05); } },
  gardenBench: { label: 'Banc de jardin', cat: 'exterieur', dims: [1.4, 0.6, 0.85],
    parts: { main: P.bois(TEAK, 'Lattes'), second: P.metal('#3a3b3d', 'Structure') }, build(k, w, d, h) { for (const s of [-1, 1]) { const x = s * (w / 2 - 0.08); for (const z of [-1, 1]) k.box('second', 0.04, z < 0 ? h : 0.62, 0.04, x, 0, z * (d / 2 - 0.03)); k.box('second', 0.05, 0.03, d, x, 0.61, 0); } slats(k, 'main', w, d - 0.08, 0.42, 5); for (let i = 0; i < 3; i++) k.box('main', w, 0.08, 0.022, 0, 0.52 + i * (h - 0.6) / 2.2, -d / 2 + 0.06); } },
  gardenTableRound: { label: 'Table de jardin ronde', cat: 'exterieur', dims: [1.1, 1.1, 0.74],
    parts: { main: P.bois(TEAK, 'Plateau'), second: P.metal('#3a3b3d', 'Pieds') }, build: (k, w, d, h) => CATALOG.compassTable.build(k, w, d, h) },
  outdoorChest: { label: 'Coffre de jardin', cat: 'exterieur', dims: [1.2, 0.55, 0.6],
    parts: { main: { label: 'Coffre', mat: 'plastique', color: '#4a4b4d', gloss: 0.1 } }, build(k, w, d, h) { const n = Math.max(2, Math.round(h / 0.12)); k.box('main', w - 0.04, h - 0.05, d - 0.04, 0, 0, 0); for (let i = 0; i < n; i++) k.box('main', w - 0.02, (h - 0.06) / n - 0.008, d - 0.02, 0, i * (h - 0.06) / n, 0); k.box('main', w, 0.05, d, 0, h - 0.05, 0, 0.012); } },
  bbq: { label: 'Barbecue / plancha', cat: 'exterieur', dims: [1.1, 0.55, 1.1],
    parts: { main: P.metal('#1e1e1f', 'Barbecue'), second: P.bois(TEAK, 'Tablettes') }, build(k, w, d, h) { const c = w * 0.52; k.box('main', c, 0.55, d - 0.1, 0, 0.12, 0, 0.01); legs4(k, 'main', c, d - 0.1, 0.12, 0.05, 0.02); k.box('main', c + 0.04, 0.18, d, 0, 0.67, 0, 0.02); const l = k.cyl('main', d / 2, d / 2, c + 0.04, 0, -(c + 0.04) / 2, 0, 28); l.rotation.z = Math.PI / 2; l.scale.x = Math.min(1.5, Math.max(0.1, (h - 0.85) / (d / 2))); l.position.y = 0.85; k.handle('chrome', c * 0.7, 0.02, 0.03, 0, 0.93, d / 2 + 0.01); for (const s of [-1, 1]) k.box('second', (w - c) / 2 - 0.02, 0.025, d - 0.08, s * (w / 2 - (w - c) / 4 + 0.01), 0.8, 0); for (const s of [-1, 0, 1]) k.disc('chrome', 0.02, 0.03, s * c * 0.28, 0.73, d / 2 + 0.01); } },
  deckChair: { label: 'Chilienne', cat: 'exterieur', dims: [0.6, 1.0, 0.9],
    parts: { main: P.tissu('#d6a23a', 'Toile'), second: P.bois(TEAK, 'Bois') }, build(k, w, d, h) { for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02); k.rod('second', 0.016, [x, 0.02, d / 2 - 0.02], [x, h - 0.02, -d / 2 + 0.03]); k.rod('second', 0.016, [x * 0.92, 0.02, -d / 2 + 0.06], [x * 0.92, 0.42, d * 0.36]); } for (const [y, z] of [[h - 0.02, -d / 2 + 0.03], [0.4, d * 0.34]]) k.rod('second', 0.014, [-w / 2 + 0.02, y, z], [w / 2 - 0.02, y, z]); const c = new THREE.QuadraticBezierCurve(new THREE.Vector2(-d / 2 + 0.03, h - 0.02), new THREE.Vector2(d * 0.05, 0.02), new THREE.Vector2(d * 0.34, 0.41)), p = c.getPoints(16), s = new THREE.Shape([...p, ...p.slice().reverse().map(q => new THREE.Vector2(q.x + 0.006, q.y + 0.01))]); const g = new THREE.ExtrudeGeometry(s, { depth: w - 0.1, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate((w - 0.1) / 2, 0, 0); k.add(g, 'main'); } },
});

// =============================================================================
//  Musique, informatique, linge… : objets du quotidien ajoutés avec l'appartement
//  de Mehdi (repris de son projet homedesigner).
// =============================================================================
const NOIR = (label, color = '#1c1c1c') => ({ label, mat: 'plastique', color, gloss: 0.3 });
const seededRandom = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// Guitare électrique, bas du corps en y0, dos contre z = zb
function guitarShape(k, w, h, y0, zb) {
  const r = w / 2, s = new THREE.Shape(), t = 0.04;
  s.moveTo(0, 0);
  s.bezierCurveTo(r * 1.15, 0, r * 1.05, r * 0.9, r * 0.62, r * 1.05);
  s.bezierCurveTo(r * 0.85, r * 1.35, r * 0.75, r * 1.75, r * 0.42, r * 2.05);
  s.bezierCurveTo(r * 0.3, r * 1.7, r * 0.2, r * 1.55, 0, r * 1.55);
  s.bezierCurveTo(-r * 0.25, r * 1.55, -r * 0.3, r * 1.75, -r * 0.5, r * 1.85);
  s.bezierCurveTo(-r * 0.8, r * 1.5, -r * 0.8, r * 1.2, -r * 0.62, r * 1.05);
  s.bezierCurveTo(-r * 1.05, r * 0.9, -r * 1.15, 0, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
  geo.translate(0, y0 + 0.006, zb + 0.006);
  k.add(geo, 'main');
  const zf = zb + t + 0.012, neck = Math.max(0.1, h - r * 1.5 - 0.16);
  k.box('second', 0.048, neck, 0.02, 0, y0 + r * 1.5, zf - 0.02);
  k.box('main', 0.075, 0.17, 0.016, 0.01, y0 + h - 0.17, zf - 0.02, 0.006);
  for (const py of [0.55, 0.95]) k.box('black', 0.08, 0.032, 0.008, 0, y0 + r * py, zf);
  k.box('chrome', 0.07, 0.02, 0.01, 0, y0 + r * 0.3, zf);
  for (const i of [0, 1]) k.disc('chrome', 0.011, 0.014, r * 0.55, y0 + r * (0.25 + i * 0.28), zf + 0.005);
}
function pianoKeys(n) { return Array.from({ length: n }, (_, i) => [1, 3, 6, 8, 10].includes(i % 12)); }
// Motif de tapis posé en relief léger sur le fond
function rugBase(k, w, d, h) { k.box('main', w, h, d, 0, 0.001, 0, 0.004); }

Object.assign(CATALOG, {
  // -------------------------------- MUSIQUE ---------------------------------
  guitarStand: { label: 'Guitare sur son pied', cat: 'salon', dims: [0.32, 0.36, 1.05],
    parts: { main: { label: 'Corps', mat: 'laque', color: '#161616', gloss: 0.7 }, second: P.bois('#2a1c14', 'Manche') },
    build(k, w, d, h) {
      guitarShape(k, w, h - 0.1, 0.1, -0.02);
      for (const s of [-1, 1]) { k.rod('black', 0.009, [0, 0.12, -d * 0.2], [s * w * 0.42, 0.01, d * 0.42]); k.rod('black', 0.008, [0, 0.12, -d * 0.2], [s * w * 0.28, 0.1, d * 0.12]); }
      k.rod('black', 0.009, [0, 0.12, -d * 0.2], [0, 0.01, -d * 0.45]);
      k.rod('black', 0.009, [0, 0.12, -d * 0.2], [0, h * 0.72, -0.035]);
    } },
  guitarWall: { label: 'Guitare accrochée au mur', cat: 'salon', mount: 'wall', y: 0.9, dims: [0.32, 0.08, 1.0],
    parts: { main: { label: 'Corps', mat: 'laque', color: '#161616', gloss: 0.7 }, second: P.bois('#2a1c14', 'Manche') },
    build(k, w, d, h) { guitarShape(k, w, h, 0, -d / 2 + 0.01); k.box('black', 0.06, 0.06, 0.03, 0, h - 0.24, -d / 2 + 0.015); } },
  gigBag: { label: 'Housse de guitare', cat: 'salon', dims: [0.38, 0.13, 1.08],
    parts: { main: P.tissu('#1a1a1a', 'Housse'), second: P.tissu('#b5642e', 'Liseré') },
    build(k, w, d, h) {
      k.sph('main', 1, 0, h * 0.24, 0, w / 2, h * 0.24, d / 2);
      k.cyl('main', w * 0.16, w * 0.3, h * 0.55, 0, h * 0.42, 0, 20, d / (w * 0.6));
      k.sph('main', 1, 0, h * 0.96, 0, w * 0.16, h * 0.04, d * 0.26);
      const zip = k.torus('second', 1, 0.012, 0, 0, 0, 0); zip.scale.set(w * 0.485, h * 0.232, 1); zip.position.set(0, h * 0.24, d * 0.08);
    } },
  guitarAmp: { label: 'Ampli', cat: 'salon', dims: [0.5, 0.27, 0.45],
    parts: { main: { label: 'Caisson', mat: 'cuir', color: '#1c1c1c', gloss: 0.3 }, second: P.tissu('#3a3a3a', 'Grille') },
    build(k, w, d, h) {
      const b = h - 0.02;
      k.box('main', w, b, d, 0, 0, 0, 0.012);
      k.box('second', w - 0.06, b * 0.62, 0.006, 0, b * 0.07, d / 2);
      k.box('black', w - 0.06, b * 0.16, 0.006, 0, b * 0.76, d / 2);
      for (let i = 0; i < 6; i++) k.disc('chrome', 0.009, 0.014, -w * 0.3 + i * w * 0.12, b * 0.84, d / 2 + 0.008);
      k.box('black', w * 0.35, 0.02, 0.03, 0, b, 0, 0.008);
    } },
  midiKeyboard: { label: 'Clavier / synthé', cat: 'salon', mount: 'surface', dims: [0.82, 0.22, 0.07],
    parts: { main: NOIR('Coque', '#161616') },
    build(k, w, d, h) {
      const n = Math.max(12, Math.round((w - 0.16) / 0.0135)), kw = (w - 0.16) / n, b = h - 0.014;
      k.box('main', w, b, d, 0, 0, 0, 0.006);
      pianoKeys(n).forEach((dark, i) => {
        k.box('white', kw - 0.002, 0.007, d * 0.55, -w / 2 + 0.12 + kw * (i + 0.5), b, d * 0.21);
        if (dark) k.box('black', kw * 0.6, 0.014, d * 0.33, -w / 2 + 0.12 + kw * i, b, d * 0.11);
      });
      for (let i = 0; i < 4; i++) k.cyl('chrome', 0.009, 0.009, 0.012, -w / 2 + 0.03 + (i % 2) * 0.04, b, -d / 2 + 0.04 + (i >> 1) * 0.04, 12);
    } },
  midiKeyboardUp: { label: 'Clavier rangé debout', cat: 'salon', dims: [0.22, 0.07, 0.82],
    parts: { main: NOIR('Coque', '#161616') },
    build(k, w, d, h) {
      const n = Math.max(12, Math.round((h - 0.16) / 0.0135)), kw = (h - 0.16) / n, b = d - 0.014, z = -d / 2 + b;
      k.box('main', w, h, b, 0, 0, -d / 2 + b / 2, 0.006);
      pianoKeys(n).forEach((dark, i) => {
        k.box('white', w * 0.55, kw - 0.002, 0.007, w * 0.21, 0.12 + kw * i, z + 0.0035);
        if (dark) k.box('black', w * 0.33, kw * 0.6, 0.014, w * 0.11, 0.12 + kw * (i - 0.3), z + 0.007);
      });
    } },

  // -------------------------------- BUREAU ----------------------------------
  monitorArm: { label: "Bras pour 2 écrans", cat: 'bureau', mount: 'surface', dims: [1.0, 0.1, 0.5],
    parts: { main: P.metal('#2a2a2a', 'Bras') },
    build(k, w, d, h) { k.box('main', 0.08, 0.02, d, 0, 0, 0); k.cyl('main', 0.018, 0.018, h, 0, 0, 0, 16); for (const s of [-1, 1]) k.box('main', w / 2 - 0.05, 0.025, 0.03, s * (w / 4 + 0.01), h * 0.55, 0, 0.006); } },
  monitorOnArm: { label: "Écran sans pied (pour un bras)", cat: 'bureau', mount: 'surface', dims: [0.61, 0.06, 0.37],
    parts: { main: NOIR('Cadre', '#1a1a1a') },
    build(k, w, d, h) { k.box('main', w, h, d * 0.45, 0, 0, d * 0.27, 0.005); k.box('screen', w - 0.014, h - 0.022, 0.003, 0, 0.014, d / 2); k.box('black', 0.1, 0.1, d * 0.5, 0, h / 2 - 0.05, -d * 0.22); } },
  printer3d: { label: 'Imprimante 3D', cat: 'bureau', mount: 'surface', dims: [0.38, 0.36, 0.42],
    parts: { main: NOIR('Châssis', '#1e1e1e'), second: NOIR('Bobine', '#c2693f') },
    build(k, w, d, h) {
      const z = -d / 2 + 0.05;
      k.box('main', w, 0.06, d, 0, 0, 0, 0.008);
      k.box('black', w * 0.75, 0.01, d * 0.75, 0, 0.075, 0.02); k.box('chrome', w * 0.3, 0.015, d * 0.3, 0, 0.06, 0.02);
      for (const s of [-1, 1]) k.box('main', 0.035, h - 0.14, 0.035, s * (w / 2 - 0.03), 0.06, z);
      k.box('main', w - 0.025, 0.03, 0.035, 0, h - 0.1, z);
      k.box('chrome', w * 0.85, 0.025, 0.025, 0, h * 0.5, z + 0.01); k.box('main', 0.06, 0.07, 0.06, w * 0.1, h * 0.46, z + 0.04, 0.006);
      k.disc('second', 0.075, 0.05, 0, h - 0.075, z - 0.005).castShadow = true; k.disc('black', 0.025, 0.054, 0, h - 0.075, z - 0.005);
    } },
  laserPrinter: { label: 'Imprimante', cat: 'bureau', mount: 'surface', dims: [0.4, 0.32, 0.24],
    parts: { main: NOIR('Coque', '#ecebe7') },
    build(k, w, d, h) { k.box('main', w, h * 0.7, d, 0, 0, 0, 0.01); k.box('main', w, h * 0.3, d * 0.6, 0, h * 0.7, -d * 0.2, 0.01); k.box('white', w * 0.6, 0.004, d * 0.3, 0, h * 0.7, d * 0.24); k.box('black', w * 0.8, 0.02, 0.004, 0, h * 0.22, d / 2); k.box('black', w * 0.25, 0.006, 0.04, w * 0.28, h * 0.7, d * 0.4); } },
  projector: { label: 'Vidéoprojecteur', cat: 'bureau', mount: 'surface', dims: [0.22, 0.18, 0.09],
    parts: { main: NOIR('Coque', '#2b2b2b') },
    build(k, w, d, h) { k.box('main', w, h, d - 0.015, 0, 0, -0.007, 0.012); k.disc('black', h * 0.36, 0.015, w * 0.22, h / 2, d / 2 - 0.008); k.disc('screen', h * 0.28, 0.004, w * 0.22, h / 2, d / 2); } },
  projectorTripod: { label: 'Vidéoprojecteur sur trépied', cat: 'bureau', dims: [0.5, 0.5, 1.13],
    parts: { main: NOIR('Coque', '#2b2b2b') },
    build(k, w, d, h) {
      const y = h - 0.09;
      ringOf(3, a => k.rod('black', 0.01, [0, y * 0.55, 0], [Math.sin(a) * w * 0.45, 0.01, Math.cos(a) * d * 0.45]));
      k.cyl('black', 0.012, 0.012, y * 0.5, 0, y * 0.5, 0, 12);
      k.box('main', 0.22, 0.09, 0.17, 0, y, 0, 0.012); k.disc('black', 0.032, 0.015, 0.05, y + 0.045, 0.087); k.disc('screen', 0.025, 0.004, 0.05, y + 0.045, 0.095);
    } },
  pegboard: { label: 'Panneau perforé', cat: 'bureau', mount: 'wall', y: 1.1, dims: [0.56, 0.12, 0.56],
    parts: { main: P.metal('#1b1b1b', 'Panneau'), second: NOIR('Bacs', '#d9d6cf') },
    build(k, w, d, h) {
      const zb = -d / 2, nx = Math.max(3, Math.round(w / 0.07)), ny = Math.max(3, Math.round(h / 0.07));
      k.box('main', w, h, 0.015, 0, 0, zb + 0.0075, 0.004);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) k.box('soil', 0.007, 0.018, 0.002, -w / 2 + w * (i + 0.5) / nx, h * (j + 0.5) / ny - 0.009, zb + 0.016);
      for (let i = 0; i < 3; i++) k.box('second', w * 0.26, h * 0.13, d * 0.7, -w / 2 + w * 0.18, h * (0.08 + i * 0.3), zb + 0.015 + d * 0.35, 0.006);
      for (const [x, y] of [[0.12, 0.72], [0.32, 0.72], [0.05, 0.36], [0.22, 0.36], [0.39, 0.36]]) { k.rod('chrome', 0.003, [w * x, h * y, zb + 0.015], [w * x, h * y, zb + 0.06], 6); k.rod('chrome', 0.003, [w * x, h * y, zb + 0.06], [w * x, h * y + 0.02, zb + 0.065], 6); }
    } },

  // --------------------------- SALON ET RANGEMENT ---------------------------
  cubeShelfBooks: { label: 'Grande étagère 25 cases garnie', cat: 'salon', dims: [1.82, 0.39, 1.82],
    parts: { main: P.laque('#f4f4f2', 'Structure'), second: P.tissu('#1b1b1b', 'Boîtes') },
    build(k, w, d, h) {
      const nx = Math.max(1, Math.round((w - 0.04) / 0.355)), ny = Math.max(1, Math.round((h - 0.04) / 0.355)), T = 0.038, t = 0.016;
      for (const s of [-1, 1]) k.box('main', T, h, d, s * (w / 2 - T / 2), 0, 0);
      for (const y of [0, h - T]) k.box('main', w - 2 * T, T, d, 0, y, 0);
      const cw = (w - 2 * T) / nx, ch = (h - 2 * T) / ny;
      for (let i = 1; i < nx; i++) k.box('main', t, h - 2 * T, d - 0.005, -w / 2 + T + cw * i, T, 0);
      for (let j = 1; j < ny; j++) k.box('main', w - 2 * T, t, d - 0.005, 0, T + ch * j - t / 2, 0);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x0 = -w / 2 + T + cw * i + t / 2, y = T + ch * j + (j ? t / 2 : 0), iw = cw - t, ih = ch - t;
        const boxes = j === 0 || (j === 1 && ny > 3 && i % 2 === 0); // boîtes en bas, livres au-dessus
        if (boxes) { k.box('second', iw - 0.015, ih - 0.012, d - 0.04, x0 + iw / 2, y, 0.005, 0.01); k.box('black', 0.08, 0.02, 0.003, x0 + iw / 2, y + ih * 0.76, d / 2 - 0.014); }
        else bookRow(k, x0 + 0.005, x0 + iw * ((i * 3 + j) % 7 === 0 ? 0.6 : 1) + 0.02, y, ih, d, 11 + i * 31 + j * 97);
      }
    } },
  ladderShelfMetal: { label: 'Étagère échelle bois et métal', cat: 'salon', dims: [0.6, 0.35, 1.88],
    parts: { main: P.bois('#4a2f1e', 'Tablettes'), second: P.metal('#1a1a1a', 'Montants') },
    build(k, w, d, h) {
      const n = Math.max(3, Math.round(h / 0.4)), u = 0.03, top = Math.max(0.12, d * 0.35);
      for (const s of [-1, 1]) k.rod('second', u / 2, [s * (w / 2 - u / 2), 0, d / 2 - u / 2], [s * (w / 2 - u / 2), h, -d / 2 + top], 4);
      for (let i = 0; i < n; i++) { const y = 0.04 + (h - 0.14) * i / (n - 1), depth = d - (d - top) * y / h; k.box('main', w - 2 * u, 0.022, depth, 0, y, -d / 2 + depth / 2); }
    } },
  rugChecker: { label: 'Tapis damier', cat: 'salon', dims: [1.4, 2.0, 0.012],
    parts: { main: P.tissu('#ece4d4', 'Fond'), second: P.tissu('#2c3520', 'Carreaux') },
    build(k, w, d, h) {
      rugBase(k, w, d, h);
      const nx = Math.max(3, Math.round(w / 0.2)), nz = Math.max(3, Math.round(d / 0.2)), cw = (w - 0.02) / nx, cd = (d - 0.02) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) % 2) k.box('second', cw, 0.002, cd, -w / 2 + 0.01 + cw * (i + 0.5), h, -d / 2 + 0.01 + cd * (j + 0.5));
    } },
  rugArches: { label: 'Tapis à arches', cat: 'salon', dims: [2.0, 2.9, 0.015],
    parts: { main: P.tissu('#ebe6dc', 'Fond'), second: P.tissu('#d9d2c4', 'Motif') },
    build(k, w, d, h) {
      rugBase(k, w, d, h);
      const nx = Math.max(2, Math.round(w / 0.5)), nz = Math.max(2, Math.round(d / 0.5)), cw = w / nx, cd = d / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const f of [0.92, 0.6, 0.28]) {
        const geo = new THREE.RingGeometry(Math.max(0.01, f - 0.13), f, 24, 1, 0, Math.PI);
        geo.rotateX(-Math.PI / 2); geo.scale(cw / 2, 1, cd * 0.92); geo.translate(-w / 2 + cw * (i + 0.5), h + 0.002, -d / 2 + cd * (j + 0.97));
        k.add(geo, 'second').castShadow = false;
      }
    } },
  figurineShelves: { label: 'Étagères à figurines', cat: 'bureau', mount: 'wall', y: 1.5, dims: [0.8, 0.15, 0.7],
    parts: { main: P.metal('#161616', 'Étagères'), second: NOIR('Figurines', '#c9c3b8') },
    build(k, w, d, h) {
      const n = Math.max(2, Math.round(h / 0.25)), step = (h - 0.16) / (n - 1);
      for (let i = 0; i < n; i++) {
        k.box('main', w, 0.02, d, 0, step * i, 0);
        for (let j = 0; j < 4; j++) { const fh = 0.09 + ((i * 7 + j * 3) % 5) * 0.01, x = -w / 2 + 0.1 + j * (w - 0.2) / 3, y = step * i + 0.02; k.cyl((i + j) % 3 ? 'second' : 'black', 0.014, 0.026, fh * 0.75, x, y, 0, 12); k.sph((i + j) % 3 ? 'second' : 'black', 0.018, x, y + fh * 0.85, 0); }
      }
    } },
  shoppingBag: { label: 'Sac de courses', cat: 'rangement', dims: [0.38, 0.2, 0.42],
    parts: { main: { label: 'Sac', mat: 'tissu', color: '#d9cfc2', gloss: 0 } },
    build(k, w, d, h) { const b = h * 0.78; k.box('main', w, b, d, 0, 0, 0, 0.015); for (const s of [-1, 1]) { const t = k.torus('main', 1, 0.05, 0, 0, 0, 0); t.scale.set(w * 0.2, h - b - 0.01, 0.08); t.position.set(0, b, s * (d / 2 - 0.01)); } } },
  shoppingTrolley: { label: 'Chariot de courses', cat: 'rangement', dims: [0.4, 0.35, 0.95],
    parts: { main: P.tissu('#5a5c60', 'Sac'), second: P.metal('#2b2b2c', 'Armature') },
    build(k, w, d, h) {
      k.box('main', w * 0.88, h * 0.62, d * 0.68, 0, 0.09, d * 0.08, 0.03); k.box('main', w * 0.9, 0.06, d * 0.7, 0, 0.09 + h * 0.6, d * 0.08, 0.025);
      for (const s of [-1, 1]) { k.rod('second', 0.009, [s * w * 0.32, 0.06, -d * 0.3], [s * w * 0.32, h - 0.01, -d * 0.42]); const r = k.cyl('black', 0.075, 0.075, 0.03, 0, -0.015, 0, 24); r.rotation.z = Math.PI / 2; r.position.set(s * w * 0.46, 0.075, -d * 0.24); }
      k.rod('second', 0.012, [-w * 0.32, h - 0.012, -d * 0.42], [w * 0.32, h - 0.012, -d * 0.42]);
    } },
  dryingRack: { label: 'Étendoir à linge', cat: 'rangement', dims: [0.7, 0.6, 1.7],
    parts: { main: P.metal('#e9e9e9', 'Armature'), second: P.tissu('#2f8a83', 'Linge') },
    build(k, w, d, h) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl('main', 0.01, 0.01, h, sx * (w / 2 - 0.01), 0, sz * (d / 2 - 0.01), 8);
      for (let i = 1; i <= 4; i++) { const y = h * i / 4.3; for (let j = 0; j < 6; j++) { const z = -d / 2 + 0.03 + (d - 0.06) * j / 5; k.rod('main', 0.004, [-w / 2 + 0.01, y, z], [w / 2 - 0.01, y, z], 6); } }
      for (const [i, z, len] of [[3, 0.1, 0.36], [3, -0.3, 0.3], [2, 0.3, 0.32]]) k.box('second', w * 0.8, h * len * 0.6, 0.012, 0, h * i / 4.3 - h * len * 0.6, z * d, 0.004);
    } },
  ironingBoard: { label: 'Table à repasser pliée', cat: 'rangement', dims: [0.36, 0.1, 1.3],
    parts: { main: P.tissu('#c46b9b', 'Housse'), second: P.metal('#d9dadc', 'Pieds') },
    build(k, w, d, h) {
      const geo = new THREE.ExtrudeGeometry(archShape(w, h - 0.05), { depth: 0.03, bevelEnabled: false });
      geo.translate(0, 0.05, d / 2 - 0.03); k.add(geo, 'main');
      for (const s of [-1, 1]) k.rod('second', 0.01, [s * w * 0.3, 0, -d * 0.3], [-s * w * 0.2, h * 0.8, 0]);
      k.rod('second', 0.01, [-w * 0.4, 0.012, -d * 0.3], [w * 0.4, 0.012, -d * 0.3]);
    } },
  foldedChairs: { label: 'Chaises pliantes rangées', cat: 'rangement', dims: [0.45, 0.16, 0.85],
    parts: { main: P.metal('#1d1d1d', 'Chaises') },
    build(k, w, d, h) { const n = Math.max(1, Math.round(d / 0.05)); for (let i = 0; i < n; i++) { const z = -d / 2 + d * (i + 0.5) / n; for (const s of [-1, 1]) k.cyl('main', 0.011, 0.011, h, s * (w / 2 - 0.012), 0, z, 10); k.box('main', w - 0.05, 0.2, 0.015, 0, h - 0.24, z, 0.004); k.box('main', w - 0.06, 0.38, 0.02, 0, 0.16, z, 0.006); } } },

  // -------------------------- CUISINE, BAIN, BALCON -------------------------
  hoodSlanted: { label: 'Hotte inclinée en verre', cat: 'cuisine', mount: 'wall', y: 1.5, dims: [0.6, 0.4, 0.9],
    parts: { main: { label: 'Hotte', mat: 'laque', color: '#121214', gloss: 0.9 } },
    build(k, w, d, h) { k.box('main', 0.26, h - 0.25, 0.22, 0, 0.25, -d / 2 + 0.11); const g = k.box('main', w, 0.42, 0.035, 0, -0.21, 0, 0.006); g.rotation.x = -0.65; g.position.set(0, 0.2, -d / 2 + 0.23); k.box('black', w * 0.7, 0.05, d * 0.5, 0, 0.06, -d * 0.12); } },
  showerCurtain: { label: 'Rideau de douche', cat: 'sdb', mount: 'wall', y: 0.25, dims: [1.7, 0.08, 1.78],
    parts: { main: P.tissu('#e9efe6', 'Rideau'), second: P.metal('#d9dadc', 'Tringle') },
    build(k, w, d, h) { drape(k, 'main', -w / 2 + 0.01, w / 2 - 0.01, h - 0.04, 0, 0, d * 0.35, 0.14); k.rod('second', 0.01, [-w / 2, h - 0.012, 0], [w / 2, h - 0.012, 0]); } },
  deckTiles: { label: 'Dalles de bois (caillebotis)', cat: 'exterieur', dims: [1.8, 1.2, 0.025],
    parts: { main: P.bois('#5e4535', 'Lattes') },
    build(k, w, d, h) {
      const nx = Math.max(1, Math.round(w / 0.3)), nz = Math.max(1, Math.round(d / 0.3)), cw = w / nx, cd = d / nz;
      k.box('black', w - 0.01, h * 0.4, d - 0.01, 0, 0, 0);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let q = 0; q < 4; q++) {
        const x = -w / 2 + cw * (i + 0.5), z = -d / 2 + cd * (j + 0.5), o = (q - 1.5) / 4;
        if ((i + j) % 2) k.box('main', cw - 0.006, h * 0.6, cd / 4 - 0.008, x, h * 0.4, z + o * cd); else k.box('main', cw / 4 - 0.008, h * 0.6, cd - 0.006, x + o * cw, h * 0.4, z);
      }
    } },

  // --------------------------- DÉCO ET PLANTES ------------------------------
  christmasTree: { label: 'Sapin de Noël', cat: 'deco', dims: [0.8, 0.8, 1.6],
    parts: { main: { label: 'Sapin', mat: 'velours', color: '#2f4a32', gloss: 0 }, second: { label: 'Boules', mat: 'laque', color: '#b8322a', gloss: 0.9 } },
    build(k, w, d, h) {
      k.cyl('soil', 0.025, 0.03, 0.18, 0, 0, 0, 12); k.cyl('black', w * 0.18, w * 0.15, 0.08, 0, 0, 0, 24);
      for (let i = 0; i < 4; i++) {
        const r = w / 2 * (1 - i * 0.22), ch = (h - 0.2) * 0.4, y = 0.14 + i * (h - 0.2 - ch) / 3;
        k.cyl('main', 0.004, r, ch, 0, y, 0, 24, d / w);
        for (let j = 0; j < 7 - i; j++) { const a = j * Math.PI * 2 / (7 - i) + i; k.sph(j % 3 ? 'second' : 'chrome', 0.024, Math.cos(a) * r * 0.86, y + ch * 0.13, Math.sin(a) * r * 0.86 * d / w); }
      }
      k.sph('light', 0.03, 0, h - 0.035, 0);
    } },
  wireSculpture: { label: 'Sculpture à facettes', cat: 'deco', mount: 'surface', dims: [0.2, 0.14, 0.2],
    parts: { main: P.metal('#c9a24a', 'Sculpture') },
    build(k, w, d, h) { const g = new THREE.IcosahedronGeometry(0.5, 0); g.scale(w, h, d); g.translate(0, h / 2, 0); k.add(g, 'main'); } },
  bareBulb: { label: 'Ampoule nue', cat: 'deco', mount: 'ceiling', dims: [0.1, 0.1, 0.16],
    parts: { main: NOIR('Douille', '#f2f2f2') },
    build(k, w, d, h) { k.sph('light', 0.035, 0, 0.045, 0, 1, 1.3, 1); k.cyl('main', 0.016, 0.016, 0.04, 0, 0.085, 0, 16); k.cyl('main', 0.004, 0.004, Math.max(0.01, h - 0.13), 0, 0.12, 0, 8); k.cyl('main', w / 2, w / 2, 0.01, 0, h - 0.01, 0, 24); } },
  domePendant: { label: 'Suspension dôme en métal', cat: 'deco', mount: 'ceiling', dims: [0.36, 0.36, 0.6],
    parts: { main: P.metal('#161616', 'Abat-jour') },
    build(k, w, d, h) { const r = w / 2, s = Math.min(0.22, h * 0.45); k.lathe('main', [[r, 0], [r * 0.96, s * 0.3], [r * 0.75, s * 0.65], [r * 0.35, s * 0.93], [0.02, s], [0.02, s - 0.006], [r * 0.34, s * 0.93 - 0.006], [r * 0.73, s * 0.63], [r * 0.93, s * 0.3], [r * 0.97, 0], [r, 0]]); k.sph('light', 0.04, 0, s * 0.35, 0); k.cyl('black', 0.004, 0.004, h - s, 0, s, 0, 8); k.cyl('main', 0.05, 0.05, 0.02, 0, h - 0.02, 0, 24); } },
  globeLamp: { label: 'Lampe globe à poser', cat: 'deco', mount: 'surface', dims: [0.2, 0.2, 0.24],
    parts: { main: { label: 'Globe', mat: 'verre', color: '#f2a019', gloss: 1 }, second: P.metal('#161616', 'Socle') },
    build(k, w, d, h) { const r = Math.min(w / 2, h * 0.45), b = Math.max(0.02, h - 2 * r + 0.01); k.cyl('second', r * 0.45, r * 0.55, b, 0, 0, 0, 24); k.sph('main', r, 0, h - r, 0); k.sph('light', r * 0.4, 0, h - r, 0); } },
  ovalMirror: { label: 'Miroir ovale', cat: 'deco', mount: 'wall', y: 1.1, dims: [0.45, 0.03, 0.7],
    parts: { main: P.bois('#c9a26b', 'Cadre') },
    build(k, w, d, h) { const f = k.disc('main', 1, d * 0.8, 0, 0, 0); f.scale.set(w / 2, h / 2, 1); f.position.set(0, h / 2, -d * 0.1); const g = k.disc('mirror', 1, 0.004, 0, 0, 0); g.scale.set(w / 2 - 0.025, h / 2 - 0.025, 1); g.position.set(0, h / 2, d / 2 - 0.004); } },
  driedFlowers: { label: 'Vase et herbes séchées', cat: 'plantes', mount: 'surface', dims: [0.25, 0.25, 0.7],
    parts: { main: P.cera('#9c968c', 'Vase'), second: P.tissu('#e6d6b8', 'Herbes') },
    build(k, w, d, h) {
      const vh = h * 0.36, r = w * 0.26;
      k.lathe('main', [[r * 0.7, 0], [r, vh * 0.35], [r * 0.85, vh * 0.7], [r * 0.45, vh * 0.92], [r * 0.55, vh], [r * 0.4, vh], [r * 0.3, vh * 0.9]]);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4, sp = w * 0.4 * (0.4 + 0.3 * (i % 3)), tip = [Math.cos(a) * sp, h - 0.09 - (i % 4) * 0.05, Math.sin(a) * sp * d / w];
        k.rod('second', 0.003, [0, vh * 0.8, 0], tip, 5);
        const p = k.sph('second', 1, 0, 0, 0, 0.024, 0.08, 0.024); p.position.set(...tip); p.rotation.set(tip[2] * 1.2, 0, -tip[0] * 1.2);
      }
    } },
  trailingPlant: { label: 'Plante retombante (pothos)', cat: 'plantes', mount: 'surface', dims: [0.28, 0.28, 0.3],
    parts: { main: P.cera('#b4603a', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a35', gloss: 0.3 } },
    build(k, w, d, h) { // les lianes tombent devant le meuble, sous le niveau du pot
      const pr = w * 0.29, ph = h * 0.47, r = seededRandom(5), z0 = d * 0.52, trail = h * 2.2;
      k.cyl('main', pr, pr * 0.76, ph, 0, 0, 0, 24); k.cyl('soil', pr * 0.9, pr * 0.9, 0.01, 0, ph - 0.008, 0, 20);
      const leaf = (x, y, z, s) => { const m = k.sph('second', 1, 0, 0, 0, s * 0.8, s, s * 0.12); m.position.set(x, y, z); m.rotation.set(r() * 1.2 - 0.6, r() * 3, r() * 2 - 1); };
      for (let i = 0; i < 16; i++) leaf((r() - 0.5) * w * 0.7, ph + r() * (h - ph) * 0.8, (r() - 0.5) * d * 0.7, 0.035);
      for (let v = 0; v < 4; v++) {
        const x = (v - 1.5) * w / 4, end = -trail * (0.6 + 0.4 * r()), pts = [[x * 0.4, ph, pr * 0.7], [x, ph + 0.02, z0 * 0.8], [x * 1.2, end * 0.45, z0 + 0.02], [x * 1.3, end, z0 + 0.03]];
        const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
        k.add(new THREE.TubeGeometry(curve, 20, 0.003, 4), 'second');
        for (let i = 1; i <= 10; i++) { const p = curve.getPoint(i / 10); leaf(p.x + (i % 2 ? 0.02 : -0.02), p.y, p.z + 0.01, 0.03); }
      }
    } },
});

// Escaliers : ils vont du sol à l'étage du dessus (la hauteur est réglée à l'ajout, voir main.js) et on
// monte vers l'arrière. stairs(w, d) = contour [x, z] du trou à percer dans le plafond.
const RISE = 0.18; // hauteur visée pour une marche
const rectWell = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const STAIR_PARTS = { main: P.bois('#c49a6c', 'Marches'), second: P.laque('#f3efe6', 'Structure'), rail: P.metal('#2b2b2c', 'Rampe') };
const flightW = (w, d) => Math.min(0.95, w * 0.5, d * 0.5); // largeur des volées de l'escalier tournant
Object.assign(CATALOG, {
  stairStraight: { label: 'Escalier droit', cat: 'escaliers', dims: [0.9, 3.2, 2.75], parts: STAIR_PARTS, stairs: rectWell,
    build(k, w, d, h) {
      const n = Math.max(3, Math.round(h / RISE)), rise = h / n, go = d / (n - 1); // la dernière marche est le sol de l'étage
      for (let i = 1; i < n; i++) {
        const z = d / 2 - go * (i - 0.5);
        k.box('main', w, 0.04, go + 0.02, 0, i * rise - 0.04, z);
        k.box('second', w - 0.06, rise - 0.04, 0.02, 0, (i - 1) * rise, z + go / 2 - 0.02);
      }
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - 0.02), top = [x, h - rise + 0.9, -d / 2 + go / 2], foot = [x, rise + 0.9, d / 2 - go / 2];
        k.rod('second', 0.035, [x, 0.03, d / 2 - 0.03], [x, h - rise - 0.06, -d / 2 + 0.03], 4);
        k.rod('rail', 0.02, foot, top, 10);
        for (let i = 1; i < n; i += 2) k.rod('rail', 0.009, [x, i * rise, d / 2 - go * (i - 0.5)], [x, i * rise + 0.9, d / 2 - go * (i - 0.5)], 6);
      }
    } },
  stairTurn: { label: 'Escalier quart tournant', cat: 'escaliers', dims: [2.4, 2.4, 2.75], parts: STAIR_PARTS,
    stairs(w, d) { const f = flightW(w, d); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, -d / 2 + f], [-w / 2 + f, -d / 2 + f], [-w / 2 + f, d / 2], [-w / 2, d / 2]]; },
    build(k, w, d, h) {
      const f = flightW(w, d), n = Math.max(5, Math.round(h / RISE)), rise = h / n, L1 = d - f, L2 = w - f;
      const n1 = Math.max(1, Math.min(n - 3, Math.round((n - 2) * L1 / (L1 + L2)))), n2 = n - 2 - n1; // marches avant et après le palier
      const x1 = -w / 2 + f / 2, z2 = -d / 2 + f / 2, g1 = L1 / n1, g2 = L2 / n2;
      const post = (x, y, z) => k.rod('rail', 0.009, [x, y, z], [x, y + 0.9, z], 6);
      for (let i = 1; i <= n1; i++) {
        const z = d / 2 - g1 * (i - 0.5), y = i * rise;
        k.box('main', f, 0.04, g1 + 0.02, x1, y - 0.04, z); k.box('second', f - 0.06, rise - 0.04, 0.02, x1, y - rise, z + g1 / 2 - 0.02);
        if (i % 2) post(x1 + f / 2 - 0.02, y, z);
      }
      const yp = (n1 + 1) * rise, xi = -w / 2 + f - 0.02, zi = -d / 2 + f - 0.02;
      k.box('main', f, 0.06, f, x1, yp - 0.06, z2); k.box('second', f - 0.06, rise - 0.06, 0.02, x1, yp - rise, z2 + f / 2 - 0.02);
      for (let i = 1; i <= n2; i++) {
        const x = -w / 2 + f + g2 * (i - 0.5), y = yp + i * rise;
        k.box('main', g2 + 0.02, 0.04, f, x, y - 0.04, z2); k.box('second', 0.02, rise - 0.04, f - 0.06, x - g2 / 2 + 0.02, y - rise, z2);
        if (i % 2) post(x, y, zi);
      }
      k.rod('rail', 0.02, [xi, rise + 0.9, d / 2 - g1 / 2], [xi, yp + 0.9, zi], 10);
      k.rod('rail', 0.02, [xi, yp + 0.9, zi], [w / 2 - g2 / 2, h - rise + 0.9, zi], 10);
      post(xi, yp, zi);
    } },
  stairSpiral: { label: 'Escalier en colimaçon', cat: 'escaliers', dims: [1.6, 1.6, 2.75], parts: STAIR_PARTS,
    stairs: (w, d) => Array.from({ length: 28 }, (_, i) => [Math.cos(i / 14 * Math.PI) * w / 2, Math.sin(i / 14 * Math.PI) * d / 2]),
    build(k, w, d, h) {
      const r = Math.min(w, d) / 2, n = Math.max(4, Math.round(h / 0.2)), rise = h / n, a = Math.PI * 1.75 / (n - 1);
      k.cyl('second', 0.05, 0.05, h + 0.9, 0, 0, 0, 20);
      const at = (t, y) => [Math.cos(t) * (r - 0.03), y, -Math.sin(t) * (r - 0.03)];
      let last = null;
      for (let i = 1; i < n; i++) {
        const t0 = -Math.PI / 2 + a * (i - 1), s = new THREE.Shape();
        s.moveTo(0, 0); s.absarc(0, 0, r, t0 - 0.03, t0 + a + 0.03, false); s.lineTo(0, 0);
        k.extrude('main', s, 0.04, i * rise - 0.04);
        const p = at(t0 + a / 2, i * rise), q = [p[0], p[1] + 0.9, p[2]];
        k.rod('rail', 0.009, p, q, 6);
        if (last) k.rod('rail', 0.018, last, q, 8);
        last = q;
      }
    } },
  guardrail: { label: 'Garde-corps', cat: 'escaliers', dims: [2, 0.05, 1], parts: { main: P.metal('#2b2b2c', 'Métal') },
    build(k, w, d, h) {
      k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.01); k.box('main', w, 0.02, 0.02, 0, 0.08, 0);
      const n = Math.max(2, Math.round(w / 0.11));
      for (let i = 0; i <= n; i++) { const end = i === 0 || i === n, t = end ? 0.03 : 0.012; k.box('main', t, h - (end ? 0.04 : 0.12), t, (w - 0.03) * (i / n - 0.5), end ? 0 : 0.08, 0); }
    } },
});

// Sous-rubriques du catalogue : [titre, types]. Un meuble absent d'ici s'affiche sous « Autres ».
const SECTIONS = {
  salon: [
    ['Canapés', 'loveseat sofa2 sofa3 sofa4 sofaL sofaLLeft sofaU modularSofa curvedSofa daybedChaise sofaBed'],
    ['Fauteuils & poufs', 'armchair loungeChair boucleArmchair wingChair reclinerChair rockingChair rattanArmchair eggChair footstool pouf jutePouf beanBag floorCushion'],
    ['Tables basses', 'coffeeTable coffeeSquare coffeeRound coffeeOval liftCoffee nestingTables sideTable tulipSideTable'],
    ['Télé & meubles TV', 'tvUnitSmall tvUnit caneTvUnit tvUnitLong tvUnitWall tvWallUnit tv43 tv tv75 tvWall'],
    ['Bibliothèques & rangements', 'shelfNarrow bookshelf shelfWide shelfLow ladderShelf ladderShelfMetal cubeShelf cubeShelfTall cubeShelfBig cubeShelfBooks caneSideboard displayCabinet'],
    ['Tapis', 'rug rugLarge rugRunner rugRound rugChecker rugArches'],
    ['Musique', 'piano midiKeyboard midiKeyboardUp guitarStand guitarWall gigBag guitarAmp'], ['Autres', 'woodStove'],
  ],
  repas: [
    ['Tables', 'tableSquare table4 diningTable tableExtend oakTable table10 tableOval diningRound tulipTable compassTable tableWall highTable'],
    ['Chaises & bancs', 'chair armChairDining caneChair shellChair velvetChair highChair stool barStool rattanBarStool bench banquette'],
    ['Buffets', 'sideboardSmall sideboard sideboardMixed highboard hutch servingCart'],
  ],
  chambre: [
    ['Lits', 'bedSingle bed120 bedDouble bedQueen bedKing bed200 bedStorage upholsteredBed canopyBed daybed loftBed rattanHeadboard'],
    ['Enfants', 'crib houseBed bunkBed changingTable'],
    ['Armoires & dressings', 'wardrobe1 wardrobe2 wardrobe wardrobe4 wardrobeSliding wardrobeMirror openWardrobe'],
    ['Chevets & commodes', 'nightstand nightstandOpen nightstandWall chiffonier dresser dresserWide storageChest'],
    ['Coiffeuses & bancs', 'vanity vanityMirror bedBench'],
  ],
  bureau: [
    ['Bureaux', 'deskSmall desk trestleDesk deskLarge deskCorner deskStanding secretary'], ['Sièges', 'officeChair gamingChair rattanDeskChair'],
    ['Rangements', 'drawerPedestal officeCabinet wallShelf shelfTrio figurineShelves pegboard'],
    ['À poser', 'monitor monitorArm monitorOnArm laptop deskLamp laserPrinter printer3d projector'], ['Autres', 'projectorTripod'],
  ],
  cuisine: [
    ['Meubles bas', 'kitchenNarrow kitchenBase kitchenDrawers kitchenDoors kitchenCorner kitchenSink'],
    ['Hauts & colonnes', 'kitchenWall kitchenWall80 kitchenShelf kitchenOvenTower kitchenPantry'],
    ['Gros électroménager', 'kitchenCooktop ovenBase rangeCooker hobOnly dishwasher dishwasherSlim fridgeSmall fridge fridgeUS freezerUpright freezerChest wineFridge'],
    ['Hottes', 'hoodCombo hoodFlat hoodCabinet hood hoodSlanted hoodIsland'],
    ['Petits appareils', 'microwave miniOven airFryer coffeeMaker kettle toaster standMixer'],
    ['Îlots & bar', 'islandSmall island dinette'], ['Autres', 'kitchenBin'],
  ],
  sdb: [
    ['Lavabos', 'handBasin sinkUnit sinkDouble'], ['Baignoires & douches', 'bathtub bathFree shower showerWalkIn showerCurtain'], ['WC', 'toilet toiletWall'],
    ['Rangements', 'bathColumn mirrorCabinet laundryBasket'], ['Linge & chauffage', 'washer washerTop dryer washerDryer waterHeater towelRadiator'],
  ],
  rangement: [
    ['Entrée', 'console halfMoonConsole hallUnit coatRack wallHooks'], ['Chaussures', 'shoeCabinet shoeSlim shoeBench'],
    ['Placards & étagères', 'storageLow storageUnit storageTall metalShelf wallCube wineRack clothesRail vacuum'],
    ['Linge & courses', 'dryingRack ironingBoard shoppingTrolley shoppingBag foldedChairs'],
  ],
};
// Meubles inspirés d'IKEA (js/ikea.js), en dernier : la recherche propose d'abord les modèles génériques.
CATEGORIES.push(['ikea', 'Suédois en kit']);
SECTIONS.ikea = IKEA_SECTIONS;
Object.assign(CATALOG, ikeaModels({ CATALOG, P, legs4, unit, shelves, bookRow, bedding, rep }));
// Marques françaises (js/marques.js) : une catégorie par marque, dessinées avec les meubles génériques ci-dessus.
CATEGORIES.push(...FRENCH_BRANDS.map(([cat, name]) => [cat, name]));
Object.assign(SECTIONS, FRENCH_SECTIONS);
Object.assign(CATALOG, frenchModels({ CATALOG, P, unit, sofa, legs4, bedding, rep }));
// Les catégories qui sont des marques : clé → [nom de la marque, meuble montré sur la carte]
export const BRANDS = new Map([['ikea', ['Suédois en kit', 'ikeaPoang']], ...FRENCH_BRANDS.map(([cat, name, pic]) => [cat, [name, pic]])]);

// Meubles d'une catégorie, regroupés : [[titre, [[type, def], …]], …] (titre vide = pas de sous-rubrique)
export function catalogSections(cat) {
  const left = new Map(Object.entries(CATALOG).filter(([, d]) => d.cat === cat));
  if (!SECTIONS[cat]) return [['', [...left]]];
  const out = SECTIONS[cat].map(([title, types]) => [title, types.split(' ').filter(t => left.has(t)).map(t => { const e = [t, left.get(t)]; left.delete(t); return e; })]);
  if (left.size) out.push(['Autres', [...left]]);
  return out.filter(([, l]) => l.length);
}

// --- Meubles créés dans l'atelier -------------------------------------------
// ct = { id, label, dims:[w,d,h], parts:{...}, shapes:[{ k:'box'|'cyl'|'sph', p, w, d, h, x, y, z, ry }] }
// Les formes sont exprimées pour la taille d'origine (dims) puis mises à l'échelle.
// Construit les formes d'un meuble de l'atelier (bloc, cylindre, boule, ou meuble du catalogue).
// sx/sy/sz : facteurs d'échelle quand le meuble posé est redimensionné.
export function buildShapes(k, shapes, sx = 1, sy = 1, sz = 1) {
  return shapes.map((s, i) => {
    const turned = Math.round((s.ry || 0) / 90) % 2 !== 0;
    const w = s.w * (turned ? sz : sx), d = s.d * (turned ? sx : sz), h = s.h * sy;
    let m;
    if (s.k === 'cat') {
      m = new THREE.Group();
      const def = CATALOG[s.t];
      if (def && !def.custom) def.build(makeKit(m, k.getMat, { handles: k.handles && !s.noHandles }), w, d, h);
      if (m.userData.hasHandles) { m.userData.catHandles = true; if (!s.noHandles) k.group.userData.hasHandles = true; }
      k.group.add(m);
    } else if (s.k === 'cyl') m = k.cyl(s.p, w / 2, w / 2, h, 0, 0, 0, 32, d / w);
    else if (s.k === 'sph') m = k.sph(s.p, 0.5, 0, h / 2, 0, w, h, d);
    else m = k.box(s.p, w, h, d, 0, 0, 0, s.r || 0);
    m.position.set(s.x * sx, s.y * sy, s.z * sz);
    m.rotation.y = (s.ry || 0) * Math.PI / 180;
    m.userData.shape = i;
    m.traverse(o => { o.userData.shape = i; });
    return m;
  });
}
export function shapeParts(shapes) { // couleurs utilisées par les formes
  const used = new Set();
  for (const s of shapes) {
    if (s.k === 'cat') Object.keys(CATALOG[s.t]?.parts || {}).forEach(p => used.add(p));
    else used.add(s.p);
  }
  return used;
}
export function registerCustom(ct) {
  CATALOG['custom:' + ct.id] = {
    label: ct.label, cat: 'perso', dims: ct.dims, parts: ct.parts, custom: ct.id, mount: ct.mount || 'floor',
    ...(ct.mount === 'wall' ? { y: ct.y ?? 1.2 } : {}),
    build(k, w, d, h) { buildShapes(k, ct.shapes, w / ct.dims[0], h / ct.dims[2], d / ct.dims[1]); },
  };
}
export function unregisterCustom(id) { delete CATALOG['custom:' + id]; }
