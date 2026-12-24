// =============================================================================
//  UNE MAISON QUI PASSE ENTRE KUTCHO ET LE CONNECTEUR CLAUDE
// -----------------------------------------------------------------------------
//  Même vérification des deux côtés (js/from-claude.js et connecteur/) : on ne garde que ce qu'on connaît,
//  avec des tailles raisonnables. Une donnée inattendue fait échouer toute la maison (exception).
// =============================================================================
import { OPENINGS, kindOf } from './plan-draw.js';

export const HOME_ID = /^[a-z2-7]{20}$/;
export const MAX = { rooms: 60, openings: 200, floors: 12, items: 600 };

const fail = what => { throw new Error(`maison refusée : ${what}`); };
const num = (v, lo = -1000, hi = 1000) => typeof v === 'number' && v >= lo && v <= hi ? v : fail('nombre'); // NaN et l'infini aussi sont refusés
const word = (v, re = /^[\w:-]{1,40}$/) => typeof v === 'string' && re.test(v) ? v : fail('identifiant');
const list = (v, max) => Array.isArray(v) && v.length <= max ? v : fail('liste');
export const cleanName = (v, max = 60) => String(v ?? '').replace(/[<>\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const TYPES = new Set([...Object.values(OPENINGS).map(o => o.type), 'door', 'window', 'opening']);

function cleanLevel(d) {
  return {
    v: 1, wallHeight: num(d.wallHeight ?? 2.5, 1.5, 8),
    rooms: list(d.rooms, MAX.rooms).map(r => {
      const pts = list(r.pts, 60).map(p => [num(p[0]), num(p[1])]), e = list(r.e, 60).map(x => word(x));
      if (pts.length < 3 || e.length !== pts.length) fail('pièce');
      return { id: word(r.id), kind: kindOf(r.kind)[0], name: cleanName(r.name, 40) || 'Pièce', pts, e };
    }),
    openings: list(d.openings, MAX.openings).map(o => ({
      id: word(o.id), room: word(o.room), edge: word(o.edge), p: num(o.p), type: TYPES.has(o.type) ? o.type : fail('ouverture'), width: num(o.width, 0.1, 30),
      ...Object.fromEntries(['height', 'sill', 'side'].filter(k => o[k] !== undefined).map(k => [k, num(o[k], -1, 8)])), ...(o.hinge ? { hinge: word(o.hinge) } : {}),
    })),
    open: list(d.open ?? [], 200).map(k => word(k, /^[\w:.|-]{1,120}$/)),
  };
}
/** Un dessin (plan.draw), étages compris. Les photos posées sous le dessin ne passent pas. */
export function cleanDraw(draw) {
  const levels = list(draw.levels ?? [], MAX.floors).map(l => ({ ...cleanLevel(l), id: word(l.id), n: num(l.n, -9, 9), ...(l.name ? { name: cleanName(l.name, 40) } : {}) }));
  return { ...cleanLevel(draw), ...(levels.length ? { levels } : {}) };
}
/** Les meubles de départ (plan.furniture). */
export const cleanFurniture = items => list(items, MAX.items).map(i => ({
  type: word(i.type), x: num(i.x), z: num(i.z), y: num(i.y ?? 0, 0, 10), rot: num(i.rot, -720, 720), w: num(i.w, 0.01, 30), d: num(i.d, 0.005, 30), h: num(i.h, 0.005, 10),
  ...(i.level ? { level: word(i.level) } : {}),
  ...(i.parts ? { parts: Object.fromEntries(Object.entries(i.parts).slice(0, 10).map(([k, p]) => [word(k), { color: word(p.color, /^#[0-9a-f]{6}$/i) }])) } : {}),
}));
