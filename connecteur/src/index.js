// =============================================================================
//  LE SERVEUR DU CONNECTEUR (Cloudflare Workers)
// -----------------------------------------------------------------------------
//    POST /mcp          ce que Claude appelle (voir mcp.js)
//    POST /maison       Kutcho y prépare une maison, vide ou avec un plan déjà dessiné : il en garde l'identifiant pour la retrouver tout seul
//    GET  /maison/<id>  Kutcho y lit la maison préparée par Claude
//
//  Aucun accès aux comptes ni aux projets de Kutcho : une maison préparée ici est un brouillon à part, sans nom
//  ni adresse de la personne. Son identifiant est impossible à deviner, et elle s'efface 30 jours après le dernier changement.
// =============================================================================
import { DurableObject } from 'cloudflare:workers';
import { answer } from './mcp.js';
import { emptyHome, toPlan } from './home.js';
import { HOME_ID as ID, cleanDraw, cleanName } from '../../js/home-exchange.js';

const KEEP = 30 * 24 * 3600e3, MAX_BODY = 200_000;
const APP = 'https://mehdi-kha.github.io/kutcho/';
const newId = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join(''); // 100 bits

// Une maison = un objet : ses changements passent un par un, dans l'ordre. Les dessins se font ici aussi, et pas dans le Worker :
// l'offre gratuite ne laisse que 10 ms de calcul par demande à un Worker, mais 30 s à un objet.
export class Home extends DurableObject {
  async read() { return await this.ctx.storage.get('state') ?? null; }
  async write(state) { await this.ctx.storage.put('state', state); await this.ctx.storage.setAlarm(Date.now() + KEEP); }
  async alarm() { await this.ctx.storage.deleteAll(); }
  /** Un appel d'outil de Claude sur cette maison. */
  async call(msg, id) {
    return this.ctx.blockConcurrencyWhile(() => answer(msg, { app: APP, read: async asked => asked === id ? this.read() : null, write: (_, state) => this.write(state), create: async state => { await this.write(state); return id; } }));
  }
  /** Une maison préparée par Kutcho. */
  async receive(sent) { let state; try { state = fromKutcho(sent); } catch { return false; } await this.write(state); return true; }
  /** La maison, prête à ouvrir dans Kutcho : { name, plan, ready } (ready : combien de fois Claude l'a montrée finie), null si elle n'existe pas, false si elle est vide. */
  async plan() { const state = await this.read(); if (!state) return null; try { return { name: state.name, plan: toPlan(state), ready: state.ready || 0 }; } catch { return false; } }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
const empty = (status, headers = {}) => new Response(null, { status, headers: { ...CORS, ...headers } });

const NOWHERE = { app: APP, read: async () => null }; // pour ce qui ne touche aucune maison, ou un identifiant impossible

async function body(req) {
  if (Number(req.headers.get('content-length')) > MAX_BODY) return null;
  const t = await req.text(); if (t.length > MAX_BODY) return null;
  try { return JSON.parse(t); } catch { return undefined; }
}
// Une maison envoyée par Kutcho. Avec un plan : vérifié, et il doit pouvoir se construire. app : Kutcho attend le résultat (voir show_home)
function fromKutcho(sent) {
  if (sent.draw === undefined) return { ...emptyHome(cleanName(sent.name)), app: true };
  const { levels = [], ...ground } = cleanDraw(sent.draw), state = emptyHome(cleanName(sent.name)); state.height = Math.round(ground.wallHeight * 100);
  state.floors['0'] = { draw: ground };
  for (const l of levels) state.floors[String(l.n)] = { draw: l };
  toPlan(state);
  return { ...state, app: true };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, '') || '/', stub = id => env.HOMES.get(env.HOMES.idFromName(id));
    if (req.method === 'OPTIONS') return empty(204);
    if (path === '/mcp') {
      if (req.method !== 'POST') return empty(405, { allow: 'POST' }); // sans session ni flux : chaque demande se suffit
      const msg = await body(req);
      if (msg === null) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413);
      if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Expected one JSON-RPC message' } }, 400);
      const tool = msg.method === 'tools/call' && msg.params, asked = tool && String(tool.arguments?.home ?? '').trim();
      const id = asked ? ID.test(asked) && asked : tool?.name === 'start_home' && newId();
      const reply = tool && id ? await stub(id).call({ ...msg, params: { ...tool, arguments: { ...tool.arguments, ...(asked ? { home: id } : {}) } } }, id) : await answer(msg, NOWHERE);
      return reply ? json(reply) : empty(202);
    }
    if (path === '/maison' && req.method === 'POST') {
      const sent = await body(req); if (!sent) return json({ erreur: 'plan illisible ou trop grand' }, 400);
      const id = newId(); return await stub(id).receive(sent) ? json({ id }) : json({ erreur: 'plan refusé' }, 400);
    }
    const m = path.match(/^\/maison\/([^/]+)$/);
    if (m && req.method === 'GET') {
      const home = ID.test(m[1]) ? await stub(m[1]).plan() : null;
      return home ? json(home) : home === null ? json({ erreur: 'maison inconnue ou effacée' }, 404) : json({ erreur: 'maison encore vide' }, 409);
    }
    if (path === '/') return Response.redirect(APP, 302);
    return json({ erreur: 'rien ici' }, 404);
  },
};
