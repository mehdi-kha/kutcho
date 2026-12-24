// Lancer : node tests/distances.test.mjs
import assert from 'node:assert/strict';
import * as D from '../js/distances.js';
const near = (a, b, m) => assert(Math.abs(a - b) < 1e-3, `${m || ''} ${a} ≠ ${b}`);
// pièce de 4 × 3 m, murs de 12 cm posés sur leur axe
const walls = [[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]].map(([a, b, c, d]) => ({ a: [a, b], b: [c, d], T: 0.12 }));
const g = D.gapsAround({ x: 1, z: 1, w: 1, d: 0.5, rot: 0 }, walls, []);
assert.equal(g.length, 4);
near(g[0].gap, 4 - 0.06 - 1.5); near(g[1].gap, 0.44); near(g[2].gap, 3 - 0.06 - 1.25); near(g[3].gap, 0.69);
// quart de tour : largeur et profondeur s'échangent
const q = D.gapsAround({ x: 1, z: 1, w: 1, d: 0.5, rot: 90 }, walls, []).map(x => +x.gap.toFixed(3)).sort();
assert.deepEqual(q, [0.44, 0.69, 1.44, 2.69]);
// un meuble en face est plus proche que le mur ; à côté, il ne compte pas
const table = { x: 2.5, z: 1.2, w: 0.6, d: 0.6, rot: 0 };
const t = D.gapsAround({ x: 1, z: 1, w: 1, d: 0.5, rot: 0 }, walls, [table]);
near(t[0].gap, 0.7); assert.equal(t[0].what, table);
assert.equal(D.gapsAround({ x: 1, z: 2.5, w: 1, d: 0.5, rot: 0 }, walls, [table])[0].what, null);
// collé au mur : 0, jamais négatif
near(D.gapsAround({ x: 0.56, z: 1, w: 1, d: 0.5, rot: 0 }, walls, [])[1].gap, 0);
// mur en biais : on mesure jusqu'au point le plus proche
const slant = [{ a: [0, 0], b: [2, 2], T: 0 }];
near(D.gapsAround({ x: 1.5, z: 0.2, w: 0.2, d: 0.2, rot: 0 }, slant, []).find(x => x.to[1] > x.from[1]).gap, 1.41 - 0.3);
// collisions
assert.equal(D.collision({ x: 1, z: 1, w: 1, d: 0.5, rot: 0 }, walls, [table]), null);
assert.equal(D.collision({ x: 2, z: 1, w: 1, d: 0.5, rot: 0 }, walls, [table]).what, table);
near(D.collision({ x: 2, z: 1, w: 1, d: 0.5, rot: 0 }, walls, [table]).depth, 0.3);
assert.equal(D.collision({ x: 0.46, z: 1, w: 1, d: 0.5, rot: 0 }, walls, []).what, null);
assert.equal(D.collision({ x: 0.55, z: 1, w: 1, d: 0.5, rot: 0 }, walls, []), null);
assert(D.collision({ x: 1.95, z: 1, w: 1, d: 0.5, rot: 45 }, walls, [table]));
console.log('distances : tout est bon');
