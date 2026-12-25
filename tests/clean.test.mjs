// Ce qui vient d'un projet partagé ou d'un fichier ne peut pas devenir du code, et ne s'ouvre qu'après accord : `node tests/clean.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clean, isSafeId } from '../js/clean.js';
import { createSync } from '../js/sync.js';

const X = '"><img src=x onerror=alert(1)>', tick = (ms = 60) => new Promise(r => setTimeout(r, ms));
const flat = v => typeof v === 'string' ? [v] : v && typeof v === 'object' ? [...Object.keys(v), ...Object.values(v).flatMap(flat)] : [];

// --- Nettoyer ---
const good = { id: 'k3f9', name: 'L\'idée de "Léa" <3 & co', items: [{ id: 'a', type: 'custom:x1', win: '3:0', photo: 'data:image/jpeg;base64,AA==', w: 2, noHandles: true, parts: { main: { mat: 'tissu', color: '#8a9a7b' } } }], walls: { 's|a:1': null } };
assert.deepEqual(clean(good), good, 'une donnée normale ressort identique'); assert.equal(JSON.stringify(clean(good)), JSON.stringify(good));
const bad = clean(JSON.parse(JSON.stringify({ id: X, items: [{ parts: { [X]: { color: X } }, photo: 'https://ailleurs.example/x.png' }] }).replace('{', '{"__proto__":{"a":1},')));
assert.ok(flat(bad).every(s => !/[<>"]/.test(s))); assert.equal(bad.items[0].photo, ''); assert.equal(bad.a, undefined);
assert.ok(isSafeId('photo-1a') && !isSafeId(X));
// Les noms ne sont pas nettoyés : partout où une page les affiche, ils passent par esc()
for (const f of ['main', 'workshop', 'walls', 'plan-editor', 'guide', 'compare', 'welcome', 'projects', 'from-claude'])
  for (const m of readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').matchAll(/(?:="|:|>)\$\{([\w.[\]]+\.(?:id|color2?|name|nom|label))\}/g))
    assert.match(m[1], /^(ai|a|OPENINGS\[k\]|m)\.(name|label)$/, `${f}.js : \${${m[1]}} sans esc()`);

// --- Les versions d'un projet piégé ---
{
  const store = { versions: [{ id: 'v0', name: 'A', items: [], updated: 1 }], customTypes: [] }, on = {}, pushed = [];
  const sync = createSync({ store: () => store, schema: 2, save() {}, migrateVersion: v => v, uid: () => 'u', uniqueName: n => n, isBusy: () => false, isDefault: () => false, status() {}, changed() {} },
    { listen: async (t, cb) => { on[t] = cb; return () => {}; }, push: async (t, id, rev, f) => { pushed.push(id); return { ok: true, current: { ...f, rev: rev + 1 } }; } }, { delay: 2 });
  sync.start(); await tick(5);
  const doc = o => ({ rev: 1, schema: 2, data: JSON.stringify(o) }), docs = () => new Map([['v1', doc({ id: X, name: 'P', items: [{ id: X }] })], [X, doc({ id: X, name: 'Q', items: [] })]]);
  on.creations(new Map([['c1', doc({ id: X, label: 'M', parts: { main: { color: X } } })]]));
  for (let i = 0; i < 3; i++) { on.versions(docs()); await tick(); }
  sync.stop();
  assert.deepEqual(store.versions.map(v => v.id).sort(), ['v0', 'v1'], 'une seule fois, sous l\'identifiant du document');
  assert.ok(flat([store.versions, store.customTypes]).every(s => !/[<>"]/.test(s))); assert.deepEqual([...new Set(pushed)], ['v0'], 'rien de piégé ne repart en ligne');
}

// --- Partager demande l'accord de l'autre ---
{
  const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  mem.set('sajun-home:compte', 'moi@example.com');
  mem.set('sajun-home:projets', JSON.stringify({ list: [{ id: 'deja', nom: 'Déjà là', plan: { rooms: [] }, key: 'k', rev: 1, membres: ['elle@example.com', 'moi@example.com'], proprietaire: 'elle@example.com' }] }));
  const projects = await import('../js/projects.js');
  const doc = (proprietaire, nom, more) => ({ nom, plan: JSON.stringify({ rooms: [{ id: X }] }), proprietaire, membres: [...new Set([proprietaire, 'moi@example.com'])], rev: 1, schema: 2, ...more });
  const base = new Map([['deja', doc('elle@example.com', 'Déjà là', { rev: 2 })], ['amoi', doc('moi@example.com', 'À moi')], ['invit', doc('autre@example.com', X)], ['non', doc('autre@example.com', 'Non')]]);
  let left; const cloud = { listenProjects: async (m, cb) => { cb(new Map(base)); return () => {}; }, pushProject: async (id, rev, f) => { const d = { ...f, rev: rev + 1 }; base.set(id, d); return { ok: true, current: d }; } };
  const sync = projects.createProjectSync({ schema: 2, isBusy: () => false, status() {}, changed() {}, ready() {}, leave: id => { left = id; } }, cloud);
  sync.start('moi@example.com'); await tick();
  const ids = () => projects.allProjects().map(p => p.id);
  assert.deepEqual(ids(), ['deja', 'amoi'], 'les projets déjà ouverts et les siens arrivent seuls');
  assert.deepEqual(sync.invitations().map(p => p.id), ['invit', 'non']);
  assert.ok(!/<img/.test(projects.invitationsHtml(sync.invitations())));
  await sync.refuse('non'); assert.deepEqual(base.get('non').membres, ['autre@example.com']); assert.deepEqual(sync.invitations().map(p => p.id), ['invit']);
  await sync.accept('invit'); assert.equal(left, 'invit'); assert.deepEqual(ids(), ['deja', 'amoi', 'invit']); assert.equal(sync.invitations().length, 0);
  assert.ok(flat(projects.project('invit').plan).every(s => !/[<>"]/.test(s)));
  await assert.rejects(sync.accept('invit')); sync.stop();
}
console.log('clean : tout est bon');
