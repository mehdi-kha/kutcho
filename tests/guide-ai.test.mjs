// node --experimental-default-type=module tests/guide-ai.test.mjs
import assert from 'node:assert/strict';
import { readCode, readReply, solveCamera, placeSeen, placeAll, wallView, readFocal, buildMessage, TYPES } from '../js/guide-ai.js';

const catalog = Object.fromEntries(TYPES.map(t => [t, { label: t, dims: [1, 0.5, 0.8] }]));
Object.assign(catalog, { wardrobe: { label: 'Armoire', dims: [1.5, 0.6, 2.2] }, sofa3: { label: 'Canapé', dims: [2.2, 0.95, 0.85] }, chair: { label: 'Chaise', dims: [0.46, 0.52, 0.82] }, toilet: { label: 'WC', dims: [0.38, 0.65, 0.8] } });
const room = { id: 'r', letter: 'A', polygon: [[1, 2], [5.5, 2], [5.5, 6], [1, 6]] };

// Photo simulée : appareil à 1,5 m du sol, à 30 cm du mur du dos. Renvoie ce qu'une IA lirait sur la règle.
const DIR = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
function shoot(n, { f35 = 26, w = 1600, h = 1200, tilt = 0.25, shift = 0 } = {}) {
  const [dx, dz] = DIR[n], [tx, tz] = [-dz, dx], v = wallView(room, n), px = f35 / 43.267 * Math.hypot(w, h), dist = v.depth - 0.36;
  const eye = [(1 + 5.5) / 2 - dx * (v.depth / 2 - 0.3) + tx * shift, (2 + 6) / 2 - dz * (v.depth / 2 - 0.3) + tz * shift];
  const see = (a, b, y) => { const H = y - 1.5, deep = a * Math.cos(tilt) - H * Math.sin(tilt); return [5 + 10 * b / deep * px / w, 5 - 10 * (H * Math.cos(tilt) + a * Math.sin(tilt)) / deep * px / h]; };
  const side = v.width / 2 - 0.06;
  return {
    size: { w, h, f35 }, seen: { bas_mur: see(dist, 0, 0)[1], coin_gauche: see(dist, -side - shift, 0)[0], coin_droit: see(dist, side - shift, 0)[0] },
    item(x, z, w, d) { // bas de sa face avant
      const A = (x - eye[0]) * dx + (z - eye[1]) * dz, B = (x - eye[0]) * tx + (z - eye[1]) * tz, a = A - (dx ? w : d) / 2, half = (dx ? d : w) / 2;
      const edge = v => Math.min(10, Math.max(0, v)); // la photo s'arrête là
      return { gauche: edge(see(a, B - half, 0)[0]), droite: edge(see(a, B + half, 0)[0]), bas: edge(see(a, 0, 0)[1]) };
    },
  };
}
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m} : ${a} au lieu de ${b}`);
const run = (n, opt, meuble, ruler, f35known = true) => {
  const s = shoot(n, opt), r = readReply(JSON.stringify({ photos: [{ photo: 'A' + n, ...s.seen }], meubles: [{ photo: 'A' + n, certitude: 'vu', ...meuble, ...s.item(...ruler) }] }), ['A' + n], catalog);
  return placeAll(r, [{ ...room, sizes: { [n]: { ...s.size, f35: f35known ? s.size.f35 : null } } }], catalog).byRoom.get('r')[0];
};

let sure = 0;
for (const opt of [{}, { tilt: 0.05 }, { tilt: 0.5 }, { shift: 0.6 }, { shift: -0.5, w: 1200, h: 1600, f35: 14 }, { f35: 16 }]) for (const known of [true, false]) {
  const tag = JSON.stringify(opt) + known;
  // une armoire contre chaque mur, visée de face
  const at = { 1: [3, 2.36, 1.5, 0.6, 0], 2: [5.14, 4.4, 0.6, 1.5, -90], 3: [2.6, 5.64, 1.5, 0.6, 180], 4: [1.36, 3.3, 0.6, 1.5, 90] };
  for (const n of [1, 2, 3, 4]) {
    const [x, z, w, d, rot] = at[n], p = run(n, opt, { type: 'wardrobe', contre: 'fond', face: 'nous' }, [x, z, w, d], known);
    near(p.x, x, 0.05, `armoire x ${n} ${tag}`); near(p.z, z, 0.05, `armoire z ${n} ${tag}`); assert.equal(Math.abs(p.rot), Math.abs(rot));
    near(p.w, 1.5, 0.001, 'largeur');
  }
  // un canapé au milieu, vu de dos
  const s = run(1, opt, { type: 'sofa3', contre: 'aucun', face: 'fond' }, [3.2, 3.4, 2.2, 0.95], known);
  assert.equal(Math.abs(s.rot), 180);
  if (s.sure) { near(s.x, 3.2, 0.06, 'canapé x ' + tag); near(s.z, 3.4, 0.06, 'canapé z ' + tag); sure++; } // sinon son pied est hors de la photo
}
assert.ok(sure >= 6, 'canapés lus : ' + sure);
// Une armoire plus large que d'habitude garde sa vraie largeur
near(run(1, {}, { type: 'wardrobe', contre: 'fond' }, [3, 2.36, 2.2, 0.6]).w, 2.2, 0.06, 'grande armoire');
// Contre le mur de gauche de la photo : collé à ce mur, tourné vers la pièce
const wc = run(1, {}, { type: 'toilet', contre: 'gauche' }, [1.385, 3.5, 0.65, 0.38]);
near(wc.x, 1.385, 0.02, 'WC x'); near(wc.z, 3.5, 0.05, 'WC z'); assert.equal(wc.rot, 90);
// Lecture absurde du bas du mur : inclinaison courante, et le meuble reste dans la pièce
const cam = solveCamera(wallView(room, 1), { w: 1600, h: 1200, f35: null }, { floor: 0.02 });
assert.equal(cam.tilt, 0.2);
const far = placeSeen({ type: 'sofa3', left: 0.9, right: 1.1, bottom: 0.1, against: 'aucun', facing: 'nous' }, room, 1, cam, [2.2, 0.95]);
assert.ok(far.x > 1 && far.x < 5.5 && far.z > 2 && far.z < 6 && far.doubt);

// Réponses abîmées par la copie
const good = '{"photos":[],"meubles":[{"type":"chair","photo":"A1","gauche":1,"droite":2,"bas":7,"certitude":"vu"}]}';
for (const t of [good, good.replace(/\[/g, '\\[').replace(/\]/g, '\\]'), good.replace(/"/g, '”'), good.replace(/\}\]/g, '},]'), 'Voici\n```json\n' + good.replace(/,/g, ',\u00a0') + '\n```'])
  assert.equal(readReply(t, ['A1'], catalog).items.length, 1);
assert.throws(() => readCode('bonjour'), /ne trouve pas/); assert.throws(() => readCode(good.slice(0, 60) + '}'), /abîmée/);
assert.throws(() => readReply('{"photos":[]}', ['A1'], catalog), /meubles/);
const odd = readReply(JSON.stringify({ meubles: [{ type: 'fusée', photo: 'A1', gauche: 1, droite: 2, bas: 3 }, { type: 'chair', photo: 'Z9', gauche: 1, droite: 2, bas: 3 }, { type: 'chair', photo: 'a1', gauche: '4,5', droite: 2, bas: 99 }, null] }), ['A1'], catalog);
assert.deepEqual([odd.items.length, odd.bad], [0, 4]);
// Le même meuble cité deux fois n'est gardé qu'une fois ; deux chaises côte à côte restent deux
const list = (a, b) => ({ photos: new Map(), items: [a, b].map(([l, r]) => ({ type: 'chair', photo: 'A1', left: l, right: r, bottom: 0.7, against: 'aucun', facing: 'nous', sure: true })) });
const sizes = { 1: { w: 1600, h: 1200, f35: 26 } };
assert.equal(placeAll(list([0.4, 0.5], [0.41, 0.51]), [{ ...room, sizes }], catalog).twins, 1);
assert.equal(placeAll(list([0.2, 0.3], [0.6, 0.7]), [{ ...room, sizes }], catalog).byRoom.get('r').length, 2);

// Focale inconnue : apprise sur le mur 1 (deux coins lus), elle sert pour le mur 2
{
  const a = shoot(1, { f35: 20 }), b = shoot(2, { f35: 20 }), un = s => ({ ...s, f35: null });
  const r = readReply(JSON.stringify({ photos: [{ photo: 'A1', ...a.seen }, { photo: 'A2', bas_mur: b.seen.bas_mur }], meubles: [{ type: 'wardrobe', photo: 'A2', contre: 'fond', ...b.item(5.14, 5, 0.6, 1.5) }] }), ['A1', 'A2'], catalog);
  near(placeAll(r, [{ ...room, sizes: { 1: un(a.size), 2: un(b.size), 3: { empty: true } } }], catalog).byRoom.get('r')[0].z, 5, 0.05, 'focale apprise');
}
// Focale lue dans un JPEG, dans les deux ordres d'octets
for (const le of [true, false]) {
  const v = new DataView(new ArrayBuffer(80)); let p = 0; const u16 = (x, l = false) => { v.setUint16(p, x, l); p += 2; }, u32 = (x, l = false) => { v.setUint32(p, x, l); p += 4; };
  u16(0xffd8); u16(0xffe1); u16(60); u32(0x45786966); u16(0); u16(le ? 0x4949 : 0x4d4d); u16(42, le); u32(8, le);
  u16(1, le); u16(0x8769, le); u16(4, le); u32(1, le); u32(26, le); u32(0, le); u16(1, le); u16(0xa405, le); u16(3, le); u32(1, le); u16(24, le);
  assert.equal(readFocal(v.buffer), 24);
}
assert.equal(readFocal(new ArrayBuffer(4)), null);
assert.match(buildMessage([{ letter: 'A', name: 'Séjour', w: 4.8, d: 7.6, photos: [1, 3] }], catalog), /Séjour \(4,80 × 7,60 m\) : photos A1, A3/);
console.log('guide-ai : OK');
