// Installer l'app : un bouton quand on ouvre le lien dans un navigateur, rien quand l'app est déjà ouverte depuis son icône.
// Chrome, Edge et Samsung Internet prêtent leur propre fenêtre d'installation (beforeinstallprompt), parfois après une
// trentaine de secondes. Ailleurs, et sur iPhone toujours, un site ne peut pas s'installer lui-même : on montre les gestes.
import { icon } from './icons.js';

const DONE = 'sajun-home:installee', LATER = 'sajun-home:installer-plus-tard';
let ready = null; // la fenêtre d'installation prêtée par le navigateur
const listeners = new Set();
const changed = () => listeners.forEach(fn => fn());

/** Quels gestes montrer : 'ios', 'ios-app' et 'android-app' (lien ouvert dans une autre appli), 'android', 'mac', ou null. */
export function way({ ua, touch = 0 }) {
  const inApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua);
  if (/iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touch > 1) return inApp || !/Safari\//.test(ua) ? 'ios-app' : 'ios';
  if (/Android/.test(ua)) return inApp ? 'android-app' : 'android';
  if (/Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)\b.*Safari\//.test(ua)) return 'mac'; // « Ajouter au Dock » : Safari 17
  return null;
}
const here = () => way({ ua: navigator.userAgent, touch: navigator.maxTouchPoints });
const opened = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);
/** Kutcho ouvert dans un navigateur d'iPhone ou d'iPad : iOS n'ouvre jamais un lien dans l'app installée, qui a aussi sa propre mémoire. */
export const inIosBrowser = () => ['ios', 'ios-app'].includes(here()) && !opened();
const possible = () => !opened() && (!!ready || !!here() && !localStorage.getItem(DONE));

/** À appeler dès l'ouverture : le navigateur ne propose sa fenêtre qu'une fois. */
export function start() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e; localStorage.removeItem(DONE); changed(); }); // proposée : l'app n'est donc pas (ou plus) installée
  addEventListener('appinstalled', () => { ready = null; localStorage.setItem(DONE, '1'); changed(); });
}

/** Montre el seulement quand on peut installer, et branche son bouton [data-install]. */
export function offer(el, { bar = false } = {}) {
  const sync = () => {
    if (!el.isConnected) return listeners.delete(sync);
    el.hidden = !possible() || bar && !!localStorage.getItem(LATER);
  };
  el.querySelector('[data-install]').onclick = install;
  const no = el.querySelector('[data-later]');
  if (no) no.onclick = () => { localStorage.setItem(LATER, '1'); sync(); };
  listeners.add(sync); sync();
}

async function install() {
  if (!ready) return showSteps();
  const e = ready; ready = null; // elle ne sert qu'une fois
  try { await e.prompt(); await e.userChoice; } catch (err) { console.warn('installation', err); showSteps(); }
  changed();
}

const STEPS = {
  ios: [
    [`Touche le bouton Partager ${icon('send')}`, 'Il est près de l\'adresse du site, ou derrière les trois points « ⋯ ».'],
    ['Choisis « Sur l\'écran d\'accueil »', 'Fais défiler la liste si tu ne le vois pas.'],
    ['Touche « Ajouter »', 'Kutcho arrive à côté de tes autres applis. La première fois, reconnecte-toi avec Google : tes projets reviennent tout seuls.'],
  ],
  android: [
    ['Ouvre le menu du navigateur', 'Les trois points « ⋮ » ou les trois traits « ≡ », en haut ou en bas de l\'écran.'],
    ['Choisis « Installer l\'application »', 'Ou « Ajouter à l\'écran d\'accueil », selon le navigateur.'],
    ['Confirme', 'Kutcho arrive à côté de tes autres applis.'],
  ],
  mac: [
    ['Dans la barre de menus, ouvre « Fichier »', 'Tout en haut de l\'écran.'],
    ['Choisis « Ajouter au Dock »', 'Puis « Ajouter ».'],
  ],
};
const other = name => [
  ['Copie le lien de Kutcho', '<button class="btn small" data-a="copy">Copier le lien</button>'],
  [`Colle-le dans ${name}`, 'Ici, Kutcho est ouvert à l\'intérieur d\'une autre appli, qui ne sait pas l\'installer.'],
  ['Touche encore « Installer l\'appli »', ''],
];
STEPS['ios-app'] = other('Safari'); STEPS['android-app'] = other('Chrome');

function showSteps() {
  if (document.querySelector('.pe')) return;
  const root = document.createElement('div');
  root.className = 'pe gd fc'; // « pe » : l'app sait qu'un écran est ouvert et ne se recharge pas
  root.innerHTML = `<div class="ws-top"><button class="round small" data-a="close" aria-label="Fermer">${icon('close')}</button><h2>Installer l'appli</h2></div>
    <div class="pe-panel"><ol class="gd-do">${(STEPS[here()] || STEPS.android).map(([t, s]) => `<li><b>${t}</b><div class="hint">${s}</div></li>`).join('')}</ol><p class="gd-say" hidden>Tout est prêt, il ne reste qu'à toucher « Installer ».</p></div>
    <div class="pe-foot"><button class="btn block primary" data-a="now" hidden>Installer</button></div>`;
  document.body.append(root);
  const now = root.querySelector('[data-a=now]');
  // la fenêtre du navigateur peut arriver pendant qu'on lit : un seul bouton suffit alors
  const sync = () => { now.hidden = !ready; root.querySelector('.gd-do').hidden = !!ready; root.querySelector('.gd-say').hidden = !ready; if (localStorage.getItem(DONE)) close(); };
  const close = () => { listeners.delete(sync); root.remove(); };
  root.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') close();
    if (a === 'now') { close(); install(); }
    if (a === 'copy') {
      const url = location.origin + location.pathname, b = e.target.closest('button');
      try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; } catch { b.replaceWith(url); }
    }
  };
  listeners.add(sync); sync();
}
