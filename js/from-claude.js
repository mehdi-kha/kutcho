// =============================================================================
//  CRÉER SA MAISON AVEC CLAUDE : relier le connecteur, lui donner un plan déjà dessiné, ouvrir ce qu'il a préparé.
// -----------------------------------------------------------------------------
//  La personne utilise son propre compte Claude. Le connecteur (dossier connecteur/) n'a accès ni aux comptes
//  ni aux projets : il garde une maison à part, qui s'ouvre ici par un lien « #maison=… », toujours dans un NOUVEAU projet.
//  La classe « pe » (celle de l'éditeur de plan) signale au reste de l'app qu'un travail est en cours.
// =============================================================================
import { icon } from './icons.js';
import { T, buildPlan, bbox, wallSegments, pointOn } from './plan-draw.js';
import { corners } from './distances.js';
import { HOME_ID, cleanDraw, cleanFurniture, cleanName } from './home-exchange.js';

// Adresse du connecteur, sans barre à la fin. Vide : rien de tout ceci n'apparaît dans l'app.
export const SERVER = 'https://kutcho.kutcho.workers.dev';
export const hasClaude = !!SERVER;

const WAITING = 'sajun-home:maison', OPENED = 'sajun-home:maisons', LINKED = 'sajun-home:claude', SENT = 'sajun-home:maison-envoyee';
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
  const s = screen('Ta maison'), done = () => { sessionStorage.removeItem(WAITING); s.root.remove(); };
  s.acts.close = done;
  let plan;
  async function load() {
    s.body.innerHTML = '<p class="gd-say" role="status">On va chercher ta maison…</p>'; s.foot.innerHTML = '';
    try {
      const home = await ask(`/maison/${id}`), name = cleanName(home.name) || 'Ma maison';
      plan = buildPlan(cleanDraw(home.plan.draw)); plan.furniture = cleanFurniture(home.plan.furniture);
      const rooms = plan.draw.rooms.length + (plan.draw.levels || []).reduce((n, l) => n + l.rooms.length, 0);
      s.body.innerHTML = `<div class="gd-map">${drawing(plan)}</div>
        <p class="gd-say">${plural(rooms, 'pièce')}, ${plural(plan.furniture.length, 'meuble')}</p>
        <label class="field"><span>Nom du projet</span><input id="fc-name" maxlength="60" value="${esc(name)}" autocomplete="off"></label>
        <p class="hint">${read(OPENED, []).includes(id) ? 'Tu as déjà ouvert cette maison. Elle s\'ouvrira dans un second projet, le premier ne change pas.' : 'Elle s\'ouvre dans un nouveau projet. Tes autres projets ne changent pas.'}</p>`;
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
      sessionStorage.removeItem(WAITING); // avant : créer le projet recharge la page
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
const NEW_HOME = 'Utilise Kutcho pour dessiner mon logement, puis placer mes meubles. Guide-moi, une question à la fois : les murs d\'abord, avec ou sans plan, puis les meubles, une pièce après l\'autre, avec des photos.';
const DRAWN = id => `Utilise Kutcho. Mon logement est déjà dessiné, son identifiant est ${id}. Ouvre-le, puis guide-moi pour photographier une pièce à la fois et y placer mes meubles.`;
async function copyText(t, ta) {
  try { await navigator.clipboard.writeText(t); return true; } catch { ta.focus(); ta.select(); return document.execCommand('copy'); }
}
/** project : { id, name, draw } pour meubler un plan déjà dessiné ; rien pour partir de zéro. */
export function openClaude(project = null) {
  if (document.querySelector('.fc')) return;
  const s = screen('Avec Claude'); let message = project ? '' : NEW_HOME, linked = !!read(LINKED, false), failed = false, noApp = false;
  function paint() {
    s.body.innerHTML = `<p class="gd-say">${project ? 'Claude regarde tes photos et place tes meubles' : 'Claude dessine ton logement avec toi'}</p>
      <p class="hint">Tu discutes avec lui dans son appli, avec ton propre compte Claude. Un compte gratuit suffit, mais il limite le nombre de messages.</p>
      <ol class="gd-do">
        <li><b>${linked ? 'Kutcho est ajouté à ton Claude' : 'Ajoute Kutcho à ton Claude'}</b><p class="hint">${linked ? 'Déjà fait.' : 'Une seule fois. La page de Claude s\'ouvre déjà remplie : touche « Ajouter », puis ferme-la pour revenir ici. L\'appli Claude ne sait pas faire cette étape, le site oui.'}</p>
          <a class="btn ${linked ? 'small' : 'primary'}" data-a="add" href="${esc(ADD)}" target="_blank" rel="noopener">${linked ? 'L\'ajouter encore' : 'Ajouter Kutcho'}</a></li>
        <li><b>Commence la conversation</b>${message ? `<p class="hint">${noApp ? 'L\'appli Claude ne s\'est pas ouverte. Le message est copié : colle-le sur le site.' : 'Ce bouton copie aussi ton premier message. S\'il n\'est pas déjà écrit dans Claude, colle-le.'}</p>
            ${noApp ? `<a class="btn primary" href="${esc(chatUrl(message))}" target="_blank" rel="noopener">Ouvrir le site de Claude</a>` : `<button class="btn ${linked ? 'primary' : ''}" data-a="go">Ouvrir Claude</button>`}
            <details><summary>Voir le message</summary><textarea readonly rows="6" aria-label="Message pour Claude">${esc(message)}</textarea><button class="btn small" data-a="copy">${icon('copy')}Copier</button></details>`
          : failed ? '<p class="hint">Ton plan n\'est pas parti. Vérifie ta connexion internet.</p><button class="btn" data-a="send">Réessayer</button>' : '<p class="hint" role="status">On prépare ton plan…</p>'}</li>
        <li><b>Laisse-toi guider</b><p class="hint">${project ? '' : 'Pas de plan ? Vous le dessinez ensemble, pièce par pièce. '}Pour les meubles, il te montre où te mettre pour chaque photo.</p></li>
        <li><b>Reviens avec son bouton</b><p class="hint">À la fin, Claude te donne « Ouvrir dans Kutcho ». Ta maison s'ouvre dans un nouveau projet${project ? ', celui-ci ne change pas' : ''}.</p></li>
      </ol>
      ${project ? '<p class="hint">Ton plan (murs, portes, noms des pièces) est envoyé au connecteur de Kutcho, sans ton nom ni ton adresse. Il s\'efface tout seul au bout de 30 jours.</p>' : ''}`;
  }
  async function send() {
    failed = false; paint();
    try {
      const draw = cleanDraw(project.draw), key = JSON.stringify([project.id, draw]); let last = null;
      try { last = JSON.parse(sessionStorage.getItem(SENT)); } catch {}
      if (last?.key !== key) { // le même plan garde la même maison : on peut revenir sur cet écran sans recommencer
        const { id } = await ask('/maison', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: cleanName(project.name), draw }) });
        if (!HOME_ID.test(id)) throw new Error('identifiant');
        last = { key, id }; try { sessionStorage.setItem(SENT, JSON.stringify(last)); } catch {}
      }
      message = DRAWN(last.id);
    } catch (e) { console.warn('maison', e); failed = true; }
    if (s.root.isConnected) paint();
  }
  s.acts.add = () => { localStorage.setItem(LINKED, 'true'); setTimeout(() => { linked = true; paint(); }, 1500); };
  s.acts.copy = async () => s.toast(await copyText(message, s.body.querySelector('textarea')) ? 'Message copié. Colle-le dans Claude.' : 'Copie impossible : appuie longtemps sur le message');
  s.acts.go = async () => {
    const copied = copyText(message, s.body.querySelector('textarea')); // sans attendre sur iPhone : il refuse d'ouvrir une page trop loin du toucher
    if (!android) return window.open(chatUrl(message), '_blank', 'noopener');
    await copied; location.href = appLink(message);
  };
  const back = () => { if (!s.root.isConnected) return removeEventListener('hashchange', back); if (location.hash !== NO_APP) return; history.replaceState(history.state, '', location.pathname + location.search); noApp = true; paint(); };
  addEventListener('hashchange', back);
  s.acts.send = send;
  if (project) send(); else paint();
}
