// =============================================================================
//  CHANGER LES MURS, PORTES ET FENÊTRES D'UN PLAN DÉJÀ FAIT, depuis la 3D.
// -----------------------------------------------------------------------------
//  Module sans interface ni 3D (testé par tests/plan-edit.test.mjs).
//  Chaque fonction part d'un plan et en rend un nouveau, ou null si ce n'est pas possible.
//  L'ancien n'est jamais modifié. Deux sortes de plans :
//   - dessiné dans l'éditeur (plan.draw) : on change le dessin, les murs s'en déduisent ;
//   - importé (murs dans n'importe quel sens, même en biais) : on change les murs eux-mêmes.
//  Les couleurs des murs et les portes ouvertes sont enregistrées sous le numéro du mur dans un plan
//  importé : on n'ajoute, n'enlève et ne réordonne donc jamais un mur, et chaque ouverture garde sa clé.
// =============================================================================
import {
  OPENINGS, drawLevels, buildPlan, wallSegments, placedOpenings, freeSpot, setSpot, wallLength, sameWall, moveWall, shifted, keepOpenings, overlapping, uid,
} from './plan-draw.js';

const copy = o => JSON.parse(JSON.stringify(o));
const r3 = v => Math.round(v * 1000) / 1000;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const add = (a, b, k = 1) => [r3(a[0] + b[0] * k), r3(a[1] + b[1] * k)];
const len = a => Math.hypot(a[0], a[1]);
const area = p => p.reduce((s, [x, z], i) => { const [X, Z] = p[(i + 1) % p.length]; return s + x * Z - X * z; }, 0) / 2;

const drawOf = (plan, level) => drawLevels(plan.draw).find(l => l.id === level)?.draw;
const segsOf = draw => wallSegments(draw).filter(s => !s.open); // même ordre que buildPlan
const rebuilt = plan => ({ ...plan, ...buildPlan(plan.draw), furniture: plan.furniture || [] });
// Avant le premier changement d'un plan importé : chaque ouverture reçoit la clé qu'elle avait déjà,
// et le plan d'origine est gardé à côté pour pouvoir y revenir.
function owned(plan) {
  const p = copy(plan);
  if (p.draw) return p;
  p.avant ||= copy({ rooms: plan.rooms, walls: plan.walls });
  p.walls.forEach((w, i) => (w.openings || []).forEach((o, k) => { o.id ??= `${i}:${k}`; }));
  return p;
}
export const canRestore = plan => !!plan.avant;
export function restore(plan) { const { avant, ...p } = copy(plan); return avant ? { ...p, ...avant } : null; }

// Un mur tel qu'on le voit : direction u, normale n (vers la face « a »), longueur L
function lineOf(w) { const d = sub(w.to, w.from), L = len(d); return { L, u: [d[0] / L, d[1] / L], n: [-d[1] / L, d[0] / L] }; }
export function wallOf(plan, level, index) {
  if (plan.draw) return buildPlan(drawOf(plan, level)).walls[index];
  return plan.walls[index];
}
export function findOpening(plan, level, key) {
  const walls = plan.draw ? buildPlan(drawOf(plan, level)).walls : plan.walls;
  for (const [index, w] of walls.entries()) for (const [k, o] of (w.openings || []).entries()) if ((o.id ?? `${index}:${k}`) === key) return { index, wall: w, o };
  return null;
}

// --- Portes et fenêtres ---
const M = 0.02;
// Place libre la plus proche de `at` sur un mur importé (les cloisons qui y arrivent comptent comme occupées)
function freeAt(plan, index, at, width, ignore) {
  const w = plan.walls[index], T = w.thickness ?? plan.wallThickness, { L, u, n } = lineOf(w), m = T / 2 + M + width / 2;
  const busy = (w.openings || []).filter(o => o.id !== ignore).map(o => [o.at - o.width / 2 - M, o.at + o.width / 2 + M]);
  plan.walls.forEach((q, i) => {
    if (i === index) return;
    for (const p of [q.from, q.to]) { const d = sub(p, w.from), t = dot(d, u); if (Math.abs(dot(d, n)) < T / 2 + 0.06 && t > T && t < L - T) busy.push([t - T / 2 - M, t + T / 2 + M]); }
  });
  const ok = v => v >= m - 1e-6 && v <= L - m + 1e-6 && busy.every(([a, b]) => v + width / 2 <= a + 1e-6 || v - width / 2 >= b - 1e-6);
  const free = [at, m, L - m, ...busy.flatMap(([a, b]) => [a - width / 2, b + width / 2])].filter(ok).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
  return free.length ? r3(free[0]) : null;
}
// Entre quels murs se trouve le point `at` d'un mur, vu du côté `side` (1 : face « a ») : [début, fin]
export function spanAt(walls, thickness, index, at, side = 1) {
  const w = walls[index], { L, u, n } = lineOf(w), near = (w.thickness ?? thickness) / 2 + 0.06; let lo = 0, hi = L;
  walls.forEach((q, i) => {
    if (i === index || q.railing) return;
    const T = q.thickness ?? thickness;
    for (const [p, far] of [[q.from, q.to], [q.to, q.from]]) {
      const d = sub(p, w.from), t = dot(d, u); if (Math.abs(dot(d, n)) > near || dot(sub(far, w.from), n) * side < near) continue;
      const half = T / 2 / Math.abs(dot(sub(far, p), n) / len(sub(far, p))); // plus large si l'autre mur arrive en biais
      if (t < at) lo = Math.max(lo, t + half); else hi = Math.min(hi, t - half);
    }
  });
  return [lo, hi];
}
// at = distance depuis le début du mur ; side = 1 si la porte s'ouvre du côté de la face « a »
export function addOpening(plan, level, index, at, kind, side = 1) {
  const p = owned(plan), { label, ...def } = OPENINGS[kind], id = 'o' + uid(), o = { id, ...def, ...(def.type === 'door' ? { side } : {}) };
  const spot = (L, free) => { // mur court : un peu moins large avant de renoncer
    for (const w of [o.width, Math.floor(Math.min(o.width, L - 0.2) * 20) / 20]) { const v = w >= 0.5 ? free(w) : null; if (v !== null) { o.width = r3(w); return v; } }
    return null;
  };
  if (p.draw) {
    const draw = drawOf(p, level), s = segsOf(draw)[index]; if (!s || s.railing) return null;
    const v = spot(wallLength(s), w => freeSpot(draw, s, s.lo + at * s.f, w)), e = s.plus || s.minus; if (v === null) return null;
    Object.assign(o, { room: e.room.id, edge: e.id }); setSpot(o, s, v); draw.openings.push(o);
    return { plan: rebuilt(p), key: id };
  }
  const w = p.walls[index]; if (!w || w.railing) return null;
  const v = spot(lineOf(w).L, x => freeAt(p, index, at, x)); if (v === null) return null;
  (w.openings ||= []).push({ ...o, at: v });
  return { plan: p, key: id };
}
// patch : at, width, height, sill, hinge, side, type. La position est ramenée à la place libre la plus proche.
export function changeOpening(plan, level, key, patch) {
  const p = owned(plan), f = findOpening(p, level, key); if (!f) return null;
  const { at = f.o.at, ...rest } = patch, width = Math.max(0.3, rest.width ?? f.o.width);
  if (p.draw) {
    const draw = drawOf(p, level), o = draw.openings.find(x => x.id === key), s = placedOpenings(draw).find(t => t.o.id === key)?.seg; if (!s) return null;
    const v = freeSpot(draw, s, s.lo + at * s.f, width, key); if (v === null) return null;
    Object.assign(o, rest, { width: r3(width) }); setSpot(o, s, v);
    return rebuilt(p);
  }
  const v = freeAt(p, f.index, at, width, key); if (v === null) return null;
  Object.assign(f.o, rest, { width: r3(width), at: v });
  return p;
}
export function removeOpening(plan, level, key) {
  const p = owned(plan);
  if (p.draw) { const d = drawOf(p, level); d.openings = d.openings.filter(o => o.id !== key); return rebuilt(p); }
  for (const w of p.walls) if (w.openings) w.openings = w.openings.filter(o => o.id !== key);
  return p;
}

// --- Déplacer un mur ---
// Avance le mur de `by` mètres vers sa face « a ». Les murs qui le touchent s'allongent ou raccourcissent.
export function moveWallBy(plan, level, index, by) {
  const p = owned(plan);
  if (p.draw) {
    const draw = drawOf(p, level), s = segsOf(draw)[index]; if (!s) return null;
    const before = [overlapping(draw).size, placedOpenings(draw).length];
    const wall = sameWall(draw, s.plus || s.minus), c = shifted(s, s.axis === 'x' ? by : -by);
    if (!keepOpenings(draw, () => moveWall([{ ...wall[0], axis: s.axis, k: s.k, f: s.f }, ...wall.slice(1)], s.slant ? c : r3(c)))) return null;
    return overlapping(draw).size > before[0] || placedOpenings(draw).length < before[1] ? null : rebuilt(p);
  }
  const { u, n } = lineOf(p.walls[index]), o = p.walls[index].from, thick = w => w.thickness ?? p.wallThickness;
  const off = q => dot(sub(q, o), n), along = q => dot(sub(q, o), u);
  // les murs dans le prolongement forment un seul mur
  const group = new Set([index]), flat = w => { const a = off(w.from), b = off(w.to); return Math.abs(a - b) < 0.02 && Math.abs(a) < Math.max(0.03, (thick(w) + thick(p.walls[index])) / 2); };
  for (const i of group) p.walls.forEach((w, k) => {
    if (group.has(k) || !flat(w)) return;
    const g = [along(p.walls[i].from), along(p.walls[i].to)].sort((a, b) => a - b), h = [along(w.from), along(w.to)].sort((a, b) => a - b);
    if (h[0] < g[1] + 0.15 && h[1] > g[0] - 0.15) group.add(k);
  });
  // dans un plan importé, les pièces suivent l'axe ou la face des murs, et les murs ne s'arrêtent pas tous pile sur l'axe
  const near = Math.max(...[...group].map(i => thick(p.walls[i]))) / 2 + 0.05, corner = near + 0.1;
  const ends = [...group].flatMap(i => [along(p.walls[i].from), along(p.walls[i].to)]), lo = Math.min(...ends) - near, hi = Math.max(...ends) + near;
  const on = q => Math.abs(off(q)) < near && along(q) > lo && along(q) < hi;
  const slide = d => { const k = dot(d, n) / len(d); return Math.abs(k) < 0.25 ? null : [d[0] * by / dot(d, n), d[1] * by / dot(d, n)]; }; // le long d'un mur, en biais ou non
  const was = p.walls.map(w => ({ from: [...w.from], to: [...w.to] })), joints = [];
  for (const [i, w] of p.walls.entries()) {
    if (group.has(i)) continue;
    const a = on(w.from), b = on(w.to); if (!a && !b) continue;
    if (a && b) return null;
    const s = slide(sub(w.to, w.from)); if (!s) return null;
    const end = a ? 'from' : 'to';
    // deux murs de sens différents s'y rejoignent : il faudrait couper le coin en deux
    if (joints.some(([at, t]) => len(sub(at, w[end])) < corner && len(sub(t, s)) > 0.01)) return null;
    joints.push([w[end], s]); w[end] = add(w[end], s);
  }
  for (const i of group) for (const end of ['from', 'to']) {
    const q = p.walls[i][end], j = joints.find(([at]) => len(sub(at, q)) < corner);
    p.walls[i][end] = add(q, j ? j[1] : n, j ? 1 : by); // au coin, il suit le mur voisin
  }
  // les ouvertures restent où elles étaient, sauf sur le mur déplacé, qui les emporte
  for (const [i, w] of p.walls.entries()) {
    const old = lineOf(was[i]), now = lineOf(w); if (now.L < 0.2 || dot(old.u, now.u) < 0.99) return null;
    const T = thick(w), shift = group.has(i) ? dot(sub(add(was[i].from, n, by), w.from), now.u) : dot(sub(was[i].from, w.from), now.u);
    for (const x of w.openings || []) { x.at = r3(x.at + shift); if (shift || now.L !== old.L) if (x.at - x.width / 2 < T / 2 - 0.02 || x.at + x.width / 2 > now.L - T / 2 + 0.02) return null; }
  }
  for (const r of p.rooms) {
    const P = r.polygon, N = P.length, edge = P.map((q, i) => on(q) && on(P[(i + 1) % N]) && Math.abs(dot(sub(P[(i + 1) % N], q), n)) < 0.05 + 0.02 * len(sub(P[(i + 1) % N], q)));
    const next = P.map((q, i) => {
      const prev = edge[(i + N - 1) % N]; if (!prev && !edge[i]) return q;
      if (prev && edge[i]) return add(q, n, by);
      const d = prev ? sub(P[(i + 1) % N], q) : sub(P[(i + N - 1) % N], q), s = slide(d);
      return s ? add(q, s) : add(q, n, by);
    });
    if (next.every((q, i) => q === P[i])) continue;
    const a0 = area(P), a1 = area(next);
    if (Math.sign(a0) !== Math.sign(a1) || Math.abs(a1) < 0.5) return null;
    for (let i = 0; i < N; i++) { const d0 = sub(P[(i + 1) % N], P[i]), d1 = sub(next[(i + 1) % N], next[i]); if (len(d0) > 0.02 && (dot(d0, d1) <= 0 || len(d1) < 0.03)) return null; }
    r.polygon = next; delete r.area;
  }
  // aucun trou : deux murs qui se touchaient se touchent encore
  const from = (q, a, b) => { const d = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(q, a), d) / dot(d, d))); return len(sub(q, add(a, d, t))); };
  for (const [i, w] of p.walls.entries()) for (const [k, q] of p.walls.entries()) if (i !== k) for (const e of ['from', 'to']) {
    const reach = thick(q) / 2 + 0.06, d = from(was[i][e], was[k].from, was[k].to);
    if (d < reach && from(w[e], q.from, q.to) > Math.max(d, thick(q) / 2) + 0.02) return null;
  }
  // il ne doit traverser aucun autre mur
  for (const i of group) { const a = p.walls[i], b = was[i], A = lineOf(a);
    for (const [k, w] of p.walls.entries()) {
      if (group.has(k)) continue;
      const W = lineOf(w); if (Math.abs(dot(W.n, A.n)) < 0.95) continue;
      const c = [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2], d0 = dot(sub(c, b.from), A.n), d1 = dot(sub(c, a.from), A.n);
      const t = [w.from, w.to].map(q => dot(sub(q, a.from), A.u)).sort((x, y) => x - y);
      if (t[1] > 0.05 && t[0] < A.L - 0.05 && (Math.sign(d0) !== Math.sign(d1) || Math.abs(d1) < 0.25) && Math.abs(d1) < Math.abs(d0) + 0.001) return null;
    }
  }
  return p;
}
