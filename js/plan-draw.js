// =============================================================================
//  PLAN DESSINÉ : on pose des PIÈCES, les murs s'en déduisent.
// -----------------------------------------------------------------------------
//  Module sans interface ni 3D (testé par tests/plan-draw.test.mjs).
//
//  draw = la source modifiable, gardée dans plan.draw :
//    rooms    : [{ id, kind, name, pts: [[x, z]…], e: ['a', 'b'…] }]
//               coins en mètres (axe des murs), angles droits ou non ;
//               e[i] = identifiant stable du côté qui va de pts[i] à pts[i + 1].
//    openings : [{ id, room, edge, p, type, width, height?, sill?, hinge?, side? }]
//               p = position du centre le long du côté (coordonnée du plan, pas une distance) :
//               x pour un côté plutôt horizontal, z pour un côté plutôt vertical (voir edgesOf).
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
// [identifiant, nom, largeur, profondeur (intérieures, en m), sol]
export const KINDS = [
  ['sejour', 'Séjour', 5, 4, WOOD],
  ['cuisine', 'Cuisine', 3, 3, TILE],
  ['chambre', 'Chambre', 3.5, 3, WOOD],
  ['sdb', 'Salle de bain', 2.2, 2, TILE],
  ['wc', 'WC', 1, 1.5, TILE],
  ['entree', 'Entrée', 2, 1.5, TILE],
  ['couloir', 'Couloir', 3, 1, WOOD],
  ['bureau', 'Bureau', 2.5, 3, WOOD],
  ['placard', 'Rangement', 1.5, 1, WOOD],
  ['balcon', 'Balcon', 3, 1.2, { mat: 'carrelage', color: '#cfcdc8', gloss: 0.1 }],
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
// Angle dont on tourne à chaque coin : positif s'il est saillant (90° pour un coin ordinaire), négatif s'il est rentrant
function turns(room) {
  const s = Math.sign(signedArea(room.pts)), n = room.pts.length;
  return room.pts.map((p, i) => {
    const a = room.pts[(i + n - 1) % n], b = room.pts[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], w = [b[0] - p[0], b[1] - p[1]];
    return s * Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]);
  });
}
// Ce que l'épaisseur des murs prend à un côté, à chacun de ses coins (T / 2 à angle droit, plus dans un angle pointu)
const trims = room => turns(room).map(a => T / 2 * Math.tan(a / 2));
// Surface entre les murs : rentrer le contour de t enlève t × périmètre, et chaque coin en rend un peu.
export function innerArea(room) {
  const t = isOutdoor(room) ? 0 : T / 2, n = room.pts.length;
  const per = room.pts.reduce((a, p, i) => a + Math.hypot(p[0] - room.pts[(i + 1) % n][0], p[1] - room.pts[(i + 1) % n][1]), 0);
  return Math.max(0, Math.abs(signedArea(room.pts)) - per * t + turns(room).reduce((a, r) => a + t * t * Math.tan(r / 2), 0));
}
export const innerSize = room => { const b = bbox(room.pts); return { w: r3(b.x1 - b.x0 - T), d: r3(b.z1 - b.z0 - T) }; };

// Côtés d'une pièce : axis = direction du côté, c = coordonnée fixe, lo / hi = étendue,
// inn = +1 si l'intérieur est du côté des coordonnées croissantes.
// Un côté en biais (slant) a pour axe celui dont il est le plus proche. lo, hi et p restent des coordonnées sur cet axe,
// l'autre coordonnée vaut c + k × p, et f = longueur sur l'axe pour un mètre de mur (k = 0 et f = 1 pour un côté droit).
export function edgesOf(room) {
  const cw = signedArea(room.pts) > 0;
  return room.pts.map((p, i) => {
    const q = room.pts[(i + 1) % room.pts.length], dx = Math.abs(p[0] - q[0]), dz = Math.abs(p[1] - q[1]);
    const slant = dx > 1e-6 && dz > 1e-6;
    // 0,9 et pas 1 : deux côtés à 45° sur le même mur, au millimètre près, gardent le même axe
    const axis = dz < 1e-6 || slant && dx >= 0.9 * dz ? 'x' : 'z', m = axis === 'x' ? 0 : 1;
    const fwd = q[m] > p[m], k = slant ? (q[1 - m] - p[1 - m]) / (q[m] - p[m]) : 0;
    const inn = (axis === 'x' ? (fwd === cw) : (fwd !== cw)) ? 1 : -1;
    return { room, i, id: room.e[i], key: `${room.id}.${room.e[i]}`, axis, slant, k, f: 1 / Math.hypot(1, k), c: slant ? p[1 - m] - k * p[m] : r3(p[1 - m]), lo: r3(Math.min(p[m], q[m])), hi: r3(Math.max(p[m], q[m])), inn };
  });
}
// Point du plan à la position p d'un côté ou d'un mur ; off = écart en mètres, positif du côté « plus »
export function pointOn(s, p, off = 0) {
  const a = p - s.k * s.f * off, b = s.c + s.k * p + s.f * off;
  return s.axis === 'x' ? [a, b] : [b, a];
}
// L'inverse : la position le long du mur du point (x, z), et son écart au mur
export function alongOn(s, x, z) { const [a, b] = s.axis === 'x' ? [x, z] : [z, x]; return (a + s.k * (b - s.c)) * s.f * s.f; }
export function acrossOn(s, x, z) { const [a, b] = s.axis === 'x' ? [x, z] : [z, x]; return (b - s.c - s.k * a) * s.f; }
// Le même mur décalé de off mètres : sa nouvelle coordonnée fixe c (voir moveWall)
export const shifted = (s, off) => s.c + off / s.f;
// Une position lue sur un mur, écrite pour un autre côté de la même ligne (ils n'ont pas toujours le même axe)
export const sameSpot = (from, to, p) => from.axis === to.axis ? p : r3(alongOn(to, ...pointOn(from, p)));
export const isSlanted = room => edgesOf(room).some(e => e.slant);
// Deux côtés sur la même ligne, à un centimètre près
function sameLine(a, b) {
  if (!a.slant && !b.slant) return a.axis === b.axis && Math.abs(a.c - b.c) < 0.011;
  const [l, s] = (a.hi - a.lo) / a.f >= (b.hi - b.lo) / b.f ? [a, b] : [b, a];
  return [s.lo, s.hi].every(p => Math.abs(acrossOn(l, ...pointOn(s, p))) < 0.011);
}
const sharedLength = (a, b) => { const p = sameSpot(b, a, b.lo), q = sameSpot(b, a, b.hi); return (Math.min(a.hi, Math.max(p, q)) - Math.max(a.lo, Math.min(p, q))) / a.f; };

// Étendue utile d'un côté, d'un coin de la pièce à l'autre (la moitié de l'épaisseur des murs en moins,
// ou en plus dans l'angle rentrant d'une pièce en L)
export function innerSpan(room, i) {
  const e = edgesOf(room)[i], m = e.axis === 'x' ? 0 : 1, trim = trims(room), j = (i + 1) % room.pts.length;
  const [a, b] = room.pts[i][m] < room.pts[j][m] ? [i, j] : [j, i];
  return [e.lo + trim[a] * e.f, e.hi - trim[b] * e.f];
}
// Longueur d'un côté qu'on mesure dans la pièce, d'un coin à l'autre
export const innerLength = (room, i) => { const [a, b] = innerSpan(room, i); return (b - a) / edgesOf(room)[i].f; };

const SHARP = 160 * Math.PI / 180; // un coin de moins de 20° ne se construit pas
const crossing = (a, b, c, d) => { // les segments ab et cd se touchent
  const o = (p, q, r) => { const v = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return Math.abs(v) < 1e-9 ? 0 : Math.sign(v); };
  const on = (p, q, r) => o(p, q, r) === 0 && [0, 1].every(k => r[k] > Math.min(p[k], q[k]) - 1e-6 && r[k] < Math.max(p[k], q[k]) + 1e-6);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
};
// Un contour possible : côtés assez longs, pas de coin trop pointu, aucun croisement
function sound(pts) {
  const n = pts.length;
  if (n < 3 || Math.abs(signedArea(pts)) < 0.1) return false;
  if (pts.some((p, i) => { const q = pts[(i + 1) % n]; return Math.hypot(p[0] - q[0], p[1] - q[1]) < MIN_EDGE - 1e-6; })) return false;
  if (turns({ pts }).some(a => Math.abs(a) > SHARP)) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if ((i || j < n - 1) && crossing(pts[i], pts[i + 1], pts[j], pts[(j + 1) % n])) return false;
  return true;
}
function valid(before, after) { // chaque côté garde son sens, et le contour reste possible
  const n = after.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, d = [0, 1].map(k => [before[j][k] - before[i][k], after[j][k] - after[i][k]]);
    if (d[0][0] * d[0][1] + d[1][0] * d[1][1] <= 0) return false;
  }
  return Math.sign(signedArea(before)) === Math.sign(signedArea(after)) && sound(after);
}
// Déplace un ou plusieurs côtés parallèles à la coordonnée c. Renvoie false si la forme deviendrait impossible.
// Un pan coupé au bout du côté se déplace avec lui sans changer de taille ; un long mur en biais, lui, change d'angle.
export function moveEdges(room, idx, c) {
  const pts = room.pts.map(p => [...p]), es = edgesOf(room), n = pts.length;
  for (const i of idx) {
    if (es[i].slant) { slideEdge(room, pts, i, { ...es[i], c }); continue; }
    const k = es[i].axis === 'x' ? 1 : 0, d = c - es[i].c;
    pts[i][k] = r3(c); pts[(i + 1) % n][k] = r3(c);
    for (const dir of [1, -1]) {
      const chain = []; let at = dir > 0 ? i + 1 : i - 1;
      const edge = () => es[(at + n) % n];
      for (; edge().slant && chain.length < n; at += dir) chain.push((dir > 0 ? at + 1 : at) + n);
      if (edge().axis !== es[i].axis && !edge().slant) for (const j of chain) pts[j % n][k] = r3(room.pts[j % n][k] + d);
    }
  }
  if (!valid(room.pts, pts)) return false;
  room.pts = pts;
  return true;
}
// Met un côté sur la ligne donnée : ses deux bouts glissent le long des murs voisins
function slideEdge(room, pts, i, line) {
  const n = pts.length;
  for (const [j, next] of [[i, (i + n - 1) % n], [(i + 1) % n, (i + 2) % n]]) {
    const at = room.pts[j], far = room.pts[next];
    const a = acrossOn(line, ...at), b = acrossOn(line, ...far), L = Math.hypot(at[0] - far[0], at[1] - far[1]);
    if (Math.abs(a - b) < L * 0.17) { // mur presque dans le prolongement : le coin avance tout droit
      pts[j] = pointOn(line, alongOn(line, ...at)).map(r3); continue;
    }
    const t = a / (a - b);
    pts[j] = [r3(at[0] + (far[0] - at[0]) * t), r3(at[1] + (far[1] - at[1]) * t)];
  }
}
// Donne à la pièce une largeur (axe x) ou une profondeur (axe z) intérieure : le bord droit / bas bouge.
export function setInnerSize(room, axis, size) {
  const b = bbox(room.pts), lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
  const idx = edgesOf(room).filter(e => !e.slant && e.axis !== axis && Math.abs(e.c - hi) < 1e-6).map(e => e.i);
  if (!idx.length) return false;
  return moveEdges(room, idx, lo + size + T);
}
// Une largeur ne se mesure qu'entre deux murs face à face, tous les deux droits
export function hasSize(room, axis) {
  const b = bbox(room.pts), ends = axis === 'x' ? [b.x0, b.x1] : [b.z0, b.z1], es = edgesOf(room).filter(e => !e.slant && e.axis !== axis);
  return ends.every(c => es.some(e => Math.abs(e.c - c) < 1e-6));
}
// Côtés posés sur le même mur que celui-ci (pièces voisines comprises) : ils bougent ensemble,
// sinon un vide se creuse entre deux murs et une porte donne sur le mur d'à côté.
export function sameWall(draw, edge) {
  const line = draw.rooms.flatMap(edgesOf).filter(e => sameLine(e, edge));
  const found = line.filter(e => e.key === edge.key);
  for (let i = 0; i < found.length; i++) for (const e of line) {
    if (!found.includes(e) && sharedLength(found[i], e) > 0.01) found.push(e);
  }
  return found;
}
export function moveWall(edges, c) { // tout bouge, ou rien. c : nouvelle coordonnée fixe du premier côté
  const before = edges.map(e => [e.room, e.room.pts]), line = { ...edges[0], c };
  const move = e => {
    if (!e.slant) return moveEdges(e.room, [e.i], c);
    const pts = e.room.pts.map(p => [...p]);
    slideEdge(e.room, pts, e.i, line);
    if (!valid(e.room.pts, pts)) return false;
    e.room.pts = pts; return true;
  };
  if (edges.every(move)) return true;
  before.reverse().forEach(([room, pts]) => { room.pts = pts; });
  return false;
}
// Mesure tapée : la pièce change de taille et les pièces collées derrière le mur déplacé suivent.
export function resizeRoom(draw, room, axis, size) {
  const k = axis === 'x' ? 0 : 1, low = r => Math.min(...r.pts.map(p => p[k])), high = r => Math.max(...r.pts.map(p => p[k]));
  const c = high(room), pushed = [room];
  for (let i = 0; i < pushed.length; i++) for (const e of edgesOf(pushed[i])) {
    if (pushed[i] === room && (e.slant || e.axis === axis || Math.abs(e.c - c) > 0.011)) continue;
    for (const o of sameWall(draw, e)) if (!pushed.includes(o.room) && low(o.room) > c - 0.011) pushed.push(o.room);
  }
  if (!keepOpenings(draw, () => setInnerSize(room, axis, size))) return false;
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
// Coupe un coin : en L, ou en biais (pan coupé). Les deux côtés d'origine gardent leur identifiant.
export function cutCorner(room, i, slant = false) {
  const n = room.pts.length, P = room.pts[i], A = room.pts[(i + n - 1) % n], B = room.pts[(i + 1) % n];
  const f = q => { const L = Math.hypot(q[0] - P[0], q[1] - P[1]); return Math.round(L * 0.4 / 0.05) * 0.05 / L; };
  const at = (q, t) => [r3(P[0] + (q[0] - P[0]) * t), r3(P[1] + (q[1] - P[1]) * t)];
  const P1 = at(A, f(A)), P2 = at(B, f(B)), C = [r3(P1[0] + P2[0] - P[0]), r3(P1[1] + P2[1] - P[1])];
  const pts = [...room.pts], e = [...room.e];
  if (slant) { pts.splice(i, 1, P1, P2); e.splice(i, 1, uid(), room.e[i]); }
  else { pts.splice(i, 1, P1, C, P2); e.splice(i, 1, uid(), uid(), room.e[i]); }
  if (!sound(pts)) return false;
  room.pts = pts; room.e = e;
  return true;
}
// --- Coins libres : un mur en biais, c'est un coin qu'on a déplacé ---
const put = (list, i, gone, ...add) => [...list.slice(0, i), ...add, ...list.slice(i + gone)];
const at = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.011;
// Fait un changement de forme en gardant chaque porte et fenêtre à sa place sur son mur
export function keepOpenings(draw, change) {
  const es = draw.rooms.flatMap(edgesOf), was = draw.openings.map(o => es.find(e => e.room.id === o.room && e.id === o.edge));
  const spots = draw.openings.map((o, i) => was[i] && pointOn(was[i], o.p));
  if (change() === false) return false;
  const now = draw.rooms.flatMap(edgesOf), known = new Set(es.map(e => e.key));
  draw.openings.forEach((o, i) => {
    if (!was[i]) return;
    const same = now.find(e => e.key === was[i].key), gap = e => Math.max(e.lo - alongOn(e, ...spots[i]), alongOn(e, ...spots[i]) - e.hi, 0) + Math.abs(acrossOn(e, ...spots[i]));
    // un côté coupé en deux ou deux côtés réunis : l'ouverture va sur celui où elle se trouve
    const near = now.filter(e => e.room.id === o.room && (e === same || !same || !known.has(e.key))).sort((a, b) => gap(a) - gap(b))[0];
    if (!near || near === same && same.axis === was[i].axis) return;
    o.edge = near.id; o.p = r3(alongOn(near, ...spots[i]));
  });
  return true;
}
// Déplace un coin, et les coins des pièces voisines qui sont au même endroit : le mur reste unique
export function moveCorner(draw, room, i, to) {
  const from = room.pts[i], moved = new Map();
  for (const r of draw.rooms) if (r.pts.some(p => at(p, from))) {
    const pts = r.pts.map(p => at(p, from) ? to.map(r3) : p);
    if (!sound(pts) || Math.sign(signedArea(pts)) !== Math.sign(signedArea(r.pts))) return false;
    moved.set(r, pts);
  }
  return keepOpenings(draw, () => { for (const [r, pts] of moved) r.pts = pts; });
}
// Ajoute un coin au milieu d'un côté (la pièce voisine le reçoit aussi), à tirer ensuite
export function addCorner(draw, room, i) {
  const n = room.pts.length, mid = [0, 1].map(k => r3((room.pts[i][k] + room.pts[(i + 1) % n][k]) / 2)), edge = edgesOf(room)[i];
  if ((edge.hi - edge.lo) / edge.f < 2 * MIN_EDGE) return false;
  return keepOpenings(draw, () => {
    for (const e of sameWall(draw, edge)) {
      const p = alongOn(e, ...mid); if (p < e.lo + MIN_EDGE * e.f || p > e.hi - MIN_EDGE * e.f) continue;
      e.room.pts = put(e.room.pts, e.i + 1, 0, mid); e.room.e = put(e.room.e, e.i + 1, 0, uid());
    }
  });
}
// Enlève un coin : ses deux murs n'en font plus qu'un
export function removeCorner(draw, room, i) {
  const around = (r, j) => [r.pts.length - 1, 1].map(d => r.pts[(j + d) % r.pts.length]), from = room.pts[i], ends = around(room, i), gone = new Map([[room, i]]);
  for (const r of draw.rooms) { // la pièce derrière suit, si c'est le même mur ou si ce coin ne lui sert plus
    const j = r === room ? -1 : r.pts.findIndex(p => at(p, from));
    if (j >= 0 && (Math.abs(turns(r)[j]) < 0.02 || around(r, j).every(p => ends.some(q => at(p, q))))) gone.set(r, j);
  }
  if ([...gone].some(([r, j]) => !sound(put(r.pts, j, 1)))) return false;
  return keepOpenings(draw, () => { for (const [r, j] of gone) { r.pts = put(r.pts, j, 1); r.e = put(r.e, j, 1); } });
}
// Longueur mesurée d'un des deux murs qui arrivent au coin i (side : -1 celui d'avant, 1 celui d'après) : le coin se déplace.
// Un mur droit reste droit. Entre deux murs en biais, l'autre garde sa longueur.
export function setWallLength(draw, room, i, side, length) {
  const n = room.pts.length, P = room.pts[i], A = room.pts[(i + side + n) % n], B = room.pts[(i - side + n) % n], es = edgesOf(room);
  const mine = side > 0 ? i : (i + n - 1) % n, his = side > 0 ? (i + n - 1) % n : i;
  const dir = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / L, (q[1] - p[1]) / L, L]; };
  let to = P;
  for (let turn = 0; turn < 20; turn++) { // l'épaisseur des murs prise dans l'angle dépend de l'angle : on s'approche en quelques tours
    const now = { ...room, pts: room.pts.map((p, j) => j === i ? to : p) }, trim = trims(now), L = length + trim[i] + trim[(i + side + n) % n];
    if (!(L > 0)) return false;
    let spots;
    if (!es[mine].slant) { const [x, z] = dir(A, P); spots = [[A[0] + x * L, A[1] + z * L]]; }
    else if (!es[his].slant) {
      const [x, z] = dir(B, P), b = (B[0] - A[0]) * x + (B[1] - A[1]) * z, d = b * b - ((B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 - L * L);
      spots = d < 0 ? [] : [-b + Math.sqrt(d), -b - Math.sqrt(d)].filter(t => t > 0).map(t => [B[0] + x * t, B[1] + z * t]);
    } else {
      const [x, z, D] = dir(A, B), M = dir(B, P)[2], a = (L * L - M * M + D * D) / (2 * D), h = L * L - a * a;
      spots = h < 0 ? [] : [1, -1].map(s => [A[0] + x * a - z * s * Math.sqrt(h), A[1] + z * a + x * s * Math.sqrt(h)]);
    }
    if (!spots.length) return false;
    const next = spots.sort((p, q) => Math.hypot(p[0] - P[0], p[1] - P[1]) - Math.hypot(q[0] - P[0], q[1] - P[1]))[0];
    const step = Math.hypot(next[0] - to[0], next[1] - to[1]); to = next;
    if (step < 1e-5) break;
  }
  return moveCorner(draw, room, i, to);
}
export function makeRoom(kind, name, x, z, w, d) { // x, z = coin haut gauche (axe des murs)
  return { id: 'r' + uid(), kind, name, pts: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map(p => p.map(r3)), e: ['a', 'b', 'c', 'd'] };
}
export function toRectangle(room) {
  const b = bbox(room.pts), old = edgesOf(room);
  room.pts = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]];
  // on reprend l'identifiant du plus long côté déjà à cet endroit, sinon celui du côté en biais le plus proche
  const free = new Set(old), long = e => (e.hi - e.lo) / e.f, off = (e, axis, c) => { const [x, z] = pointOn(e, (e.lo + e.hi) / 2); return Math.abs((axis === 'x' ? z : x) - c); };
  const sides = [['x', b.z0], ['z', b.x1], ['x', b.z1], ['z', b.x0]], take = e => { free.delete(e); return e.id; };
  const ids = sides.map(([axis, c]) => { const e = old.filter(e => !e.slant && e.axis === axis && Math.abs(e.c - c) < 1e-6).sort((p, q) => long(q) - long(p))[0]; return e && take(e); });
  room.e = ids.map((id, i) => id || (([e]) => e ? take(e) : uid())([...free].filter(e => e.slant).sort((p, q) => off(p, ...sides[i]) - off(q, ...sides[i]))));
}

// Surface commune à deux pièces (elles se chevauchent)
export function overlap(a, b) {
  const A = bbox(a.pts), B = bbox(b.pts);
  if (Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) < 1e-6 || Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0) < 1e-6) return 0;
  const sides = r => r.pts.map((p, i) => [p, r.pts[(i + 1) % r.pts.length]]).filter(([p, q]) => Math.abs(p[0] - q[0]) > 1e-9);
  const sa = sides(a), sb = sides(b), z = ([p, q], x) => p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]);
  // bandes verticales entre les coins et les croisements : dans chacune, la hauteur commune varie en ligne droite
  const xs = [...a.pts, ...b.pts].map(p => p[0]);
  for (const s of sa) for (const t of sb) {
    const lo = Math.max(Math.min(s[0][0], s[1][0]), Math.min(t[0][0], t[1][0])), hi = Math.min(Math.max(s[0][0], s[1][0]), Math.max(t[0][0], t[1][0]));
    if (hi - lo < 1e-9) continue;
    const d0 = z(s, lo) - z(t, lo), d1 = z(s, hi) - z(t, hi);
    if (d0 * d1 < 0) xs.push(lo + (hi - lo) * d0 / (d0 - d1));
  }
  xs.sort((p, q) => p - q);
  let sum = 0;
  for (let i = 0; i + 1 < xs.length; i++) {
    const w = xs[i + 1] - xs[i], x = xs[i] + w / 2; if (w < 1e-9) continue;
    const cuts = list => list.filter(([p, q]) => (p[0] > x) !== (q[0] > x)).map(s => z(s, x)).sort((p, q) => p - q), ca = cuts(sa), cb = cuts(sb);
    for (let j = 0; j + 1 < ca.length; j += 2) for (let k = 0; k + 1 < cb.length; k += 2) sum += w * Math.max(0, Math.min(ca[j + 1], cb[k + 1]) - Math.max(ca[j], cb[k]));
  }
  return sum;
}
export function overlapping(draw) {
  const bad = new Set();
  draw.rooms.forEach((a, i) => draw.rooms.slice(i + 1).forEach(b => { if (overlap(a, b) > 0.01) { bad.add(a.id); bad.add(b.id); } }));
  return bad;
}

// --- Murs déduits des pièces ---
// Chaque mur : { axis, c, lo, hi, plus, minus } ; plus / minus = côté de pièce situé de part et d'autre.
// slant, k et f comme pour un côté (edgesOf). ext et clear : voir joinSlants.
export function wallSegments(draw) {
  const lines = new Map(), slants = [];
  for (const room of draw.rooms) for (const e of edgesOf(room)) {
    if (e.slant) { slants.push(e); continue; }
    const k = `${e.axis}${Math.round(e.c * 100)}`;
    if (!lines.has(k)) lines.set(k, []);
    lines.get(k).push(e);
  }
  // en biais : le plus long côté donne la ligne, les autres s'y alignent
  const groups = [];
  for (const e of slants.sort((a, b) => (b.hi - b.lo) / b.f - (a.hi - a.lo) / a.f)) {
    const g = groups.find(g => sameLine(g[0], e));
    if (!g) { groups.push([e]); continue; }
    const p = sameSpot(e, g[0], e.lo), q = sameSpot(e, g[0], e.hi);
    // d'un axe à l'autre, « du côté des coordonnées croissantes » change de sens quand la pente est négative
    g.push({ ...e, lo: Math.min(p, q), hi: Math.max(p, q), inn: e.axis !== g[0].axis && g[0].k > 0 ? -e.inn : e.inn });
  }
  const out = [];
  for (const es of [...lines.values(), ...groups]) {
    const { axis, c, slant, k, f } = es[0], cuts = [...new Set(es.flatMap(e => [e.lo, e.hi]))].sort((a, b) => a - b).filter((v, i, l) => !slant || !i || v - l[i - 1] > 0.005);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const lo = cuts[i], hi = cuts[i + 1], mid = (lo + hi) / 2;
      if (hi - lo < 0.01) continue;
      const on = es.filter(e => e.lo < mid && e.hi > mid);
      const plus = on.find(e => e.inn > 0), minus = on.find(e => e.inn < 0);
      if (!plus && !minus) continue;
      const pair = plus && minus ? [plus.key, minus.key].sort().join('|') : null;
      const out2 = [plus, minus].filter(Boolean).every(e => isOutdoor(e.room));
      out.push({ axis, c, slant, k, f, lo, hi, plus, minus, pair, railing: out2, open: !!pair && (out2 || draw.open.includes(pair)) });
    }
  }
  if (slants.length) joinSlants(out);
  return out;
}
// Aux coins qui ne sont pas à angle droit : ext = longueur de mur à ajouter à chaque bout pour que le coin soit plein
// sans dépasser, et clear = longueur prise par le mur voisin (une porte ne va pas dedans). Absents : T / 2 aux deux bouts.
function joinSlants(segs) {
  const ends = segs.filter(s => !s.open).flatMap(s => {
    const a = pointOn(s, s.lo), b = pointOn(s, s.hi), L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    return [{ s, i: 0, p: a, d: [-u[0], -u[1]] }, { s, i: 1, p: b, d: u }]; // d : vers l'extérieur du mur
  });
  for (const e of ends) {
    const out = []; // directions des autres murs, au départ de ce bout
    for (const o of ends) if (o.s !== e.s && at(o.p, e.p)) out.push([-o.d[0], -o.d[1]]);
    for (const { s } of ends) if (s !== e.s) { // bout posé au milieu d'un autre mur
      const p = alongOn(s, ...e.p);
      if (Math.abs(acrossOn(s, ...e.p)) < 0.011 && p > s.lo + 0.02 && p < s.hi - 0.02) { const u = s.axis === 'x' ? [s.f, s.k * s.f] : [s.k * s.f, s.f]; out.push(u, [-u[0], -u[1]]); }
    }
    const angle = r => Math.acos(Math.max(-1, Math.min(1, r[0] * e.d[0] + r[1] * e.d[1]))); // 0 : dans le prolongement
    if (!e.s.slant && out.every(r => Math.abs(Math.sin(2 * angle(r))) < 1e-3)) continue;
    let ext = 0, clear = T / 2;
    for (const r of out) {
      const a = angle(r), through = out.some(q => q[0] * r[0] + q[1] * r[1] < -0.999);
      clear = Math.max(clear, T / 2 * Math.tan(Math.min(a, SHARP) / 2));
      if (a < 0.05) ext = Math.max(ext, 0.005);
      else ext = Math.max(ext, T / 2 * Math.tan(Math.min(through ? Math.min(a, Math.PI - a) : a, Math.PI / 2) / 2));
    }
    (e.s.ext ||= [T / 2, T / 2])[e.i] = r3(ext);
    (e.s.clear ||= [T / 2, T / 2])[e.i] = r3(clear);
  }
}
const covers = (s, o) => [s.plus, s.minus].some(e => e && e.room.id === o.room && e.id === o.edge);
// Le côté de pièce tel qu'il est dans la pièce (dans un mur en biais, plus / minus sont ramenés à la ligne du mur)
const edgeFor = (s, room, id) => { const e = [s.plus, s.minus].find(e => e && e.room.id === room && e.id === id); return s.slant ? edgesOf(e.room)[e.i] : e; };
// Où peut être le centre d'une ouverture de cette largeur : [min, max]
const spotRange = (s, width) => { const [a, b] = s.clear || [T / 2, T / 2]; return [s.lo + (a + 0.02 + width / 2) * s.f, s.hi - (b + 0.02 + width / 2) * s.f]; };
// Note la position p (lue sur le mur s) dans une ouverture, sur le côté de pièce qui la porte
export function setSpot(o, s, p) { o.p = sameSpot(s, edgeFor(s, o.room, o.edge), p); }
export const wallLength = s => (s.hi - s.lo) / s.f;
// Mur qui porte une ouverture, et sa position ramenée dans ce mur (null s'il n'y a pas la place)
export function placeOpening(segs, o, taken = []) {
  const list = segs.filter(s => covers(s, o)), spot = s => sameSpot(edgeFor(s, o.room, o.edge), s, o.p);
  if (!list.length) return null;
  const s = list.reduce((b, x) => { const d = v => Math.max(v.lo - spot(v), spot(v) - v.hi, 0); return d(x) < d(b) ? x : b; });
  if (s.open || s.railing) return null;
  const [lo, hi] = spotRange(s, o.width);
  if (lo > hi + 1e-9) return null;
  const p = r3(Math.min(hi, Math.max(lo, spot(s))));
  if (taken.some(t => t.seg === s && Math.abs(t.p - p) < ((t.o.width + o.width) / 2 + 0.02) * s.f)) return null;
  return { seg: s, p, o };
}
export function placedOpenings(draw, segs = wallSegments(draw)) {
  const out = [];
  for (const o of draw.openings) { const pl = placeOpening(segs, o, out); if (pl) out.push(pl); }
  return out;
}
// Position libre la plus proche de p sur un mur pour une ouverture de cette largeur (null si le mur est plein)
export function freeSpot(draw, seg, p, width, ignore = null) {
  const [lo, hi] = spotRange(seg, width);
  const busy = placedOpenings(draw).filter(t => t.o.id !== ignore && t.seg.axis === seg.axis && t.seg.slant === seg.slant && Math.abs(t.seg.c - seg.c) < 0.02 && t.seg.lo === seg.lo);
  const apart = t => ((t.o.width + width) / 2 + 0.02) * seg.f;
  const ok = v => v >= lo - 1e-6 && v <= hi + 1e-6 && busy.every(t => Math.abs(t.p - v) >= apart(t) - 1e-6);
  const tries = [p, lo, hi, ...busy.flatMap(t => [t.p - apart(t), t.p + apart(t)])];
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
    o.room = e.room.id; o.edge = e.id; setSpot(o, s, pl.get(o.id).p);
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
    const w = { from: pointOn(s, s.lo), to: pointOn(s, s.hi), openings: [] };
    if (s.slant) { w.from = w.from.map(r3); w.to = w.to.map(r3); }
    if (s.ext) w.ext = s.ext;
    // face « a » : vers +z pour un mur horizontal, vers -x pour un mur vertical (voir apartment.js)
    const face = (e, o) => e ? e.key : `${o.key}:ext`;
    const plus = face(s.plus, s.minus), minus = face(s.minus, s.plus);
    w.faces = x ? { a: plus, b: minus } : { a: minus, b: plus };
    if (s.railing) Object.assign(w, { railing: true, height: 1, thickness: RAIL_T });
    for (const t of placed) if (t.seg === s) {
      const { id, type, width, height, sill, hinge, side } = t.o;
      w.openings.push(JSON.parse(JSON.stringify({ id, type, at: r3((t.p - s.lo) / s.f), width, height, sill, hinge, side })));
    }
    return w;
  });
  return {
    wallHeight: draw.wallHeight || 2.5, wallThickness: T,
    rooms: draw.rooms.map(r => ({ id: r.id, name: r.name, floor: { ...kindOf(r.kind)[4] }, polygon: r.pts.map(p => [...p]), area: r3(innerArea(r)) })),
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
