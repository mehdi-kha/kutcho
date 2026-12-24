// Marcher dans l'appart : murs, portes et meubles (js/walk.js). Lancer : node tests/walk.test.mjs
import assert from 'node:assert/strict';
import { walkMap } from '../js/walk.js';

// Deux pièces de 4 × 4 m côte à côte, une porte entre les deux, une porte d'entrée vers dehors
const rect = (x0, z0, x1, z1) => ({ polygon: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
const rooms = [rect(0.05, 0.05, 3.95, 3.95), rect(4.05, 0.05, 7.95, 3.95)];
const walls = [
  { from: [0, 0], to: [8, 0], openings: [{ type: 'window', at: 2, width: 1.2, sill: 0.9 }] }, { from: [8, 0], to: [8, 4] }, { from: [8, 4], to: [0, 4] },
  { from: [0, 4], to: [0, 0], openings: [{ type: 'door', at: 2, width: 0.9 }] },
  { from: [4, 0], to: [4, 4], openings: [{ type: 'door', at: 3, width: 0.83 }] },
];
const sofa = { x: 2, z: 2, rot: 0, w: 2.2, d: 0.95 };
const m = walkMap({ rooms, walls, items: [sofa] });
const doorAt = (a, path) => { // traverse-t-on le mur du milieu (x = 4) dans l'ouverture de la porte ?
  let p = a; for (const q of path) { if (p[0] < 4 && q[0] >= 4) { const z = p[1] + (q[1] - p[1]) * (4 - p[0]) / (q[0] - p[0]); return z > 2.65 && z < 3.35; } p = q; } return false;
};
const walk = (map, x, z, dx, dz, n = 200) => { for (let i = 0; i < n; i++) [x, z] = map.step(x, z, dx * 0.03, dz * 0.03); return [x, z]; };

assert.ok(m.free(1, 1) && !m.free(2, 2) && m.open(2, 2) && !m.open(0.1, 1), 'libre, meuble, mur');
assert.ok(m.open(4, 3) && !m.open(4, 1), 'on passe par la porte, pas par le mur');
assert.ok(!m.open(0, 2) && !m.open(2, 0), 'ni dehors par la porte d\'entrée, ni par la fenêtre');

const a = [2, 0.9], b = [2, 3.2], path = m.path(a, b);
assert.ok(path.length > 1 && Math.hypot(path.at(-1)[0] - b[0], path.at(-1)[1] - b[1]) < 0.1, 'on contourne le canapé');
for (let i = 0, p = a; i < path.length; p = path[i++]) for (let k = 1; k < 20; k++) assert.ok(m.free(p[0] + (path[i][0] - p[0]) * k / 20, p[1] + (path[i][1] - p[1]) * k / 20), 'jamais dans le canapé');
const next = m.path([1, 1], [7, 1]);
assert.ok(next.length && doorAt([1, 1], next) && next.at(-1)[0] > 6.8, 'dans l\'autre pièce, par la porte');
const full = walkMap({ rooms, walls, items: [{ x: 2, z: 2, w: 3.9, d: 0.9 }] });
assert.ok(full.path(a, b).length, 'un meuble qui barre toute la pièce n\'empêche pas de passer');
assert.deepEqual(m.path(a, [20, 20]), [], 'trop loin de l\'appart');

const [fx, fz] = walk(m, 6, 2, 1, 0); assert.ok(fx > 7.6 && Math.abs(fz - 2) < 0.08, 'de face, on s\'arrête au mur sans dériver');
const [sx, sz] = walk(m, 6, 1, 0.7, 0.7); assert.ok(sx > 7.6 && sz > 3.5, 'de biais, on glisse le long du mur');
const [ix] = walk(m, 2, 2, 1, 0, 60); assert.ok(ix > 3.2, 'coincé dans un meuble, on peut en sortir');
for (const r of rooms) assert.ok(m.free(...m.start(r)), 'on entre sur une place libre');
console.log('walk : tout est bon');
