// Les projets : un projet = un plan d'appartement + ses versions, seul ou partagé avec d'autres comptes.
//
// Sur l'appareil :
//   sajun-home:projets  = { currentId, list: [projet] }
//   projet.key          = clé localStorage des versions du projet (« sajun-home:v1 » pour le tout premier :
//                         ce sont les données d'avant les projets, ne jamais déplacer ni renommer cette clé)
//   projet.plan         = null pour le plan intégré (plan.js), sinon un objet au même format
//   projet.exemple      = projet créé tout seul ; tant que personne n'y touche, il n'est pas mis en ligne
//   projet.rev          = dernière révision connue en ligne (0 : seulement sur cet appareil)
//   projet.pending      = champs modifiés ici et pas encore envoyés (nom, plan)
// En ligne : projets/{id} = { nom, plan (JSON), proprietaire, membres, rev, deleted? }
//
// Ouvrir un projet recharge la page : PLAN et storeKey ne changent pas pendant une session.
import { PLAN as BUILTIN } from './plan.js';

const INDEX = 'sajun-home:projets', FIRST_KEY = 'sajun-home:v1';
export const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

function read() {
  let x = null;
  try {
    x = JSON.parse(localStorage.getItem(INDEX));
    if (x && Array.isArray(x.list) && x.list.length) return x;
  } catch {}
  const id = newId();
  const first = { id, nom: 'Mon appartement', plan: null, key: FIRST_KEY, rev: 0, exemple: true };
  return { currentId: id, list: [first], trash: x?.trash };
}
const write = x => localStorage.setItem(INDEX, JSON.stringify(x));
// Relit toujours avant d'écrire : un autre onglet a pu ajouter un projet.
function mutate(fn) { const x = read(); const r = fn(x); write(x); return r; }

const initial = read();
for (const k of initial.trash || []) if (!initial.list.some(p => p.key === k)) dropStore(k);
delete initial.trash; write(initial);
const opened = initial.list.find(p => p.id === initial.currentId) || initial.list[0];
export const currentId = opened.id;
export const storeKey = opened.key;
export const PLAN = opened.plan || BUILTIN;
export const allProjects = () => read().list;
export const project = id => read().list.find(p => p.id === id);
export const current = () => project(currentId) || opened;

export function openProject(id) {
  mutate(x => { x.currentId = id; });
  location.reload();
}
export function createProject({ name, plan = null }) {
  const id = newId();
  mutate(x => x.list.push({ id, nom: name, plan, key: `sajun-home:p:${id}`, rev: 0 }));
  return id;
}
// Si le plan du projet ouvert change, il faut recharger la page ensuite (openProject).
export function updateProject(id, { name, plan }) {
  mutate(x => {
    const p = x.list.find(q => q.id === id); if (!p) return;
    p.pending ||= [];
    for (const [k, v] of [['nom', name], ['plan', plan]]) if (v !== undefined) { p[k] = v; if (!p.pending.includes(k)) p.pending.push(k); }
    if (plan !== undefined) delete p.exemple;
  });
}
// Retire un projet de l'appareil, avec ses versions.
export function forgetProject(id) {
  const p = project(id); if (!p) return;
  mutate(x => {
    x.list = x.list.filter(q => q.id !== id);
    if (x.currentId === id) x.currentId = x.list[0]?.id;
    if (id === currentId) (x.trash ||= []).push(p.key); // encore ouvert : effacé au prochain chargement
  });
  if (id !== currentId) dropStore(p.key);
}
function dropStore(key) { for (const k of [key, backupKey(key)]) localStorage.removeItem(k); }
export function backupKey(key = storeKey) { return key === FIRST_KEY ? 'sajun-home:backup' : `${key}:backup`; }

// app : { schema, isBusy(), untouched(), leave(id), changed(), status(s), ready() }
//   ready()  : le projet ouvert est en ligne, on peut synchroniser ses versions
//   leave(id): ouvrir un autre projet (celui-ci n'existe plus, ou n'était que l'exemple)
export function createProjectSync(app, cloud, { retry = 15000 } = {}) {
  let session = 0, unsub = null, remote = null, running = false, again = false, timer = null, email = null, isReady = false;
  const access = p => !p.rev ? 'local' : !p.membres?.includes(email) ? 'other' : remote && !remote.has(p.id) ? 'lost' : 'ok';

  function apply(p, doc) {
    let planChanged = false;
    if (!p.pending?.includes('nom')) p.nom = doc.nom;
    if (!p.pending?.includes('plan')) {
      const before = JSON.stringify(p.plan ?? null);
      if ((doc.plan ?? 'null') !== before) { p.plan = JSON.parse(doc.plan ?? 'null'); planChanged = true; }
    }
    Object.assign(p, { membres: doc.membres, proprietaire: doc.proprietaire, rev: doc.rev });
    return planChanged;
  }
  async function pass(mine) {
    const stop = () => mine !== session;
    // 1. ce qui arrive
    let reload = false;
    const removed = [];
    mutate(x => {
      for (const [id, doc] of remote) {
        const p = x.list.find(q => q.id === id);
        if (doc.deleted) { if (p) removed.push(id); continue; }
        if ((doc.schema || 1) > app.schema) continue;
        if (!p) { const n = { id, key: `sajun-home:p:${id}`, plan: null }; apply(n, doc); x.list.push(n); }
        else if (p.rev !== doc.rev && apply(p, doc) && id === currentId) reload = true;
      }
    });
    for (const id of removed) if (id !== currentId) forgetProject(id);
    app.changed();
    if (removed.includes(currentId)) { forgetProject(currentId); return app.leave(); }
    const here = current();
    if (here.exemple && !here.rev && app.untouched()) {
      const other = allProjects().find(p => p.rev && remote.has(p.id));
      if (!other) return app.status('exemple');
      forgetProject(currentId); return app.leave(other.id);
    }
    if (reload) return app.leave(currentId);
    // 2. ce qui part : le projet ouvert s'il n'est pas encore en ligne, et les changements de nom ou de plan
    if (!here.rev) {
      const fields = { nom: here.nom, plan: JSON.stringify(here.plan ?? null), proprietaire: email, membres: [email], schema: app.schema };
      const r = await cloud.pushProject(here.id, 0, fields);
      if (stop()) return;
      if (r.current) remote.set(here.id, r.current);
      mutate(x => { const p = x.list.find(q => q.id === here.id); if (p) { delete p.exemple; delete p.pending; apply(p, r.current); } });
      if (JSON.stringify([here.nom, here.plan]) !== JSON.stringify([project(here.id)?.nom, project(here.id)?.plan])) again = true;
    }
    for (const p of allProjects()) if (p.rev && p.pending?.length && access(p) === 'ok') {
      const sent = p.pending, vals = { nom: p.nom, plan: JSON.stringify(p.plan ?? null) };
      await change(p.id, doc => ({ ...doc, schema: app.schema, ...Object.fromEntries(sent.map(k => [k, vals[k]])) }), mine);
      if (stop()) return;
      mutate(x => { // un champ encore modifié pendant l'envoi reste à envoyer
        const q = x.list.find(q => q.id === p.id); if (!q) return;
        q.pending = q.pending.filter(k => (k === 'nom' ? q.nom : JSON.stringify(q.plan ?? null)) !== vals[k]);
        if (q.pending.length) again = true; else delete q.pending;
      });
    }
    app.changed();
    const a = access(current());
    if (a === 'ok') { if (!isReady) { isReady = true; app.ready(); } }
    else app.status(a === 'lost' ? 'lost' : 'other');
  }
  // Modifie le document d'un projet, en repartant de sa dernière révision si quelqu'un l'a changé entre-temps
  async function change(id, fn, mine = session) {
    for (let i = 0; i < 5; i++) {
      const doc = remote?.get(id); if (!doc) throw new Error('projet absent');
      const r = await cloud.pushProject(id, doc.rev, fn(doc));
      if (mine !== session) return;
      if (r.current) remote.set(id, r.current); else remote.delete(id);
      if (r.ok) { mutate(x => { const p = x.list.find(q => q.id === id); if (p && !r.current.deleted) apply(p, r.current); }); app.changed(); return; }
    }
    throw new Error('trop de modifications en même temps');
  }
  function run() {
    clearTimeout(timer); timer = null;
    if (!remote) return;
    if (app.isBusy()) return schedule(); // atelier ou éditeur de plan ouvert : une passe peut recharger la page
    if (running) { again = true; return; }
    const mine = session;
    running = true; again = false;
    pass(mine).catch(e => {
      if (mine !== session) return;
      console.warn('projets', e); isReady = false; // le prochain succès relancera la synchro des versions
      app.status(e.code === 'unavailable' || navigator.onLine === false ? 'offline' : 'error');
      schedule(retry);
    }).finally(() => { if (mine !== session) return; running = false; if (again) schedule(50); });
  }
  function schedule(ms = 800) { clearTimeout(timer); timer = setTimeout(run, ms); }
  function stop() {
    session++; clearTimeout(timer); timer = null; unsub?.(); unsub = null; remote = null; running = again = isReady = false;
  }
  function start(mail) {
    stop(); email = mail;
    const mine = session;
    app.status(navigator.onLine === false ? 'offline' : 'syncing');
    const fail = e => {
      if (mine !== session) return;
      console.warn('projets', e); app.status('error');
      setTimeout(() => { if (mine === session) start(mail); }, retry);
    };
    cloud.listenProjects(email, docs => {
      if (mine !== session) return;
      for (const [id, d] of remote || []) if (docs.has(id) && docs.get(id).rev < d.rev) docs.set(id, d);
      remote = docs; run();
    }, fail).then(u => { if (mine === session) unsub = u; else u(); }, fail);
  }
  return {
    start, stop, access, localChange: () => { if (remote) schedule(); },
    isOwner: p => !p.rev || p.proprietaire === email,
    invite: (id, mail) => change(id, d => ({ ...d, membres: [...new Set([...d.membres, mail])] })),
    removeMember: (id, mail) => change(id, d => ({ ...d, membres: d.membres.filter(m => m !== mail) })),
    // quitter : on n'aura plus le droit de lire le document, la réponse peut donc être refusée après coup
    async remove(id) {
      const p = project(id);
      if (p.rev && access(p) === 'ok') await change(id, d => p.proprietaire === email ? { ...d, deleted: true } : { ...d, membres: d.membres.filter(m => m !== email) });
      forgetProject(id);
      if (id === currentId) app.leave(); else app.changed();
    },
  };
}
