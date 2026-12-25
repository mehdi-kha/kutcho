// =============================================================================
//  LES IMAGES RENVOYÉES À CLAUDE, pour qu'il compare avec les photos et se corrige.
// -----------------------------------------------------------------------------
//  Petit dessin en 32 couleurs, écrit en PNG : aucune bibliothèque à charger, quelques millisecondes par image
//  sur l'offre gratuite. Trois images : toute la maison, une pièce (vue de dessus et chaque mur de face),
//  et la pièce vue depuis un endroit, comme sur une photo.
// =============================================================================
import { T, bbox, inside, wallSegments, pointOn } from '../../js/plan-draw.js';
import { corners as boxCorners } from '../../js/distances.js';
import { tidy, keyOf } from './home.js';

const PAL = { white: '#ffffff', ink: '#14161c', floor: '#f1ece3', floor2: '#e2dccf', wall: '#3a3d46', grid: '#e4e1da', window: '#58b1da', door: '#b5713a', open: '#cfcac0', red: '#c0162c', grey: '#8b8e97', side: '#d9d6cf', accent: '#2443e0', soft: '#d5dcfa',
  c0: '#9ec5ea', c1: '#f2b8a0', c2: '#b7d8a3', c3: '#e9d27f', c4: '#cdb4e2', c5: '#9fd8cc', c6: '#f0b3cd', c7: '#c9c3a8',
  d0: '#6d9bc7', d1: '#cb876b', d2: '#86ad70', d3: '#bfa54b', d4: '#9b7eb5', d5: '#68aa9c', d6: '#c47f9e', d7: '#97906f' };
const NAMES = Object.keys(PAL), INDEX = Object.fromEntries(NAMES.map((k, i) => [k, i]));
const FONT = {};
// Lettres de 5 × 7 points : une colonne = 7 bits, le bit 0 en haut
const GLYPHS = {
  ' ': '0000000000', A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f',
  N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543',
  0: '3e5149453e', 1: '00427f4000', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e',
  '-': '0808080808', '.': '0060600000', ',': '0050300000', ':': '0036360000', '/': '2010080402', '(': '001c224100', ')': '0041221c00', "'": '0005030000', '+': '08083e0808', '?': '0201510906', '#': '147f147f14', '%': '2313086462',
};
for (const [k, v] of Object.entries(GLYPHS)) FONT[k] = v.match(/../g).map(h => parseInt(h, 16));
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^ A-Z0-9\-.,:/()'+?#%]/g, ' ');
const widthOf = (s, k) => s.length * 6 * k - k;

class Sheet {
  constructor(w, h) { this.w = Math.round(w); this.h = Math.round(h); this.px = new Uint8Array(this.w * this.h); }
  rect(x0, y0, x1, y1, c) {
    const a = Math.max(0, Math.round(x0)), b = Math.min(this.w, Math.round(x1)); if (b <= a) return;
    for (let y = Math.max(0, Math.round(y0)), e = Math.min(this.h, Math.round(y1)); y < e; y++) this.px.fill(INDEX[c], y * this.w + a, y * this.w + b);
  }
  poly(pts, c) {
    let lo = Infinity, hi = -Infinity; for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let y = Math.max(0, Math.ceil(lo - 0.5)), e = Math.min(this.h - 1, Math.floor(hi - 0.5)); y <= e; y++) {
      const xs = [], v = y + 0.5;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] > v) !== (b[1] > v)) xs.push(a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1])); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.max(0, Math.round(xs[i])), b = Math.min(this.w, Math.round(xs[i + 1])); if (b > a) this.px.fill(INDEX[c], y * this.w + a, y * this.w + b); }
    }
  }
  line(p, q, w, c) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.01) return;
    const nx = -(q[1] - p[1]) / L * w / 2, ny = (q[0] - p[0]) / L * w / 2;
    this.poly([[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], c);
  }
  ring(pts, w, c) { pts.forEach((p, i) => this.line(p, pts[(i + 1) % pts.length], w, c)); }
  text(s, x, y, { c = 'ink', k = 2, on = null, room = Infinity } = {}) { // centré sur (x, y)
    s = plain(s); while (k > 1 && widthOf(s, k) > room) k--;
    if (widthOf(s, k) > room) s = s.slice(0, Math.max(1, Math.floor((room + k) / (6 * k))));
    const w = widthOf(s, k), x0 = Math.round(clampTo(x - w / 2, 2, this.w - w - 2)), y0 = Math.round(clampTo(y - 3.5 * k, 2, this.h - 7 * k - 2));
    if (on) this.rect(x0 - 2, y0 - 2, x0 + w + 2, y0 + 7 * k + 2, on);
    [...s].forEach((ch, i) => (FONT[ch] || FONT['?']).forEach((bits, j) => { for (let b = 0; b < 7; b++) if (bits >> b & 1) this.rect(x0 + (i * 6 + j) * k, y0 + b * k, x0 + (i * 6 + j + 1) * k, y0 + (b + 1) * k, c); }));
  }
  async png() {
    const raw = new Uint8Array((this.w + 1) * this.h);
    for (let y = 0; y < this.h; y++) raw.set(this.px.subarray(y * this.w, (y + 1) * this.w), y * (this.w + 1) + 1);
    const data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const head = new Uint8Array(13), v = new DataView(head.buffer); v.setUint32(0, this.w); v.setUint32(4, this.h); head.set([8, 3, 0, 0, 0], 8);
    const pal = new Uint8Array(NAMES.flatMap(k => [1, 3, 5].map(i => parseInt(PAL[k].slice(i, i + 2), 16))));
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', pal), chunk('IDAT', data), chunk('IEND', new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
}
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
function chunk(name, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer); v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(data, 8); let c = -1; for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ c >>> 8;
  v.setUint32(8 + data.length, ~c >>> 0); return out;
}
export function base64(bytes) {
  let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}

// --- Vu de dessus ---
const order = items => [...items].sort((a, b) => (a.y + a.h) - (b.y + b.h));
function plan(g, floor, view, items, { names = true } = {}) { // view : { x, z (m) du coin haut gauche, s : pixels par mètre, ox, oy }
  const at = ([x, z]) => [(x - view.x) * view.s + view.ox, (z - view.z) * view.s + view.oy];
  for (const r of floor.draw.rooms) g.poly(r.pts.map(at), 'floor');
  for (const s of wallSegments(floor.draw)) if (!s.open) g.line(at(pointOn(s, s.lo - T / 2 * s.f)), at(pointOn(s, s.hi + T / 2 * s.f)), s.railing ? 2 : Math.max(3, T * view.s), s.railing ? 'grey' : 'wall');
  for (const R of floor.rooms) for (const o of R.openings) if (o.type !== 'open' || floor.rooms.length === 1) {
    const p = t => at([0, 1].map(k => o.wall.a[k] + o.wall.d[k] * t - o.wall.inn[k] * T / 2));
    g.line(p(o.lo), p(o.hi), Math.max(4, T * view.s + 1), { window: 'window', door: 'door', open: 'floor' }[o.type] || 'open');
  }
  for (const [R, i, n] of items) {
    const box = boxCorners(tidy(i)).map(at), a = i.rot * Math.PI / 180, f = [Math.sin(a), Math.cos(a)];
    g.poly(box, `c${n % 8}`); g.ring(box, 1.5, 'ink');
    if (i.h > 0.03) g.line(at([i.x + f[0] * i.d * 0.28, i.z + f[1] * i.d * 0.28]), at([i.x + f[0] * i.d * 0.5, i.z + f[1] * i.d * 0.5]), 4, 'ink'); // un trait vers l'avant
  }
  if (names) for (const [R, i] of items) { const b = bbox(boxCorners(tidy(i)).map(at)); g.text(i.id, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, { room: Math.max(b.x1 - b.x0 + 14, 40), on: 'white' }); }
}
function fitView(b, w, h, pad, ox = 0, oy = 0, most = Infinity) {
  const s = Math.min(most, (w - 2 * pad) / (b.x1 - b.x0), (h - 2 * pad) / (b.z1 - b.z0));
  return { s, x: b.x0, z: b.z0, ox: ox + (w - s * (b.x1 - b.x0)) / 2, oy: oy + (h - s * (b.z1 - b.z0)) / 2 };
}
/** Tous les étages, l'un sous l'autre. */
export function housePicture(built) {
  const floors = built.floors.filter(f => f.draw.rooms.length), W = 1000, boxes = floors.map(f => bbox(f.draw.rooms.flatMap(r => r.pts)));
  const s = Math.min((W - 60) / Math.max(1, ...boxes.map(b => b.x1 - b.x0)), 1100 / Math.max(1, boxes.reduce((a, b) => a + b.z1 - b.z0, 0)));
  const hs = boxes.map(b => (b.z1 - b.z0) * s + 70), g = new Sheet(W, hs.reduce((a, b) => a + b, 0) || 60); let y = 0;
  floors.forEach((f, k) => {
    const b = boxes[k], view = { s, x: b.x0, z: b.z0, ox: (W - s * (b.x1 - b.x0)) / 2, oy: y + 46 };
    if (floors.length > 1) g.text(f.n === 0 ? 'GROUND FLOOR' : `FLOOR ${f.n}`, 90, y + 16, { k: 2, c: 'grey' });
    plan(g, f, view, f.rooms.flatMap(R => order(R.items).map(i => [R, i, R.items.indexOf(i)])), { names: false });
    for (const R of f.rooms) { const q = bbox(R.inner), wide = (q.x1 - q.x0) * s, x = ((q.x0 + q.x1) / 2 - view.x) * s + view.ox, z = ((q.z0 + q.z1) / 2 - view.z) * s + view.oy;
      g.text(R.room.name, x, z - 9, { room: Math.max(wide, 40), on: 'white' }); if (wide > 90) g.text(`${Math.round((q.x1 - q.x0) * 100)}X${Math.round((q.z1 - q.z0) * 100)}`, x, z + 9, { k: 1, on: 'white' }); }
    y += hs[k];
  });
  return g.png();
}

// Rien entre ces deux points de la pièce
const clear = (R, p, q) => { for (let i = 0; i <= 20; i++) if (!inside(R.inner, p[0] + (q[0] - p[0]) * i / 20, p[1] + (q[1] - p[1]) * i / 20)) return false; return true; };
/** Où se mettre pour photographier une pièce : ses coins, le premier à gauche en entrant, puis dans le sens des aiguilles d'une montre. */
export function photoSpots(R) {
  const walls = [...R.walls], ring = [walls.shift()];
  while (walls.length) { const w = ring.at(-1), end = [0, 1].map(k => w.a[k] + w.d[k] * w.len); walls.sort((p, q) => Math.hypot(p.a[0] - end[0], p.a[1] - end[1]) - Math.hypot(q.a[0] - end[0], q.a[1] - end[1])); ring.push(walls.shift()); }
  const ways = R.openings.filter(o => o.type !== 'window' && !/balcon|terrasse|jardin/.test(keyOf(o.says))), like = re => ways.find(o => re.test(keyOf(o.says)));
  const entry = like(/entree|couloir|palier|hall/) || like(/outside/) || ways.find(o => o.type !== 'open') || ways[0] || null; // par où l'on arrive
  const from = entry ? ring.findIndex(w => w.i === entry.wall.i) + 1 : 0, turn = [...ring.slice(from), ...ring.slice(0, from)];
  let spots = turn.map((w, i) => ({ at: w.a, prev: turn.at(i - 1), w })).filter(c => c.prev.d[0] * c.w.d[1] - c.prev.d[1] * c.w.d[0] > 0.2);
  const b = bbox(R.inner);
  if (spots.length > 4) { const keep = new Set([[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].map(g => [...spots].sort((p, q) => Math.hypot(p.at[0] - g[0], p.at[1] - g[1]) - Math.hypot(q.at[0] - g[0], q.at[1] - g[1]))[0])); spots = spots.filter(s => keep.has(s)); }
  if ((b.x1 - b.x0) * (b.z1 - b.z0) < 4 && spots.length > 2) spots = [spots[0], spots[2] || spots[1]]; // petite pièce : deux coins opposés montrent tout
  const mid = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  return { entry, spots: spots.map((s, i) => {
    // on vise le milieu ; dans une pièce en L, si le mur d'à côté gêne, on vise droit devant le coin
    const v = [0, 1].map(k => s.w.d[k] - s.prev.d[k]), L = Math.hypot(...v), straight = r => [0, 1].map(k => s.at[k] + v[k] / L * r), hidden = turn.length > 4 && ((mid[0] - s.at[0]) * v[0] + (mid[1] - s.at[1]) * v[1]) / L / Math.hypot(mid[0] - s.at[0], mid[1] - s.at[1]) < 0.9;
    const at = hidden ? straight(0.25) : pullIn(R, s.at), to = hidden ? straight(1.75) : mid, aim = Math.atan2(to[1] - at[1], to[0] - at[0]);
    // ce qui doit se voir sur la photo, de gauche à droite
    const sees = R.openings.map(o => { const t = (o.lo + o.hi) / 2, p = [0, 1].map(k => o.wall.a[k] + o.wall.d[k] * t), a = Math.atan2(p[1] - at[1], p[0] - at[0]) - aim; return { o, a: Math.atan2(Math.sin(a), Math.cos(a)) }; })
      .filter(x => Math.abs(x.a) < 0.5 && clear(R, at, [0, 1].map(k => x.o.wall.a[k] + x.o.wall.d[k] * (x.o.lo + x.o.hi) / 2 + x.o.wall.inn[k] * 0.05))).sort((x, y) => x.a - y.a).map(x => x.o);
    return { n: i + 1, at, to, sees };
  }) };
}
/** Une pièce seule, vue de dessus, pour la personne : ses meubles, ou bien les endroits d'où la photographier. */
export function topPicture(R, guide = null) {
  const W = 900, b = bbox(R.room.pts), H = Math.round(clampTo((W - 160) * (b.z1 - b.z0) / (b.x1 - b.x0) + 130, 420, 900)), g = new Sheet(W, H), v = fitView(b, W, H, 66, 0, 0, 190), at = p => [(p[0] - v.x) * v.s + v.ox, (p[1] - v.z) * v.s + v.oy];
  plan(g, { draw: { rooms: [R.room], open: [] }, rooms: [R] }, v, guide ? [] : order(R.items).map(i => [R, i, R.items.indexOf(i)]));
  for (const { at: p, to } of (guide?.spots || []).filter(s => !guide.only || s.n === guide.only)) { const a = Math.atan2(to[1] - p[1], to[0] - p[0]), r = Math.min(b.x1 - b.x0, b.z1 - b.z0) * 0.42; g.poly([p, ...[-0.55, -0.3, 0, 0.3, 0.55].map(t => [p[0] + Math.cos(a + t) * r, p[1] + Math.sin(a + t) * r])].map(at), 'soft'); }
  for (const { n, at: p } of guide?.spots || []) { const c = at(p); g.poly(Array.from({ length: 28 }, (_, k) => [c[0] + 26 * Math.cos(k * Math.PI / 14), c[1] + 26 * Math.sin(k * Math.PI / 14)]), guide.only && n !== guide.only ? 'grey' : 'accent'); g.text(String(n), c[0], c[1], { c: 'white', k: 5 }); }
  for (const o of R.openings) { // à l'extérieur de la pièce, pour se repérer
    const t = (o.lo + o.hi) / 2, p = at([0, 1].map(k => o.wall.a[k] + o.wall.d[k] * t)), word = guide && o === guide.entry ? 'TU ENTRES ICI' : { window: 'FENETRE', door: 'PORTE' }[o.type];
    if (word) g.text(word, p[0] - o.wall.inn[0] * 48, p[1] - o.wall.inn[1] * 32, { k: 2, c: guide && o === guide.entry ? 'accent' : 'grey', on: 'white' });
  }
  return g.png();
}

/** Une pièce : vue de dessus à gauche, puis chaque mur comme on le voit en le regardant. */
export function roomPicture(R) {
  const W = 1100, top = 430, walls = R.walls.filter(w => w.len > 0.4).slice(0, 8), height = R.floor.draw.wallHeight;
  const b = bbox(R.room.pts), s = Math.min(130, ...walls.map(w => 500 / w.len)), hh = height * s + 46, rows = Math.ceil(walls.length / 2), g = new Sheet(W, top + rows * hh + 8);
  const v = fitView(b, W, top, 34);
  plan(g, { draw: { rooms: [R.room], open: [] }, rooms: [R] }, v, order(R.items).map(i => [R, i, R.items.indexOf(i)]));
  for (const w of R.walls) { const m = w.len / 2, p = [0, 1].map(k => w.a[k] + w.d[k] * m - w.inn[k] * 0.02); g.text(w.name, (p[0] - v.x) * v.s + v.ox - w.inn[0] * 22, (p[1] - v.z) * v.s + v.oy - w.inn[1] * 14, { c: 'red', k: 2, on: 'white' }); }
  walls.forEach((w, n) => {
    const x0 = (n % 2 ? 550 : 0) + (550 - w.len * s) / 2, y1 = top + Math.floor(n / 2) * hh + hh - 8, X = t => x0 + t * s, Y = u => y1 - u * s;
    g.text(`FACING THE ${w.label}`, x0 + w.len * s / 2, Y(height) - 14, { c: 'red', k: 2, room: 540 });
    g.rect(X(0), Y(height), X(w.len), y1, 'floor');
    for (const o of R.openings) if (o.wall.i === w.i) { g.rect(X(o.lo), Y(o.sill + o.height), X(o.hi), Y(o.sill), { window: 'window', door: 'door', open: 'white' }[o.type] || 'open'); }
    const seen = R.items.map((i, k) => {
      const pts = boxCorners(tidy(i)).map(p => [0, 1].map(j => p[j] - w.a[j])), u = pts.map(p => p[0] * w.d[0] + p[1] * w.d[1]), z = pts.map(p => p[0] * w.inn[0] + p[1] * w.inn[1]);
      return { i, k, lo: Math.min(...u), hi: Math.max(...u), near: Math.min(...z) };
    }).filter(q => q.near < 1.4 && q.i.h > 0.03).sort((a, b) => b.near - a.near); // ceux qui touchent le mur en dernier : ils restent lisibles
    for (const q of seen) { const r = [[X(q.lo), Y(q.i.y + q.i.h)], [X(q.hi), Y(q.i.y + q.i.h)], [X(q.hi), Y(q.i.y)], [X(q.lo), Y(q.i.y)]]; if (q.near < 0.45) g.poly(r, `c${q.k % 8}`); g.ring(r, q.near < 0.45 ? 2 : 1, q.near < 0.45 ? 'ink' : 'grey'); }
    for (const q of seen) if (q.near < 0.45) g.text(q.i.id, X((q.lo + q.hi) / 2), Y(q.i.y + q.i.h / 2), { room: Math.max((q.hi - q.lo) * s, 40), on: 'white' });
    g.ring([[X(0), Y(height)], [X(w.len), Y(height)], [X(w.len), y1], [X(0), y1]], 2, 'wall');
  });
  return g.png();
}

// Un meuble en quelques blocs, pour que le dossier, la tête de lit ou les pieds se reconnaissent sur l'image. Du plus loin au plus près de l'œil.
// Chaque bloc : gauche, droite, arrière, avant, bas, haut (m, depuis le centre du meuble)
function blocks(i, eu, ev) {
  const W = i.w / 2, D = i.d / 2, whole = [-W, W, -D, D, 0, i.h], bed = /bed|crib/i.test(i.type) && !/bench|bunk|loft|house|canopy|sofa/i.test(i.type);
  if (bed || (/sofa|chair|seat|toilet$|gardenBench|banquette/i.test(i.type) && !/egg|recliner|deck/i.test(i.type))) {
    const back = bed ? 0.08 : Math.min(0.22, i.d * 0.25), low = [-W, W, -D + back, D, 0, Math.min(i.h * 0.7, bed ? 0.55 : 0.45)], high = [-W, W, -D, -D + back, 0, i.h];
    return ev > -D + back ? [high, low] : [low, high];
  }
  if (/round|oval|tulip|compass|bistro|highTable/i.test(i.type) && /table|dining|coffee/i.test(i.type)) return [[-W * 0.2, W * 0.2, -D * 0.2, D * 0.2, 0, i.h - 0.05], [-W, W, -D, D, i.h - 0.05, i.h]];
  if (/table|desk$|desk(Small|Standing)/i.test(i.type) && !/lamp|changing|rug/i.test(i.type) && i.h > 0.3) {
    const t = 0.05, legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const u = a * (W - t), v = b * (D - t); return [u - t / 2, u + t / 2, v - t / 2, v + t / 2, 0, i.h - t]; });
    return [...legs.sort((a, b) => Math.hypot(b[0] - eu, b[2] - ev) - Math.hypot(a[0] - eu, a[2] - ev)), [-W, W, -D, D, i.h - t, i.h]];
  }
  return [whole];
}

/** La pièce vue depuis un endroit. eye, to : [x, z] en mètres. */
export function lookPicture(R, eye, to) {
  const W = 900, H = 675, f = W / 2 / Math.tan(33 * Math.PI / 180), g = new Sheet(W, H), E = 1.5, height = R.floor.draw.wallHeight;
  const L = Math.hypot(to[0] - eye[0], to[1] - eye[1]) || 1, fw = [(to[0] - eye[0]) / L, (to[1] - eye[1]) / L], rt = [-fw[1], fw[0]], tilt = 0.16, ct = Math.cos(tilt), st = Math.sin(tilt);
  const cam = ([x, y, z]) => { const dx = x - eye[0], dz = z - eye[1], a = dx * fw[0] + dz * fw[1], u = y - E; return [dx * rt[0] + dz * rt[1], u * ct + a * st, a * ct - u * st]; };
  const face = (pts, c, edge) => {
    const c3 = pts.map(cam), near = 0.05, out = [];
    c3.forEach((p, i) => { const q = c3[(i + 1) % c3.length]; if (p[2] > near) out.push(p); if ((p[2] > near) !== (q[2] > near)) { const t = (near - p[2]) / (q[2] - p[2]); out.push(p.map((v, k) => v + (q[k] - v) * t)); } });
    if (out.length < 3) return null;
    const flat = out.map(p => [W / 2 + p[0] / p[2] * f, H / 2 - p[1] / p[2] * f]);
    g.poly(flat, c); if (edge) g.ring(flat, edge === 'wall' ? 2 : 1.5, 'ink'); return flat;
  };
  const up = (p, y) => [p[0], y, p[1]];
  face(R.inner.map(p => up(p, 0)), 'floor2');
  const on = (w, t, off = 0) => [0, 1].map(k => w.a[k] + w.d[k] * t + w.inn[k] * off);
  const far = p => Math.hypot(p[0] - eye[0], p[1] - eye[1]);
  for (const w of R.walls.filter(w => (eye[0] - w.a[0]) * w.inn[0] + (eye[1] - w.a[1]) * w.inn[1] > 0.02).sort((a, b) => far(on(b, b.len / 2)) - far(on(a, a.len / 2)))) {
    const quad = (a, b, y0, y1) => [up(on(w, a), y0), up(on(w, b), y0), up(on(w, b), y1), up(on(w, a), y1)];
    face(quad(0, w.len, 0, height), 'floor', 'wall');
    for (const o of R.openings) if (o.wall.i === w.i) face(quad(o.lo, o.hi, o.sill, Math.min(height, o.sill + o.height)), { window: 'window', door: 'door', open: 'white' }[o.type] || 'open', 'wall');
  }
  const labels = [], near = [];
  for (const i of [...R.items].sort((a, b) => (b.h <= 0.03) - (a.h <= 0.03) || (a.on === b.id) - (b.on === a.id) || far([b.x, b.z]) - far([a.x, a.z]))) {
    const n = R.items.indexOf(i), shown = [];
    if (i.h <= 0.03) { const q = face(boxCorners(tidy(i)).map(p => up(p, 0.01)), `c${n % 8}`, 'edge'); if (q) labels.push([i.id, q, n % 8]); continue; }
    const rad = i.rot * Math.PI / 180, wd = [Math.cos(rad), -Math.sin(rad)], fr = [Math.sin(rad), Math.cos(rad)], at = (u, v) => [i.x + wd[0] * u + fr[0] * v, i.z + wd[1] * u + fr[1] * v];
    const e = [eye[0] - i.x, eye[1] - i.z], eu = e[0] * wd[0] + e[1] * wd[1], ev = e[0] * fr[0] + e[1] * fr[1]; // l'œil, vu du meuble
    if (Math.abs(eu) < i.w / 2 + 0.3 && Math.abs(ev) < i.d / 2 + 0.3 && i.y + i.h > 0.9) { near.push(i.id); continue; } // collé à l'œil, il cacherait toute la pièce
    for (const [u0, u1, v0, v1, lo, hi] of blocks(i, eu, ev)) {
      const y0 = i.y + lo, y1 = i.y + hi, side = (p, q, c) => { const r = face([up(p, y0), up(q, y0), up(q, y1), up(p, y1)], c, 'edge'); if (r) shown.push(...r); };
      if (eu < u0 || eu > u1) { const u = eu < u0 ? u0 : u1; side(at(u, v0), at(u, v1), `d${n % 8}`); }
      if (ev < v0 || ev > v1) { const v = ev < v0 ? v0 : v1; side(at(u0, v), at(u1, v), `c${n % 8}`); }
      if (y1 < E) { const r = face([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map(p => up(p, y1)), `c${n % 8}`, 'edge'); if (r) shown.push(...r); }
    }
    if (shown.length) labels.push([i.id, shown, n % 8]);
  }
  // Le nom va au milieu de ce qui se voit du meuble ; caché derrière un autre, il n'en a pas
  const tags = [];
  for (const [id, pts, n] of labels) {
    const b = bbox(pts.map(p => [clampTo(p[0], 0, W - 1), clampTo(p[1], 0, H - 1)])), seen = [];
    for (let k = 0; k < 144; k++) { const x = Math.floor(b.x0 + (b.x1 - b.x0) * (k % 12 + 0.5) / 12), y = Math.floor(b.z0 + (b.z1 - b.z0) * (Math.floor(k / 12) + 0.5) / 12), c = g.px[y * W + x]; if (c === INDEX[`c${n}`] || c === INDEX[`d${n}`]) seen.push([x, y]); }
    if (seen.length < 5) continue;
    const m = [0, 1].map(j => seen.reduce((s, p) => s + p[j], 0) / seen.length); tags.push([id, m[0], m[1], Math.max(60, b.x1 - b.x0)]);
  }
  for (const [id, x, y, room] of tags) g.text(id, x, y, { on: 'white', room });
  return { png: g.png(), near };
}
function pullIn(R, p) { // un peu vers le milieu : on ne se met pas dans le mur
  const b = bbox(R.inner), mid = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], L = Math.hypot(mid[0] - p[0], mid[1] - p[1]) || 1, t = Math.min(0.25, L / 2) / L, q = [p[0] + (mid[0] - p[0]) * t, p[1] + (mid[1] - p[1]) * t];
  return inside(R.inner, ...q) ? q : p;
}
/** D'où l'on regarde : une photo du guide (« photo 1 »), un coin (« top left »), une porte (nom de la pièce voisine), un mur, ou un point { x, y } en cm. */
export function spotIn(R, where) {
  const b = bbox(R.inner), mid = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  if (where && typeof where === 'object') return Number.isFinite(where.x) && Number.isFinite(where.y) ? [b.x0 + where.x / 100, b.z0 + where.y / 100] : null;
  const k = keyOf(where), pull = p => pullIn(R, p), photo = k.match(/^photo (\d)$/);
  if (photo) return photoSpots(R).spots[photo[1] - 1]?.at ?? null;
  if (k === 'center' || k === 'middle') return mid;
  const c = k.match(/^(top|bottom)[ -](left|right)$/);
  if (c) { const goal = [c[2] === 'left' ? b.x0 : b.x1, c[1] === 'top' ? b.z0 : b.z1]; return pull([...R.inner].sort((p, q) => Math.hypot(p[0] - goal[0], p[1] - goal[1]) - Math.hypot(q[0] - goal[0], q[1] - goal[1]))[0]); }
  const w = R.walls.filter(w => w.name === k || w.side === k).sort((p, q) => q.len - p.len)[0];
  if (w) return [0, 1].map(j => w.a[j] + w.d[j] * w.len / 2 + w.inn[j] * 0.25);
  const it = R.items.find(i => keyOf(i.id) === k); if (it) return [it.x, it.z];
  const o = R.openings.find(o => keyOf(o.says).endsWith(` to ${k}`)) || R.openings.find(o => keyOf(o.says) === k || o.type === k);
  return o ? [0, 1].map(j => o.wall.a[j] + o.wall.d[j] * (o.lo + o.hi) / 2 + o.wall.inn[j] * 0.1) : null;
}
