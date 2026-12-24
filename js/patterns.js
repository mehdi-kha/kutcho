// Dessin des motifs de sols et de murs : parquets, carrelages, papiers peints.
//
// Chaque fonction dessine un carré qui se répète sans raccord visible, en gris :
//  - le fond et ses nuances en gris clair (au-dessus de 185) : la couleur choisie se multiplie dessus ;
//  - les joints ou le motif en gris foncé : c'est la partie que « Couleur du motif » remplace
//    (le seuil est réglé par `split` dans materials.js).
// g = contexte 2D, s = côté en pixels, r = hasard reproductible (0 à 1).
const gray = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
const TAU = Math.PI * 2;
const fill = (g, s, v) => { g.fillStyle = gray(v); g.fillRect(0, 0, s, s); };
// Dessine aussi les copies qui dépassent d'un bord, pour que le motif se raccorde
function wrap(g, s, x, y, reach, draw) {
  for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
    const cx = x + dx, cy = y + dy;
    if (cx + reach < 0 || cx - reach > s || cy + reach < 0 || cy - reach > s) continue;
    g.save(); g.translate(cx, cy); draw(); g.restore();
  }
}
function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }

// Une lame de bois posée en (0, 0) : veinage dans le sens de la longueur, rainure autour
function board(g, w, h, tone, seed, joint) {
  g.fillStyle = gray(tone); g.fillRect(0, 0, w, h);
  const long = w >= h, across = long ? h : w, along = long ? w : h, step = Math.max(1.5, across / 14);
  for (let i = step / 2; i < across; i += step) {
    g.fillStyle = gray(tone - 12 + Math.sin(i / step * 1.7 + seed * 9) * 8, 0.45);
    const a = ((seed * 7 + i / across * 3) % 1) * along * 0.4, l = along * (0.45 + ((seed * 13 + i) % 1) * 0.5);
    if (long) g.fillRect(a, i, Math.min(l, along - a), step * 0.45); else g.fillRect(i, a, step * 0.45, Math.min(l, along - a));
  }
  g.strokeStyle = gray(110); g.lineWidth = joint; g.strokeRect(0, 0, w, h);
}
const woodTone = r => 202 + r() * 42;

// Carreaux en ciment : un quart de motif par carreau, tourné pour former des rosaces
function cement(g, s, n, quarter) {
  const t = s / n;
  fill(g, s, 244);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.save(); g.translate(i * t, j * t); g.beginPath(); g.rect(0, 0, t, t); g.clip();
    if (i % 2) { g.translate(t, 0); g.scale(-1, 1); }
    if (j % 2) { g.translate(0, t); g.scale(1, -1); }
    quarter(t); g.restore();
  }
  g.strokeStyle = gray(200); g.lineWidth = s / 400;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, s); g.moveTo(0, i * t); g.lineTo(s, i * t); g.stroke(); }
}
// Rangées de carreaux rectangulaires (décalées d'une fraction de carreau à chaque rangée)
function courses(g, s, r, { cols, rows, shift = 0, joint = 0.005, lo = 226, hi = 250, glaze = 0 }) {
  const w = s / cols, h = s / rows, j = s * joint;
  fill(g, s, 130);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const v = lo + r() * (hi - lo), px = x * w + (y * shift % 1) * w;
    for (const ox of [0, -s]) {
      g.fillStyle = gray(v); g.fillRect(px + ox + j / 2, y * h + j / 2, w - j, h - j);
      if (!glaze) continue;
      const gr = g.createLinearGradient(px + ox, y * h, px + ox + w, y * h + h); // émail irrégulier
      gr.addColorStop(0, gray(255, glaze * (0.4 + r() * 0.6))); gr.addColorStop(0.6, gray(255, 0)); gr.addColorStop(1, gray(188, glaze * 0.6));
      g.fillStyle = gr; g.fillRect(px + ox + j / 2, y * h + j / 2, w - j, h - j);
    }
  }
}
function leaf(g, L, w, v) {
  g.fillStyle = gray(v); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -w, L, 0); g.quadraticCurveTo(L * 0.45, w, 0, 0); g.fill();
}

export const PATTERNS = {
  // --- Parquets ---
  woodNarrow(g, s, r) { // 16 rangées de lames fines, longueurs variées
    const rows = 16, h = s / rows;
    for (let i = 0; i < rows; i++) {
      const off = r() * s, cut = s * (0.4 + r() * 0.2);
      for (const [x, w] of [[off, cut], [off + cut, s - cut]]) {
        const tone = woodTone(r), seed = r();
        for (const k of [0, -s, -2 * s]) { g.save(); g.translate(x + k, i * h); board(g, w, h, tone, seed, s / 420); g.restore(); }
      }
    }
  },
  woodHerring(g, s, r) { // bâtons rompus : lames 5 fois plus longues que larges
    const n = 5, N = 4 * n, u = s / N;
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) {
      const a = woodTone(r), b = woodTone(r), sa = r(), sb = r();
      wrap(g, s, (i + 2 * n * j) % N * u, i * u, n * u, () => board(g, n * u, u, a, sa, s / 500));
      wrap(g, s, i * u, ((i - 2 * n + 1 + 2 * n * j + 2 * N) % N) * u, n * u, () => board(g, u, n * u, b, sb, s / 500));
    }
  },
  woodChevron(g, s, r) { // point de Hongrie : lames coupées en biais
    const cols = 4, rows = 16, w = s / cols, h = s / rows, rise = w * 0.75;
    for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) {
      const v = woodTone(r), up = c % 2 ? 1 : -1, y0 = up > 0 ? 0 : rise, y1 = up > 0 ? rise : 0;
      wrap(g, s, c * w, k * h, w * 2, () => {
        poly(g, [[0, y0], [w, y1], [w, y1 + h], [0, y0 + h]]); g.fillStyle = gray(v); g.fill();
        g.strokeStyle = gray(v - 14, 0.5); g.lineWidth = s / 900;
        for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(0, y0 + h * q / 6); g.lineTo(w, y1 + h * q / 6); g.stroke(); }
        g.strokeStyle = gray(110); g.lineWidth = s / 460; poly(g, [[0, y0], [w, y1], [w, y1 + h], [0, y0 + h]]); g.stroke();
      });
    }
  },
  woodBasket(g, s, r) { // damier de petites lames, tournées un carré sur deux
    const n = 6, t = s / n, k = 5;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let q = 0; q < k; q++) {
      g.save(); const v = woodTone(r), seed = r();
      if ((i + j) % 2) { g.translate(i * t, j * t + q * t / k); board(g, t, t / k, v, seed, s / 560); }
      else { g.translate(i * t + q * t / k, j * t); board(g, t / k, t, v, seed, s / 560); }
      g.restore();
    }
  },
  woodVersailles(g, s, r) { // un grand panneau : cadre et lames croisées en diagonale
    const f = s * 0.09, q = s / 2;
    g.save(); g.beginPath(); g.rect(f, f, s - 2 * f, s - 2 * f); g.clip();
    g.translate(q, q); g.rotate(Math.PI / 4);
    const u = s * 0.09, step = u * 2.9;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      g.save(); g.translate(i * step + u / 2, j * step + u / 2); board(g, step - u, step - u, woodTone(r) - 8, r(), s / 420); g.restore();
    }
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { // tressage : une lame passe dessus, l'autre dessous
      const over = (i + j) % 2 === 0;
      g.save(); g.translate(i * step - u / 2, j * step - u / 2);
      if (over) { g.translate(-(step - u), 0); board(g, 2 * step - u, u, woodTone(r), r(), s / 420); }
      else { g.translate(0, -(step - u)); board(g, u, 2 * step - u, woodTone(r), r(), s / 420); }
      g.restore();
    }
    g.restore();
    for (let k = 0; k < 4; k++) { g.save(); g.translate(q, q); g.rotate(k * Math.PI / 2); g.translate(-q, -q); board(g, s - f, f, woodTone(r), r(), s / 420); g.restore(); }
  },
  battens(g, s, r) { // tasseaux : lattes en relief séparées par une ombre
    const n = 12, t = s / n;
    fill(g, s, 70);
    for (let i = 0; i < n; i++) {
      g.save(); g.translate(i * t, 0); board(g, t * 0.66, s, woodTone(r), r(), 0);
      const gr = g.createLinearGradient(0, 0, t * 0.66, 0); gr.addColorStop(0, gray(255, 0.35)); gr.addColorStop(0.4, gray(255, 0)); gr.addColorStop(1, gray(185, 0.55));
      g.fillStyle = gr; g.fillRect(0, 0, t * 0.66, s); g.restore();
    }
  },
  // --- Carrelages ---
  tilesOffset(g, s, r) { courses(g, s, r, { cols: 2, rows: 4, shift: 0.5, joint: 0.008 }); },
  metro(g, s, r) {
    courses(g, s, r, { cols: 4, rows: 8, shift: 0.5, joint: 0.008, lo: 236, hi: 248 });
    const w = s / 4, h = s / 8; // biseau clair en haut, ombre en bas
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      const px = x * w + (y % 2) * w / 2;
      g.fillStyle = gray(255, 0.8); g.fillRect(px + w * 0.05, y * h + h * 0.09, w * 0.9, h * 0.07);
      g.fillStyle = gray(200, 0.8); g.fillRect(px + w * 0.05, y * h + h * 0.84, w * 0.9, h * 0.07);
    }
  },
  tilesStacked(g, s, r) { courses(g, s, r, { cols: 8, rows: 2, joint: 0.012, lo: 222, hi: 250, glaze: 0.4 }); },
  zellige(g, s, r) { courses(g, s, r, { cols: 8, rows: 8, joint: 0.006, lo: 196, hi: 252, glaze: 0.7 }); },
  mosaic(g, s, r) { courses(g, s, r, { cols: 16, rows: 16, joint: 0.009, lo: 200, hi: 252 }); },
  checker(g, s, r) {
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = gray((i + j) % 2 ? 62 : 238 + r() * 12); g.fillRect(i * t, j * t, t, t); }
    g.fillStyle = gray(190); for (let i = 0; i <= n; i++) { g.fillRect(i * t - s / 640, 0, s / 320, s); g.fillRect(0, i * t - s / 640, s, s / 320); }
  },
  cabochon(g, s, r) { // grands carreaux aux coins coupés, petit carré foncé à chaque coin
    const n = 3, t = s / n, c = t * 0.17;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = gray(234 + r() * 16); g.fillRect(i * t, j * t, t, t); }
    g.fillStyle = gray(196); for (let i = 0; i <= n; i++) { g.fillRect(i * t - s / 500, 0, s / 250, s); g.fillRect(0, i * t - s / 500, s, s / 250); }
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      poly(g, [[i * t - c, j * t], [i * t, j * t - c], [i * t + c, j * t], [i * t, j * t + c]]);
      g.fillStyle = gray(62); g.fill(); g.strokeStyle = gray(196); g.lineWidth = s / 250; g.stroke();
    }
  },
  hexSmall(g, s, r) { // nids-d'abeilles qui se raccordent (hauteur arrondie pour tomber juste)
    const cols = 8, rows = 14, w = s / cols, h = s / rows, j = s / 230;
    fill(g, s, 130);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = 224 + r() * 28;
      wrap(g, s, x * w + (y % 2) * w / 2, y * h, w, () => {
        const a = w / 2 - j, b = h * 2 / 3 - j;
        poly(g, [[0, -b], [a, -b / 2], [a, b / 2], [0, b], [-a, b / 2], [-a, -b / 2]]); g.fillStyle = gray(v); g.fill();
      });
    }
  },
  scales(g, s, r) { // écailles : chaque rangée recouvre celle du dessus
    const cols = 6, rows = 12, w = s / cols, h = s / rows;
    fill(g, s, 235);
    for (let y = rows + 1; y >= -1; y--) for (let x = -1; x <= cols; x++) {
      const k = ((y + rows) % rows) * 31 + ((x + cols) % cols) * 17, v = 218 + (k * 37 % 32);
      const cx = x * w + ((y + rows) % 2) * w / 2, cy = y * h;
      g.beginPath(); g.arc(cx + w / 2, cy, w / 2, 0, Math.PI); g.lineTo(cx, cy - h); g.lineTo(cx + w, cy - h); g.closePath();
      g.fillStyle = gray(v); g.fill();
      g.beginPath(); g.arc(cx + w / 2, cy, w / 2, 0, Math.PI); g.strokeStyle = gray(120); g.lineWidth = s / 170; g.stroke();
    }
  },
  cementStar(g, s) {
    cement(g, s, 4, t => { // étoile à huit branches au centre de quatre carreaux
      g.fillStyle = gray(95);
      poly(g, [[t, t], [t, t * 0.22], [t * 0.74, t * 0.5]]); g.fill(); poly(g, [[t, t], [t * 0.22, t], [t * 0.5, t * 0.74]]); g.fill();
      poly(g, [[t, t], [t * 0.74, t * 0.5], [t * 0.36, t * 0.36], [t * 0.5, t * 0.74]]); g.fillStyle = gray(150); g.fill();
      g.fillStyle = gray(95); g.beginPath(); g.arc(0, 0, t * 0.2, 0, TAU); g.fill();
    });
  },
  cementRound(g, s) {
    cement(g, s, 4, t => { // cercles entrelacés et pétales
      g.strokeStyle = gray(95); g.lineWidth = t * 0.09; g.beginPath(); g.arc(0, 0, t * 0.82, 0, TAU); g.stroke();
      g.save(); g.rotate(Math.PI / 4); leaf(g, t * 0.7, t * 0.22, 95); g.restore();
      g.fillStyle = gray(95); g.beginPath(); g.arc(t, t, t * 0.26, 0, TAU); g.fill();
      g.fillStyle = gray(244); g.beginPath(); g.arc(t, t, t * 0.12, 0, TAU); g.fill();
    });
  },
  terrazzo(g, s, r) {
    fill(g, s, 246);
    for (let i = 0; i < 520; i++) {
      const R = s * (0.004 + r() ** 3 * 0.024), k = 5 + (r() * 3 | 0), v = 80 + r() * 130, a0 = r() * TAU;
      const pts = Array.from({ length: k }, (_, q) => { const a = a0 + q / k * TAU, d = R * (0.6 + r() * 0.5); return [Math.cos(a) * d, Math.sin(a) * d * 0.8]; });
      wrap(g, s, r() * s, r() * s, R * 1.2, () => { poly(g, pts); g.fillStyle = gray(v); g.fill(); });
    }
  },
  stones(g, s, r) { // pierre de parement : rangées de hauteurs et longueurs inégales
    fill(g, s, 120);
    const hs = Array.from({ length: 9 }, () => 0.7 + r() * 0.8), sum = hs.reduce((a, b) => a + b); let y = 0;
    for (const q of hs) {
      const h = q / sum * s, ws = Array.from({ length: 4 }, () => 0.5 + r()), sw = ws.reduce((a, b) => a + b); let x = r() * s;
      for (const p of ws) {
        const w = p / sw * s, v = 196 + r() * 50, j = s / 130;
        for (const k of [0, -s, -2 * s]) {
          g.fillStyle = gray(v); g.beginPath(); g.roundRect(x + k + j / 2, y + j / 2, w - j, h - j, s / 80); g.fill();
        }
        x += w;
      }
      y += h;
    }
    for (let i = 0; i < 5000; i++) { g.fillStyle = gray(r() > 0.5 ? 255 : 150, 0.12); g.fillRect(r() * s, r() * s, 2, 2); }
  },
  // --- Papiers peints ---
  thinStripes(g, s) { fill(g, s, 244); g.fillStyle = gray(130); for (let i = 0; i < 16; i++) g.fillRect((i + 0.5) * s / 16, 0, s / 110, s); },
  dots(g, s) {
    fill(g, s, 244); g.fillStyle = gray(130); const n = 6, t = s / n;
    for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) { g.beginPath(); g.arc(i * t + (j % 2 ? t / 2 : 0), j * t + t / 2, t * 0.15, 0, TAU); g.fill(); }
  },
  gingham(g, s) { // vichy : les bandes se croisent
    fill(g, s, 246); const n = 8, t = s / n;
    for (let i = 0; i < n; i += 2) { g.fillStyle = gray(110, 0.45); g.fillRect(i * t, 0, t, s); g.fillRect(0, i * t, s, t); }
  },
  zigzag(g, s) {
    fill(g, s, 244); const n = 4, w = s / n, h = s / 8;
    g.strokeStyle = gray(130); g.lineWidth = h * 0.42; g.lineJoin = 'miter';
    for (let j = -1; j <= 9; j++) { g.beginPath(); for (let i = -1; i <= 2 * n + 1; i++) g.lineTo(i * w / 2, j * h + (i & 1 ? h * 0.75 : 0)); g.stroke(); }
  },
  fans(g, s) { // éventails art déco
    fill(g, s, 244); const n = 4, w = s / n, h = w / 2;
    for (let j = -1; j <= 2 * n + 1; j++) for (let i = -1; i <= n; i++) {
      const cx = i * w + (j & 1 ? w / 2 : 0) + w / 2, cy = j * h;
      g.fillStyle = gray(244); g.beginPath(); g.arc(cx, cy, w / 2, 0, TAU); g.fill();
      g.strokeStyle = gray(120); g.lineWidth = s / 190;
      for (const k of [0.98, 0.76, 0.54, 0.32]) { g.beginPath(); g.arc(cx, cy, w / 2 * k, 0, TAU); g.stroke(); }
    }
  },
  waves(g, s) {
    fill(g, s, 244); g.strokeStyle = gray(130); g.lineWidth = s / 130; const n = 12;
    for (let j = -1; j <= n; j++) { g.beginPath(); for (let x = -4; x <= s + 4; x += 4) g.lineTo(x, (j + 0.5) * s / n + Math.sin(x / s * TAU * 2) * s / 34); g.stroke(); }
  },
  triangles(g, s, r) {
    const n = 6, w = s / n, h = s / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const up of [1, 0]) {
      const v = [246, 246, 205, 150, 110][r() * 5 | 0], x = i * w + (j % 2) * w / 2 + (up ? 0 : w / 2);
      for (const ox of [0, -s]) { poly(g, up ? [[x + ox, (j + 1) * h], [x + ox + w / 2, j * h], [x + ox + w, (j + 1) * h]] : [[x + ox, j * h], [x + ox + w, j * h], [x + ox + w / 2, (j + 1) * h]]); g.fillStyle = gray(v); g.fill(); g.strokeStyle = gray(246); g.lineWidth = s / 200; g.stroke(); }
    }
  },
  branches(g, s) { // tiges qui ondulent, feuilles de chaque côté
    fill(g, s, 244); const n = 3, w = s / n, sway = w * 0.12;
    for (let c = 0; c < n; c++) {
      const X = y => (c + 0.5) * w + Math.sin(y / s * TAU + c * 2.1) * sway;
      g.strokeStyle = gray(120); g.lineWidth = s / 200; g.beginPath(); for (let y = -8; y <= s + 8; y += 4) g.lineTo(X(y), y); g.stroke();
      const m = 10;
      for (let k = 0; k < m; k++) for (const oy of [-s, 0, s]) {
        const y = (k + c * 0.33) * s / m, sd = k % 2 ? 1 : -1;
        g.save(); g.translate(X(y), y + oy); g.rotate(sd > 0 ? -0.65 : Math.PI + 0.65); leaf(g, w * 0.36, w * 0.13, k % 3 ? 120 : 165); g.restore();
      }
    }
  },
  jungle(g, s, r) { // grandes palmes superposées
    fill(g, s, 244);
    for (let i = 0; i < 15; i++) {
      const x = (i % 4 + 0.3 + r() * 0.5) * s / 4, y = ((i / 4 | 0) + 0.3 + r() * 0.5) * s / 4, a = -Math.PI / 2 + (r() - 0.5) * 2.4, L = s * (0.2 + r() * 0.09), v = [100, 130, 165][i % 3];
      wrap(g, s, x, y, L * 1.3, () => {
        g.rotate(a); g.strokeStyle = gray(v); g.lineWidth = s / 190; g.beginPath(); g.moveTo(-L * 0.2, 0); g.lineTo(L, 0); g.stroke();
        for (let k = 0; k < 10; k++) for (const sd of [-1, 1]) {
          g.save(); g.translate(L * (0.05 + k * 0.095), 0); g.rotate(sd * (1.15 - k * 0.075)); leaf(g, L * 0.5 * Math.sin((k + 2.2) / 12 * Math.PI), L * 0.05, v); g.restore();
        }
      });
    }
  },
  damask(g, s) { // grands ornements en quinconce
    fill(g, s, 244); const n = 2, w = s / n;
    for (let j = 0; j < 2 * n; j++) for (let i = 0; i < n; i++) {
      const x = i * w + w / 2 + (j & 1 ? w / 2 : 0), y = (j + 0.5) * w / 2 * 1;
      wrap(g, s, x % s, y, w * 0.6, () => {
        const u = w * 0.4;
        for (const [a, L, b] of [[-Math.PI / 2, 1, 0.3], [Math.PI / 2, 0.75, 0.22], [-0.75, 0.78, 0.2], [Math.PI + 0.75, 0.78, 0.2], [0.3, 0.62, 0.16], [Math.PI - 0.3, 0.62, 0.16]]) { g.save(); g.rotate(a); leaf(g, u * L, u * b, 125); g.restore(); }
        g.strokeStyle = gray(125); g.lineWidth = s / 170;
        for (const d of [-1, 1]) { g.beginPath(); g.arc(d * u * 0.42, u * 0.5, u * 0.2, d > 0 ? Math.PI : 0, d > 0 ? Math.PI * 2.4 : -Math.PI * 1.4, d < 0); g.stroke(); }
        g.fillStyle = gray(244); g.beginPath(); g.ellipse(0, -u * 0.4, u * 0.07, u * 0.2, 0, 0, TAU); g.fill();
      });
    }
  },
  botanical(g, s, r) { // semis de petites fleurs et brins
    fill(g, s, 245); const n = 5, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = r() * TAU, kind = (i * 2 + j) % 3, R = t * 0.17;
      wrap(g, s, (i + 0.3 + r() * 0.4) * t, (j + 0.3 + r() * 0.4) * t, t * 0.6, () => {
        g.rotate(a);
        if (kind === 0) { for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * TAU / 6); leaf(g, R * 1.5, R * 0.5, 120); g.restore(); } g.fillStyle = gray(245); g.beginPath(); g.arc(0, 0, R * 0.3, 0, TAU); g.fill(); }
        else {
          g.strokeStyle = gray(150); g.lineWidth = s / 260; g.beginPath(); g.moveTo(-R * 1.6, 0); g.lineTo(R * 1.6, 0); g.stroke();
          for (let k = -2; k < 3; k++) for (const d of [-1, 1]) { g.save(); g.translate(k * R * 0.6, 0); g.rotate(d * 0.8); leaf(g, R * (kind === 1 ? 0.9 : 0.6), R * 0.22, kind === 1 ? 150 : 175); g.restore(); }
        }
      });
    }
  },
};
