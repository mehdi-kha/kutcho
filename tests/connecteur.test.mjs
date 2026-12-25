// Le connecteur Claude : positions, réponses, vérification de ce qui entre. Lancer : node --test tests/connecteur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sizesFile } from '../tools/connector-sizes.mjs';
import { answer } from '../connecteur/src/mcp.js';
import { cleanDraw, cleanFurniture, cleanName, HOME_ID } from '../js/home-exchange.js';
import { buildPlan } from '../js/plan-draw.js';
import { toPlan } from '../connecteur/src/home.js';

const kept = new Map();
const homes = { app: 'https://exemple.test/', read: async id => kept.has(id) ? JSON.parse(kept.get(id)) : null, write: async (id, s) => { kept.set(id, JSON.stringify(s)); }, create: async s => { const id = `maison${kept.size}`; kept.set(id, JSON.stringify(s)); return id; } };
const call = async (name, args) => (await answer({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, homes)).result;
const FLAT = {
  rooms: [{ name: 'Salon', kind: 'sejour', width: 500, depth: 400 }, { name: 'Chambre', kind: 'chambre', width: 300, depth: 400, place: { of: 'Salon', side: 'right' } }],
  openings: [{ type: 'door', room: 'Salon', to: 'Chambre', from_left: 50 }, { type: 'window', room: 'Salon', wall: 'bottom', from_left: 100 }, { type: 'door', room: 'Salon', wall: 'left', from_left: 20 }],
};
async function flat() {
  const id = (await call('start_home', { name: 'Test' })).content[0].text.match(/home id: (\w+)/)[1];
  assert.ok(!(await call('draw_floor', { home: id, ...FLAT })).isError);
  return id;
}
const plan = id => toPlan(JSON.parse(kept.get(id)));
const near = (a, b, tol = 0.02) => assert.ok(Math.abs(a - b) <= tol, `${a} au lieu de ${b}`);

test('les tailles du connecteur suivent le catalogue', () => {
  assert.equal(fs.readFileSync(new URL('../connecteur/src/sizes.js', import.meta.url), 'utf8'), sizesFile(), 'lancer : node tools/connector-sizes.mjs');
});

test('la gauche d\'un mur est celle de la personne qui le regarde', async () => {
  const home = await flat();
  const r = await call('place_furniture', { home, room: 'Salon', pieces: ['top', 'right', 'bottom', 'left'].map(wall => ({ id: wall, type: 'nightstand', wall, from_left: 0, width: 40, depth: 40 })) });
  assert.match(r.content[0].text, /4 of 4/);
  const { rooms, furniture } = plan(home), pts = rooms.find(r => r.name === 'Salon').polygon, x0 = Math.min(...pts.map(p => p[0])) + 0.06, z0 = Math.min(...pts.map(p => p[1])) + 0.06;
  // face au mur du haut, la gauche est à gauche du plan ; face à celui du bas, elle est à droite
  const where = [[0.2, 0.2, 0], [4.8, 0.2, -90], [4.8, 3.8, 180], [0.2, 3.8, 90]];
  furniture.forEach((f, i) => { near(f.x - x0, where[i][0]); near(f.z - z0, where[i][1]); assert.equal(((f.rot - where[i][2]) % 360 + 360) % 360, 0); });
});

test('ce qui cloche est signalé à Claude', async () => {
  const home = await flat();
  const r = await call('place_furniture', { home, room: 'Salon', pieces: [
    { id: 'armoire', type: 'wardrobe', wall: 'right', from_left: 40 }, { id: 'buffet', type: 'sideboard', wall: 'top', from_left: 0 }, { id: 'commode', type: 'dresser', wall: 'top', from_left: 100 }, { id: 'truc', type: 'licorne', wall: 'top' }] });
  const t = r.content[0].text;
  assert.match(t, /3 of 4/); assert.match(t, /"armoire" stands in front of the door/); assert.match(t, /"buffet" and "commode" overlap/); assert.match(t, /licorne/);
});

test('l\'image est un vrai PNG, et show_home donne le lien', async () => {
  const home = await flat();
  await call('place_furniture', { home, room: 'Chambre', pieces: [{ id: 'lit', type: 'bedDouble', wall: 'right' }] });
  for (const r of [await call('look_from', { home, room: 'Chambre', from: 'Salon', towards: 'right' }), await call('show_home', { home })]) {
    assert.ok(!r.isError); assert.equal(Buffer.from(r.content[1].data, 'base64').subarray(1, 4).toString(), 'PNG');
  }
  assert.equal((await call('show_home', { home })).structuredContent.link, `https://exemple.test/#maison=${home}`);
});

test('le guide photo : coin 1 à gauche en entrant, puis dans le sens des aiguilles d\'une montre', async () => {
  const home = await flat(), r = await call('photo_guide', { home, room: 'Salon' }), t = r.content[0].text; // on entre par le mur de gauche
  assert.equal(r.structuredContent.photos, 4);
  // en entrant par la gauche du plan, on a le mur du haut à sa gauche : coin 1 en haut à gauche, d'où l'on voit la fenêtre du bas
  assert.match(t, /Photo 1 should show, from left to right: window/); assert.match(t, /Photo 2 should show, from left to right: door to outside/);
  const same = async (a, b) => assert.equal((await call('look_from', { home, room: 'Salon', from: a })).content[1].data, (await call('look_from', { home, room: 'Salon', from: b })).content[1].data);
  await same('photo 1', 'top left'); await same('photo 2', 'top right'); await same('photo 3', 'bottom right'); await same('photo 4', 'bottom left');
  const one = await call('photo_guide', { home, room: 'Salon', spot: 2 }); assert.equal(one.structuredContent.spot, 2);
  assert.ok((await call('photo_guide', { home, room: 'Salon', spot: 5 })).isError);
});

test('vérifier avec la personne : les murs, puis une pièce meublée', async () => {
  const home = await flat();
  assert.match((await call('check_with_person', { home })).content[0].text, /photo_guide for "Salon"/);
  assert.ok((await call('check_with_person', { home, room: 'Salon' })).isError, 'rien à vérifier dans une pièce vide');
  await call('place_furniture', { home, room: 'Salon', pieces: [{ id: 'buffet', type: 'sideboard', wall: 'top' }] });
  const r = await call('check_with_person', { home, room: 'Salon' });
  assert.deepEqual(r.structuredContent.rooms, [{ name: 'Salon', pieces: 1 }, { name: 'Chambre', pieces: 0 }]); assert.match(r.content[0].text, /photo_guide for "Chambre"/);
});

test('les cartes se lisent sans erreur', async () => {
  const { VIEW } = await import('../connecteur/src/view.js');
  new Function(VIEW.match(/<script>([\s\S]*)<\/script>/)[1]); // une apostrophe mal protégée casserait toutes les cartes
});

test('identifiant inconnu, outil inconnu, notification', async () => {
  assert.ok((await call('show_home', { home: 'rien' })).isError);
  assert.equal((await answer({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'constructor' } }, homes)).error.code, -32602);
  assert.equal(await answer({ jsonrpc: '2.0', method: 'notifications/initialized' }, homes), null);
});

test('un plan passe de Claude à Kutcho sans changer, et le reste est refusé', async () => {
  const home = await flat();
  await call('place_furniture', { home, room: 'Chambre', pieces: [{ id: 'lit', type: 'bedDouble', wall: 'right', color: '#aabbcc' }] });
  const p = JSON.parse(JSON.stringify(plan(home))), { furniture, ...walls } = p, { furniture: _, ...again } = JSON.parse(JSON.stringify(buildPlan(cleanDraw(p.draw))));
  assert.deepEqual(again, walls); assert.deepEqual(cleanFurniture(furniture), furniture);
  assert.throws(() => cleanDraw({ ...p.draw, rooms: [{ ...p.draw.rooms[0], id: '"><img>' }] }));
  assert.throws(() => cleanDraw({ ...p.draw, wallHeight: NaN }));
  assert.throws(() => cleanFurniture([{ ...furniture[0], x: '1' }]));
  assert.equal(cleanName('<b>Chez moi</b>'), 'b Chez moi /b'); assert.ok(!HOME_ID.test('../projets'));
});
