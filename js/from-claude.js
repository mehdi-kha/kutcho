// =============================================================================
//  CRÉER SA MAISON AVEC CLAUDE : relier le connecteur, lui donner un plan déjà dessiné, ouvrir ce qu'il a préparé.
// -----------------------------------------------------------------------------
//  La personne utilise son propre compte Claude. Le connecteur (dossier connecteur/) n'a accès ni aux comptes
//  ni aux projets : il garde une maison à part, qui s'ouvre ici par un lien « #maison=… », toujours dans un NOUVEAU projet.
//  Kutcho prépare l'identifiant avant la conversation et retrouve la maison tout seul quand la personne revient : sur iPhone,
//  un lien s'ouvre dans Safari, jamais dans l'app installée.
//  La classe « pe » (celle de l'éditeur de plan) signale au reste de l'app qu'un travail est en cours.
// =============================================================================
import { icon } from './icons.js';
import { T, buildPlan, bbox, wallSegments, pointOn } from './plan-draw.js';
import { PHOTOS, DRAWINGS } from './two-photos.js';
import { corners } from './distances.js';
import { inIosBrowser } from './install.js';
import { HOME_ID, cleanDraw, cleanFurniture, cleanName } from './home-exchange.js';

// Adresse du connecteur, sans barre à la fin. Vide : rien de tout ceci n'apparaît dans l'app.
export const SERVER = 'https://kutcho.kutcho.workers.dev';
export const hasClaude = !!SERVER;

const WAITING = 'sajun-home:maison', OPENED = 'sajun-home:maisons', LINKED = 'sajun-home:claude', SENT = 'sajun-home:maison-envoyee', EXPECTED = 'sajun-home:maisons-attendues';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one) => `${n} ${one}${n > 1 ? 's' : ''}`;
const ADD = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Kutcho&connectorUrl=${encodeURIComponent(`${SERVER}/mcp`)}`;
const read = (k, none) => { try { return JSON.parse(localStorage.getItem(k)) ?? none; } catch { return none; } };

// --- Le lien reçu ---
/** Met de côté la maison du lien : elle attend la connexion et l'ouverture du projet. Renvoie vrai s'il y en a une. */
export function catchLink() {
  const id = location.hash.match(/^#maison=([a-z2-7]+)$/)?.[1];
  if (!id) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (!hasClaude || !HOME_ID.test(id)) return false;
  sessionStorage.setItem(WAITING, id);
  return true;
}
export const isWaiting = () => hasClaude && !!sessionStorage.getItem(WAITING);
/** Ouvre la maison qui attend, s'il y en a une. create(plan, nom) crée le projet, l'ouvre et renvoie son identifiant. */
export function openWaiting(app) {
  const id = sessionStorage.getItem(WAITING);
  if (!id || document.querySelector('.pe')) return false;
  openHome(id, app); return true;
}

// --- La maison attendue ---
// Celles confiées à Claude depuis cet appareil : { id, seen }, seen = la dernière version déjà proposée
const expected = () => read(EXPECTED, []), keepExpected = l => { try { localStorage.setItem(EXPECTED, JSON.stringify(l.slice(-5))); } catch {} };
const expect = id => { if (!expected().some(x => x.id === id)) keepExpected([...expected(), { id, seen: 0 }]); };
const sawHome = (id, n) => keepExpected(expected().map(x => x.id === id ? { id, seen: Math.max(x.seen, n) } : x));
let host = null, checking = false;
/** Propose la maison dès que Claude l'a finie : à l'ouverture de l'app, et quand on y revient. busy() : vrai si on ne doit pas déranger. */
export function watchHomes(app, busy = () => false) {
  if (!hasClaude || host) return;
  host = app;
  const check = async () => {
    if (checking || document.visibilityState !== 'visible') return;
    checking = true;
    for (const { id, seen } of expected()) {
      try {
        if (!((await ask(`/maison/${id}`)).ready > seen)) continue;
        const guide = document.querySelector('.fc-guide'); // on revient de Claude : son écran a fini de servir
        if (guide ? document.querySelector('.fc:not(.fc-guide)') : document.querySelector('.pe') || busy()) break;
        guide?.remove(); openHome(id, app); break;
      } catch (e) { if (e.status === 404) keepExpected(expected().filter(x => x.id !== id)); else if (e.status !== 409) break; } // effacée, pas encore dessinée, ou pas d'internet
    }
    checking = false;
  };
  document.addEventListener('visibilitychange', check); check();
}

function screen(title) {
  const root = document.createElement('div');
  root.className = 'pe gd fc';
  root.innerHTML = `<div class="ws-top"><button class="round small" data-a="close" aria-label="Fermer">${icon('close')}</button><h2>${title}</h2></div>
    <div class="pe-panel"></div><div class="pe-foot"></div><div class="toast" role="status"></div>`;
  document.body.append(root);
  const acts = { close: () => root.remove() }; let timer;
  root.onclick = e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a]?.(b); };
  return {
    root, acts, body: root.querySelector('.pe-panel'), foot: root.querySelector('.pe-foot'),
    toast(msg, ms = 3000) { const t = root.querySelector('.toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), ms); },
  };
}
async function ask(path, options) {
  const r = await fetch(SERVER + path, { ...options, signal: AbortSignal.timeout?.(20000) });
  if (!r.ok) throw Object.assign(new Error(`connecteur ${r.status}`), { status: r.status });
  return r.json();
}

function drawing(plan) {
  const b = bbox(plan.draw.rooms.flatMap(r => r.pts)), line = (p, q) => `M${p}L${q}`;
  const walls = wallSegments(plan.draw).filter(s => !s.open).map(s => line(pointOn(s, s.lo), pointOn(s, s.hi))).join('');
  const holes = plan.walls.flatMap(w => { const L = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]), at = t => [0, 1].map(k => w.from[k] + (w.to[k] - w.from[k]) * t / L); return w.openings.map(o => [o.type, line(at(o.at - o.width / 2), at(o.at + o.width / 2))]); });
  return `<svg class="gd-plan" viewBox="${b.x0 - 0.3} ${b.z0 - 0.3} ${b.x1 - b.x0 + 0.6} ${b.z1 - b.z0 + 0.6}" role="img" aria-label="Plan du rez-de-chaussée">
    ${plan.draw.rooms.map(r => `<polygon points="${r.pts.join(' ')}" fill="#fff"/>`).join('')}
    ${plan.furniture.filter(i => !i.level && i.h > 0.03).map(i => `<polygon class="gd-item" stroke-width=".03" points="${corners(i).join(' ')}"/>`).join('')}
    <path d="${walls}" stroke="#14161c" stroke-width="${T}" stroke-linecap="square" fill="none"/>
    ${holes.map(([type, d]) => `<path class="${type === 'window' ? 'gd-glass' : 'gd-hole'}" stroke-width="${type === 'window' ? 0.08 : T + 0.02}" d="${d}"/>`).join('')}</svg>`;
}

function openHome(id, { create }) {
  let version = 0;
  const s = screen('Ta maison'), done = () => { sawHome(id, version); sessionStorage.removeItem(WAITING); s.root.remove(); };
  s.acts.close = done;
  let plan;
  async function load() {
    s.body.innerHTML = '<p class="gd-say" role="status">On va chercher ta maison…</p>'; s.foot.innerHTML = '';
    try {
      const home = await ask(`/maison/${id}`), name = cleanName(home.name) || 'Ma maison';
      version = Number(home.ready) || 0;
      plan = buildPlan(cleanDraw(home.plan.draw)); plan.furniture = cleanFurniture(home.plan.furniture);
      const rooms = plan.draw.rooms.length + (plan.draw.levels || []).reduce((n, l) => n + l.rooms.length, 0);
      s.body.innerHTML = `<div class="gd-map">${drawing(plan)}</div>
        <p class="gd-say">${plural(rooms, 'pièce')}, ${plural(plan.furniture.length, 'meuble')}</p>
        <label class="field"><span>Nom du projet</span><input id="fc-name" maxlength="60" value="${esc(name)}" autocomplete="off"></label>
        <p class="hint">${read(OPENED, []).includes(id) ? 'Tu as déjà ouvert cette maison. Elle s\'ouvrira dans un second projet, le premier ne change pas.' : 'Elle s\'ouvre dans un nouveau projet. Tes autres projets ne changent pas.'}${inIosBrowser() ? ' Tu le retrouveras dans l\'appli Kutcho, avec le même compte.' : ''}</p>`;
      s.foot.innerHTML = '<button class="btn block primary" data-a="create">Créer mon projet</button>';
    } catch (e) {
      console.warn('maison', e);
      const gone = e.status === 404, soon = e.status === 409;
      s.body.innerHTML = `<p class="gd-say">${gone ? 'Cette maison n\'existe plus' : soon ? 'Cette maison est encore vide' : 'Ta maison n\'arrive pas'}</p>
        <p class="hint">${gone ? 'Elle s\'efface 30 jours après son dernier changement. Demande à Claude de la refaire dans la même conversation.' : soon ? 'Demande d\'abord à Claude de dessiner les pièces.' : 'Vérifie ta connexion internet, puis réessaie.'}</p>`;
      s.foot.innerHTML = gone ? '<button class="btn block" data-a="close">Fermer</button>' : '<button class="btn block primary" data-a="retry">Réessayer</button>';
    }
  }
  s.acts.retry = load;
  s.acts.create = async b => {
    b.disabled = true;
    const name = cleanName(s.root.querySelector('#fc-name').value) || 'Ma maison';
    try {
      sawHome(id, version); sessionStorage.removeItem(WAITING); // avant : créer le projet recharge la page
      const pending = create(plan, name);
      try { localStorage.setItem(OPENED, JSON.stringify([...new Set([...read(OPENED, []), id])].slice(-50))); } catch {}
      await pending;
    } catch (e) { console.warn('maison', e); sessionStorage.setItem(WAITING, id); b.disabled = false; s.toast('Enregistrement impossible : la mémoire du téléphone est peut-être pleine', 5000); }
  };
  load();
}

// --- Envoyer la personne vers Claude ---
// Android : une app installée ouvre les liens dans son propre navigateur. Un lien « intent » vise l'appli Claude elle-même ;
// si elle n'est pas là, on revient ici avec #sans-claude (sans recharger) et on propose le site.
const android = /Android/.test(navigator.userAgent), NO_APP = '#sans-claude';
const chatUrl = text => `https://claude.ai/new?q=${encodeURIComponent(text)}`; // si Claude ignore « q », le message est déjà copié
const appLink = text => `intent://${chatUrl(text).slice(8)}#Intent;scheme=https;package=com.anthropic.claude;S.browser_fallback_url=${encodeURIComponent(location.href.split('#')[0] + NO_APP)};end`;
const NEW_HOME = id => `Utilise Kutcho pour dessiner mon logement, puis placer mes meubles.${id ? ` Son identifiant est ${id}.` : ''} Je t'envoie les photos de toutes les pièces d'un coup, et tu fais le reste.`;
const DRAWN = id => `Utilise Kutcho. Mon logement est déjà dessiné, son identifiant est ${id}. Ouvre-le : je t'envoie les photos de toutes les pièces d'un coup, et tu places mes meubles.`;
async function copyText(t, ta) {
  try { await navigator.clipboard.writeText(t); return true; } catch { ta.focus(); ta.select(); return document.execCommand('copy'); }
}
/** project : { id, name, draw } pour meubler un plan déjà dessiné ; rien pour partir de zéro. */
export function openClaude(project = null) {
  if (document.querySelector('.fc')) return;
  const s = screen('Avec Claude'); let message = '', home = '', linked = !!read(LINKED, false), failed = false, noApp = false;
  function paint() {
    s.body.innerHTML = `<p class="gd-say">${project ? 'Claude regarde tes photos et place tes meubles' : 'Claude dessine ton logement avec tes photos'}</p>
      <p class="hint">Avec ton propre compte Claude, même gratuit.</p>
      <ol class="gd-do">
        <li><b>${linked ? 'Kutcho est ajouté à ton Claude' : 'Ajoute Kutcho à ton Claude'}</b><p class="hint">${linked ? 'Déjà fait.' : 'Une seule fois. Sur la page de Claude, touche « Ajouter », puis reviens ici.'}</p>
          <a class="btn ${linked ? 'small' : 'primary'}" data-a="add" href="${esc(ADD)}" target="_blank" rel="noopener">${linked ? 'L\'ajouter encore' : 'Ajouter Kutcho'}</a></li>
        <li><b>Commence la conversation</b>${message ? `<p class="hint">${noApp ? 'L\'appli Claude ne s\'est pas ouverte. Le message est copié : colle-le sur le site.' : 'Ton premier message est copié en même temps : colle-le s\'il n\'est pas déjà écrit.'}</p>
            ${noApp ? `<a class="btn primary" href="${esc(chatUrl(message))}" target="_blank" rel="noopener">Ouvrir le site de Claude</a>` : `<button class="btn ${linked ? 'primary' : ''}" data-a="go">Ouvrir Claude</button>`}
            <details><summary>Voir le message</summary><textarea readonly rows="6" aria-label="Message pour Claude">${esc(message)}</textarea><button class="btn small" data-a="copy">${icon('copy')}Copier</button></details>`
          : failed ? '<p class="hint">Ton plan n\'est pas parti. Vérifie ta connexion internet.</p><button class="btn" data-a="send">Réessayer</button>' : '<p class="hint" role="status">Un instant…</p>'}</li>
        <li><b>Envoie-lui 2 photos par pièce</b><div class="fc-photos">${DRAWINGS.map((d, i) => `<figure>${d}<figcaption>${i + 1}. ${PHOTOS[i]}</figcaption></figure>`).join('')}</div><p class="hint">${project ? '' : 'Ajoute une photo de ton plan si tu en as un. '}Tu peux tout envoyer d'un coup.</p></li>
        <li><b>Reviens dans Kutcho</b><p class="hint">Quand Claude a fini, ta maison t'attend ici. Elle s'ouvre dans un nouveau projet${project ? ', celui-ci ne change pas' : ''}.</p></li>
      </ol>
      <details><summary>J'ai un lien de Claude</summary><label class="field"><span>Colle-le ici</span><input id="fc-link" autocomplete="off" autocapitalize="off" spellcheck="false"></label></details>
      ${project ? '<p class="hint">Ton plan (murs, portes, noms des pièces) est envoyé au connecteur de Kutcho, sans ton nom ni ton adresse. Il s\'efface tout seul au bout de 30 jours.</p>' : ''}`;
  }
  async function send() {
    failed = false; paint();
    try {
      const draw = project ? cleanDraw(project.draw) : undefined, key = JSON.stringify([project?.id ?? 'nouveau', draw]); let last = null;
      try { last = JSON.parse(sessionStorage.getItem(SENT)); } catch {}
      if (last?.key !== key) { // le même plan garde la même maison : on peut revenir sur cet écran sans recommencer
        const { id } = await ask('/maison', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: cleanName(project?.name), draw }) });
        if (!HOME_ID.test(id)) throw new Error('identifiant');
        last = { key, id }; try { sessionStorage.setItem(SENT, JSON.stringify(last)); } catch {}
      }
      home = last.id; message = (project ? DRAWN : NEW_HOME)(home);
    } catch (e) { console.warn('maison', e); if (project) failed = true; else message = NEW_HOME(''); } // sans identifiant, il reste le lien donné par Claude
    if (s.root.isConnected) paint();
  }
  s.acts.add = () => { localStorage.setItem(LINKED, 'true'); setTimeout(() => { linked = true; paint(); }, 1500); };
  // le message part chez Claude : on attend cette maison. Un autre logement, plus tard, en aura une neuve.
  const leave = () => { if (home) expect(home); if (!project) sessionStorage.removeItem(SENT); };
  s.root.classList.add('fc-guide');
  s.body.addEventListener('input', e => {
    if (e.target.id !== 'fc-link') return;
    const id = e.target.value.trim().match(/(?:^|maison=)([a-z2-7]{20})$/)?.[1];
    if (id && host) { s.root.remove(); openHome(id, host); } else if (e.target.value.length > 20) s.toast('Ce n\'est pas un lien de Kutcho');
  });
  s.acts.copy = async () => { leave(); s.toast(await copyText(message, s.body.querySelector('textarea')) ? 'Message copié. Colle-le dans Claude.' : 'Copie impossible : appuie longtemps sur le message'); };
  s.acts.go = async () => {
    leave();
    const copied = copyText(message, s.body.querySelector('textarea')); // sans attendre sur iPhone : il refuse d'ouvrir une page trop loin du toucher
    if (!android) return window.open(chatUrl(message), '_blank', 'noopener');
    await copied; location.href = appLink(message);
  };
  const back = () => { if (!s.root.isConnected) return removeEventListener('hashchange', back); if (location.hash !== NO_APP) return; history.replaceState(history.state, '', location.pathname + location.search); noApp = true; paint(); };
  addEventListener('hashchange', back);
  s.acts.send = send;
  send();
}
