// Accueil : connexion obligatoire avec un compte Google, puis premier projet.
// Dès qu'un projet peut s'ouvrir avec ce compte (le sien, ou un projet partagé qu'on accepte), la page se recharge dessus.
import * as projects from './projects.js';
import * as cloud from './cloud.js';
import * as install from './install.js';
import { openPlanEditor } from './plan-editor.js';
import { hasClaude, openClaude, openWaiting, isWaiting, catchLink, watchHomes } from './from-claude.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const el = document.createElement('main');
el.className = 'welcome';
document.body.append(el);
let user = null, problem = '';

function show(html, actions = {}) {
  el.innerHTML = `<div class="welcome-card"><img src="icon.svg" alt="" width="72" height="72"><h1>Kutcho</h1>${html}
    <p class="welcome-problem" role="alert">${esc(problem)}</p></div>`;
  const inst = el.querySelector('.welcome-install'); if (inst) install.offer(inst);
  for (const [k, fn] of Object.entries(actions)) el.querySelector(`[data-w=${k}]`).onclick = fn;
}
function setProblem(msg) { problem = msg; const p = el.querySelector('.welcome-problem'); if (p) p.textContent = msg; }
const wait = msg => show(`<p>${msg}</p>`);

const INSTALL = '<div class="welcome-install" hidden><button class="btn block" data-install>Installer l\'appli</button></div>';
const kept = () => projects.allProjects().length ? '<p class="hint">Ce qui est déjà enregistré sur cet appareil est conservé.</p>' : '';
function showSignIn() {
  show(`<p>${isWaiting() ? 'Ta maison préparée avec Claude est prête. Connecte-toi pour l\'ouvrir.' + (install.inIosBrowser() ? ' Tu as commencé depuis l\'appli Kutcho ? Rouvre-la plutôt : ta maison t\'y attend.' : '') : 'Dessine le plan de ton appartement ou de ta maison et imagine son aménagement en 3D.'}</p>
    <button class="btn block primary" data-w="in">Se connecter avec Google</button>${isWaiting() ? '' : INSTALL}
    <p class="hint">Ton compte garde tes projets et te les redonne sur tous tes appareils.</p>${kept()}`, { in: signIn });
}
function signIn() {
  setProblem('');
  cloud.signIn().catch(e => {
    console.warn('connexion', e);
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(e.code)) return;
    setProblem(e.code === 'auth/popup-blocked' ? 'La fenêtre Google a été bloquée. Réessaie, ou autorise les pop-ups pour ce site.'
      : e.code === 'auth/network-request-failed' ? 'Pas de connexion internet.'
      : `Connexion impossible (${e.code || 'erreur'}).`);
  });
}
const signOut = () => cloud.signOut().catch(() => setProblem('Déconnexion impossible, réessaie.'));

function showEmpty() {
  show(`<p>Bienvenue ${esc(user.name)}. Commence par dessiner ton appartement ou ta maison, à partir d'une photo du plan ou de ses mesures.</p>
    ${projects.invitationsHtml(projectSync.invitations())}
    <button class="btn block primary" data-w="new">Créer mon projet</button>
    ${hasClaude ? '<button class="btn block" data-w="claude">Le créer avec Claude</button>' : ''}
    ${projects.hasOrphans() ? '<p class="welcome-note">Un aménagement fait avant les comptes est gardé sur cet appareil. Il s\'ouvrira avec le compte Google à qui il appartient.</p>' : ''}
    <p class="hint">Quelqu'un partage son projet avec toi ? Donne-lui l'adresse ${esc(user.email)} : tu pourras l'ouvrir ici.</p>
    <button class="btn block" data-w="out">Changer de compte</button>`, {
    new: () => openPlanEditor({ toast: setProblem, onSave(plan, name) { const id = projects.createProject({ name, plan }); sessionStorage.setItem('sajun-home:nouveau', id); projects.openProject(id); } }),
    ...(hasClaude ? { claude: () => openClaude() } : {}),
    out: signOut,
  });
  projects.bindInvitations(el, projectSync, setProblem);
  openHome(); watchHomes(host);
}
const host = { create: (plan, name) => projects.openProject(projects.createProject({ name, plan })) }, openHome = () => openWaiting(host);
addEventListener('hashchange', () => { if (catchLink()) location.reload(); }); // un dessin en cours est gardé en brouillon

const projectSync = projects.createProjectSync({
  schema: projects.SCHEMA,
  isBusy: () => !!document.querySelector('.pe'), // ne pas recharger pendant qu'on dessine
  changed() {}, ready() {},
  leave: id => id ? projects.openProject(id) : location.reload(),
  status(s) {
    if (s === 'empty') { problem = ''; return showEmpty(); }
    if (s === 'syncing') return wait('On ouvre tes projets…');
    setProblem(s === 'offline' ? 'Pas de connexion internet. Nouvel essai dès qu\'elle revient.' : 'Tes projets ne répondent pas. Nouvel essai dans quelques secondes.');
  },
}, cloud);

let starting = false, started = false;
async function start() {
  if (starting || started) return;
  starting = true;
  try {
    await cloud.watchUser(u => {
      projectSync.stop();
      user = u; problem = '';
      projects.setAccount(u?.email);
      if (u) projectSync.start(u.email); else showSignIn();
    });
    started = true;
  } catch (e) {
    console.warn('connexion', e);
    setProblem('Impossible de charger la connexion. Vérifie ta connexion internet, nouvel essai dans quelques secondes.');
    setTimeout(start, 10000);
  }
  starting = false;
}
addEventListener('online', () => { if (user) projectSync.start(user.email); else start(); });
wait('Un instant…');
start();
