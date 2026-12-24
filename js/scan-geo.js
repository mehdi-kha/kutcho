// Calculs du relevé d'une pièce : la caméra vise, on en tire des points, puis un contour. Sans écran (tests/scan.test.mjs).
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

const QUARTER = Math.PI / 2;
const offBy = (a, t) => { const r = (a - t) / QUARTER; return (r - Math.round(r)) * QUARTER; }; // écart à une direction, à un quart de tour près
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/**
 * L'aimant, pendant qu'on vise le coin suivant. q : le point visé ; pts : les coins déjà posés de cette pièce ; others : ceux des autres pièces ;
 * held : l'aimant d'avant (il lâche un peu plus loin qu'il n'attrape, sinon il clignote).
 * Renvoie { q (le point aimanté), close, straight (dans l'axe du mur d'avant), square, line (le coin avec lequel on s'aligne), other }.
 */
export function magnet(q, pts, others = [], held = null) {
  const n = pts.length; if (!n) return { q };
  if (n >= 3 && dist(q, pts[0]) < (held?.close ? 0.45 : 0.35)) return { q: [...pts[0]], close: true };
  const P = pts[n - 1], len = dist(P, q), dirs = [...pts.slice(1).map((p, i) => angle(pts[i], p)).reverse(), ...others.flatMap(o => o.map((p, i) => angle(p, o[(i + 1) % o.length])))];
  if (len < 0.2 || !dirs.length) return { q };
  const a = angle(P, q), near = dirs.map(t => ({ t, off: Math.abs(offBy(a, t)) })).reduce((b, d) => d.off < b.off - 0.01 ? d : b); // à peu près pareil : le mur d'avant décide
  if (near.off > (held?.square ? 7 : 5) * DEG || Math.sin(near.off) * len > 0.3) return { q };
  const t = near.t + Math.round((a - near.t) / QUARTER) * QUARTER, u = [Math.cos(t), Math.sin(t)], along = p => (p[0] - P[0]) * u[0] + (p[1] - P[1]) * u[1];
  let l = along(q);
  // en face d'un coin déjà posé : d'abord ceux de cette pièce, le premier surtout, pour que le dernier mur soit droit
  const reach = held?.line ? 0.16 : 0.11, find = list => list.filter(p => Math.abs(along(p) - l) < reach && along(p) > 0.2).sort((p, r) => Math.abs(along(p) - l) - Math.abs(along(r) - l))[0];
  const mine = find(pts.slice(0, 1)) || find(pts.slice(1, -1)), line = mine || find(others.flat()) || null;
  if (line) l = along(line);
  const straight = n > 1 && Math.cos(t - angle(pts[n - 2], P)) > 0.999;
  return { q: [P[0] + u[0] * l, P[1] + u[1] * l], square: true, straight, line, other: !!line && !mine };
}

/**
 * Remet la pièce d'aplomb : tourne le contour pour que ses murs suivent la grille, et redresse ceux qui sont presque droits.
 * Un mur vraiment en biais le reste, comme ceux de `free` (coins posés sans aimant : le mur qui y arrive).
 * Renvoie { pts (sens horaire à l'écran), slanted: [bool par côté], turn (rad), order, shift }.
 */
export function squareUp(raw, { tolerance = 5, turn: given = null, free = [] } = {}) {
  const n = raw.length, order = raw.map((_, i) => i); if (turnOf(raw) < 0) order.reverse();
  const pts = order.map(i => raw[i]), loose = i => { const a = order[i], b = order[(i + 1) % n]; return free.includes((a + 1) % n === b ? b : a); };
  const sides = pts.map((p, i) => { const q = pts[(i + 1) % n]; return { len: dist(p, q), ang: angle(p, q), free: loose(i) }; });
  // direction principale, à un quart de tour près : celle qui rend le plus de longueur de mur droite
  const close = t => sides.filter(s => !s.free && Math.abs(offBy(s.ang, t)) < tolerance * DEG);
  let turn = given;
  if (turn === null) {
    turn = sides.reduce((best, s) => { const l = close(s.ang).reduce((a, q) => a + q.len, 0); return l > best.l ? { l, t: s.ang } : best; }, { l: -1, t: 0 }).t;
    const good = close(turn), total = good.reduce((a, s) => a + s.len, 0);
    if (total) turn += good.reduce((a, s) => a + offBy(s.ang, turn) * s.len, 0) / total;
    turn = offBy(turn, 0); // le plus petit tour possible
  }
  const c = Math.cos(turn), s = Math.sin(turn), flat = pts.map(([x, z]) => [x * c + z * s, z * c - x * s]);
  const kind = sides.map(q => { const o = offBy(q.ang, turn); return q.free || Math.abs(o) >= tolerance * DEG ? null : Math.round((q.ang - turn - o) / QUARTER) % 2 === 0 ? 'x' : 'z'; });
  // un mur droit a une seule coordonnée : la moyenne de ses deux bouts (et des murs droits qui le prolongent)
  const out = flat.map(p => [...p]);
  for (const [axis, k] of [['x', 1], ['z', 0]]) for (let i = 0; i < n; i++) {
    if (kind[i] !== axis || kind[(i + n - 1) % n] === axis) continue;
    const run = [i]; let j = i; while (kind[j % n] === axis && run.length <= n) run.push(++j % n);
    const v = run.reduce((a, q) => a + flat[q][k], 0) / run.length; for (const q of run) out[q][k] = v;
  }
  const shift = [Math.min(...out.map(p => p[0])), Math.min(...out.map(p => p[1]))];
  return { pts: out.map(p => [p[0] - shift[0], p[1] - shift[1]]), slanted: kind.map(k => !k), turn, order, shift };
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

/** Le contour des murs (leur milieu), autour du contour relevé à l'intérieur : chaque côté recule de t. pts dans le sens horaire. */
export function grow(pts, t) {
  const n = pts.length, line = i => { const a = pts[i], b = pts[(i + 1) % n], l = dist(a, b), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { p: [a[0] + u[1] * t, a[1] - u[0] * t], u }; };
  return pts.map((_, i) => {
    const a = line((i + n - 1) % n), b = line(i), det = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(det) < 0.02) return b.p; // deux murs dans le prolongement
    const k = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / det;
    return [a.p[0] + a.u[0] * k, a.p[1] + a.u[1] * k];
  });
}
// Murs droits d'un contour : { k (0 : x fixe, 1 : z fixe), c, lo, hi, out (de quel côté est l'extérieur) }
const straightSides = pts => pts.flatMap((a, i) => {
  const b = pts[(i + 1) % pts.length], k = Math.abs(a[0] - b[0]) < 1e-6 ? 0 : Math.abs(a[1] - b[1]) < 1e-6 ? 1 : -1; if (k < 0) return [];
  return [{ k, c: a[k], lo: Math.min(a[1 - k], b[1 - k]), hi: Math.max(a[1 - k], b[1 - k]), out: k ? -Math.sign(b[0] - a[0]) : Math.sign(b[1] - a[1]) }];
});
/**
 * Les pièces relevées à la suite, dans un seul plan : mêmes axes, et un seul mur entre deux pièces voisines.
 * scans : [{ pts (contour intérieur, repère de la caméra), free, openings: [{ type, side, at, width, height, sill }], … }] ; wall : épaisseur des murs ; given : direction des murs déjà connue (0 = la grille).
 * Renvoie [{ …scan, pts (milieu des murs), openings: [{ …, side, x, z }] }].
 */
export function joinRooms(scans, wall, given = null) {
  const done = []; let turn = given;
  for (const scan of scans) {
    const s = squareUp(scan.pts, { turn, free: scan.free || [] }); turn ??= s.turn;
    let pts = grow(s.pts.map(p => [p[0] + s.shift[0], p[1] + s.shift[1]]), wall / 2);
    // La pièce glisse contre sa voisine, sans changer de taille…
    const facing = reach => straightSides(pts).flatMap(e => done.flatMap(r => straightSides(r.pts)).filter(o => o.k === e.k && o.out === -e.out && Math.abs(o.c - e.c) < reach)
      .map(o => ({ k: e.k, from: e.c, to: o.c, len: Math.min(e.hi, o.hi) - Math.max(e.lo, o.lo) }))).filter(m => m.len > 0.4);
    for (const k of [0, 1]) {
      const m = facing(0.35).filter(m => m.k === k).sort((a, b) => b.len - a.len)[0];
      if (m) pts = pts.map(p => p.map((v, i) => i === k ? v + m.to - m.from : v));
    }
    // … puis les petits écarts qui restent se ferment (deux voisines, de part et d'autre)
    for (const m of facing(0.08)) if (m.to !== m.from) pts = pts.map(p => Math.abs(p[m.k] - m.from) < 1e-6 ? p.map((v, i) => i === m.k ? m.to : v) : p);
    // Et un mur presque dans l'alignement d'un autre s'y met : les voisines des deux pièces auront un mur bien droit
    for (const e of straightSides(pts)) {
      const o = done.flatMap(r => straightSides(r.pts)).filter(o => o.k === e.k && Math.abs(o.c - e.c) < 0.05).sort((a, b) => Math.abs(a.c - e.c) - Math.abs(b.c - e.c))[0];
      if (o && o.c !== e.c && !facing(1e-6).some(m => m.from === e.c)) pts = pts.map(p => Math.abs(p[e.k] - e.c) < 1e-6 ? p.map((v, i) => i === e.k ? o.c : v) : p);
    }
    const openings = (scan.openings || []).map(o => {
      const q = moveOpening(o, scan.pts, s), a = pts[q.side], b = pts[(q.side + 1) % pts.length], len = dist(a, b), was = dist(s.pts[q.side], s.pts[(q.side + 1) % pts.length]);
      const f = Math.min(1, Math.max(0, (q.at + (len - was) / 2) / len));
      return { ...q, x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f };
    }).filter(o => !done.some(r => r.openings.some(p => p.type === o.type && Math.hypot(p.x - o.x, p.z - o.z) < 0.5))); // la même porte, vue des deux côtés
    done.push({ ...scan, pts, openings });
  }
  const x0 = Math.min(...done.flatMap(r => r.pts.map(p => p[0]))), z0 = Math.min(...done.flatMap(r => r.pts.map(p => p[1])));
  return done.map(r => ({ ...r, pts: r.pts.map(p => [p[0] - x0, p[1] - z0]), openings: r.openings.map(o => ({ ...o, x: o.x - x0, z: o.z - z0 })) }));
}

/** Deux murs du contour se croisent : un coin est mal placé, ou l'ordre n'est pas bon. */
export function crosses(pts) {
  const n = pts.length, side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (i || j < n - 1) {
    const [a, b, c, d] = [pts[i], pts[i + 1], pts[j], pts[(j + 1) % n]];
    if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true;
  }
  return false;
}
