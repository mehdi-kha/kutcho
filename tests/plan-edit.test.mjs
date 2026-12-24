// Lancer : node tests/plan-edit.test.mjs
import assert from 'node:assert/strict';
import * as E from '../js/plan-edit.js';
import * as D from '../js/plan-draw.js';
const copy = o => JSON.parse(JSON.stringify(o)), near = (a, b, m = '') => assert(Math.abs(a - b) < 2e-3, `${m} ${a} ≠ ${b}`);
const area = p => Math.abs(p.reduce((s, [x, z], i) => { const [X, Z] = p[(i + 1) % p.length]; return s + x * Z - X * z; }, 0) / 2);
// Plan importé : deux pièces, un mur du haut en biais
//   (0,0) ---- (4,0) ---- (7,1.5)
//     |          |           |
//   (0,3) ---- (4,3) ---- (7,3)
const plan = {
  wallHeight: 2.5, wallThickness: 0.12, integre: true, furniture: [{ type: 'sofa3' }],
  rooms: [{ id: 'A', name: 'A', polygon: [[0, 0], [4, 0], [4, 3], [0, 3]] }, { id: 'B', name: 'B', polygon: [[4, 0], [7, 1.5], [7, 3], [4, 3]] }],
  walls: [
    { from: [0, 0], to: [4, 0], openings: [{ type: 'window', at: 1, width: 1 }, { type: 'window', at: 3, width: 0.8 }] },
    { from: [4, 0], to: [7, 1.5], openings: [{ type: 'window', at: 1.5, width: 1 }] }, { from: [7, 1.5], to: [7, 3] },
    { from: [7, 3], to: [0, 3], openings: [{ type: 'door', at: 1.5, width: 0.83 }] }, { from: [0, 3], to: [0, 0] },
    { from: [4, 0], to: [4, 3], openings: [{ type: 'door', at: 1.5, width: 0.83, hinge: 'start', side: 1 }] },
  ],
};
const L = D.GROUND, before = JSON.stringify(plan);
// les clés d'avant restent valables quand on enlève la première ouverture d'un mur
let p = E.removeOpening(plan, L, '0:0');
assert.deepEqual(p.walls[0].openings.map(o => o.id), ['0:1']);
assert.equal(p.integre, true); assert.equal(p.furniture.length, 1); assert.equal(p.walls.length, 6);
assert.deepEqual(E.restore(p).walls, plan.walls); assert.equal(E.restore(p).avant, undefined);
// ajouter sur un mur en biais, jamais par-dessus une autre
const a = E.addOpening(plan, L, 1, 1.5, 'door', -1), oa = E.findOpening(a.plan, L, a.key).o;
assert(Math.abs(oa.at - 1.5) >= (oa.width + 1) / 2); assert.equal(oa.side, -1); assert.equal(E.findOpening(a.plan, L, '1:0').o.at, 1.5);
// sur le grand mur du bas, on ne pose rien au bout de la cloison
const b = E.addOpening(plan, L, 3, 3, 'pass'), ob = E.findOpening(b.plan, L, b.key).o;
assert(Math.abs(ob.at - 3) >= ob.width / 2 + 0.06);
// déplacer et élargir une porte
p = E.changeOpening(plan, L, '5:0', { at: 9, width: 0.9, side: -1 }); near(E.findOpening(p, L, '5:0').o.at, 3 - 0.08 - 0.45);
assert.equal(E.changeOpening(plan, L, '5:0', { width: 5 }), null); assert.equal(E.changeOpening(plan, L, 'rien', { at: 1 }), null);
// une cloison qui arrive au coin de deux murs de sens différents ne se déplace pas (il faudrait couper le coin)
assert.equal(E.moveWallBy(plan, L, 5, -0.4), null);
// le mur de droite suit le mur en biais ; sa fenêtre ne bouge pas
p = E.moveWallBy(plan, L, 2, -0.4); assert(p); near(p.walls[2].from[0], 7.4); near(p.walls[2].from[1], 1.7); near(p.walls[2].to[0], 7.4); near(p.walls[2].to[1], 3);
near(p.walls[1].openings[0].at, 1.5); near(E.findOpening(p, L, '3:0').o.at, 1.9, 'la porte du mur du bas reste en place');
near(area(p.rooms[1].polygon), area(plan.rooms[1].polygon) + 0.4 * (1.5 + 1.3) / 2);
// sur un plan droit, la cloison glisse et emporte sa porte
const flat = copy(plan); flat.walls[1].to = [7, 0]; flat.walls[2].from = [7, 0]; flat.rooms[1].polygon[1] = [7, 0];
p = E.moveWallBy(flat, L, 5, -0.4); near(p.walls[5].from[0], 4.4); near(p.walls[5].to[0], 4.4); near(p.walls[5].openings[0].at, 1.5);
near(p.walls[0].to[0], 4.4); near(p.walls[1].from[0], 4.4); near(p.walls[1].openings[0].at, 1.1); near(area(p.rooms[0].polygon), 13.2); near(area(p.rooms[1].polygon), 7.8);
// déplacer le mur du bas : les deux pièces grandissent
p = E.moveWallBy(plan, L, 3, 0.5) || E.moveWallBy(plan, L, 3, -0.5); assert(p);
const grown = area(p.rooms[0].polygon) - 12; near(Math.abs(grown), 2); near(p.walls[5].to[1], 3 + Math.sign(grown) * 0.5);
// trop loin, ou à travers une fenêtre : refusé
assert.equal(E.moveWallBy(plan, L, 5, 5), null); assert.equal(E.moveWallBy(plan, L, 4, 2), null);
assert.equal(JSON.stringify(plan), before, 'le plan de départ ne change jamais');

// Plan dessiné : mêmes gestes, sur le dessin, étages compris
const d = D.emptyDraw(), R = (k, x, z, w, h, id, into = d) => into.rooms.push({ ...D.makeRoom(k, id, x, z, w, h), id });
R('sejour', 0, 0, 5, 4, 'S'); R('chambre', 5, 0, 3, 4, 'C');
const up = D.addLevel(d); R('bureau', 0, 0, 4, 4, 'H', up);
const dp = D.buildPlan(d), mid = dp.walls.findIndex(w => w.from[0] === 5 && w.to[0] === 5);
const q = E.addOpening(dp, L, mid, 2, 'door', 1); near(E.findOpening(q.plan, L, q.key).o.at, 2);
assert.equal(q.plan.draw.levels.length, 1);
const m = E.moveWallBy(q.plan, L, mid, -0.5); near(D.bbox(m.draw.rooms[0].pts).x1, 5.5); near(D.bbox(m.draw.rooms[1].pts).x0, 5.5);
assert(E.findOpening(m, L, q.key)); assert.equal(E.moveWallBy(q.plan, L, mid, 4.9), null);
const h = E.addOpening(dp, up.id || dp.draw.levels[0].id, 0, 2, 'window'); assert.equal(h.plan.draw.levels[0].openings.length, 1); assert.equal(h.plan.draw.openings.length, 0);
console.log('plan-edit : tout est bon');
// plan dessiné avec un mur en biais : porte ajoutée, déplacée, et mur poussé, depuis la 3D
{
  const d = D.emptyDraw(), r = { ...D.makeRoom('sejour', 'S', 0, 0, 5, 4), id: 'S' }; d.rooms.push(r); D.cutCorner(r, 1, true);
  const base = D.buildPlan(d), i = base.walls.findIndex(w => w.from[0] !== w.to[0] && w.from[1] !== w.to[1]), W = base.walls[i], long = Math.hypot(W.to[0] - W.from[0], W.to[1] - W.from[1]);
  const a = E.addOpening(base, D.GROUND, i, long / 2, 'door'); near(E.findOpening(a.plan, D.GROUND, a.key).o.at, long / 2);
  const b = E.changeOpening(a.plan, D.GROUND, a.key, { at: long / 2 + 0.2 }); near(E.findOpening(b, D.GROUND, a.key).o.at, long / 2 + 0.2);
  for (const by of [0.3, -0.3]) {
    const m = E.moveWallBy(b, D.GROUND, i, by), w = m.walls.find(w => w.openings.length), L = Math.hypot(W.to[0] - W.from[0], W.to[1] - W.from[1]);
    near(((w.from[0] - W.from[0]) * -(W.to[1] - W.from[1]) + (w.from[1] - W.from[1]) * (W.to[0] - W.from[0])) / L, by);
  }
}
console.log('plan-edit, en biais : tout est bon');
