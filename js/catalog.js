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
  ['deco', 'Déco & lumières'], ['formes', 'Formes libres'],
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
    add,
  };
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
  plant: { label: 'Grande plante', cat: 'deco', dims: [0.55, 0.55, 1.3],
    parts: { main: P.cera('#c2693f', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#4f7a45', gloss: 0.2 } },
    build: plant },
  plantSmall: { label: 'Petite plante', cat: 'deco', mount: 'surface', dims: [0.25, 0.25, 0.4],
    parts: { main: P.cera('#f3efe6', 'Pot'), second: { label: 'Feuillage', mat: 'plastique', color: '#5b8a4d', gloss: 0.2 } },
    build: plant },
  mirror: { label: 'Miroir mural', cat: 'deco', mount: 'wall', y: 1.0, dims: [0.6, 0.03, 0.9],
    parts: { main: P.metal('#c9a227', 'Cadre') },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0, 0.01); k.box('mirror', w - 0.06, h - 0.06, 0.004, 0, 0.03, d / 2); } },
  floorMirror: { label: 'Miroir sur pied', cat: 'deco', dims: [0.5, 0.35, 1.7],
    parts: { main: P.bois('#1e1e1f', 'Cadre') },
    build(k, w, d, h) { const m = k.box('main', w, h, 0.03, 0, 0, 0, 0.01); const g = k.box('mirror', w - 0.05, h - 0.05, 0.004, 0, 0.025, 0.016); for (const o of [m, g]) { o.rotation.x = -0.12; } } },
  frame: { label: 'Tableau / cadre', cat: 'deco', mount: 'wall', y: 1.3, dims: [0.7, 0.03, 0.5],
    parts: { main: P.bois('#1e1e1f', 'Cadre'), second: { label: 'Image', mat: 'plastique', color: '#a4522e', gloss: 0.1 } },
    build(k, w, d, h) { k.box('main', w, h, d, 0, 0, 0); k.box('white', w - 0.04, h - 0.04, d, 0, 0.02, 0.002); k.box('second', w * 0.7, h * 0.65, d, 0, h * 0.175, 0.004); } },
  curtain: { label: 'Rideaux', cat: 'deco', mount: 'wall', y: 0, dims: [1.6, 0.12, 2.45],
    parts: { main: { label: 'Rideau', mat: 'tissu', color: '#ebe0c8', gloss: 0 }, second: P.metal('#1e1e1f', 'Tringle') },
    build(k, w, d, h) {
      const r = k.cyl('second', 0.01, 0.01, w + 0.2, 0, 0, 0, 8); r.rotation.z = Math.PI / 2; r.position.set((w + 0.2) / 2, h - 0.02, 0);
      const pw = Math.min(0.5, w * 0.25);
      for (const s of [-1, 1]) {
        const n = Math.max(3, Math.round(pw / 0.07));
        for (let i = 0; i < n; i++) k.cyl('main', 0.045, 0.05, h - 0.05, s * (w / 2 - pw / 2) + (i - (n - 1) / 2) * pw / n, 0, 0, 10, 0.7);
      }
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

// --- Meubles créés dans l'atelier -------------------------------------------
// ct = { id, label, dims:[w,d,h], parts:{...}, shapes:[{ k:'box'|'cyl'|'sph', p, w, d, h, x, y, z, ry }] }
// Les formes sont exprimées pour la taille d'origine (dims) puis mises à l'échelle.
export function registerCustom(ct) {
  CATALOG['custom:' + ct.id] = {
    label: ct.label, cat: 'perso', dims: ct.dims, parts: ct.parts, custom: ct.id, mount: ct.mount || 'floor',
    build(k, w, d, h) {
      const sx = w / ct.dims[0], sz = d / ct.dims[1], sy = h / ct.dims[2];
      for (const s of ct.shapes) {
        let m;
        if (s.k === 'cyl') m = k.cyl(s.p, s.w / 2 * sx, s.w / 2 * sx, s.h * sy, 0, 0, 0, 32, (s.d * sz) / (s.w * sx));
        else if (s.k === 'sph') m = k.sph(s.p, 0.5, 0, s.h * sy / 2, 0, s.w * sx, s.h * sy, s.d * sz);
        else m = k.box(s.p, s.w * sx, s.h * sy, s.d * sz, 0, 0, 0, s.r || 0);
        m.position.set(s.x * sx, s.y * sy, s.z * sz);
        m.rotation.y = (s.ry || 0) * Math.PI / 180;
      }
    },
  };
}
export function unregisterCustom(id) { delete CATALOG['custom:' + id]; }
