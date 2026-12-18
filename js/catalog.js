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

export const CATEGORIES = [
  ['perso', 'Mes créations'],
  ['salon', 'Salon'], ['repas', 'Repas'], ['chambre', 'Chambre'], ['bureau', 'Bureau'],
  ['cuisine', 'Cuisine'], ['sdb', 'Salle de bain'], ['rangement', 'Rangement & entrée'],
  ['deco', 'Déco & lumières'], ['rideaux', 'Rideaux & stores'], ['plantes', 'Plantes'], ['exterieur', 'Balcon & jardin'], ['formes', 'Formes libres'],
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
export function makeKit(group, getMat) {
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
    group, getMat,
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

function sofa(k, w, d, h, { cushions, chaise = 0 } = {}) {
  const legH = 0.1, aw = Math.min(0.2, w * 0.12), seatTop = 0.44;
  const baseD = chaise ? Math.min(0.95, d) : d;
  const bz = -d / 2 + baseD / 2;
  legs4(k, 'second', w, d, legH, 0.07, 0.022);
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
    const armD = (chaise && s === 1) ? d : baseD;
    k.box('main', aw, 0.62 - legH, armD, s * (w / 2 - aw / 2), legH, -d / 2 + armD / 2, 0.05);
  }
  if (chaise) {
    const cwid = Math.min(0.9, w - 2 * aw), x = w / 2 - aw - cwid / 2, cd = d - baseD;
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
      k.box(handle, Math.min(0.2, w * 0.3), 0.015, 0.02, 0, y0 + i * dh + dh * 0.6, fz + 0.02);
    }
  } else {
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      const x = -w / 2 + dw * (i + 0.5);
      k.box('main', dw - 0.008, bh - 0.008, 0.02, x, y0 + 0.004, fz, 0.004);
      const hx = doors === 1 ? x + dw / 2 - 0.05 : x + (i % 2 ? -1 : 1) * (dw / 2 - 0.04);
      k.box(handle, 0.015, Math.min(0.18, bh * 0.25), 0.02, hx, y0 + bh * 0.5, fz + 0.02);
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
  k.box('chrome', Math.min(0.3, w * 0.5), 0.015, 0.025, 0, h - top - 0.08, fz + 0.01);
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
    parts: { main: P.bois('#ffffff', 'Plateau'), second: P.metal('#c9a227', 'Pieds') },
    build(k, w, d, h) { k.box('main', w, 0.12, d, 0, h - 0.12, 0, 0.01); legs4(k, 'second', w, d, h - 0.12, 0.04, 0.014); k.box('second', w * 0.4, 0.012, 0.015, 0, h - 0.07, d / 2 + 0.005); } },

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
      k.box('chrome', w * 0.7, 0.02, 0.03, 0, 0.18 + h * 0.5, d / 2 + 0.03);
    } },
  kitchenWall: { label: 'Meuble haut cuisine', cat: 'cuisine', mount: 'wall', y: 1.45, dims: [0.6, 0.35, 0.7],
    parts: { main: P.laque('#f3efe6', 'Façades'), second: P.metal('#c9c9c9', 'Poignées') },
    build: (k, w, d, h) => cabinet(k, w, d, h, { y0: 0, doors: w > 0.7 ? 2 : 1 }) },
  hood: { label: 'Hotte', cat: 'cuisine', mount: 'wall', y: 1.55, dims: [0.6, 0.5, 0.9],
    parts: { main: { label: 'Hotte', mat: 'metal', color: '#cfcfcc', gloss: 0.6 } },
    build(k, w, d, h) { k.box('main', w, 0.12, d, 0, 0, 0); k.box('main', 0.26, h - 0.12, 0.26, 0, 0.12, -d / 2 + 0.13); } },
  fridge: { label: 'Réfrigérateur', cat: 'cuisine', dims: [0.6, 0.65, 1.85],
    parts: { main: P.laque('#e9e9e7', 'Carrosserie'), second: P.metal('#9a9a9a', 'Poignées') },
    build(k, w, d, h) {
      k.box('main', w, h, d - 0.04, 0, 0, -0.02, 0.02);
      k.box('main', w - 0.005, h * 0.64, 0.04, 0, h * 0.36, d / 2 - 0.02, 0.01);
      k.box('main', w - 0.005, h * 0.35 - 0.01, 0.04, 0, 0.01, d / 2 - 0.02, 0.01);
      k.box('second', 0.02, 0.35, 0.03, w / 2 - 0.05, h * 0.4, d / 2 + 0.01);
      k.box('second', 0.02, 0.25, 0.03, w / 2 - 0.05, h * 0.05 + 0.05, d / 2 + 0.01);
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
export function buildFurniture(type, w, d, h, getMat) {
  const def = CATALOG[type];
  const group = new THREE.Group();
  const k = _makeKit(group, getMat);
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
      if (def && !def.custom) def.build(makeKit(m, k.getMat), w, d, h);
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
