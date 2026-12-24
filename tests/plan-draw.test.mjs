// node tests/plan-draw.test.mjs
import assert from 'node:assert/strict';
import * as D from '../js/plan-draw.js';

const draw = D.emptyDraw();
const A = D.makeRoom('sejour', 'Séjour', 0, 0, 5, 4), B = D.makeRoom('chambre', 'Chambre', 5, 0, 3, 2.5), C = D.makeRoom('balcon', 'Balcon', 0, 4, 5, 1.2);
A.id = 'A'; B.id = 'B'; C.id = 'C';
draw.rooms.push(A, B, C);
const wall = (p, f) => p.walls.filter(w => w.faces.a === f || w.faces.b === f);

// côtés : l'intérieur est du bon côté, quel que soit le sens du contour
for (const rev of [false, true]) {
  const r = { ...A, pts: rev ? [...A.pts].reverse() : A.pts };
  for (const e of D.edgesOf(r)) {
    const m = (e.lo + e.hi) / 2, c = e.c + e.inn * 0.1;
    assert(D.inside(r.pts, ...(e.axis === 'x' ? [m, c] : [c, m])));
  }
}
// murs : le mur mitoyen n'existe qu'une fois, le balcon a un garde-corps sauf contre la façade
let p = D.buildPlan(draw);
assert.equal(p.walls.filter(w => w.from[0] === 5 && w.to[0] === 5 && !w.railing).length, 2); // séjour|chambre puis séjour|dehors
assert.equal(p.walls.filter(w => w.railing).length, 3);
assert.equal(p.walls.filter(w => w.faces.a === 'C.a' || w.faces.b === 'C.a').length, 1);
// la face indiquée est bien celle de la pièce (même convention que apartment.js : normale a = [-uz, ux])
for (const w of p.walls) {
  const L = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]), u = [(w.to[0] - w.from[0]) / L, (w.to[1] - w.from[1]) / L];
  const mid = [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2];
  for (const [f, s] of [['a', 1], ['b', -1]]) {
    const pt = [mid[0] - u[1] * 0.1 * s, mid[1] + u[0] * 0.1 * s], k = w.faces[f];
    const room = draw.rooms.find(r => D.inside(r.pts, ...pt));
    assert.equal(room ? room.id : 'ext', k.endsWith(':ext') ? 'ext' : k.split('.')[0]);
  }
}
// surface et dimensions intérieures
assert.equal(+D.innerArea(A).toFixed(4), +(4.88 * 3.88).toFixed(4));
assert(D.setInnerSize(A, 'x', 4.88)); assert.deepEqual(D.innerSize(A), { w: 4.88, d: 3.88 });
// ouvertures : gardent leur identifiant et suivent la pièce ; deux ouvertures ne se chevauchent pas
draw.openings.push({ id: 'o1', room: 'A', edge: 'b', p: 1.2, ...D.OPENINGS.door }, { id: 'o2', room: 'A', edge: 'b', p: 1.3, ...D.OPENINGS.door });
p = D.buildPlan(draw);
assert.deepEqual(wall(p, 'B.d')[0].openings.map(o => [o.id, o.at]), [['o1', 1.2]]);
D.moveRoom(draw, A, 1, 2); D.moveRoom(draw, B, 1, 2); D.moveRoom(draw, C, 1, 2);
const q = D.buildPlan(draw);
assert.equal(wall(q, 'B.d')[0].openings[0].at, 1.2);
assert.deepEqual(q.walls.map(w => w.faces), p.walls.map(w => w.faces));
draw.openings.pop();
const seg = D.wallSegments(draw).find(s => s.plus?.key === 'B.d');
assert.equal(D.freeSpot(draw, seg, 3.2, 0.83), null); // plus la place pour une deuxième porte
const spot = D.freeSpot(draw, seg, 3.2, 0.5);
assert(spot !== null && Math.abs(spot - 3.2) >= 0.68);
// mur enlevé
draw.open.push(seg.pair); assert.equal(wall(D.buildPlan(draw), 'B.d').length, 0); draw.open = [];
// coin coupé : les côtés d'origine gardent leur identifiant, la surface diminue, on ne peut pas retourner la forme
const before = D.innerArea(A);
assert(D.cutCorner(A, 2)); assert.equal(A.pts.length, 6); assert(D.innerArea(A) < before);
for (const k of ['a', 'b', 'c', 'd']) assert(A.e.includes(k));
assert.equal(new Set(A.e).size, 6);
D.edgesOf(A).forEach(e => assert(e.hi > e.lo));
assert.equal(D.convexCorners(A).length, 5);
assert.equal(D.moveEdges(A, [0], 50), false);
D.toRectangle(A); assert.equal(A.pts.length, 4); assert.equal(+D.innerArea(A).toFixed(3), +before.toFixed(3));
assert.deepEqual(A.e, ['a', 'b', 'c', 'd']);
// supprimer une pièce : la porte du mur mitoyen reste à la voisine
D.removeRoom(draw, 'A');
assert.deepEqual(draw.openings.map(o => [o.id, o.room, o.edge]), [['o1', 'B', 'd']]);
// chevauchement
assert.equal(D.overlapping(draw).size, 0);
draw.rooms.push({ ...D.makeRoom('wc', 'WC', 6.5, 2.5, 1, 1), id: 'W' });
assert.equal(D.overlapping(draw).size, 2);
// mesure tapée : les pièces collées suivent, sans vide ni chevauchement, avec leurs portes
{
  const d = D.emptyDraw(), at = (id, ...a) => { const r = { ...D.makeRoom('chambre', id, ...a), id }; d.rooms.push(r); return r; };
  const L = at('L', 0, 0, 5, 4), M = at('M', 5, 0, 3, 3), N = at('N', 8, 0, 2, 3), S = at('S', 0, 4, 4, 2);
  d.openings.push({ id: 'p', room: 'M', edge: 'b', p: 1, ...D.OPENINGS.door }, { id: 'q', room: 'M', edge: 'a', p: 6.5, ...D.OPENINGS.window });
  for (const w of [4.5, 6]) {
    assert(D.resizeRoom(d, L, 'x', w));
    assert.equal(D.bbox(M.pts).x0, D.bbox(L.pts).x1); assert.equal(D.bbox(N.pts).x0, D.bbox(M.pts).x1);
    assert.equal(D.bbox(S.pts).x0, 0); assert.equal(D.overlapping(d).size, 0); assert.equal(D.placedOpenings(d).length, 2);
  }
  // mur mitoyen déplacé : il reste unique
  const e = D.edgesOf(L).find(e => e.id === 'b'), wall = D.sameWall(d, e);
  assert.deepEqual(wall.map(x => x.key).sort(), ['L.b', 'M.d']);
  assert(D.moveWall(wall, e.c + 0.5)); assert.equal(D.bbox(M.pts).x0, D.bbox(L.pts).x1);
  const pts = JSON.stringify(d.rooms.map(r => r.pts));
  assert.equal(D.moveWall(D.sameWall(d, D.edgesOf(L)[1]), 60), false); assert.equal(JSON.stringify(d.rooms.map(r => r.pts)), pts);
}
// pièces où l'on ne peut pas entrer, et mesure d'un mur de coin à coin
{
  const d = D.emptyDraw(), A = { ...D.makeRoom('sejour', 'A', 0, 0, 4, 3), id: 'A' }, B = { ...D.makeRoom('chambre', 'B', 4, 0, 3, 3), id: 'B' };
  d.rooms.push(A, B);
  const todo = () => [D.noDoor(d).rooms.map(r => r.id).join(), D.noDoor(d).entry];
  assert.deepEqual(todo(), ['A,B', true]);
  d.openings.push({ id: 'w', room: 'B', edge: 'a', p: 5.5, ...D.OPENINGS.window }); assert.deepEqual(todo(), ['A,B', true]);
  d.openings.push({ id: 'i', room: 'B', edge: 'd', p: 1.5, ...D.OPENINGS.door }); assert.deepEqual(todo(), ['', true]);
  d.openings.push({ id: 'e', room: 'A', edge: 'd', p: 1.5, ...D.OPENINGS.door }); assert.deepEqual(todo(), ['', false]);
  assert.deepEqual(D.innerSpan(A, 0).map(v => +v.toFixed(3)), [0.06, 3.94]);
  D.cutCorner(A, 0);
  const inward = D.edgesOf(A).filter(e => D.convexCorners(A).length === 5 && (D.innerSpan(A, e.i)[0] < e.lo || D.innerSpan(A, e.i)[1] > e.hi));
  assert.equal(inward.length, 2);
}
console.log('plan-draw : tout est bon');
