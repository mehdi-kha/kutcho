// Dessin des veines de bois des meubles : chêne, noyer, pin, bois brut, contreplaqué.
//
// Comme dans patterns.js, chaque fonction dessine en gris un carré d'un mètre qui se répète sans raccord,
// et la couleur choisie se multiplie dessus. Les veines suivent la largeur du carré (horizontales) ;
// `angle` les redresse dans materials.js.
// g = contexte 2D, s = côté en pixels, r = hasard reproductible (0 à 1).
const TAU = Math.PI * 2, STEPS = 4096;
const SIN = Float32Array.from({ length: STEPS + 1 }, (_, i) => Math.sin(i / STEPS * TAU));
const sin = turns => SIN[(turns - Math.floor(turns)) * STEPS | 0]; // en tours, plus rapide que Math.sin
const near = d => d - Math.round(d); // écart le plus court d'un bord à l'autre du carré
const mod = (a, n) => ((a % n) + n) % n;

// Bruit doux qui se raccorde : nx × ny valeurs au hasard, reliées en courbe
function softNoise(r, nx, ny) {
  const v = Float32Array.from({ length: nx * ny }, () => r() * 2 - 1);
  return (x, y) => {
    const fx = x * nx, fy = y * ny, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty);
    const x0 = mod(ix, nx), x1 = (x0 + 1) % nx, y0 = mod(iy, ny) * nx, y1 = (mod(iy, ny) + 1) % ny * nx;
    const a = v[y0 + x0] + (v[y0 + x1] - v[y0 + x0]) * tx, b = v[y1 + x0] + (v[y1 + x1] - v[y1 + x0]) * tx;
    return a + (b - a) * ty;
  };
}

// Le carré est fait de `boards` planches côte à côte. Dans chacune, les veines dessinent de longues ogives autour
// du cœur du bois, puis filent droit sur les bords.
// rings : nombre de veines par mètre en travers ; arch : ouverture des ogives, en mètres ; bend : ondulation
// dark  : force des veines ; sharp : finesse du trait sombre ; fibre : petites stries ; cloud : zones claires et foncées
// shade : écart de teinte d'une planche à l'autre ; knots : nombre de nœuds
function grain(g, s, r, { base, boards, rings, arch, bend, dark, sharp, fibre, cloud, shade = 0, knots = 0 }) {
  const wave = softNoise(r, 3, 6), wobble = softNoise(r, 8, 30), tone = softNoise(r, 2, 7);
  const strand = softNoise(r, 7, s / 4), hair = softNoise(r, 22, s / 2);
  const planks = Array.from({ length: boards }, (_, i) => ({
    heart: (i + 0.2 + r() * 0.6) / boards, from: r(), arch: arch * (0.5 + r()), start: r(), tint: (r() - 0.5) * 2 * shade,
  }));
  const shift = r(), spots = Array.from({ length: knots }, (_, i) => ({ x: (shift + i * 0.618) % 1, y: (i + 0.3 + r() * 0.4) / knots, size: 0.006 + r() * 0.007 }));
  const im = g.createImageData(s, s), d = im.data;
  for (let j = 0, o = 0; j < s; j++) for (let i = 0; i < s; i++, o += 4) {
    const x = i / s, y = j / s, p = planks[Math.floor(y * boards)];
    const across = y - p.heart + bend * wave(x, y), open = p.arch * (0.5 - 0.5 * sin(x + p.from));
    let turn = p.start + rings * Math.sqrt(across * across + open * open) + 0.25 * wobble(x, y), knot = 0;
    for (const k of spots) {
      const dx = near(x - k.x) / k.size, dy = near(y - k.y) / k.size, wide = dx * dx / 30 + dy * dy / 8;
      if (wide < 6) turn += 1.2 * Math.exp(-wide); // les veines contournent le nœud
      const q = Math.sqrt(dx * dx / 1.7 + dy * dy);
      if (q < 1.5) knot = Math.max(knot, Math.min(1, (1.5 - q) * 1.6) * (0.7 + 0.2 * sin(q * 2.2)));
    }
    const line = Math.pow(0.5 + 0.5 * sin(turn), sharp); // 1 au plus sombre de la veine
    const v = base + p.tint + cloud * tone(x, y) - dark * line + fibre * (strand(x, y) + 0.7 * hair(x, y));
    d[o] = d[o + 1] = d[o + 2] = v + (100 - v) * knot; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
// Petits traits dans le sens du fil : pores du chêne, fentes du bois brut
function dashes(g, s, r, n, { long, thick, alpha, tone = 90 }) {
  for (let i = 0; i < n; i++) {
    const x = r() * s, y = r() * s, l = s * long * (0.3 + r()), h = Math.max(1, s * thick * (0.5 + r()));
    g.fillStyle = `rgba(${tone},${tone},${tone},${alpha * (0.4 + r() * 0.6)})`;
    for (const ox of [0, -s]) g.fillRect(x + ox, y, l, h);
  }
}

export const GRAINS = {
  grainOak(g, s, r) {
    grain(g, s, r, { base: 236, boards: 5, rings: 85, arch: 0.07, bend: 0.012, dark: 30, sharp: 2, fibre: 10, cloud: 5, shade: 5 });
    dashes(g, s, r, 5200, { long: 0.014, thick: 0.0009, alpha: 0.3 });
  },
  grainWalnut(g, s, r) {
    grain(g, s, r, { base: 243, boards: 4, rings: 62, arch: 0.09, bend: 0.03, dark: 66, sharp: 2.4, fibre: 14, cloud: 22, shade: 9 });
    dashes(g, s, r, 1800, { long: 0.02, thick: 0.0009, alpha: 0.3, tone: 70 });
  },
  grainPine(g, s, r) {
    grain(g, s, r, { base: 243, boards: 8, rings: 78, arch: 0.05, bend: 0.008, dark: 48, sharp: 3, fibre: 5, cloud: 4, shade: 6, knots: 7 });
  },
  grainRaw(g, s, r) {
    grain(g, s, r, { base: 226, boards: 5, rings: 95, arch: 0.06, bend: 0.02, dark: 50, sharp: 1.5, fibre: 26, cloud: 18, shade: 14, knots: 4 });
    dashes(g, s, r, 70, { long: 0.16, thick: 0.0018, alpha: 0.75, tone: 60 });
  },
  grainPly(g, s, r) { // bois déroulé : de grandes flammes larges et pâles
    grain(g, s, r, { base: 238, boards: 2, rings: 34, arch: 0.24, bend: 0.05, dark: 30, sharp: 1.5, fibre: 6, cloud: 6, shade: 2 });
    dashes(g, s, r, 1500, { long: 0.01, thick: 0.0009, alpha: 0.22 });
  },
};
