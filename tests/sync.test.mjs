// Test de la synchronisation avec une fausse base : `node tests/sync.test.mjs [nombre de tirages]`
// Trois appareils modifient, suppriment, se déconnectent et se rechargent au hasard ; la fausse base
// perd des réponses et répond en retard. À la fin, tous doivent avoir les mêmes données, et aucun
// ajout ne doit avoir disparu (sauf ce qu'une personne a elle-même supprimé).
import assert from 'node:assert';
import { createSync } from '../js/sync.js';

console.warn = () => {};
const RUNS = +process.argv[2] || 150;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = o => JSON.parse(JSON.stringify(o));

async function scenario(seed) {
  let s = seed * 7919 + 1, n = 0, chaos = true;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const uid = () => `id${seed}-${++n}`;
  const db = { versions: new Map(), creations: new Map() }, listeners = new Set();
  const excused = new Set(), added = new Set();
  const emit = type => listeners.forEach(l => l.type === type && setTimeout(() => l.on() && listeners.has(l) && l.cb(new Map([...db[type]].map(([k, v]) => [k, clone(v)]))), rnd() * 4));

  function device(name) {
    const d = { name, online: true, busy: false, store: { versions: [{ id: uid(), name: 'Appart', items: [], updated: 1, auto: true }], customTypes: [] } };
    d.store.currentId = d.store.versions[0].id;
    let mine = 0;
    const cloud = {
      async listen(type, cb) { const l = { type, cb, on: () => d.online }; listeners.add(l); if (d.online) setTimeout(() => cb(new Map([...db[type]].map(([k, v]) => [k, clone(v)]))), rnd() * 3); return () => listeners.delete(l); },
      async push(type, id, rev, fields) {
        await sleep(rnd() * 3);
        const down = () => { throw Object.assign(new Error('x'), { code: 'unavailable' }); };
        if (!d.online || (chaos && rnd() < 0.08)) down();
        const c = db[type].get(id);
        if ((c?.rev || 0) !== rev) return { ok: false, current: c && clone(c) };
        const doc = { ...clone(fields), rev: rev + 1 };
        db[type].set(id, doc); emit(type);
        await sleep(rnd() * 3);
        if (chaos && rnd() < 0.08) down(); // enregistré, mais la réponse s'est perdue
        return { ok: true, current: clone(doc) };
      },
    };
    const make = () => {
      const k = ++mine;
      d.sync = createSync({
        store: () => d.store, schema: 2, save() { if (k === mine) d.sync.localChange(); }, migrateVersion: v => v, uid,
        uniqueName: b => { let r = b, i = 2; while (d.store.versions.some(v => v.name === r)) r = `${b} (${i++})`; return r; },
        isBusy: () => d.busy, isDefault: v => !!v.auto && !v.items.length,
        status(x) { d.status = x; },
        changed({ copies }) { for (const c of copies) if (d.store.currentId === c.from) d.store.currentId = c.to; if (!d.store.versions.find(v => v.id === d.store.currentId)) d.store.currentId = d.store.versions[0].id; },
      }, cloud, { delay: 2, retry: 6 });
      d.sync.start();
    };
    d.reload = () => { d.sync.stop(); d.store = clone(d.store); make(); };
    d.setOnline = on => { d.online = on; if (on) d.sync.start(); };
    make();
    return d;
  }
  const devs = [device('A'), device('B'), device('C')];
  for (let i = 0; i < 45; i++) {
    const d = pick(devs), v = pick(d.store.versions), r = rnd();
    if (r < 0.5) { const it = { id: uid(), type: 'x' }; if (rnd() < 0.15) it.photo = 'data:' + pick(['aaa', 'bbb', 'ccc']); v.items.push(it); v.updated = i; added.add(it.id); d.sync.localChange(); }
    else if (r < 0.58) { d.store.versions.push({ ...clone(v), id: uid(), name: v.name + ' v2' }); d.sync.localChange(); }
    else if (r < 0.66 && d.store.versions.length > 1) {
      v.items.forEach(x => excused.add(x.id)); d.sync.noteDeleted('versions', v.id);
      d.store.versions = d.store.versions.filter(x => x !== v); if (d.store.currentId === v.id) d.store.currentId = d.store.versions[0].id; d.sync.localChange();
    } else if (r < 0.72) d.setOnline(!d.online);
    else if (r < 0.78) d.reload();
    else if (r < 0.84) d.busy = !d.busy;
    else if (r < 0.90) { d.store.customTypes.push({ id: uid(), label: 'M' }); d.sync.localChange(); }
    else if (d.store.customTypes.length) { const c = pick(d.store.customTypes); if (rnd() < 0.5) c.label += '!'; else { d.sync.noteDeleted('creations', c.id); d.store.customTypes = d.store.customTypes.filter(x => x !== c); } d.sync.localChange(); }
    await sleep(rnd() * 6);
  }
  chaos = false;
  for (const d of devs) { d.busy = false; d.setOnline(true); }
  // attendre que plus rien ne bouge
  const view = d => JSON.stringify([d.store.versions.map(v => JSON.stringify({ ...v, updated: 0 })).sort(), d.store.customTypes.map(c => JSON.stringify(c)).sort()]);
  let ok = false;
  for (let k = 0; k < 60 && !ok; k++) { await sleep(20); ok = devs.every(d => d.status === 'ok' && view(d) === view(devs[0])); }
  assert(ok, `tirage ${seed} : les appareils ne sont pas d'accord\n${devs.map(d => d.status + ' ' + view(d)).join('\n')}`);
  const revs = () => JSON.stringify([...db.versions, ...db.creations].map(([k, v]) => [k, v.rev]));
  const before = revs(); devs.forEach(d => d.reload()); await sleep(40);
  assert.equal(revs(), before, `tirage ${seed} : une réouverture ne doit rien renvoyer`);
  const online = [...db.versions.values()].map(d => d.data).join();
  for (const id of added) assert(excused.has(id) || online.includes(`"${id}"`), `tirage ${seed} : ${id} perdu`);
  for (const d of devs) { const all = JSON.stringify(d.store.versions); assert(!/"photo":"photo-/.test(all) && !/"photo":null/.test(all)); d.sync.stop(); }
}

const seeds = Array.from({ length: RUNS }, (_, i) => i + 1);
await Promise.all(Array.from({ length: 25 }, async () => { while (seeds.length) await scenario(seeds.shift()); }));
console.log(`synchro : ${RUNS} tirages OK`);
process.exit(0);
