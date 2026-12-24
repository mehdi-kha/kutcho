// Mise à jour de l'app : une app installée reste ouverte des jours et garderait l'ancienne version.
// On compare version.json (écrit à chaque mise en ligne) à la version ouverte, et on recharge tout seul,
// mais seulement quand la personne ne peut rien y perdre.
import { VERSION, BUILT } from './version.js';

const TRIED = 'sajun-home:maj', DONE = 'sajun-home:maj-faite';
const IDLE = 5 * 60e3;        // sans toucher l'écran aussi longtemps, on peut recharger
const CHECK_EVERY = 10 * 60e3;

let next = null;              // version plus récente trouvée en ligne
let lastTouch = 0, lastCheck = 0, applying = false;
// blocked() : ne pas recharger maintenant ; flush() : tout enregistrer avant de recharger
let app = { blocked: () => false, flush: async () => {} };
export const configure = hooks => { app = { ...app, ...hooks }; };

export const available = () => !!next;
export function label() {
  if (!BUILT) return 'Version de travail';
  return `${new Date(BUILT).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${VERSION}`;
}
// Vrai une seule fois, juste après une mise à jour
export function justUpdated() {
  const done = sessionStorage.getItem(DONE);
  sessionStorage.removeItem(DONE);
  return !!VERSION && done === VERSION;
}

// Renvoie true si une version plus récente est en ligne ; lève une erreur hors ligne.
export async function check() {
  if (!BUILT) return false;
  const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`version.json : ${r.status}`);
  const v = await r.json();
  lastCheck = Date.now();
  // la date évite de revenir en arrière si un serveur répond encore avec l'ancien fichier
  next = v.version !== VERSION && Date.parse(v.date) > Date.parse(BUILT) ? v : null;
  return !!next;
}

function calm() {
  if (lastTouch && Date.now() - lastTouch < IDLE) return false;
  return !document.querySelector('.ws, .pe, .cmp, .drafting, .modal:not(.hidden)') // atelier, plan, photo réaliste en cours
    && !document.activeElement?.matches?.('input:not([type=checkbox]), textarea')
    && !app.blocked();
}

// Recharge sur la nouvelle version. Renvoie false si ce n'est pas (encore) possible.
export async function apply({ auto = false } = {}) {
  if (!next || applying) return false;
  if (auto && (sessionStorage.getItem(TRIED) === next.version || !calm())) return false;
  applying = true;
  try {
    const { version } = next;
    // remplace la page gardée par le navigateur, et vérifie que la nouvelle est vraiment servie
    const html = await (await fetch(location.href, { cache: 'reload' })).text();
    if (!html.includes(`js/start.js?v=${version}`)) return false;
    await app.flush();
    if (auto && !calm()) return false; // la personne a repris la main entre-temps
    sessionStorage.setItem(TRIED, version); sessionStorage.setItem(DONE, version);
    location.reload();
    return true;
  } finally { applying = false; }
}

async function tick(maxAge) {
  if (document.visibilityState !== 'visible') return;
  try {
    if (!next && Date.now() - lastCheck > maxAge) await check();
    await apply({ auto: true });
  } catch {} // hors ligne : on réessaiera
}
export function start() {
  if (!BUILT) return;
  for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { lastTouch = Date.now(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => tick(30e3));
  addEventListener('online', () => tick(30e3));
  setInterval(() => tick(CHECK_EVERY), 60e3);
  tick(0);
}
