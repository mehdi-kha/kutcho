// =============================================================================
//  DISTANCES autour d'un meuble : place qui reste de chaque côté, et ce qu'il touche.
// -----------------------------------------------------------------------------
//  Module sans interface ni 3D (testé par tests/distances.test.mjs), en mètres, vu de dessus.
//  Marche aussi pour un meuble tourné de travers et pour des murs en biais.
//    rect  = { x, z, w, d, rot }          rot en degrés, comme les meubles
//    murs  = [{ a: [x, z], b: [x, z], T, ext? }] ligne du milieu, épaisseur, et ce qui dépasse aux bouts (T / 2 sinon)
// =============================================================================
export const PASSAGE = 0.6; // en dessous, on passe mal
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

export function corners({ x, z, w, d, rot = 0 }) {
  const { u, v } = axes(rot);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + u[0] * i * w / 2 + v[0] * j * d / 2, z + u[1] * i * w / 2 + v[1] * j * d / 2]);
}
function axes(rot) { // directions de la largeur et de la profondeur
  const t = rot * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return { u: [c, -s], v: [s, c] };
}
export function wallCorners({ a, b, T, ext = [T / 2, T / 2] }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1] * T / 2, u[0] * T / 2];
  const [e, f] = ext, A = [a[0] - u[0] * e, a[1] - u[1] * e], B = [b[0] + u[0] * f, b[1] + u[1] * f]; // les angles sont pleins
  return [[A[0] + n[0], A[1] + n[1]], [B[0] + n[0], B[1] + n[1]], [B[0] - n[0], B[1] - n[1]], [A[0] - n[0], A[1] - n[1]]];
}
// Distance depuis un bord (de p, direction dir, largeur le long de side de -half à +half) jusqu'à un polygone, ou null
function reach(p, dir, side, half, poly) {
  let best = null;
  const see = (q, along) => { const t = dot(sub(q, p), dir); if (t > -0.02 && (!best || t < best.gap)) best = { gap: Math.max(0, t), along }; };
  const edge = half - 0.01; // un meuble qui frôle seulement le coin n'est pas en face
  poly.forEach((q, i) => {
    const r = poly[(i + 1) % poly.length], sq = dot(sub(q, p), side), sr = dot(sub(r, p), side);
    if (Math.abs(sq) < edge) see(q, sq);
    for (const s of [-edge, edge]) if ((sq - s) * (sr - s) < 0) { // le côté du polygone coupe le bord de la bande
      const k = (s - sq) / (sr - sq); see([q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k], s);
    }
  });
  return best;
}
// Place libre de chaque côté : [{ gap, from: [x, z], to: [x, z], what }] ; what = l'obstacle (celui de others, ou null pour un mur)
export function gapsAround(rect, walls, others, max = 8) {
  const { u, v } = axes(rect.rot), out = [];
  const things = [...walls.map(w => ({ poly: wallCorners(w), what: null })), ...others.map(o => ({ poly: corners(o), what: o }))];
  for (const [dir, side, h, half] of [[u, v, rect.w / 2, rect.d / 2], [u.map(t => -t), v, rect.w / 2, rect.d / 2], [v, u, rect.d / 2, rect.w / 2], [v.map(t => -t), u, rect.d / 2, rect.w / 2]]) {
    const p = [rect.x + dir[0] * h, rect.z + dir[1] * h];
    let best = null;
    for (const { poly, what } of things) { const r = reach(p, dir, side, half, poly); if (r && (!best || r.gap < best.gap)) best = { ...r, what }; }
    if (!best || best.gap > max) continue;
    // le trait part du milieu quand l'obstacle est large, sinon en face de lui
    const from = [p[0], p[1]], a = Math.abs(best.along) < half * 0.98 ? best.along : 0;
    from[0] += side[0] * a; from[1] += side[1] * a;
    out.push({ gap: best.gap, from, to: [from[0] + dir[0] * best.gap, from[1] + dir[1] * best.gap], what: best.what });
  }
  return out;
}
// Profondeur dont deux polygones convexes se rentrent dedans (0 s'ils ne se touchent pas)
export function overlapDepth(P, Q) {
  let depth = Infinity;
  for (const poly of [P, Q]) for (let i = 0; i < poly.length; i++) {
    const e = sub(poly[(i + 1) % poly.length], poly[i]), L = Math.hypot(...e); if (L < 1e-6) continue;
    const n = [-e[1] / L, e[0] / L], a = P.map(q => dot(q, n)), b = Q.map(q => dot(q, n));
    depth = Math.min(depth, Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)));
    if (depth <= 0) return 0;
  }
  return depth;
}
// Ce que le meuble touche vraiment (plus de 3 cm dedans) : { depth, what } le plus gênant, ou null
export function collision(rect, walls, others, tol = 0.03) {
  const P = corners(rect); let worst = null;
  for (const [poly, what] of [...walls.map(w => [wallCorners(w), null]), ...others.map(o => [corners(o), o])]) {
    const depth = overlapDepth(P, poly);
    if (depth > tol && (!worst || depth > worst.depth)) worst = { depth, what };
  }
  return worst;
}
