// Lancer : node tests/photo.test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const vendor = new URL('../vendor/three/', import.meta.url);
registerHooks({ resolve: (s, c, next) => s === 'three' ? next(new URL('three.module.js', vendor).href, c) : next(s, c) });
const P = await import('../js/photo.js');

// le cadre contient toute la boîte, au format le plus proche
for (const [w, h, W, H] of [[412, 780, 1024, 1536], [1440, 800, 1536, 1024], [800, 820, 1536, 1536]]) {
  const f = P.frameFor({ x0: 10, y0: 20, x1: 10 + w, y1: 20 + h });
  assert.deepEqual([f.outW, f.outH], [W, H]);
  assert(f.x <= 10 + 1e-6 && f.y <= 20 + 1e-6 && f.x + f.w >= 10 + w - 1e-6 && f.y + f.h >= 20 + h - 1e-6);
  assert(Math.abs(f.w / f.h - W / H) < 1e-9);
}
// image de repérage de 3 × 2, dont la première ligne en mémoire est celle du bas
const px = new Uint8Array(24); px[0] = 5; px[(3 + 2) * 4] = 5; px[(3 + 1) * 4 + 1] = 1;
const ids = P.readIds(px, 3, 2);
assert.deepEqual(ids.get(5), { n: 2, x0: 0, y0: 0, x1: 3, y1: 2 });
assert.deepEqual(ids.get(256), { n: 1, x0: 1, y0: 0, x1: 2, y1: 1 });

const rug = { x: 0, z: 0, w: 2, d: 1.4, rot: 0 }, table = { x: 0, z: 0, w: 1.1, d: 0.6 };
assert.equal(P.onRug(rug, table), 1);
assert.equal(P.onRug({ ...rug, rot: 90 }, { x: 0, z: 0.9, w: 0.1, d: 0.1 }), 1, 'le tapis tourné est long dans l\'autre sens');
assert.equal(P.onRug(rug, { x: 0, z: 0.9, w: 0.1, d: 0.1 }), 0);
assert(Math.abs(P.onRug(rug, { x: 1, z: 0, w: 1, d: 1 }) - 0.5) < 0.01);
assert.equal(P.onRug({ ...rug, w: 2, d: 2 }, { x: 0.9, z: 0.9, w: 0.1, d: 0.1 }, true), 0, 'coin d\'un tapis rond');
assert.equal(P.rugNotes(rug, [
  { name: 'table basse', item: table }, { name: 'canapé', item: { x: 0, z: 1.3, w: 2.2, d: 0.95 } },
  { name: 'fauteuil', item: { x: 1.2, z: 0, w: 0.8, d: 0.8 } }, { name: 'lit', item: { x: 6, z: 0, w: 2, d: 2 } },
]), 'entièrement posé dessus : table basse ; en partie dessus seulement : fauteuil ; à côté, sans toucher le tapis : canapé');
assert.match(P.placeText({ x0: 0, y0: 0.2, x1: 0.5, y1: 0.61 }), /^de 0 à 50 % de la largeur et de 20 à 61 % de la hauteur \(coupé par le bord à gauche\)$/);
console.log('photo : ok');
