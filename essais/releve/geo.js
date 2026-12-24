// Calculs du relevé d'une pièce : la caméra vise, on en tire des points, puis un contour. Sans écran (tests/releve.test.mjs).
// Repère : mètres, y vers le haut, x et z au sol. Une visée = { o: [x, y, z] (la caméra), d: [x, y, z] (où elle regarde) }.
const DEG = Math.PI / 180;
const median = l => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/** Ce que vise le milieu de l'écran. m : matrice de la caméra, p : matrice de projection (colonnes d'abord). */
export function aimOf(m, p) {
  const vx = p[8] / p[0], vy = p[9] / p[5], d = [0, 1, 2].map(i => m[i] * vx + m[4 + i] * vy - m[8 + i]), l = Math.hypot(...d);
  return { o: [m[12], m[13], m[14]], d: d.map(v => v / l) };
}
/** Toucher l'écran fait bouger le téléphone : on garde les visées juste avant. list : [{ t (ms), o, d }] */
export function steadyAim(list, now) {
  const l = list.filter(a => now - a.t >= 60 && now - a.t <= 320), use = l.length >= 3 ? l : list.slice(-3);
  if (!use.length) return null;
  const mid = k => [0, 1, 2].map(i => median(use.map(a => a[k][i])));
  return { o: mid('o'), d: mid('d') };
}
/** Point visé sur un plan horizontal (sol ou plafond), ou null s'il est trop loin ou dans le dos. */
export function onLevel({ o, d }, y) {
  const t = (y - o[1]) / d[1];
  return Math.abs(d[1]) > 0.06 && t > 0 && t < 15 ? [o[0] + d[0] * t, o[2] + d[2] * t] : null;
}
/** Hauteur visée sur la verticale d'un point au sol, ou null. */
export function heightAt({ o, d }, [x, z]) {
  const flat = d[0] ** 2 + d[2] ** 2; if (flat < 1e-4) return null;
  const t = ((x - o[0]) * d[0] + (z - o[2]) * d[2]) / flat;
  return t > 0.2 ? o[1] + d[1] * t : null;
}
/** Hauteur du sol, d'après les points trouvés par le téléphone : null tant que ce n'est pas stable. */
export function settleFloor(ys) {
  const l = ys.slice(-24); if (l.length < 24) return null;
  const m = median(l); return l.filter(y => Math.abs(y - m) < 0.015).length >= 20 ? m : null;
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const areaOf = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
const turnOf = p => Math.sign(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));

/**
 * Remet la pièce d'aplomb : tourne le contour pour que ses murs suivent la grille, et redresse ceux qui sont presque droits.
 * Un mur vraiment en biais le reste. Renvoie { pts (sens horaire à l'écran), slanted: [bool par côté], turn (rad), order }.
 */
export function squareUp(raw, tolerance = 5) {
  const n = raw.length, order = raw.map((_, i) => i); if (turnOf(raw) < 0) order.reverse();
  const pts = order.map(i => raw[i]), side = i => { const a = pts[i], b = pts[(i + 1) % n]; return { len: dist(a, b), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  // direction principale, à un quart de tour près : celle qui rend le plus de longueur de mur droite
  const sides = pts.map((_, i) => side(i)), quarter = Math.PI / 2, off = (a, t) => { const r = (a - t) / quarter; return (r - Math.round(r)) * quarter; };
  const close = t => sides.filter(s => Math.abs(off(s.ang, t)) < tolerance * DEG);
  let turn = sides.reduce((best, s) => { const l = close(s.ang).reduce((a, q) => a + q.len, 0); return l > best.l ? { l, t: s.ang } : best; }, { l: -1, t: 0 }).t;
  const good = close(turn), total = good.reduce((a, s) => a + s.len, 0);
  turn += good.reduce((a, s) => a + off(s.ang, turn) * s.len, 0) / total;
  turn = off(turn, 0); // le plus petit tour possible
  const c = Math.cos(turn), s = Math.sin(turn), flat = pts.map(([x, z]) => [x * c + z * s, z * c - x * s]);
  const kind = sides.map(q => { const o = off(q.ang, turn); return Math.abs(o) >= tolerance * DEG ? null : Math.round((q.ang - turn - o) / quarter) % 2 === 0 ? 'x' : 'z'; });
  // un mur droit a une seule coordonnée : la moyenne de ses deux bouts (et des murs droits qui le prolongent)
  const out = flat.map(p => [...p]);
  for (const [axis, k] of [['x', 1], ['z', 0]]) for (let i = 0; i < n; i++) {
    if (kind[i] !== axis || kind[(i + n - 1) % n] === axis) continue;
    const run = [i]; let j = i; while (kind[j % n] === axis && run.length <= n) run.push(++j % n);
    const v = run.reduce((a, q) => a + flat[q][k], 0) / run.length; for (const q of run) out[q][k] = v;
  }
  const x0 = Math.min(...out.map(p => p[0])), z0 = Math.min(...out.map(p => p[1]));
  return { pts: out.map(p => [p[0] - x0, p[1] - z0]), slanted: kind.map(k => !k), turn, order };
}

/** Mur visé (contour fermé) : { i (côté), at (mètres depuis son début), y }, ou null. */
export function onWall({ o, d }, pts) {
  let best = null;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], ex = b[0] - a[0], ez = b[1] - a[1], len = Math.hypot(ex, ez), det = d[0] * ez - d[2] * ex;
    if (Math.abs(det) < 1e-6) return;
    const t = ((a[0] - o[0]) * ez - (a[1] - o[2]) * ex) / det, u = ((a[0] - o[0]) * d[2] - (a[1] - o[2]) * d[0]) / det;
    if (t > 0.1 && u * len > -0.1 && u * len < len + 0.1 && (!best || t < best.t)) best = { t, i, at: Math.min(len, Math.max(0, u * len)), y: o[1] + d[1] * t };
  });
  return best;
}
/** Porte ou fenêtre visée d'un coin à l'autre. a, b : onWall() ; floor : hauteur du sol. Renvoie { type, side, at, width, height, sill } ou null. */
export function openingOf(type, a, b, floor) {
  if (!a || !b || a.i !== b.i) return null;
  const lo = Math.min(a.at, b.at), width = Math.abs(a.at - b.at), y0 = Math.min(a.y, b.y) - floor, y1 = Math.max(a.y, b.y) - floor;
  if (width < 0.3 || y1 - y0 < 0.3) return null;
  const sill = type === 'door' || y0 < 0.08 ? 0 : y0;
  return { type, side: a.i, at: lo + width / 2, width, height: y1 - sill, sill };
}
/** Un point de l'espace sur l'écran (0 à 1), ou null s'il est derrière. view : inverse de la matrice de la caméra. */
export function project([x, y, z], view, p) {
  const v = [0, 1, 2].map(i => view[i] * x + view[4 + i] * y + view[8 + i] * z + view[12 + i]);
  if (v[2] > -0.05) return null;
  return [0.5 + (p[0] * v[0] + p[8] * v[2]) / -v[2] / 2, 0.5 - (p[5] * v[1] + p[9] * v[2]) / -v[2] / 2];
}

/** Une porte repérée sur le contour relevé, replacée sur le contour remis d'aplomb (qui peut tourner dans l'autre sens). */
export function moveOpening(o, raw, { pts, order }) {
  const n = raw.length, i = order.findIndex((a, k) => { const b = order[(k + 1) % n]; return (a === o.side && b === (o.side + 1) % n) || (b === o.side && a === (o.side + 1) % n); });
  const was = dist(raw[o.side], raw[(o.side + 1) % n]), is = dist(pts[i], pts[(i + 1) % n]), at = order[i] === o.side ? o.at : was - o.at;
  return { ...o, side: i, at: at * is / was };
}
/** Sans AR : la caméra d'un téléphone tenu droit, d'après son inclinaison (degrés), à `height` du sol et au bout des bras. */
export function standingCamera(alpha, beta, gamma, height, arm = 0.3) {
  const [a, b, g] = [alpha, beta, gamma].map(v => v * DEG), [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g)];
  const world = ([X, Y, Z]) => [X, Z, -Y]; // le navigateur compte z vers le haut
  const x = world([ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg]), y = world([-sa * cb, ca * cb, sb]), z = world([ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg]);
  const flat = Math.hypot(z[0], z[2]), k = flat > 0.05 ? -arm / flat : 0, o = [z[0] * k, height, z[2] * k];
  return { m: [...x, 0, ...y, 0, ...z, 0, ...o, 1], view: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, ...[x, y, z].map(q => -(q[0] * o[0] + q[1] * o[1] + q[2] * o[2])), 1] };
}
