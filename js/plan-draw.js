// =============================================================================
//  PLAN DESSINÉ : on pose des PIÈCES, les murs s'en déduisent.
// -----------------------------------------------------------------------------
//  Module sans interface ni 3D (testé par tests/plan-draw.test.mjs).
//
//  draw = la source modifiable, gardée dans plan.draw :
//    rooms    : [{ id, kind, name, pts: [[x, z]…], e: ['a', 'b'…] }]
//               coins en mètres (axe des murs), angles droits uniquement ;
//               e[i] = identifiant stable du côté qui va de pts[i] à pts[i + 1].
//    openings : [{ id, room, edge, p, type, width, height?, sill?, hinge?, side? }]
//               p = position du centre le long du côté (coordonnée du plan, pas une distance).
//    open     : ['r1.a|r2.c'…] murs enlevés entre deux pièces.
//    trace    : { photo, w, h, x, z, s } photo du plan en fond (s = mètres par pixel).
//    levels   : les autres étages d'une maison (absent s'il n'y en a pas). draw est toujours le
//               rez-de-chaussée ; chaque étage a les mêmes champs que draw, plus
//               { id, n, name? } : n = 1 pour le premier étage, -1 pour le sous-sol.
//               Les coordonnées sont les mêmes à tous les étages.
//
//  buildPlan(draw) donne le format décrit dans apartment.js, avec en plus des identifiants
//  stables (wall.faces, opening.id) : les peintures et les portes enregistrées restent
//  au bon endroit quand on modifie le plan.
// =============================================================================
export const T = 0.12;           // épaisseur des murs
export const RAIL_T = 0.05;
const MIN_EDGE = 0.2;            // plus petit côté possible
const r3 = v => Math.round(v * 1000) / 1000;
export const uid = () => Math.random().toString(36).slice(2, 8);

const TILE = { mat: 'carrelage', color: '#cfcdc8', gloss: 0.35 };
const WOOD = { mat: 'parquet', color: '#cfae84', gloss: 0.25 };
// [identifiant, icône, nom, largeur, profondeur (intérieures, en m), sol]
export const KINDS = [
  ['sejour', '🛋️', 'Séjour', 5, 4, WOOD],
  ['cuisine', '🍳', 'Cuisine', 3, 3, TILE],
  ['chambre', '🛏️', 'Chambre', 3.5, 3, WOOD],
  ['sdb', '🛁', 'Salle de bain', 2.2, 2, TILE],
  ['wc', '🚽', 'WC', 1, 1.5, TILE],
  ['entree', '🚪', 'Entrée', 2, 1.5, TILE],
  ['couloir', '↔️', 'Couloir', 3, 1, WOOD],
  ['bureau', '💻', 'Bureau', 2.5, 3, WOOD],
  ['placard', '🧺', 'Rangement', 1.5, 1, WOOD],
  ['balcon', '🌿', 'Balcon', 3, 1.2, { mat: 'carrelage', color: '#cfcdc8', gloss: 0.1 }],
];
export const kindOf = k => KINDS.find(x => x[0] === k) || KINDS[0];
export const isOutdoor = room => room.kind === 'balcon';

export const OPENINGS = {
  door: { label: 'Porte', type: 'door', width: 0.83, height: 2.04, hinge: 'start', side: 1 },
  window: { label: 'Fenêtre', type: 'window', width: 1.2, height: 1.25, sill: 0.9 },
  bay: { label: 'Baie vitrée', type: 'window', width: 1.4, height: 2.15, sill: 0 },
  pass: { label: 'Passage', type: 'opening', width: 0.9, height: 2.1 },
};
export const openingLabel = o => o.type === 'door' ? 'Porte' : o.type === 'opening' ? 'Passage' : (o.sill ?? 0.9) > 0 ? 'Fenêtre' : 'Baie vitrée';

export const emptyDraw = () => ({ v: 1, wallHeight: 2.5, rooms: [], openings: [], open: [] });

// --- Géométrie d'une pièce ---
export function bbox(pts) {
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}
function signedArea(pts) {
  let a = 0;
  pts.forEach(([x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; a += x1 * z2 - x2 * z1; });
  return a / 2;
}
export const inside = (pts, x, z) => {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r;
  }
  return r;
};
// Surface entre les murs. Pour un contour à angles droits, rentrer de t enlève t × périmètre et rajoute 4 t².
export function innerArea(room) {
  const t = isOutdoor(room) ? 0 : T / 2;
  let per = 0;
  room.pts.forEach((p, i) => { const q = room.pts[(i + 1) % room.pts.length]; per += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); });
  return Math.max(0, Math.abs(signedArea(room.pts)) - per * t + 4 * t * t);
}
export const innerSize = room => { const b = bbox(room.pts); return { w: r3(b.x1 - b.x0 - T), d: r3(b.z1 - b.z0 - T) }; };

// Côtés d'une pièce : axis = direction du côté, c = coordonnée fixe, lo / hi = étendue,
// inn = +1 si l'intérieur est du côté des coordonnées croissantes.
export function edgesOf(room) {
  const cw = signedArea(room.pts) > 0;
  return room.pts.map((p, i) => {
    const q = room.pts[(i + 1) % room.pts.length];
    const axis = Math.abs(p[1] - q[1]) < 1e-6 ? 'x' : 'z', k = axis === 'x' ? 0 : 1;
    const fwd = q[k] > p[k];
    const inn = (axis === 'x' ? (fwd === cw) : (fwd !== cw)) ? 1 : -1;
    return { room, i, id: room.e[i], key: `${room.id}.${room.e[i]}`, axis, c: r3(p[1 - k]), lo: r3(Math.min(p[k], q[k])), hi: r3(Math.max(p[k], q[k])), inn };
  });
}

// Étendue utile d'un côté, d'un coin de la pièce à l'autre (la moitié de l'épaisseur des murs en moins,
// ou en plus dans l'angle rentrant d'une pièce en L)
export function innerSpan(room, i) {
  const e = edgesOf(room)[i], k = e.axis === 'x' ? 0 : 1, convex = convexCorners(room), j = (i + 1) % room.pts.length;
  const [a, b] = room.pts[i][k] < room.pts[j][k] ? [i, j] : [j, i];
  return [e.lo + (convex.includes(a) ? T : -T) / 2, e.hi - (convex.includes(b) ? T : -T) / 2];
}

function valid(before, after) { // chaque côté garde son sens et une longueur minimale, sans croisement
  const n = after.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (const k of [0, 1]) {
      const d0 = before[j][k] - before[i][k], d1 = after[j][k] - after[i][k];
      if (Math.abs(d0) > 1e-6 && (Math.sign(d0) !== Math.sign(d1) || Math.abs(d1) < MIN_EDGE - 1e-6)) return false;
    }
  }
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = after[i], b = after[(i + 1) % n], c = after[j], d = after[(j + 1) % n];
    const over = k => Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])) - Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])) > -1e-6;
    if (over(0) && over(1)) return false;
  }
  return true;
}
// Déplace un ou plusieurs côtés parallèles à la coordonnée c. Renvoie false si la forme deviendrait impossible.
export function moveEdges(room, idx, c) {
  const pts = room.pts.map(p => [...p]), es = edgesOf(room);
  for (const i of idx) {
    const k = es[i].axis === 'x' ? 1 : 0;
    pts[i][k] = r3(c); pts[(i + 1) % pts.length][k] = r3(c);
  }
  if (!valid(room.pts, pts)) return false;
  room.pts = pts;
  return true;
}
// Donne à la pièce une largeur (axe x) ou une profondeur (axe z) intérieure : le bord droit / bas bouge.
export function setInnerSize(room, axis, size) {
  const b = bbox(room.pts), lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
  const idx = edgesOf(room).filter(e => e.axis !== axis && Math.abs(e.c - hi) < 1e-6).map(e => e.i);
  return moveEdges(room, idx, lo + size + T);
}
// Côtés posés sur le même mur que celui-ci (pièces voisines comprises) : ils bougent ensemble,
// sinon un vide se creuse entre deux murs et une porte donne sur le mur d'à côté.
export function sameWall(draw, edge) {
  const line = draw.rooms.flatMap(edgesOf).filter(e => e.axis === edge.axis && Math.abs(e.c - edge.c) < 0.011);
  const found = line.filter(e => e.key === edge.key);
  for (let i = 0; i < found.length; i++) for (const e of line) {
    if (!found.includes(e) && Math.min(e.hi, found[i].hi) - Math.max(e.lo, found[i].lo) > 0.01) found.push(e);
  }
  return found;
}
export function moveWall(edges, c) { // tout bouge, ou rien
  const before = edges.map(e => [e.room, e.room.pts]);
  if (edges.every(e => moveEdges(e.room, [e.i], c))) return true;
  before.reverse().forEach(([room, pts]) => { room.pts = pts; });
  return false;
}
// Mesure tapée : la pièce change de taille et les pièces collées derrière le mur déplacé suivent.
export function resizeRoom(draw, room, axis, size) {
  const k = axis === 'x' ? 0 : 1, low = r => Math.min(...r.pts.map(p => p[k])), high = r => Math.max(...r.pts.map(p => p[k]));
  const c = high(room), pushed = [room];
  for (let i = 0; i < pushed.length; i++) for (const e of edgesOf(pushed[i])) {
    if (pushed[i] === room && (e.axis === axis || Math.abs(e.c - c) > 0.011)) continue;
    for (const o of sameWall(draw, e)) if (!pushed.includes(o.room) && low(o.room) > c - 0.011) pushed.push(o.room);
  }
  if (!setInnerSize(room, axis, size)) return false;
  const d = high(room) - c;
  for (const r of pushed.slice(1)) moveRoom(draw, r, k ? 0 : d, k ? d : 0);
  return true;
}
export function moveRoom(draw, room, dx, dz) {
  room.pts = room.pts.map(([x, z]) => [r3(x + dx), r3(z + dz)]);
  const es = new Map(edgesOf(room).map(e => [e.id, e]));
  for (const o of draw.openings) if (o.room === room.id) o.p = r3(o.p + (es.get(o.edge)?.axis === 'x' ? dx : dz));
}
export function convexCorners(room) {
  const s = Math.sign(signedArea(room.pts)), n = room.pts.length, out = [];
  room.pts.forEach((p, i) => {
    const a = room.pts[(i + n - 1) % n], b = room.pts[(i + 1) % n];
    if (Math.sign((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) === s) out.push(i);
  });
  return out;
}
// Coupe un coin (pièce en L). Les deux côtés d'origine gardent leur identifiant.
export function cutCorner(room, i) {
  const n = room.pts.length, P = room.pts[i], A = room.pts[(i + n - 1) % n], B = room.pts[(i + 1) % n];
  const f = q => { const L = Math.abs(q[0] - P[0]) + Math.abs(q[1] - P[1]); return Math.round(L * 0.4 / 0.05) * 0.05 / L; };
  const at = (q, t) => [r3(P[0] + (q[0] - P[0]) * t), r3(P[1] + (q[1] - P[1]) * t)];
  const P1 = at(A, f(A)), P2 = at(B, f(B)), C = [r3(P1[0] + P2[0] - P[0]), r3(P1[1] + P2[1] - P[1])];
  const pts = [...room.pts], e = [...room.e];
  pts.splice(i, 1, P1, C, P2); e.splice(i, 1, uid(), uid(), room.e[i]);
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k], b = pts[(k + 1) % pts.length];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < MIN_EDGE) return false;
  }
  room.pts = pts; room.e = e;
  return true;
}
export function makeRoom(kind, name, x, z, w, d) { // x, z = coin haut gauche (axe des murs)
  return { id: 'r' + uid(), kind, name, pts: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map(p => p.map(r3)), e: ['a', 'b', 'c', 'd'] };
}
export function toRectangle(room) {
  const b = bbox(room.pts), old = edgesOf(room);
  room.pts = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]];
  // on reprend l'identifiant du plus long côté déjà à cet endroit
  const pick = (axis, c) => old.filter(e => e.axis === axis && Math.abs(e.c - c) < 1e-6).sort((p, q) => (q.hi - q.lo) - (p.hi - p.lo))[0].id;
  room.e = [pick('x', b.z0), pick('z', b.x1), pick('x', b.z1), pick('z', b.x0)];
}

// Surface commune à deux pièces (elles se chevauchent)
export function overlap(a, b) {
  const cuts = k => [...new Set([...a.pts, ...b.pts].map(p => p[k]))].sort((p, q) => p - q);
  const xs = cuts(0), zs = cuts(1);
  let s = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    if (inside(a.pts, x, z) && inside(b.pts, x, z)) s += (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]);
  }
  return s;
}
export function overlapping(draw) {
  const bad = new Set();
  draw.rooms.forEach((a, i) => draw.rooms.slice(i + 1).forEach(b => { if (overlap(a, b) > 0.01) { bad.add(a.id); bad.add(b.id); } }));
  return bad;
}

// --- Murs déduits des pièces ---
// Chaque mur : { axis, c, lo, hi, plus, minus } ; plus / minus = côté de pièce situé de part et d'autre.
export function wallSegments(draw) {
  const lines = new Map();
  for (const room of draw.rooms) for (const e of edgesOf(room)) {
    const k = `${e.axis}${Math.round(e.c * 100)}`;
    if (!lines.has(k)) lines.set(k, []);
    lines.get(k).push(e);
  }
  const out = [];
  for (const es of lines.values()) {
    const cuts = [...new Set(es.flatMap(e => [e.lo, e.hi]))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const lo = cuts[i], hi = cuts[i + 1], mid = (lo + hi) / 2;
      if (hi - lo < 0.01) continue;
      const on = es.filter(e => e.lo < mid && e.hi > mid);
      const plus = on.find(e => e.inn > 0), minus = on.find(e => e.inn < 0);
      if (!plus && !minus) continue;
      const pair = plus && minus ? [plus.key, minus.key].sort().join('|') : null;
      const out2 = [plus, minus].filter(Boolean).every(e => isOutdoor(e.room));
      out.push({ axis: es[0].axis, c: es[0].c, lo, hi, plus, minus, pair, railing: out2, open: !!pair && (out2 || draw.open.includes(pair)) });
    }
  }
  return out;
}
const covers = (s, o) => [s.plus, s.minus].some(e => e && e.room.id === o.room && e.id === o.edge);
// Mur qui porte une ouverture, et sa position ramenée dans ce mur (null s'il n'y a pas la place)
export function placeOpening(segs, o, taken = []) {
  const list = segs.filter(s => covers(s, o));
  if (!list.length) return null;
  const s = list.reduce((b, x) => { const d = v => Math.max(v.lo - o.p, o.p - v.hi, 0); return d(x) < d(b) ? x : b; });
  if (s.open || s.railing) return null;
  const m = T / 2 + 0.02, half = o.width / 2;
  if (s.hi - s.lo < o.width + 2 * m) return null;
  const p = r3(Math.min(s.hi - m - half, Math.max(s.lo + m + half, o.p)));
  if (taken.some(t => t.seg === s && Math.abs(t.p - p) < (t.o.width + o.width) / 2 + 0.02)) return null;
  return { seg: s, p, o };
}
export function placedOpenings(draw, segs = wallSegments(draw)) {
  const out = [];
  for (const o of draw.openings) { const pl = placeOpening(segs, o, out); if (pl) out.push(pl); }
  return out;
}
// Position libre la plus proche de p sur un mur pour une ouverture de cette largeur (null si le mur est plein)
export function freeSpot(draw, seg, p, width, ignore = null) {
  const m = T / 2 + 0.02 + width / 2;
  const busy = placedOpenings(draw).filter(t => t.o.id !== ignore && t.seg.axis === seg.axis && Math.abs(t.seg.c - seg.c) < 0.02 && t.seg.lo === seg.lo);
  const ok = v => v >= seg.lo + m - 1e-6 && v <= seg.hi - m + 1e-6 && busy.every(t => Math.abs(t.p - v) >= (t.o.width + width) / 2 + 0.02 - 1e-6);
  const tries = [p, seg.lo + m, seg.hi - m, ...busy.flatMap(t => [t.p - (t.o.width + width) / 2 - 0.02, t.p + (t.o.width + width) / 2 + 0.02])];
  const free = tries.filter(ok).sort((a, b) => Math.abs(a - p) - Math.abs(b - p));
  return free.length ? r3(free[0]) : null;
}
// Ce qui reste à faire : les pièces où l'on ne peut pas entrer, et la porte vers l'extérieur
export function noDoor(draw) {
  const segs = wallSegments(draw), ok = new Set();
  let entry = true;
  const pass = s => { for (const e of [s.plus, s.minus]) if (e) ok.add(e.room.id); };
  for (const s of segs) if (s.open) pass(s);
  for (const { seg, o } of placedOpenings(draw, segs)) {
    if (o.type === 'window' && (o.sill ?? 0.9) > 0) continue;
    pass(seg);
    if (o.type !== 'window' && !(seg.plus && seg.minus)) entry = false;
  }
  return { rooms: draw.rooms.filter(r => !ok.has(r.id)), entry };
}
// Après la suppression d'une pièce : ses portes restent si le mur appartient aussi à la pièce voisine.
export function removeRoom(draw, id) {
  const pl = new Map(placedOpenings(draw).map(t => [t.o.id, t]));
  draw.openings = draw.openings.filter(o => {
    if (o.room !== id) return true;
    const s = pl.get(o.id)?.seg, e = s && [s.plus, s.minus].find(x => x && x.room.id !== id);
    if (!e) return false;
    o.p = pl.get(o.id).p; o.room = e.room.id; o.edge = e.id;
    return true;
  });
  draw.rooms = draw.rooms.filter(r => r.id !== id);
  draw.open = draw.open.filter(k => !k.split('|').some(x => x.startsWith(id + '.')));
}
// Côtés disparus (pièce remise en rectangle) : leurs ouvertures disparaissent avec eux.
export function fixOpenings(draw) {
  draw.openings = draw.openings.filter(o => {
    const room = draw.rooms.find(r => r.id === o.room);
    return room && room.e.includes(o.edge);
  });
}

// --- Plan au format décrit dans apartment.js ---
export function buildPlan(draw) {
  const segs = wallSegments(draw), placed = placedOpenings(draw, segs);
  const walls = segs.filter(s => !s.open).map(s => {
    const x = s.axis === 'x';
    const w = { from: x ? [s.lo, s.c] : [s.c, s.lo], to: x ? [s.hi, s.c] : [s.c, s.hi], openings: [] };
    // face « a » : vers +z pour un mur horizontal, vers -x pour un mur vertical (voir apartment.js)
    const face = (e, o) => e ? e.key : `${o.key}:ext`;
    const plus = face(s.plus, s.minus), minus = face(s.minus, s.plus);
    w.faces = x ? { a: plus, b: minus } : { a: minus, b: plus };
    if (s.railing) Object.assign(w, { railing: true, height: 1, thickness: RAIL_T });
    for (const t of placed) if (t.seg === s) {
      const { id, type, width, height, sill, hinge, side } = t.o;
      w.openings.push(JSON.parse(JSON.stringify({ id, type, at: r3(t.p - s.lo), width, height, sill, hinge, side })));
    }
    return w;
  });
  return {
    wallHeight: draw.wallHeight || 2.5, wallThickness: T,
    rooms: draw.rooms.map(r => ({ id: r.id, name: r.name, floor: { ...kindOf(r.kind)[5] }, polygon: r.pts.map(p => [...p]), area: r3(innerArea(r)) })),
    walls, furniture: [], draw,
  };
}

// --- Étages ---
export const GROUND = 'rdc'; // identifiant du rez-de-chaussée : un meuble sans étage est ici
export const SLAB = 0.25;    // épaisseur entre le plafond d'un étage et le sol du suivant
export const levelName = l => l.name || (!l.n ? 'Rez-de-chaussée' : l.n === 1 ? '1er étage' : l.n > 1 ? `${l.n}e étage` : l.n === -1 ? 'Sous-sol' : `${-l.n}e sous-sol`);
export const levelTag = l => l.n ? String(l.n) : 'RDC';
const byHeight = (a, b) => a.n - b.n;
// Les étages d'un dessin, du plus bas au plus haut ; draw = ce qu'on modifie pour cet étage
export const drawLevels = draw => [{ id: GROUND, n: 0, draw }, ...(draw.levels || []).map(l => ({ id: l.id, n: l.n, name: l.name, draw: l }))].sort(byHeight);
export function addLevel(draw, below = false) {
  const ns = drawLevels(draw).map(l => l.n);
  const l = { id: 'e' + uid(), n: below ? Math.min(...ns) - 1 : Math.max(...ns) + 1, ...emptyDraw() };
  (draw.levels ||= []).push(l);
  return l;
}
// Le rez-de-chaussée ne s'enlève pas. Les étages plus éloignés du sol se rapprochent d'un cran.
export function removeLevel(draw, id) {
  const l = draw.levels?.find(x => x.id === id); if (!l) return false;
  draw.levels = draw.levels.filter(x => x !== l);
  for (const x of draw.levels) if (x.n * l.n > 0 && Math.abs(x.n) > Math.abs(l.n)) x.n -= Math.sign(l.n);
  if (!draw.levels.length) delete draw.levels;
  return true;
}
// Reprend les pièces d'un autre étage (murs extérieurs déjà alignés), sans ses portes, fenêtres ni balcons
export function copyRooms(from, to) {
  const ids = new Map();
  for (const r of from.rooms) if (!isOutdoor(r)) {
    const id = 'r' + uid(); ids.set(r.id, id);
    to.rooms.push({ ...JSON.parse(JSON.stringify(r)), id });
  }
  for (const k of from.open) {
    const pair = k.split('|').map(e => { const i = e.indexOf('.'), id = ids.get(e.slice(0, i)); return id && id + e.slice(i); });
    if (pair.every(Boolean)) to.open.push(pair.sort().join('|'));
  }
}
// Les étages d'un plan prêts à afficher, du plus bas au plus haut. y = hauteur du sol (0 au rez-de-chaussée).
// Un plan sans étages en donne un seul, identique au plan. Un étage encore vide est ignoré.
export function levelsOf(plan) {
  const outdoor = d => (d?.rooms || []).filter(isOutdoor).map(r => r.id);
  const { rooms, walls, wallHeight, wallThickness } = plan;
  const list = [{ id: GROUND, n: 0, rooms, walls, wallHeight, wallThickness, outdoor: outdoor(plan.draw) }];
  for (const l of plan.draw?.levels || []) if (l.rooms.length) {
    const p = buildPlan(l);
    list.push({ id: l.id, n: l.n, name: l.name, rooms: p.rooms, walls: p.walls, wallHeight: p.wallHeight, wallThickness: p.wallThickness, outdoor: outdoor(l) });
  }
  list.sort(byHeight);
  const g = list.findIndex(l => l.id === GROUND);
  list[g].y = 0;
  for (let i = g + 1; i < list.length; i++) list[i].y = r3(list[i - 1].y + list[i - 1].wallHeight + SLAB);
  for (let i = g - 1; i >= 0; i--) list[i].y = r3(list[i + 1].y - list[i].wallHeight - SLAB);
  return list;
}

// Trémie : la partie du trou d'escalier (contour well) qui tombe dans une pièce, ou null
export function wellInRoom(poly, well) {
  const convex = p => { let s = 0; return p.every((a, i) => { const b = p[(i + 1) % p.length], c = p[(i + 2) % p.length], k = Math.sign(Math.round(1e9 * ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])))); if (!k || k === s) return true; if (s) return false; s = k; return true; }); };
  const clip = (sub, by) => { // garde la partie de sub à l'intérieur du contour convexe by
    const side = Math.sign(signedArea(by));
    return by.reduce((pts, a, i) => {
      const b = by[(i + 1) % by.length], d = p => side * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
      return pts.flatMap((p, j) => {
        const q = pts[(j + 1) % pts.length], dp = d(p), dq = d(q), out = dp >= 0 ? [p] : [];
        if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
        return out;
      });
    }, sub);
  };
  const hole = convex(poly) ? clip(well, poly) : well.every(([x, z]) => inside(poly, x, z)) ? well : convex(well) ? clip(poly, well) : [];
  if (hole.length < 3 || Math.abs(signedArea(hole)) < 0.05) return null;
  const c = [0, 1].map(k => hole.reduce((a, p) => a + p[k], 0) / hole.length);
  return hole.map(p => p.map((x, k) => c[k] + (x - c[k]) * 0.998)); // jamais tout contre le bord du sol
}
