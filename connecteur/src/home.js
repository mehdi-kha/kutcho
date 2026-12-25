// =============================================================================
//  LA MAISON QUE CLAUDE DÉCRIT : de ses phrases (« la porte est à 40 cm du coin gauche ») au plan de Kutcho.
// -----------------------------------------------------------------------------
//  Module sans réseau ni image (testé par tests/connecteur.test.mjs).
//
//  Claude reconnaît bien les choses sur une photo, mais il confond la gauche de la photo et la gauche du plan.
//  Tout est donc donné COMME ON LE VOIT EN REGARDANT LE MUR, depuis l'intérieur de la pièce, et converti ici.
//  Les longueurs reçues sont en centimètres ; le plan, lui, est en mètres.
//
//  On garde ce que Claude a dit (state), pas le résultat : si un mur bouge, les meubles posés contre lui suivent.
//    state = { name, height, floors: { '0': { rooms, openings } | { draw } }, furniture: { [pièce]: [meuble] } }
//  Un étage venu de Kutcho a déjà son dessin (draw) : on le garde tel quel.
// =============================================================================
import {
  T, KINDS, OPENINGS, emptyDraw, bbox, inside, innerArea, edgesOf, innerSpan, pointOn, alongOn, isOutdoor,
  wallSegments, placeOpening, noDoor, overlap, buildPlan, GROUND,
} from '../../js/plan-draw.js';
import { joinRooms, grow, crosses } from '../../js/scan-geo.js';
import { corners as boxCorners, overlapDepth } from '../../js/distances.js';
import { SIZES } from './sizes.js';

export const LIMITS = { rooms: 40, openings: 120, pieces: 60, corners: 24, floors: 6 };
const r3 = v => Math.round(v * 1000) / 1000, cm = v => Math.round(v * 100);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
export const keyOf = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const text = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const DIRS = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
const rightOf = v => [-v[1], v[0]]; // la main droite de quelqu'un qui regarde vers v (plan vu de dessus, y vers le bas)
export class Mistake extends Error {} // une erreur que Claude peut corriger : le message lui est destiné

export const emptyHome = (name = '') => ({ v: 1, name: text(name, 60) || 'Ma maison', height: 250, floors: {}, furniture: {} });

// --- Les pièces ---
function shapeOf(r) { // contour intérieur, en mètres, coin haut gauche à zéro
  if (r.corners) {
    if (!Array.isArray(r.corners) || r.corners.length < 3 || r.corners.length > LIMITS.corners) throw new Mistake(`Room "${r.name}": corners needs 3 to ${LIMITS.corners} points.`);
    const p = r.corners.map(c => [num(c?.[0]), num(c?.[1])]);
    if (p.some(c => c[0] === null || c[1] === null)) throw new Mistake(`Room "${r.name}": every corner must be [x, y] in centimetres.`);
    if (crosses(p)) throw new Mistake(`Room "${r.name}": its walls cross each other. List the corners in order, walking around the room.`);
    const b = bbox(p);
    if (b.x1 - b.x0 < 30 || b.z1 - b.z0 < 30) throw new Mistake(`Room "${r.name}" is too small. Lengths are in centimetres.`);
    return p.map(c => [(c[0] - b.x0) / 100, (c[1] - b.z0) / 100]);
  }
  const w = num(r.width), d = num(r.depth);
  if (w === null || d === null) throw new Mistake(`Room "${r.name}" needs width and depth in centimetres, or corners.`);
  if (w < 30 || d < 30 || w > 5000 || d > 5000) throw new Mistake(`Room "${r.name}": ${w} × ${d} is not a possible size in centimetres.`);
  return [[0, 0], [w / 100, 0], [w / 100, d / 100], [0, d / 100]];
}
// below : contours intérieurs des pièces des autres étages (nom → bbox)
function layRooms(list, below, note) {
  const spots = new Map(), scans = [];
  list.forEach((r, i) => {
    const pts = shapeOf(r), b = bbox(pts), w = b.x1, d = b.z1; let x = 0, z = 0;
    const p = r.place;
    if (num(r.x) !== null && num(r.y) !== null) { x = r.x / 100; z = r.y / 100; }
    else if (p) {
      const over = p.side === 'above_or_below', o = (over ? below : spots).get(keyOf(p.of));
      if (!o) throw new Mistake(`Room "${r.name}" is placed next to "${p.of}", which ${over ? 'is not on another floor' : 'is not in the list before it'}. Put "${p.of}" earlier in the list, or fix the name.`);
      const at = (lo, hi, size) => (p.align === 'end' ? hi - size : p.align === 'center' ? (lo + hi - size) / 2 : lo) + (num(p.shift) || 0) / 100;
      if (over) { x = at(o.x0, o.x1, w); z = p.align === 'end' ? o.z1 - d : p.align === 'center' ? (o.z0 + o.z1 - d) / 2 : o.z0; }
      else if (p.side === 'right' || p.side === 'left') { x = p.side === 'right' ? o.x1 + T : o.x0 - T - w; z = at(o.z0, o.z1, d); }
      else if (p.side === 'top' || p.side === 'bottom') { z = p.side === 'bottom' ? o.z1 + T : o.z0 - T - d; x = at(o.x0, o.x1, w); }
      else throw new Mistake(`Room "${r.name}": place.side must be top, right, bottom, left or above_or_below.`);
    } else if (i) throw new Mistake(`Room "${r.name}" has no place. Say which room it touches: place {of, side, align}, or give x and y.`);
    const moved = pts.map(q => [q[0] + x, q[1] + z]);
    scans.push({ pts: moved, spec: r }); spots.set(keyOf(r.name), bbox(moved));
  });
  if (!scans.length) return [];
  const joined = joinRooms(scans, T, 0); // ferme les petits écarts entre voisines, un seul mur entre deux pièces
  const start = bbox(grow(scans[0].pts, T / 2)), got = bbox(joined[0].pts), dx = start.x0 - got.x0, dz = start.z0 - got.z0;
  return joined.map((j, i) => {
    const pts = j.pts.map(q => [r3(q[0] + dx), r3(q[1] + dz)]), was = bbox(grow(scans[i].pts, T / 2)), is = bbox(pts), off = Math.max(Math.abs(was.x0 - is.x0), Math.abs(was.z0 - is.z0));
    if (off > 0.12) note(j.spec.name, `moved by ${cm(off)} cm so that it touches its neighbour. If that is wrong, check the sizes.`);
    return { pts, spec: j.spec };
  });
}

// --- Les murs vus de l'intérieur ---
// Les côtés d'une pièce, dans le sens horaire : en regardant un mur depuis la pièce, son début est toujours à gauche.
export function wallsOf(room) {
  const names = {}, clockwise = cw(room.pts) === room.pts;
  const list = edgesOf(room).map((e, i) => {
    const n = room.pts.length, ends = [room.pts[i], room.pts[(i + 1) % n]], [p, q] = clockwise ? ends : ends.reverse(), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const d = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], out = [d[1], -d[0]], m = e.axis === 'x' ? 0 : 1, fwd = q[m] > p[m];
    const [lo, hi] = innerSpan(room, i), inn = [-out[0], -out[1]], L = (hi - lo) / e.f;
    const spot = t => fwd ? lo + t * e.f : hi - t * e.f; // t : mètres depuis le coin gauche
    const side = Object.keys(DIRS).reduce((a, k) => dot(DIRS[k], out) > dot(DIRS[a], out) + 1e-6 ? k : a, 'top');
    const a = pointOn(e, spot(0)).map((v, k) => v + inn[k] * T / 2);
    (names[side] ||= []).push(i);
    return { i, e, d, inn, out, len: L, spot, dist: p => fwd ? (p - lo) / e.f : (hi - p) / e.f, fwd, side, a };
  });
  for (const w of list) w.name = names[w.side].length > 1 ? `${w.i + 1}` : w.side;
  for (const w of list) w.label = w.name === w.side ? `${w.side} wall` : `wall ${w.name} (${w.side} side)`;
  return list;
}
function pickWall(room, name, what) {
  const all = wallsOf(room), k = String(name ?? '').trim().toLowerCase(), i = Number(k);
  if (Number.isInteger(i) && all[i - 1]) return all[i - 1];
  const found = all.filter(w => w.side === k);
  if (!found.length) throw new Mistake(`${what}: "${name}" is not a wall of "${room.name}". Its walls are ${all.map(w => w.name).join(', ')}.`);
  return found.sort((a, b) => b.len - a.len)[0];
}
const other = (s, id) => s.plus?.room.id === id ? s.minus : s.plus;

function putOpenings(list, draw, byName, problem, placed) {
  const shared = (a, b) => wallSegments(draw).filter(s => s.pair && [s.plus, s.minus].some(e => e.room === a) && [s.plus, s.minus].some(e => e.room === b)).sort((p, q) => (q.hi - q.lo) / q.f - (p.hi - p.lo) / p.f);
  const roomOf = (name, what) => { const r = byName.get(keyOf(name)); if (!r) throw new Mistake(`${what}: there is no room "${name}" on this floor. Rooms: ${draw.rooms.map(r => r.name).join(', ')}.`); return r; };
  const OUT = new Set(['outside', 'dehors', 'exterieur', '']);
  // D'abord les murs enlevés : une porte ne se pose pas dedans
  for (const o of list) if (o.type === 'no_wall') {
    const a = roomOf(o.room, 'no_wall'), b = roomOf(o.to, 'no_wall'), segs = shared(a, b);
    if (!segs.length) { problem(a.name, `"${a.name}" and "${b.name}" do not touch, so no wall was removed between them.`, true); continue; }
    for (const s of segs) if (!draw.open.includes(s.pair)) draw.open.push(s.pair);
  }
  const segs = wallSegments(draw);
  list.forEach((o, n) => {
    if (o.type === 'no_wall') return;
    const def = OPENINGS[{ door: 'door', window: 'window', french_window: 'bay', passage: 'pass' }[o.type]];
    if (!def) throw new Mistake(`Opening type "${o.type}" is unknown. Use door, window, french_window, passage or no_wall.`);
    const what = `${o.type} in "${o.room}"`, room = roomOf(o.room, what), to = o.to && !OUT.has(keyOf(o.to)) ? roomOf(o.to, what) : null;
    let w, mid = null;
    if (to) {
      const s = segs.filter(s => s.pair && [s.plus, s.minus].some(e => e.room === room) && other(s, room.id).room === to)
        .sort((p, q) => q.hi - q.lo - p.hi + p.lo)[0];
      if (!s) { problem(room.name, `the ${o.type} to "${to.name}" was not placed: the two rooms do not touch. Move one of them.`, true); return; }
      const e = s.plus.room === room ? s.plus : s.minus; w = wallsOf(room)[e.i];
      const a = w.dist(alongOn(w.e, ...pointOn(s, s.lo))), b = w.dist(alongOn(w.e, ...pointOn(s, s.hi))); // la partie commune aux deux pièces
      mid = (clamp(Math.min(a, b), 0, w.len) + clamp(Math.max(a, b), 0, w.len)) / 2;
      if (o.wall && w.side !== String(o.wall) && w.name !== String(o.wall)) problem(room.name, `the ${o.type} to "${to.name}" is on the ${w.label}, not on "${o.wall}": that is where the two rooms touch.`);
    } else w = pickWall(room, o.wall, what);
    const { label, ...base } = def, op = { id: `o${draw.openings.length + 1}`, ...base, room: room.id, edge: w.e.id };
    const L = num(o.from_left), R = num(o.from_right);
    op.width = r3(clamp((num(o.width) ?? (L !== null && R !== null ? cm(w.len) - L - R : cm(base.width))) / 100, 0.3, 8));
    if (op.type === 'window') op.sill = r3(clamp((num(o.sill) ?? cm(base.sill)) / 100, 0, 2.5));
    op.height = r3(clamp((num(o.height) ?? cm(base.height)) / 100, 0.3, draw.wallHeight - (op.sill || 0)));
    const t = L !== null ? L / 100 + op.width / 2 : R !== null ? w.len - R / 100 - op.width / 2 : mid ?? w.len / 2;
    op.p = r3(w.spot(t));
    // la même porte, dite une fois depuis chaque pièce
    if (placed.some(q => q.o.type === op.type && q.o.width + op.width > 0 && Math.hypot(...pointOn(q.seg, q.p).map((v, k) => v - pointOn(w.e, op.p)[k])) < 0.5 && to && [q.seg.plus, q.seg.minus].some(e => e?.room === to))) return;
    const pl = placeOpening(segs, op, placed);
    if (!pl) { problem(room.name, `the ${o.type} on its ${w.label} was not placed: no room for ${cm(op.width)} cm there (wall of ${cm(w.len)} cm, or something is already there).`, true); return; }
    const at = w.dist(alongOn(w.e, ...pointOn(pl.seg, pl.p)));
    if (Math.abs(at - t) > 0.1) problem(room.name, `the ${o.type} on its ${w.label} was moved ${cm(Math.abs(at - t))} cm to fit in the wall.`);
    if (op.type === 'door') {
      const good = e => e && !isOutdoor(e.room) && !['entree', 'couloir'].includes(e.room.kind), { plus, minus, axis } = pl.seg;
      const into = o.opens_into && byName.get(keyOf(o.opens_into));
      const s = into && plus?.room === into ? 1 : into && minus?.room === into ? -1 : good(plus) ? 1 : good(minus) ? -1 : plus ? 1 : -1;
      op.side = axis === 'x' ? s : -s;
      const left = o.hinge ? o.hinge === 'left' : at < w.len / 2; // sans précision : elle s'ouvre contre le coin le plus proche
      op.hinge = left === w.fwd ? 'start' : 'end';
    }
    op.p = r3(w.spot(at)); draw.openings.push(op); placed.push(pl);
  });
}

// --- Les meubles ---
const CHAIRS = /chair|stool|bench|pouf|banquette/i, TABLES = /table|desk|island|dinette|tulip|vanity|secretary|piano/i;
const isRug = i => i.h <= 0.03, front = i => { const a = i.rot * Math.PI / 180; return [Math.sin(a), Math.cos(a)]; };
const rotOf = v => Math.round(Math.atan2(v[0], v[1]) * 1800 / Math.PI) / 10 || 0;
const ONE = ['wall', 'next_to', 'at', 'on'];

function putPiece(spec, n, room, inner, done, ceiling, problem) {
  const def = Object.hasOwn(SIZES, spec.type) && SIZES[spec.type];
  if (!def) throw new Mistake(`Piece type "${spec.type}" is unknown. Use a type from the list given by start_home, the closest one.`);
  const [label, , w0, d0, h0, mount, y0, part] = def;
  const same = done.filter(i => i.type === spec.type).length, id = text(spec.id, 40) || spec.type + (same ? `-${same + 1}` : ''), what = `"${id}" in "${room.name}"`;
  if (done.some(i => keyOf(i.id) === keyOf(id))) throw new Mistake(`Two pieces of "${room.name}" are called "${id}". Give each its own id.`);
  const modes = ONE.filter(k => spec[k] !== undefined && spec[k] !== null);
  if (modes.length !== 1) throw new Mistake(`${what}: say where it is in exactly one way: wall, next_to, at or on (got ${modes.join(' + ') || 'none'}).`);
  const size = (v, def) => num(v) !== null ? clamp(v / 100, 0.02, 10) : def;
  let w = size(spec.width, w0); const d = size(spec.depth, d0), h = size(spec.height, h0);
  const it = { id, type: spec.type, label, room: room.name, w, d, h, y: mount === 'ceiling' ? r3(ceiling - h) : y0, mount, part };
  if (/^#[0-9a-f]{6}$/i.test(spec.color)) it.color = spec.color.toLowerCase();
  let face = spec.facing && DIRS[spec.facing], pos;
  const find = k => { const o = done.find(i => keyOf(i.id) === keyOf(k)); if (!o) throw new Mistake(`${what}: there is no piece "${k}" before it in the list. Pieces so far: ${done.map(i => i.id).join(', ') || 'none'}.`); return o; };
  const along = dir => Math.abs(dot(face, dir)) > 0.7 ? it.d : it.w; // son encombrement dans cette direction

  if (spec.wall !== undefined && spec.wall !== null) {
    const W = pickWall(room, spec.wall, what), L = num(spec.from_left), R = num(spec.from_right);
    face ||= W.inn;
    const turned = Math.abs(dot(face, W.inn)) < 0.7;
    if (L !== null && R !== null && num(spec.width) === null && !turned) it.w = w = clamp(W.len - (L + R) / 100, 0.05, 10);
    const aw = along(W.d), ad = along(W.inn), c = L !== null ? L / 100 + aw / 2 : R !== null ? W.len - R / 100 - aw / 2 : W.len / 2;
    const gap = (num(spec.gap) || 0) / 100 + ad / 2;
    pos = [0, 1].map(k => W.a[k] + W.d[k] * c + W.inn[k] * gap);
    const out = Math.max(aw / 2 - c, c + aw / 2 - W.len);
    if (out > 0.03) problem(room.name, `"${id}" sticks out of the ${W.label} by ${cm(out)} cm: the wall is ${cm(W.len)} cm long, the piece takes ${cm(c - aw / 2)} to ${cm(c + aw / 2)}.`, true);
  } else if (spec.next_to) {
    const o = find(spec.next_to.piece), f = front(o), right = rightOf([-f[0], -f[1]]), side = spec.next_to.side; // vu par quelqu'un qui est devant et le regarde
    const dir = { front: f, back: [-f[0], -f[1]], right, left: [-right[0], -right[1]] }[side];
    if (!dir) throw new Mistake(`${what}: next_to.side must be front, back, left or right (as seen when standing in front of "${o.id}").`);
    const flank = side === 'left' || side === 'right', toward = !flank || CHAIRS.test(spec.type) && TABLES.test(o.type);
    face ||= toward ? [-dir[0], -dir[1]] : f;
    const gap = (num(spec.next_to.gap) || 0) / 100, shift = (num(spec.next_to.shift) || 0) / 100, off = (flank ? o.w : o.d) / 2 + gap + along(dir) / 2;
    const line = flank ? f : right, back = flank && !toward && dot(face, f) > 0.9 ? (it.d - o.d) / 2 : 0; // deux meubles côte à côte ont le dos aligné
    pos = [o.x + dir[0] * off + line[0] * (shift + back), o.z + dir[1] * off + line[1] * (shift + back)];
  } else if (spec.at) {
    const b = bbox(inner), x = num(spec.at.x), y = num(spec.at.y);
    if (x === null || y === null) throw new Mistake(`${what}: at needs x and y, in centimetres from the top left corner of the room to the centre of the piece.`);
    face ||= DIRS.bottom; pos = [b.x0 + x / 100, b.z0 + y / 100];
  } else {
    const o = find(spec.on.piece), f = front(o), right = rightOf([-f[0], -f[1]]), s = (num(spec.on.shift) || 0) / 100;
    face ||= f; pos = [o.x + right[0] * s, o.z + right[1] * s]; it.y = r3(o.y + o.h); it.on = o.id;
  }
  if (num(spec.raise) !== null) it.y = r3(clamp(spec.raise / 100, 0, ceiling));
  else if (spec.type === 'tv' || /^tv\d/.test(spec.type) || mount === 'surface') if (!it.on) { // posé sur le meuble qui est dessous
    const under = done.filter(o => !isRug(o) && o.mount !== 'ceiling' && inside(boxCorners(o), ...pos)).sort((a, b) => b.y + b.h - a.y - a.h)[0];
    if (under) { it.y = r3(under.y + under.h); it.on = under.id; } else if (/^tv/.test(spec.type)) it.y = 0.9;
    else problem(room.name, `"${id}" normally stands on another piece. Use on: {piece} or raise.`);
  }
  Object.assign(it, { x: r3(pos[0]), z: r3(pos[1]), rot: rotOf(face), w: r3(it.w) });
  return it;
}

export const tidy = i => ({ x: i.x, z: i.z, w: i.w, d: i.d, rot: i.rot });
const high = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.03;
function checkPieces(r, problem) {
  const { room, inner, items, openings } = r, small = inner; // tout est comparé aux murs vus de l'intérieur
  for (const [n, a] of items.entries()) {
    const box = boxCorners(tidy(a)), rug = isRug(a);
    if (!rug && a.mount !== 'ceiling') {
      const out = box.filter(p => !inside(small, ...p)).map(p => edgeGap(small, p)), far = Math.max(0, ...out);
      if (far > 0.05) problem(room.name, `"${a.id}" goes ${cm(far)} cm through a wall of the room.`, true);
    }
    if (rug) continue;
    for (const b of items.slice(n + 1)) {
      if (isRug(b) || !high(a, b) || a.on === b.id || b.on === a.id) continue;
      if ([[a, b], [b, a]].some(([c, t]) => CHAIRS.test(c.type) && TABLES.test(t.type) && t.h > 0.6 && !inside(boxCorners(tidy(t)), c.x, c.z))) continue; // chaise rentrée sous la table
      const depth = overlapDepth(box, boxCorners(tidy(b)));
      if (depth > 0.04) problem(room.name, `"${a.id}" and "${b.id}" overlap by ${cm(depth)} cm.`, true);
    }
    for (const o of openings) {
      const walk = o.type !== 'window' || o.sill < 0.1, deep = walk ? 0.6 : 0.3;
      const zone = [[o.lo, 0], [o.hi, 0], [o.hi, deep], [o.lo, deep]].map(([t, v]) => [0, 1].map(k => o.wall.a[k] + o.wall.d[k] * t + o.wall.inn[k] * v));
      const depth = overlapDepth(box, zone);
      if (walk && o.type !== 'window' && depth > 0.08 && a.y < 1.9) problem(room.name, `"${a.id}" stands in front of the ${o.says}.`, true);
      else if (o.type === 'window' && depth > 0.15 && a.y + a.h > Math.max(o.sill, 0.6) + 0.15 && !/curtain|sheer|blind/i.test(a.type)) problem(room.name, `"${a.id}" hides part of the ${o.says}. Fine if the photos show it.`);
    }
  }
}
function edgeGap(pts, p) { // distance d'un point au contour
  return Math.min(...pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length], v = [b[0] - a[0], b[1] - a[1]], t = clamp(((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / (dot(v, v) || 1), 0, 1);
    return Math.hypot(p[0] - a[0] - v[0] * t, p[1] - a[1] - v[1] * t);
  }));
}

// --- Toute la maison ---
export const levelId = n => n === 0 ? GROUND : n > 0 ? `e${n}` : `s${-n}`;
/** Renvoie { draw, floors: [{ n, draw, rooms }], rooms: Map nom → pièce, problems: [{ room, text, bad }] } */
export function build(state) {
  const problems = [], floors = [], rooms = new Map(), below = new Map(); let count = 0;
  const problem = (room, text, bad = false) => problems.push({ room, text, bad });
  const order = Object.keys(state.floors).map(Number).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
  for (const n of order) {
    const given = state.floors[n], draw = given.draw ? JSON.parse(JSON.stringify(given.draw)) : { ...emptyDraw(), wallHeight: state.height / 100 }, byName = new Map(), placed = [];
    if (given.draw) { count += draw.rooms.length; for (const r of draw.rooms) if (!byName.has(keyOf(r.name))) byName.set(keyOf(r.name), r); }
    else {
      for (const { pts, spec } of layRooms(given.rooms, below, problem)) {
        const room = { id: `r${++count}`, kind: KINDS.some(k => k[0] === spec.kind) ? spec.kind : 'sejour', name: text(spec.name, 30), pts, e: pts.map((_, i) => String.fromCharCode(97 + i)) };
        draw.rooms.push(room); byName.set(keyOf(room.name), room);
        const area = num(spec.area), is = innerArea(room);
        if (area && Math.abs(is / area - 1) > 0.07) problem(room.name, `it measures ${is.toFixed(1)} m² but the plan says ${area} m². Check its size or shape.`, true);
      }
      draw.rooms.forEach((a, i) => draw.rooms.slice(i + 1).forEach(b => { const m = overlap(a, b); if (m > 0.02) problem(a.name, `it overlaps "${b.name}" (${m.toFixed(1)} m²). Move or resize one of them.`, true); }));
      putOpenings(given.openings || [], draw, byName, problem, placed);
      const todo = noDoor(draw), all = order.length > 1;
      for (const r of todo.rooms) if (!isOutdoor(r)) problem(r.name, 'no door or passage leads to it.');
      if (n === 0 && todo.entry) problem('', `the home has no entrance door yet${all ? ' on the ground floor' : ''}.`);
    }
    const floor = { n, draw, rooms: [] }; floors.push(floor);
    const segs = wallSegments(draw), done = [];
    for (const o of draw.openings) { const pl = placeOpening(segs, o, done); if (pl) done.push(pl); }
    for (const room of draw.rooms) {
      const inner = grow(cw(room.pts), -T / 2), R = { room, floor, inner, walls: wallsOf(room), items: [], openings: [] };
      for (const w of R.walls) {
        for (const { seg, p, o } of done) {
          const mine = [seg.plus, seg.minus].find(e => e && e.room.id === room.id && e.id === w.e.id); if (!mine) continue;
          const mid = w.dist(alongOn(w.e, ...pointOn(seg, p))), to = other(seg, room.id)?.room, kind = o.type === 'window' ? (o.sill ?? 0.9) > 0.05 ? 'window' : 'french window' : o.type === 'door' ? 'door' : 'passage';
          R.openings.push({ type: o.type, wall: w, lo: mid - o.width / 2, hi: mid + o.width / 2, sill: o.sill || 0, height: o.height, to: to?.name || '', says: `${kind}${to ? ` to ${to.name}` : o.type === 'door' ? ' to outside' : ''}` });
        }
        for (const s of segs) if (s.open) {
          const mine = [s.plus, s.minus].find(e => e.room.id === room.id && e.id === w.e.id); if (!mine) continue;
          const [a, b] = [s.lo, s.hi].map(p => clamp(w.dist(alongOn(w.e, ...pointOn(s, p))), 0, w.len)).sort((x, y) => x - y);
          R.openings.push({ type: 'open', wall: w, lo: a, hi: b, sill: 0, height: draw.wallHeight, to: other(s, room.id).room.name, says: `no wall, open to ${other(s, room.id).room.name}` });
        }
      }
      const k = keyOf(room.name); if (rooms.has(k)) continue; // deux pièces du même nom venues de Kutcho : la première compte
      rooms.set(k, R); floor.rooms.push(R); below.set(k, bbox(inner));
      for (const [i, spec] of (state.furniture[k] || []).entries()) {
        try { R.items.push(putPiece(spec, i, room, inner, R.items, draw.wallHeight, problem)); }
        catch (e) { if (!(e instanceof Mistake)) throw e; problem(room.name, e.message, true); }
      }
      checkPieces({ ...R, openings: R.openings.filter(o => o.type !== 'open') }, problem);
    }
  }
  floors.sort((a, b) => a.n - b.n);
  for (const k of Object.keys(state.furniture)) if (!rooms.has(k) && state.furniture[k].length) problem('', `the furniture of "${k}" is waiting: no room has this name any more.`, true);
  return { floors, rooms, problems };
}
const cw = pts => pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? [...pts].reverse() : pts;

/** Le plan au format de Kutcho, meubles compris (plan.furniture). */
export function toPlan(state, built = build(state)) {
  const ground = built.floors.find(f => f.n === 0);
  if (!ground?.draw.rooms.length) throw new Mistake('The ground floor (floor 0) has no room yet.');
  const { levels, ...draw } = ground.draw, up = built.floors.filter(f => f.n !== 0 && f.draw.rooms.length);
  if (up.length) draw.levels = up.map(f => ({ ...f.draw, id: f.draw.id || levelId(f.n), n: f.n }));
  const plan = buildPlan(draw);
  plan.furniture = [...built.rooms.values()].flatMap(r => r.items.map(i => ({
    type: i.type, x: i.x, z: i.z, y: i.y, rot: i.rot, w: i.w, d: i.d, h: i.h,
    ...(r.floor.n ? { level: r.floor.draw.id || levelId(r.floor.n) } : {}), ...(i.color && i.part ? { parts: { [i.part]: { color: i.color } } } : {}),
  })));
  return plan;
}

// --- Ce qu'on répond à Claude ---
// Un mur, de gauche à droite, comme on le voit en le regardant : c'est ce qui se compare le mieux à une photo.
export function wallLine(R, w) {
  const here = R.openings.filter(o => o.wall.i === w.i).map(o => ({ lo: o.lo, hi: o.hi, says: o.says }));
  for (const i of R.items) {
    if (i.mount === 'ceiling' || isRug(i)) continue;
    const pts = boxCorners(tidy(i)).map(p => [dot([p[0] - w.a[0], p[1] - w.a[1]], w.d), dot([p[0] - w.a[0], p[1] - w.a[1]], w.inn)]), near = Math.min(...pts.map(p => p[1]));
    const lo = Math.min(...pts.map(p => p[0])), hi = Math.max(...pts.map(p => p[0]));
    if (near < 0.25 && Math.min(hi, w.len) - Math.max(lo, 0) > 0.02) here.push({ lo, hi, says: i.id }); // dans une pièce en L, un meuble peut être dans l'alignement d'un mur sans être devant
  }
  return `${w.label}, ${cm(w.len)} cm: ${here.sort((a, b) => a.lo + a.hi - b.lo - b.hi).map(h => `${h.says} [${cm(h.lo)}–${cm(h.hi)}]`).join(', ') || 'nothing'}`;
}
export function roomText(R) {
  const b = bbox(R.inner);
  return `${R.room.name} (${R.room.kind}, ${cm(b.x1 - b.x0)} × ${cm(b.z1 - b.z0)} cm, ${innerArea(R.room).toFixed(1)} m²)\n${R.walls.map(w => '  - ' + wallLine(R, w)).join('\n')}`;
}
export const problemsText = list => {
  const line = p => `- ${p.room ? `${p.room}: ` : ''}${p.text}`, bad = list.filter(p => p.bad), rest = list.filter(p => !p.bad);
  return [bad.length && `TO FIX:\n${bad.map(line).join('\n')}`, rest.length && `To check:\n${rest.map(line).join('\n')}`].filter(Boolean).join('\n') || 'No problem found.';
};
