// node tests/levels.test.mjs
import assert from 'node:assert/strict';
import * as D from '../js/plan-draw.js';

const room = (id, ...a) => ({ ...D.makeRoom('chambre', id, ...a), id });
const house = D.emptyDraw(); house.rooms.push(room('A', 0, 0, 5, 4), room('B', 5, 0, 3, 4));

// un appartement ne change pas : un seul étage, identique au plan enregistré
const flat = D.buildPlan(house), [only, ...rest] = D.levelsOf(flat);
assert.equal(rest.length, 0); assert.equal(only.id, D.GROUND); assert.equal(only.y, 0);
assert.equal(only.rooms, flat.rooms); assert.equal(only.walls, flat.walls);
assert(!('levels' in flat.draw));
// un plan importé, sans dessin, garde ses murs
const imported = { rooms: flat.rooms, walls: flat.walls, wallHeight: 2.6, wallThickness: 0.1, furniture: [] };
assert.equal(D.levelsOf(imported)[0].walls, imported.walls);

// étages : numéros, noms, hauteurs ; un étage vide n'est pas affiché
const up = D.addLevel(house), up2 = D.addLevel(house), cellar = D.addLevel(house, true);
assert.deepEqual(D.drawLevels(house).map(l => D.levelName(l)), ['Sous-sol', 'Rez-de-chaussée', '1er étage', '2e étage']);
assert.deepEqual(D.drawLevels(house).map(D.levelTag), ['-1', 'RDC', '1', '2']);
assert.equal(D.levelsOf(D.buildPlan(house)).length, 1);
house.open.push(['A.b', 'B.d'].join('|'));
D.copyRooms(house, up); cellar.rooms.push(room('C', 0, 0, 5, 4)); cellar.wallHeight = 2.2; up2.rooms.push(room('G', 0, 0, 5, 4));
assert.deepEqual(D.levelsOf(D.buildPlan(house)).map(l => l.y), [-2.45, 0, 2.75, 5.5]);
// pièces reprises : même place, nouveaux identifiants, murs enlevés repris aussi
assert.deepEqual(up.rooms.map(r => r.pts), house.rooms.map(r => r.pts));
const ids = D.drawLevels(house).flatMap(l => l.draw.rooms.map(r => r.id)); assert.equal(new Set(ids).size, ids.length);
assert.equal(D.wallSegments(up).filter(s => s.open).length, 1);
// le rez-de-chaussée est le même avec ou sans étages, et tout passe par l'enregistrement en JSON
house.open = [];
const saved = JSON.parse(JSON.stringify(D.buildPlan(house)));
assert.deepEqual(saved.walls, flat.walls); assert.deepEqual(saved.rooms, flat.rooms);
assert.equal(D.levelsOf(saved).length, 4);
// supprimer un étage : ceux du dessus descendent d'un cran, le sous-sol ne bouge pas
assert(D.removeLevel(house, up.id)); assert.equal(up2.n, 1); assert.equal(cellar.n, -1);
assert.equal(D.removeLevel(house, D.GROUND), false);
D.removeLevel(house, up2.id); D.removeLevel(house, cellar.id); assert(!('levels' in house));

// trémie : gardée dans la pièce, coupée au mur, absente ailleurs
const area = p => Math.abs(p.reduce((a, [x, z], i) => { const q = p[(i + 1) % p.length]; return a + x * q[1] - q[0] * z; }, 0) / 2);
const sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], R = sq(0, 0, 5, 4);
const near = (a, b) => assert(Math.abs(a - b) < 0.02, `${a} ≠ ${b}`);
near(area(D.wellInRoom(R, sq(1, 1, 1, 3))), 3);
near(area(D.wellInRoom(R, sq(4.5, 1, 1, 3))), 1.5);
near(area(D.wellInRoom([...R].reverse(), sq(4.5, 1, 1, 3))), 1.5);
assert.equal(D.wellInRoom(R, sq(6, 1, 1, 3)), null);
const L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]]; // pièce en L
near(area(D.wellInRoom(L, sq(0.5, 0.5, 1, 3))), 3);
near(area(D.wellInRoom(L, sq(1, 1, 2, 2))), 3);
near(area(D.wellInRoom(R, L.map(([x, z]) => [x / 2, z / 2]))), area(L) / 4);
for (const [w, r] of [[sq(4.5, 1, 1, 3), R], [sq(1, 1, 2, 2), L]]) for (const [x, z] of D.wellInRoom(r, w)) assert(D.inside(r, x, z) || r === L);
console.log('levels : tout est bon');
