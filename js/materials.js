// Matières, textures procédurales et nuancier.
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Matières proposées. rough = [rugosité en mat, rugosité en brillant].
// ---------------------------------------------------------------------------
export const MATERIALS = {
  tissu:     { label: 'Tissu',     tex: 'fabric', rough: [1.0, 0.55], bump: 0.6 },
  voile:     { label: 'Voilage',   tex: 'fabric', rough: [0.95, 0.8], opacity: 0.55 },
  velours:   { label: 'Velours',   tex: 'velvet', rough: [0.95, 0.5], sheen: true },
  cuir:      { label: 'Cuir',      tex: 'leather', rough: [0.75, 0.3], bump: 0.25 },
  bois:      { label: 'Bois',      tex: 'wood', rough: [0.85, 0.2], bump: 0.15 },
  laque:     { label: 'Laqué',     rough: [0.5, 0.04], clearcoat: true },
  metal:     { label: 'Métal',     rough: [0.65, 0.08], metal: true },
  verre:     { label: 'Verre',     rough: [0.25, 0.0], glass: true },
  marbre:    { label: 'Marbre',    tex: 'marble', rough: [0.6, 0.05] },
  pierre:    { label: 'Pierre',    tex: 'concrete', rough: [0.95, 0.5], bump: 0.4 },
  rotin:     { label: 'Rotin / cannage', tex: 'rattan', rough: [0.95, 0.5], bump: 0.6 },
  bouclette: { label: 'Bouclette', tex: 'boucle', rough: [1.0, 0.7], bump: 1.2 },
  jute:      { label: 'Jute / corde', tex: 'jute', rough: [1.0, 0.7], bump: 0.9 },
  plastique: { label: 'Plastique', rough: [0.7, 0.15] },
  ceramique: { label: 'Céramique', rough: [0.4, 0.03], clearcoat: true },
};

// Matières pour les sols et les murs.
export const FLOOR_MATERIALS = {
  parquet:   { label: 'Parquet',   tex: 'planks', rough: [0.85, 0.2], scale: 2 },
  chevrons:  { label: 'Chevrons',  tex: 'herringbone', rough: [0.85, 0.2], scale: 1.2 },
  carrelage: { label: 'Carrelage', tex: 'tiles', rough: [0.6, 0.05], scale: 2.4 },
  tomettes:  { label: 'Tomettes',  tex: 'hex', rough: [0.85, 0.3], scale: 0.6 },
  beton:     { label: 'Béton ciré', tex: 'concrete', rough: [0.8, 0.15], scale: 3 },
  moquette:  { label: 'Moquette',  tex: 'carpet', rough: [1.0, 0.85], scale: 1 },
  marbre:    { label: 'Marbre',    tex: 'marble', rough: [0.5, 0.05], scale: 1.5 },
};
export const WALL_MATERIALS = {
  peinture:  { label: 'Peinture',  rough: [0.95, 0.35] },
  enduit:    { label: 'Enduit / chaux', tex: 'concrete', rough: [0.95, 0.6], scale: 2 },
  brique:    { label: 'Brique',    tex: 'bricks', rough: [0.95, 0.6], scale: 1 },
  lambris:   { label: 'Lambris bois', tex: 'panel', rough: [0.85, 0.3], scale: 1 },
  carrelage: { label: 'Faïence',   tex: 'tiles', rough: [0.5, 0.03], scale: 0.6 },
  papier:    { label: 'Papier peint médaillons', tex: 'wallpaper', rough: [0.9, 0.5], scale: 0.8 },
  rayures:   { label: 'Papier peint rayures', tex: 'wpStripes', rough: [0.9, 0.5], scale: 0.8 },
  feuilles:  { label: 'Papier peint feuillage', tex: 'wpLeaves', rough: [0.9, 0.5], scale: 1 },
  arches:    { label: 'Papier peint arches', tex: 'wpArches', rough: [0.9, 0.5], scale: 0.8 },
  geo:       { label: 'Papier peint géométrique', tex: 'wpGeo', rough: [0.9, 0.5], scale: 0.6 },
  fleurs:    { label: 'Papier peint fleuri', tex: 'wpFlowers', rough: [0.9, 0.5], scale: 0.7 },
  cannage:   { label: 'Papier peint cannage', tex: 'rattan', rough: [0.9, 0.5], scale: 0.5 },
  beton:     { label: 'Béton ciré', tex: 'concrete', rough: [0.7, 0.2], scale: 3 },
};

// ---------------------------------------------------------------------------
// Nuancier (sert aussi à donner un nom aux couleurs dans le prompt IA).
// ---------------------------------------------------------------------------
export const PALETTE = [
  ['#ffffff', 'blanc'], ['#f3efe6', 'blanc cassé'], ['#ebe0c8', 'crème'], ['#d9c4a3', 'beige'],
  ['#c8b28e', 'sable'], ['#9c8b7a', 'taupe'], ['#cfcfcc', 'gris clair'], ['#8e8e8c', 'gris'],
  ['#4a4b4d', 'anthracite'], ['#1e1e1f', 'noir'],
  ['#d8b98f', 'chêne clair'], ['#a9784d', 'chêne doré'], ['#6b4a33', 'noyer'], ['#4a3022', 'wengé'],
  ['#c2693f', 'terracotta'], ['#a4522e', 'rouille'], ['#a0643a', 'cognac'], ['#d6a23a', 'moutarde'],
  ['#ecd27a', 'jaune pâle'], ['#9fae95', 'vert sauge'], ['#7b8048', 'vert olive'], ['#2f4f3e', 'vert sapin'],
  ['#a9c8dc', 'bleu ciel'], ['#2e5d6b', 'bleu canard'], ['#24314f', 'bleu nuit'], ['#5a7fa8', 'bleu jean'],
  ['#e5c1bd', 'rose poudré'], ['#b8807d', 'vieux rose'], ['#6e2430', 'bordeaux'], ['#b6a6c9', 'lilas'],
  ['#c9a227', 'laiton'], ['#b87333', 'cuivre'],
];

export function colorName(hex) {
  const c = new THREE.Color(hex);
  let best = null, bd = Infinity;
  for (const [h, name] of PALETTE) {
    const p = new THREE.Color(h);
    const d = (c.r - p.r) ** 2 * 0.3 + (c.g - p.g) ** 2 * 0.59 + (c.b - p.b) ** 2 * 0.11;
    if (d < bd) { bd = d; best = name; }
  }
  return best;
}
export function glossName(g) {
  return g < 0.25 ? 'mat' : g < 0.6 ? 'satiné' : 'brillant';
}

// ---------------------------------------------------------------------------
// Textures procédurales (dessinées dans un canvas, en niveaux de gris clairs :
// la couleur choisie vient se multiplier dessus).
// ---------------------------------------------------------------------------
const texCache = {};
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function canvasTex(name, size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  draw(g, size, rnd(12345 + name.length * 77));
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function noise(g, s, r, a, n, size = 1) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${a})`;
    g.fillRect(r() * s, r() * s, size, size);
  }
}
const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

const DRAW = {
  fabric(g, s, r) {
    g.fillStyle = gray(235); g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) { g.fillStyle = gray(205 + r() * 30, 0.5); g.fillRect(0, y, s, 1); }
    for (let x = 0; x < s; x += 2) { g.fillStyle = gray(205 + r() * 30, 0.4); g.fillRect(x, 0, 1, s); }
    noise(g, s, r, 0.08, 3000);
  },
  velvet(g, s, r) {
    g.fillStyle = gray(232); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      const gr = g.createRadialGradient(r() * s, r() * s, 0, r() * s, r() * s, 60 + r() * 80);
      gr.addColorStop(0, gray(255, 0.15)); gr.addColorStop(1, gray(200, 0));
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    noise(g, s, r, 0.06, 4000);
  },
  leather(g, s, r) {
    g.fillStyle = gray(230); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2500; i++) {
      g.strokeStyle = gray(190 + r() * 40, 0.35);
      g.beginPath(); const x = r() * s, y = r() * s;
      g.arc(x, y, 1 + r() * 3, 0, Math.PI * 2); g.stroke();
    }
  },
  wood(g, s, r) {
    g.fillStyle = gray(225); g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 1) {
      const v = 200 + Math.sin(y * 0.15 + Math.sin(y * 0.02) * 6) * 18 + r() * 10;
      g.fillStyle = gray(v | 0, 0.6); g.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 30; i++) { g.fillStyle = gray(170, 0.25); g.fillRect(r() * s, r() * s, 40 + r() * 120, 1); }
  },
  rattan(g, s, r) {
    g.fillStyle = gray(225); g.fillRect(0, 0, s, s);
    g.strokeStyle = gray(150, 0.7); g.lineWidth = 2;
    const st = s / 16;
    for (let i = -16; i < 32; i++) {
      g.beginPath(); g.moveTo(i * st, 0); g.lineTo(i * st + s, s); g.stroke();
      g.beginPath(); g.moveTo(i * st, s); g.lineTo(i * st + s, 0); g.stroke();
    }
    for (let i = 0; i < 16; i++) { g.strokeStyle = gray(170, 0.5); g.beginPath(); g.moveTo(0, i * st); g.lineTo(s, i * st); g.stroke(); }
  },
  boucle(g, s, r) {
    g.fillStyle = gray(236); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const x = r() * s, y = r() * s, rad = 1.5 + r() * 2.5;
      g.strokeStyle = gray((185 + r() * 70) | 0, 0.55); g.lineWidth = 1.2;
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.stroke();
    }
  },
  jute(g, s, r) {
    g.fillStyle = gray(200); g.fillRect(0, 0, s, s);
    const n = 16, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const horiz = (i + j) % 2 === 0;
      const gr = horiz ? g.createLinearGradient(0, j * t, 0, j * t + t) : g.createLinearGradient(i * t, 0, i * t + t, 0);
      gr.addColorStop(0, gray(150)); gr.addColorStop(0.5, gray((230 + r() * 20) | 0)); gr.addColorStop(1, gray(150));
      g.fillStyle = gr; g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2);
    }
    noise(g, s, r, 0.15, 8000);
  },
  marble(g, s, r) {
    g.fillStyle = gray(245); g.fillRect(0, 0, s, s);
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = gray(130 + r() * 60, 0.25 + r() * 0.3); g.lineWidth = 0.5 + r() * 2;
      g.beginPath(); let x = r() * s, y = 0; g.moveTo(x, y);
      while (y < s) { x += (r() - 0.5) * 40; y += 10 + r() * 20; g.lineTo(x, y); }
      g.stroke();
    }
    noise(g, s, r, 0.04, 2000, 2);
  },
  concrete(g, s, r) {
    g.fillStyle = gray(228); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++) {
      const x = r() * s, y = r() * s, rad = 20 + r() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, gray(r() > 0.5 ? 250 : 200, 0.25)); gr.addColorStop(1, gray(220, 0));
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    noise(g, s, r, 0.1, 6000);
  },
  carpet(g, s, r) { g.fillStyle = gray(228); g.fillRect(0, 0, s, s); noise(g, s, r, 0.25, 30000); },
  planks(g, s, r) {
    // 1 tuile = 2 m : lames de 20 cm × 1 m
    const rows = 10, lw = s / rows;
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * s / 4 + r() * s / 4;
      for (let k = -1; k < 2; k++) {
        const x = off + k * s / 2;
        const base = 200 + r() * 40;
        g.fillStyle = gray(base | 0); g.fillRect(x, i * lw, s / 2, lw);
        for (let y = 0; y < lw; y += 2) {
          g.fillStyle = gray((base - 15 + Math.sin(y * 0.6 + i) * 10) | 0, 0.4); g.fillRect(x, i * lw + y, s / 2, 1);
        }
        g.fillStyle = gray(120, 0.8); g.fillRect(x, i * lw, 1.5, lw);
      }
      g.fillStyle = gray(120, 0.8); g.fillRect(0, i * lw, s, 1.5);
    }
  },
  herringbone(g, s, r) {
    g.fillStyle = gray(210); g.fillRect(0, 0, s, s);
    const L = s / 4, W = L / 4;
    g.save();
    for (let i = -8; i < 16; i++) for (let j = -8; j < 16; j++) {
      const x = i * W * 2 + j * W, y = j * W * 2 - i * 0;
      for (const flip of [0, 1]) {
        g.save(); g.translate(x + flip * W, y + flip * W);
        g.rotate(flip ? -Math.PI / 4 : Math.PI / 4);
        g.fillStyle = gray((190 + r() * 50) | 0); g.fillRect(0, 0, L, W);
        g.strokeStyle = gray(120, 0.7); g.lineWidth = 1; g.strokeRect(0, 0, L, W);
        g.restore();
      }
    }
    g.restore();
  },
  tiles(g, s, r) {
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = gray((232 + r() * 14) | 0); g.fillRect(i * t, j * t, t, t);
    }
    g.fillStyle = gray(170); for (let i = 0; i <= n; i++) { g.fillRect(i * t - 1.5, 0, 3, s); g.fillRect(0, i * t - 1.5, s, 3); }
  },
  hex(g, s, r) {
    g.fillStyle = gray(160); g.fillRect(0, 0, s, s);
    const R = s / 6, h = Math.sqrt(3) * R;
    for (let i = -1; i < 5; i++) for (let j = -1; j < 5; j++) {
      const cx = i * 1.5 * R, cy = j * h + (i % 2 ? h / 2 : 0);
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.lineTo(cx + (R - 2) * Math.cos(a), cy + (R - 2) * Math.sin(a)); }
      g.closePath(); g.fillStyle = gray((205 + r() * 40) | 0); g.fill();
    }
  },
  bricks(g, s, r) {
    g.fillStyle = gray(200); g.fillRect(0, 0, s, s);
    const rows = 16, bh = s / rows, bw = s / 4;
    for (let i = 0; i < rows; i++) for (let k = -1; k < 5; k++) {
      const x = k * bw + (i % 2) * bw / 2;
      g.fillStyle = gray((185 + r() * 60) | 0); g.fillRect(x + 2, i * bh + 2, bw - 4, bh - 4);
    }
    noise(g, s, r, 0.1, 5000);
  },
  panel(g, s, r) {
    const n = 8, w = s / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = gray((215 + r() * 25) | 0); g.fillRect(i * w, 0, w, s);
      g.fillStyle = gray(140, 0.8); g.fillRect(i * w, 0, 2, s);
    }
  },
  wallpaper(g, s, r) {
    g.fillStyle = gray(240); g.fillRect(0, 0, s, s);
    g.strokeStyle = gray(185, 0.9); g.lineWidth = 3;
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = i * t + t / 2, cy = j * t + t / 2;
      g.beginPath(); g.ellipse(cx, cy, t * 0.18, t * 0.34, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx, cy - t * 0.34); g.lineTo(cx, cy + t * 0.34); g.stroke();
    }
  },
  wpStripes(g, s) {
    g.fillStyle = gray(242); g.fillRect(0, 0, s, s);
    const n = 8, t = s / n;
    for (let i = 0; i < n; i++) { g.fillStyle = gray(i % 2 ? 214 : 242); g.fillRect(i * t, 0, t * (i % 2 ? 0.55 : 1), s); }
    g.fillStyle = gray(200); for (let i = 1; i < n; i += 2) g.fillRect(i * t + t * 0.7, 0, 3, s);
  },
  wpLeaves(g, s, r) {
    g.fillStyle = gray(240); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) {
      const x = r() * s, y = r() * s, a = r() * Math.PI * 2, L = s * (0.09 + r() * 0.07);
      for (const [dx, dy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) {
        g.save(); g.translate(x + dx, y + dy); g.rotate(a);
        g.fillStyle = gray(150 + Math.floor(r() * 50), 0.85);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.35, L, 0); g.quadraticCurveTo(L * 0.5, L * 0.35, 0, 0); g.fill();
        g.strokeStyle = gray(235, 0.7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0); g.stroke();
        g.restore();
      }
    }
  },
  wpArches(g, s) {
    g.fillStyle = gray(238); g.fillRect(0, 0, s, s);
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = i * t + t / 2 + (j % 2 ? t / 2 : 0), by = j * t + t * 0.92, w = t * 0.36;
      for (const ox of [0, -s, s]) {
        g.fillStyle = gray(j % 2 ? 205 : 190);
        g.beginPath(); g.moveTo(cx + ox - w, by); g.lineTo(cx + ox - w, by - t * 0.45); g.arc(cx + ox, by - t * 0.45, w, Math.PI, 0); g.lineTo(cx + ox + w, by); g.fill();
      }
    }
  },
  wpGeo(g, s) {
    g.fillStyle = gray(240); g.fillRect(0, 0, s, s);
    g.strokeStyle = gray(170); g.lineWidth = 3;
    const n = 6, t = s / n;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = i * t, y = j * t;
      g.beginPath(); g.moveTo(x, y - t / 2); g.lineTo(x + t / 2, y); g.lineTo(x, y + t / 2); g.lineTo(x - t / 2, y); g.closePath(); g.stroke();
      g.fillStyle = gray(200); g.beginPath(); g.arc(x + t / 2, y + t / 2, 4, 0, Math.PI * 2); g.fill();
    }
  },
  wpFlowers(g, s, r) {
    g.fillStyle = gray(242); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 18; i++) {
      const x = r() * s, y = r() * s, R = s * (0.025 + r() * 0.025), tone = 160 + Math.floor(r() * 50);
      for (const [dx, dy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) {
        g.fillStyle = gray(tone);
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.ellipse(x + dx + Math.cos(a) * R, y + dy + Math.sin(a) * R, R * 0.75, R * 0.5, a, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = gray(120); g.beginPath(); g.arc(x + dx, y + dy, R * 0.35, 0, Math.PI * 2); g.fill();
      }
    }
  },
};

// Petite image (dataURL) d'une texture, pour les aperçus dans les boutons
const previewCache = {};
export function texturePreview(name) {
  if (!name || !DRAW[name]) return null;
  if (!previewCache[name]) {
    const src = getTexture(name).image, c = document.createElement('canvas'); c.width = c.height = 64;
    c.getContext('2d').drawImage(src, 0, 0, 256, 256, 0, 0, 64, 64);
    previewCache[name] = c.toDataURL();
  }
  return previewCache[name];
}
export function getTexture(name) {
  if (!name) return null;
  if (!texCache[name]) texCache[name] = canvasTex(name, 512, DRAW[name]);
  return texCache[name];
}

// ---------------------------------------------------------------------------
// Fabrique de matériaux Three.js.
// spec = { mat, color, gloss } ; kind = 'item' | 'floor' | 'wall'
// ---------------------------------------------------------------------------
export function makeMaterial(spec, kind = 'item') {
  const table = kind === 'floor' ? FLOOR_MATERIALS : kind === 'wall' ? WALL_MATERIALS : MATERIALS;
  const def = table[spec.mat] || Object.values(table)[0];
  const gloss = spec.gloss ?? 0.3;
  const rough = THREE.MathUtils.lerp(def.rough[0], def.rough[1], gloss);
  const params = { color: new THREE.Color(spec.color || '#cccccc'), roughness: rough, metalness: def.metal ? 1 : 0 };
  let tex = getTexture(def.tex);
  if (tex && def.scale && def.scale !== 1) { tex = tex.clone(); tex.repeat.set(1 / def.scale, 1 / def.scale); }
  if (tex) { params.map = tex; if (def.bump) { params.bumpMap = tex; params.bumpScale = def.bump; } }
  let m;
  if (def.clearcoat || def.sheen) {
    m = new THREE.MeshPhysicalMaterial(params);
    if (def.clearcoat) { m.clearcoat = gloss; m.clearcoatRoughness = 0.1; }
    if (def.sheen) { m.sheen = 1; m.sheenRoughness = 0.6; m.sheenColor = new THREE.Color(spec.color).offsetHSL(0, 0, 0.15); }
  } else {
    m = new THREE.MeshStandardMaterial(params);
  }
  if (def.opacity) { m.transparent = true; m.opacity = def.opacity; m.side = THREE.DoubleSide; m.depthWrite = false; }
  if (def.glass) { m.transparent = true; m.opacity = 0.3; m.envMapIntensity = 1.5; m.depthWrite = false; }
  return m;
}

// UV « en mètres » : projection selon l'axe dominant de la normale, pour que
// les textures gardent la même échelle quelle que soit la taille de l'objet.
export function meterUV(geo) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
