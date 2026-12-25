import { clean, isSafeId } from './clean.js';

// Synchronisation des versions et des créations entre l'appareil et la base en ligne.
//
// Principes :
//  - l'appareil reste la référence : tout est d'abord enregistré dans localStorage, l'app marche hors ligne ;
//  - on ne perd jamais de travail : si la même version a été modifiée à deux endroits, on garde les deux ;
//  - supprimer ne fait que marquer le document (`deleted`), son contenu reste en ligne.
//
// store.sync (enregistré avec les données, donc toujours cohérent avec elles) :
//   versions / creations : { [id]: { rev, hash } } = dernier état commun à l'appareil et à la base
//   deleted              : { versions: { [id]: rev }, creations: { … } } = suppressions à envoyer
//
// Documents en ligne : { rev, schema, data (JSON), deleted? }. Les photos des cadres sont à part
// (creations/photo-…), car un document Firestore est limité à 1 Mo.

const TYPES = ['versions', 'creations'];
const PHOTO = 'photo-';

function hash(s) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// app : { store(), schema, save(), migrateVersion(v), uid(), uniqueName(n), isBusy(), isDefault(v),
//         changed({ versions, creations, copies }), status(s) }
// cloud : { listen, push }
export function createSync(app, cloud, { delay = 1500, retry = 15000 } = {}) {
  let unsub = [], remote = null, timer = null, running = null, again = false, session = 0;
  const photoIds = new Map(); // photo (data URL) → identifiant

  const list = type => type === 'versions' ? app.store().versions : app.store().customTypes;
  const find = (type, id) => list(type).find(x => x.id === id);
  function meta() {
    const s = app.store().sync ||= {};
    s.versions ||= {}; s.creations ||= {}; s.deleted ||= {};
    for (const t of TYPES) s.deleted[t] ||= {};
    return s;
  }

  // --- Contenu ↔ document ---
  function pack(type, obj) {
    const photos = new Map();
    const data = JSON.stringify(type === 'versions' ? { ...obj, updated: 0 } : obj, function (k, v) {
      if (k !== 'photo' || typeof v !== 'string' || !v.startsWith('data:')) return v;
      let id = photoIds.get(v);
      if (!id) photoIds.set(v, id = PHOTO + hash(v) + v.length.toString(36));
      photos.set(id, v);
      return id;
    });
    return { data, photos, hash: hash(data) };
  }
  // Renvoie null s'il manque une photo (elle arrive juste après) ou si le contenu est illisible.
  function unpack(type, id, doc) {
    let missing = false, obj;
    try {
      obj = JSON.parse(doc.data, (k, v) => {
        if (k !== 'photo' || typeof v !== 'string' || !v.startsWith(PHOTO)) return v;
        const p = remote.creations.get(v);
        if (!p) missing = true;
        return p?.data;
      });
    } catch { return null; }
    if (missing || !obj) return null;
    obj = clean(obj); obj.id = id; // écrit par quelqu'un d'autre, peut-être
    if (type === 'versions') { obj.updated = doc.updated || Date.now(); obj = app.migrateVersion(obj, doc.schema); }
    return obj;
  }

  // --- Une passe de synchronisation ---
  async function pass(mine) {
    const out = { versions: new Set(), creations: new Set(), copies: [] };
    const m = meta(), firstLink = !Object.keys(m.versions).length;
    let failed = false, waiting = false, tooNew = false, dirtyLocal = false;
    const stop = () => mine !== session;
    const done = () => { if (dirtyLocal) { app.save(); app.changed(out); } };
    const toPush = [], toRemove = [];

    // 1. Ce qui arrive de la base (sans attente : l'état local ne peut pas changer en cours de route)
    for (const type of ['creations', 'versions']) {
      for (const [id, doc] of remote[type]) {
        if (id.startsWith(PHOTO) || !isSafeId(id)) continue;
        if ((doc.schema || 1) > app.schema) { tooNew = true; continue; }
        const mark = m.deleted[type][id];
        if (mark !== undefined) {
          if (!doc.deleted && doc.rev <= mark) { toRemove.push([type, id, doc]); continue; }
          delete m.deleted[type][id]; delete m[type][id]; dirtyLocal = true; // déjà supprimé, ou modifié ailleurs depuis : on le garde
        }
        const local = find(type, id), base = m[type][id];
        if (doc.deleted) {
          if (!local) { if (base) { delete m[type][id]; dirtyLocal = true; } continue; }
          if (!base || pack(type, local).hash !== base.hash) { toPush.push([type, id, doc.rev]); continue; }
          if (type === 'creations' && usesCreation(id)) continue;
          if (type === 'versions' && list(type).length === 1) continue;
          list(type).splice(list(type).indexOf(local), 1);
          delete m[type][id]; out[type].add(id); dirtyLocal = true;
          continue;
        }
        if (base && base.rev === doc.rev && local) {
          if (pack(type, local).hash !== base.hash) toPush.push([type, id, doc.rev]);
          continue;
        }
        const incoming = unpack(type, id, doc);
        if (!incoming) { waiting = true; continue; }
        const h = pack(type, incoming).hash;
        if (!local) { list(type).push(incoming); out[type].add(id); }
        else {
          const lh = pack(type, local).hash;
          if (lh === h || base?.sent === h) { /* même contenu, ou notre propre envoi */ }
          else {
            if (!base || lh !== base.hash) { // modifié des deux côtés : on garde les deux
              local.id = app.uid();
              const from = type === 'versions' ? 'name' : 'label';
              local[from] = type === 'versions' ? app.uniqueName(`${local.name} – ma copie`) : `${local.label} (copie)`;
              out.copies.push({ type, from: id, to: local.id, name: local[from] });
              list(type).push(incoming);
            } else list(type)[list(type).indexOf(local)] = incoming;
            out[type].add(id);
          }
        }
        m[type][id] = { rev: doc.rev, hash: h }; dirtyLocal = true;
        if (local && find(type, id) === local && pack(type, local).hash !== h) toPush.push([type, id, doc.rev]);
      }
    }
    // Version de départ jamais touchée, créée toute seule sur un nouvel appareil : inutile de l'envoyer
    const online = app.store().versions.filter(v => m.versions[v.id]);
    if (firstLink && online.length) for (const v of [...app.store().versions]) {
      if (m.versions[v.id] || remote.versions.has(v.id) || !app.isDefault(v)) continue;
      app.store().versions.splice(app.store().versions.indexOf(v), 1); out.versions.add(v.id); dirtyLocal = true;
    }
    // 2. Ce qui n'existe que sur l'appareil
    for (const type of ['creations', 'versions']) for (const o of list(type)) {
      if (remote[type].has(o.id)) continue;
      if (type === 'versions' && !m.versions[o.id] && app.store().versions.some(v => v !== o && v.name === o.name && m.versions[v.id])) {
        o.name = app.uniqueName(o.name); out.versions.add(o.id); dirtyLocal = true;
      }
      toPush.push([type, o.id, 0]);
    }
    for (const type of TYPES) for (const id of Object.keys(m.deleted[type])) if (!remote[type].has(id)) delete m.deleted[type][id];
    done();

    // 3. Envois : créations, puis versions, puis suppressions. `rev` est la révision vue plus haut :
    //    si quelqu'un a écrit depuis, l'envoi est refusé et on recommence une passe.
    if (toPush.length || toRemove.length) app.status('syncing');
    for (const [type, id, rev] of toPush) {
      const o = find(type, id); if (!o) continue;
      const p = pack(type, o);
      for (const [pid, data] of p.photos) if (!remote.creations.has(pid)) {
        const r = await cloud.push('creations', pid, 0, { data, schema: app.schema });
        if (stop()) return;
        remote.creations.set(pid, r.current);
      }
      m[type][id] = { rev: 0, hash: '', ...m[type][id], sent: p.hash }; // si la réponse se perd, on reconnaîtra notre envoi
      app.save();
      let r;
      try { r = await cloud.push(type, id, rev, { data: p.data, schema: app.schema, ...(type === 'versions' ? { name: o.name, updated: o.updated } : {}) }); }
      catch (e) { // document refusé (trop gros…) : il reste sur l'appareil et ne bloque pas les autres
        if (e.code !== 'invalid-argument') throw e;
        console.warn('synchro', id, e); failed = true; continue;
      }
      if (stop()) return;
      seen(type, id, r.current);
      if (!r.ok) { again = true; continue; }
      m[type][id] = { rev: rev + 1, hash: p.hash };
      if (!find(type, id)) { m.deleted[type][id] = rev + 1; again = true; } // supprimé pendant l'envoi
      app.save();
    }
    for (const [type, id, doc] of toRemove) {
      const r = await cloud.push(type, id, doc.rev, { ...doc, deleted: true });
      if (stop()) return;
      seen(type, id, r.current);
      if (!r.ok) { again = true; continue; }
      delete m.deleted[type][id]; delete m[type][id]; app.save();
    }
    return failed ? 'error' : tooNew ? 'tooNew' : waiting ? 'syncing' : 'ok';
  }
  function seen(type, id, doc) {
    if (!doc) remote[type].delete(id);
    else if ((remote[type].get(id)?.rev || 0) < doc.rev) remote[type].set(id, doc);
  }
  const usesCreation = id => app.store().versions.some(v => v.items.some(i => i.type === 'custom:' + id));

  // Une seule passe à la fois ; ce qui arrive entre-temps relance une passe.
  function run() {
    clearTimeout(timer); timer = null;
    if (!remote?.versions || !remote.creations) return Promise.resolve();
    if (running) { again = true; return running; }
    if (app.isBusy()) { schedule(700); return Promise.resolve(); } // un meuble est en train de bouger
    const mine = session;
    again = false;
    return running = pass(mine).then(s => { if (mine === session) app.status(s); }, e => {
      if (mine !== session) return;
      console.warn('synchro', e);
      app.status(e.code === 'permission-denied' ? 'denied' : navigator.onLine === false || e.code === 'unavailable' ? 'offline' : 'error');
      if (e.code !== 'permission-denied') schedule(retry);
    }).finally(() => { if (mine !== session) return; running = null; if (again) schedule(50); });
  }
  function schedule(ms = delay) { clearTimeout(timer); timer = setTimeout(run, ms); }

  function start() {
    stopAll();
    const mine = session;
    remote = {};
    app.status(navigator.onLine === false ? 'offline' : 'syncing');
    const fail = e => {
      if (mine !== session) return;
      app.status(e.code === 'permission-denied' ? 'denied' : 'error');
      if (e.code !== 'permission-denied') setTimeout(() => { if (mine === session) start(); }, retry);
    };
    for (const type of TYPES) {
      cloud.listen(type, docs => {
        if (mine !== session) return;
        // une réponse peut arriver après un envoi plus récent : on garde la révision la plus haute
        for (const [id, d] of remote[type] || []) if ((docs.get(id)?.rev || 0) < d.rev && docs.has(id)) docs.set(id, d);
        remote[type] = docs;
        schedule(30);
      }, fail).then(u => { if (mine === session) unsub.push(u); else u(); }, fail);
    }
  }
  function stopAll() {
    session++; clearTimeout(timer); timer = null; remote = null; again = false; running = null;
    unsub.forEach(u => u()); unsub = [];
  }
  return {
    start, stop: stopAll,
    localChange: () => { if (remote) schedule(); },
    flush: () => { if (timer) return run(); },
    // À appeler quand la personne supprime une version ou une création (avant ou après le retrait de la liste)
    noteDeleted(type, id) {
      const m = meta(), b = m[type][id];
      if (b?.rev) m.deleted[type][id] = b.rev;
    },
  };
}
