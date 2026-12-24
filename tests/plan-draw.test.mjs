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
// --- Murs en biais ---
{
  const near = (a, b, tol = 2e-3) => assert(Math.abs(a - b) < tol, `${a} ≠ ${b}`), dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const room = (d, id, ...a) => { const r = { ...D.makeRoom('chambre', id, ...a), id }; d.rooms.push(r); return r; };
  // chaque face de mur est bien du côté de sa pièce, chaque ouverture sur son mur, et les murs entourent les pièces sans trou
  const check = d => {
    const p = JSON.parse(JSON.stringify(D.buildPlan(d)));
    for (const w of p.walls) {
      const L = dist(w.from, w.to), u = [(w.to[0] - w.from[0]) / L, (w.to[1] - w.from[1]) / L], mid = [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2];
      for (const [f, s] of [['a', 1], ['b', -1]]) {
        const pt = [mid[0] - u[1] * 0.05 * s, mid[1] + u[0] * 0.05 * s], r = d.rooms.find(r => D.inside(r.pts, ...pt));
        assert.equal(r ? r.id : 'ext', w.faces[f].endsWith(':ext') ? 'ext' : w.faces[f].split('.')[0]);
      }
      for (const o of w.openings) assert(o.at - o.width / 2 > 0.05 && o.at + o.width / 2 < L - 0.05);
    }
    const onWall = q => p.walls.some(w => { const L = dist(w.from, w.to), t = ((q[0] - w.from[0]) * (w.to[0] - w.from[0]) + (q[1] - w.from[1]) * (w.to[1] - w.from[1])) / L / L; return t > -0.01 && t < 1.01 && dist(q, [w.from[0] + (w.to[0] - w.from[0]) * t, w.from[1] + (w.to[1] - w.from[1]) * t]) < 0.012; });
    for (const r of d.rooms) r.pts.forEach((a, i) => { const b = r.pts[(i + 1) % r.pts.length]; for (let t = 0.05; t < 1; t += 0.1) assert(onWall([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])); });
    return p;
  };
  // aller et retour entre une position et un point, dans toutes les directions ; à droite, rien ne change
  for (let g = 0; g < 360; g += 7) {
    const t = g * Math.PI / 180, r = { id: 'R', e: ['a', 'b', 'c'], pts: [[1, 2], [1 + 3 * Math.cos(t), 2 + 3 * Math.sin(t)], [1 - 2 * Math.sin(t), 2 + 2 * Math.cos(t)]] };
    for (const e of D.edgesOf(r)) {
      const p = (e.lo + e.hi) / 2, q = D.pointOn(e, p, 0.3);
      near(D.alongOn(e, ...q), p, 1e-6); near(D.acrossOn(e, ...q), 0.3, 1e-6);
      assert(D.inside(r.pts, ...D.pointOn(e, p, e.inn * 0.05)) && !D.inside(r.pts, ...D.pointOn(e, p, -e.inn * 0.05)));
      const i = e.i, L = dist(r.pts[i], r.pts[(i + 1) % 3]); near((e.hi - e.lo) / e.f, L);
    }
  }
  // un trapèze : deux pièces côte à côte sous une façade en biais, le coin commun est déplacé une seule fois
  const d = D.emptyDraw(), A = room(d, 'A', 0, 0, 4, 3), B = room(d, 'B', 4, 0, 4, 3);
  d.openings.push({ id: 'f', room: 'A', edge: 'a', p: 2, ...D.OPENINGS.window }, { id: 'p', room: 'B', edge: 'd', p: 1.8, ...D.OPENINGS.door });
  assert(D.moveCorner(d, B, 1, [8, 1])); assert(D.moveCorner(d, A, 1, [4, 0.5]));
  assert.deepEqual([A.pts[1], B.pts[0]], [[4, 0.5], [4, 0.5]]);
  let p = check(d); assert.equal(p.walls.length, 7); assert.equal(p.walls.flatMap(w => w.openings).length, 2);
  assert.equal(D.overlapping(d).size, 0);
  const slope = p.walls.filter(w => w.faces.a === 'A.a' || w.faces.b === 'A.a')[0]; near(slope.openings[0].at, 2 * Math.hypot(4, 0.5) / 4);
  assert.deepEqual([D.hasSize(A, 'x'), D.hasSize(A, 'z'), D.isSlanted(A)], [true, false, true]);
  // la longueur écrite est celle qu'on mesure dans la pièce
  assert(D.setWallLength(d, B, 1, 1, 1.5)); near(D.innerLength(B, 1), 1.5); assert.equal(B.pts[1][0], 8);
  assert(D.setWallLength(d, B, 1, -1, 4.2)); near(D.innerLength(B, 0), 4.2); assert.equal(B.pts[1][0], 8); check(d);
  assert.equal(D.setWallLength(d, B, 1, -1, 1), false); // trop court pour rejoindre l'autre mur
  // surface intérieure d'un triangle rectangle 3-4-5 : le triangle rentré de T / 2 (rayon inscrit 1)
  near(D.innerArea({ kind: 'chambre', pts: [[0, 0], [4, 0], [0, 3]] }), 6 * (1 - D.T / 2) ** 2, 1e-6);
  // pan coupé partagé par deux pièces, à 45° : un seul mur, une porte dessus, et il se déplace en restant parallèle
  for (const flip of [1, -1]) for (const wobble of [0, 0.001, -0.001]) {
    const q = D.emptyDraw(), a = room(q, 'A', 0, 0, 5, 4), at = (x, z) => [x, flip > 0 ? z : 4 - z];
    a.pts = [at(0, 0), at(3, 0), at(5, 2), at(5, 4), at(0, 4)]; a.e = ['a', 'n', 'b', 'c', 'd'];
    const c = { ...D.makeRoom('sdb', 'C', 0, 0, 1, 1), id: 'C', pts: [at(3, 0), at(5, 0), at(5, 2 + wobble)], e: ['a', 'b', 'c'] }; q.rooms.push(c);
    q.openings.push({ id: 'x', room: 'C', edge: 'c', p: D.edgesOf(c)[2].axis === 'x' ? 4 : at(0, 1)[1], ...D.OPENINGS.door });
    p = check(q); assert.equal(p.walls.filter(w => w.faces.a[0] + w.faces.b[0] === 'AC' || w.faces.a[0] + w.faces.b[0] === 'CA').length, 1);
    const e = D.edgesOf(a)[1], wall = D.sameWall(q, e); assert.equal(wall.length, 2); assert.equal(D.placedOpenings(q).length, 1);
    assert(D.moveWall(wall, D.shifted(e, -e.inn * 0.2))); p = check(q); assert.equal(D.placedOpenings(q).length, 1); assert.equal(D.overlapping(q).size, 0);
    near(Math.abs(D.acrossOn(e, ...a.pts[1])), 0.2);
  }
  // couper en biais, puis élargir : le pan coupé garde sa taille ; remettre en rectangle rend les identifiants
  const q = D.emptyDraw(), a = room(q, 'A', 0, 0, 5, 4); q.openings.push({ id: 'w', room: 'A', edge: 'b', p: 3, ...D.OPENINGS.window });
  assert(D.cutCorner(a, 1, true)); assert.equal(a.pts.length, 5); const cut = dist(a.pts[1], a.pts[2]); check(q);
  assert(D.resizeRoom(q, a, 'x', 6)); near(dist(a.pts[1], a.pts[2]), cut); assert.equal(D.innerSize(a).w, 6); check(q); assert.equal(D.placedOpenings(q).length, 1);
  D.toRectangle(a); assert.deepEqual(a.e, ['a', 'b', 'c', 'd']);
  // ajouter un coin au milieu d'un mur mitoyen : les deux pièces le reçoivent, la porte passe sur la bonne moitié ; l'enlever remet tout
  const h = D.emptyDraw(), l = room(h, 'L', 0, 0, 4, 4), r = room(h, 'R', 4, 0, 4, 4);
  h.openings.push({ id: 'o', room: 'L', edge: 'b', p: 3, ...D.OPENINGS.door });
  assert(D.addCorner(h, l, 1)); assert.deepEqual([l.pts.length, r.pts.length], [5, 5]); assert.notEqual(h.openings[0].edge, 'b');
  assert(D.moveCorner(h, l, 2, [4.6, 2])); check(h); assert.equal(D.overlapping(h).size, 0); assert.equal(D.placedOpenings(h).length, 1);
  assert(D.removeCorner(h, l, 2)); assert.deepEqual([l.pts.length, r.pts.length], [4, 4]); assert.equal(D.placedOpenings(h).length, 1); check(h);
  // formes impossibles : refusées, sans rien changer
  const was = JSON.stringify(h); assert.equal(D.moveCorner(h, l, 0, [9, 2]), false); assert.equal(D.moveCorner(h, l, 0, [4, 3.9]), false); assert.equal(JSON.stringify(h), was);
  // surface commune de deux losanges, et d'un carré avec un triangle
  near(D.overlap({ pts: [[0, 1], [1, 0], [2, 1], [1, 2]] }, { pts: [[1, 1], [2, 0], [3, 1], [2, 2]] }), 0.5, 1e-6);
  near(D.overlap({ pts: [[0, 0], [2, 0], [2, 2], [0, 2]] }, { pts: [[0, 0], [4, 0], [0, 4]] }), 4, 1e-6);
}
console.log('murs en biais : tout est bon');
