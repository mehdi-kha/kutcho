// =============================================================================
//  RETROUVER SES MEUBLES AVEC SON IA : le message envoyé, la lecture de la réponse et le calcul des places.
// -----------------------------------------------------------------------------
//  Module sans interface ni 3D (testé par tests/guide-ai.test.mjs). L'écran est dans guide.js.
//
//  L'IA est l'appli de la personne (Claude, Gemini, ChatGPT…) : Kutcho ne lui parle pas. Elle ne place rien sur
//  le plan, elle dit seulement où elle voit chaque meuble sur une photo graduée de 0 à 10. Les places sont
//  calculées ici, avec les vraies mesures de la pièce.
//
//  Photo n d'une pièce : on vise le mur 1 (haut du plan), 2 (droite), 3 (bas) ou 4 (gauche), dos au mur opposé.
// =============================================================================
export const TYPES = ['sofa2', 'sofa3', 'armchair', 'footstool', 'coffeeTable', 'rug', 'rugRound', 'rugRunner', 'tvUnit', 'tv', 'bookshelf', 'sideboard', 'console', 'piano',
  'diningTable', 'tulipTable', 'chair', 'stool', 'bench', 'fridge', 'fridgeUS', 'kitchenSink', 'kitchenCooktop', 'dishwasher', 'kitchenBase', 'kitchenWall', 'kitchenOvenTower', 'kitchenPantry', 'kitchenBin',
  'bedSingle', 'bedDouble', 'bedQueen', 'bedKing', 'crib', 'nightstand', 'dresser', 'wardrobe', 'desk', 'officeChair', 'bathtub', 'shower', 'sinkUnit', 'toilet', 'washer', 'mirror',
  'shoeCabinet', 'coatRack', 'storageUnit', 'floorLamp', 'plant'];
// Ceux-là ont une taille courante fixe : ce que l'IA a vu ne la change pas.
const FIXED_SIZE = new Set(['chair', 'stool', 'officeChair', 'toilet', 'fridge', 'fridgeUS', 'dishwasher', 'washer', 'kitchenCooktop', 'kitchenOvenTower', 'kitchenPantry', 'bedSingle', 'bedDouble', 'bedQueen', 'bedKing',
  'crib', 'nightstand', 'floorLamp', 'plant', 'coatRack', 'kitchenBin', 'tulipTable', 'rugRound', 'tv', 'armchair']);
const TOWARDS = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
export const WALLS = [1, 2, 3, 4];
export const WALL_NAMES = { 1: 'du haut', 2: 'de droite', 3: 'du bas', 4: 'de gauche' };
const HALF_WALL = 0.06, EYE = 1.5, BACK = 0.3; // téléphone à 1,5 m du sol, à 30 cm du mur dans le dos
const DEFAULT_F35 = 26, DEFAULT_TILT = 0.2;    // appareil principal d'un téléphone, un peu penché vers le sol
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = v => Math.round(v * 1000) / 1000;

export function roomBounds(room) {
  const x = room.polygon.map(p => p[0]), z = room.polygon.map(p => p[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}
// Recul disponible pour viser ce mur, et largeur du mur
export function wallView(room, n) {
  const [x0, z0, x1, z1] = roomBounds(room), side = n % 2 === 0;
  return { depth: side ? x1 - x0 : z1 - z0, width: side ? z1 - z0 : x1 - x0 };
}
// Trop peu de recul : la photo ne montrerait qu'un bout de mur
export const canShoot = (room, n) => wallView(room, n).depth >= 1.3;

// --- Le message ---
export const letter = i => String.fromCharCode(65 + i);
const mt = v => v.toFixed(2).replace('.', ',');
// rooms : [{ letter, name, w, d, photos: [1, 2…] }] ; images : nombre d'images envoyées
export function buildMessage(rooms, catalog, images = rooms.length) {
  const types = TYPES.filter(t => catalog[t]).map(t => `${t} (${catalog[t].label})`).join(', ');
  return `Voici des photos de mon logement, pour retrouver mes meubles. ${images > 1 ? `Il y a ${images} images, chacune réunit plusieurs photos.` : 'Tout est réuni dans une seule image.'} Chaque photo a un nom écrit au-dessus (par exemple ${rooms[0].letter}${rooms[0].photos[0]}) et une règle de 0 à 10 : en bas pour la largeur, à gauche pour la hauteur (0 en haut, 10 en bas).

Ne cherche pas la place des meubles sur un plan. Dis seulement où tu les vois sur la photo, avec la règle. Je calcule le reste.

Les pièces :
${rooms.map(r => `- ${r.name} (${mt(r.w)} × ${mt(r.d)} m) : photos ${r.photos.map(n => r.letter + n).join(', ')}`).join('\n')}

1. LES PHOTOS. Pour chacune, une ligne :
- bas_mur : hauteur sur la règle de gauche où le mur du fond touche le sol. S'il est caché par un meuble, prolonge la ligne.
- coin_gauche et coin_droit : où sont, sur la règle du bas, les deux angles verticaux du mur du fond. Mets null pour un angle qu'on ne voit pas.

2. LES MEUBLES. Une seule ligne par meuble réel, même s'il apparaît sur plusieurs photos. Choisis la photo où on le voit en entier et de face, de préférence celle où il est contre le mur du fond.
- type : un de ces mots : ${types}. Prends le plus proche.
- photo : le nom de cette photo.
- gauche et droite : ses bords gauche et droit, lus sur la règle du bas (0 ou 10 si la photo le coupe).
- bas : l'endroit où son pied le plus proche de nous touche le sol, lu sur la règle de gauche (s'il est caché par un autre meuble, estime cet endroit ; 10 s'il est hors de la photo).
- contre : le mur derrière son dos (ou derrière la tête du lit), tel qu'on le voit sur la photo : "fond", "gauche", "droite", ou "aucun" s'il est au milieu de la pièce.
- face : où regarde son avant sur la photo : "nous", "fond", "gauche" ou "droite".
- couleur : sa couleur principale, comme "#8a9a7b".
- certitude : "vu" si tu en es sûr, "suppose" sinon. N'invente aucun meuble.
Regarde toutes les photos une par une. Dans une cuisine, chaque élément compte pour un meuble. Ignore les petits objets, les portes et les fenêtres.

Réponds seulement avec un bloc de code JSON, sans autre texte, exactement dans ce format (les valeurs sont des exemples) :
{"photos":[{"photo":"${rooms[0].letter}${rooms[0].photos[0]}","bas_mur":6.1,"coin_gauche":1.2,"coin_droit":null}],
"meubles":[{"type":"wardrobe","photo":"${rooms[0].letter}${rooms[0].photos[0]}","gauche":2.5,"droite":4.1,"bas":6.3,"contre":"fond","face":"nous","couleur":"#d9c7a8","certitude":"vu"}]}`;
}
export const FIX_MESSAGE = 'Ta réponse est incomplète ou abîmée. Renvoie-la en entier, dans un seul bloc de code JSON, sans autre texte, avec les deux listes "photos" et "meubles" dans le format demandé.';

// --- Lire la réponse ---
// Les applis d'IA abîment souvent le code copié : guillemets courbes, « \[ » au lieu de « [ », espaces insécables, virgule de trop.
export function readCode(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Je ne trouve pas la réponse de l\'IA dans ce texte.');
  try {
    return JSON.parse(text.slice(a, b + 1).replace(/[“”„]/g, '"').replace(/[\u00a0\u202f\u200b\ufeff]/g, ' ')
      .replace(/\\(?!["\\/bfnrtu])/g, '').replace(/,(\s*[}\]])/g, '$1'));
  } catch { throw new Error('La réponse est coupée ou abîmée.'); }
}
const num = v => typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : NaN;
const onRuler = v => Number.isFinite(v) && v >= -1 && v <= 11;
const one = (v, list, other) => list.includes(v) ? v : other;

// known : noms des photos envoyées (« A1 »). Renvoie { photos: Map, items: [...], bad: nombre de lignes inutilisables }
export function readReply(text, known, catalog) {
  const o = readCode(text);
  if (!Array.isArray(o.meubles)) throw new Error('Il manque la liste des meubles dans la réponse.');
  const names = new Set(known), photos = new Map(), items = []; let bad = 0;
  for (const p of Array.isArray(o.photos) ? o.photos : []) {
    const id = String(p?.photo ?? '').trim().toUpperCase(); if (!names.has(id)) continue;
    const at = k => { const v = num(p[k]); return onRuler(v) ? v / 10 : null; };
    photos.set(id, { floor: at('bas_mur'), left: at('coin_gauche'), right: at('coin_droit') });
  }
  for (const m of o.meubles) {
    const photo = String(m?.photo ?? '').trim().toUpperCase(), l = num(m?.gauche), r = num(m?.droite), b = num(m?.bas);
    if (!names.has(photo) || !TYPES.includes(m.type) || !catalog[m.type] || ![l, r, b].every(onRuler)) { bad++; continue; }
    items.push({
      type: m.type, photo, left: Math.min(l, r) / 10, right: Math.max(l, r) / 10, bottom: b / 10,
      against: one(m.contre, ['fond', 'gauche', 'droite'], 'aucun'), facing: one(m.face, ['nous', 'fond', 'gauche', 'droite'], 'nous'),
      color: /^#[0-9a-f]{6}$/i.test(m.couleur) ? m.couleur.toLowerCase() : null, sure: m.certitude === 'vu',
    });
  }
  return { photos, items, bad };
}

// --- Retrouver l'appareil photo ---
// size : { w, h, f35 } de la photo (f35 : focale notée dans le fichier, ou null) ; seen : ce que l'IA a lu dessus
export function solveCamera(view, size, seen = {}) {
  const dist = Math.max(0.5, view.depth - BACK - HALF_WALL), width = view.width - 2 * HALF_WALL;
  const focal = f35 => { const px = f35 / 43.267 * Math.hypot(size.w, size.h); return { fw: px / size.w, fh: px / size.h }; };
  let f = focal(size.f35 || DEFAULT_F35), tilt = DEFAULT_TILT, shift = 0;
  const both = seen.left != null && seen.right != null && seen.right - seen.left > 0.15;
  for (let i = 0; i < 6; i++) {
    if (seen.floor != null) {
      const t = Math.atan(EYE / dist) - Math.atan((seen.floor - 0.5) / f.fh);
      tilt = t > -0.25 && t < 0.8 ? t : DEFAULT_TILT; // lecture impossible : on garde une inclinaison courante
    }
    if (both && !size.f35) { // focale inconnue : la largeur du mur la donne
      const deep = dist * Math.cos(tilt) + EYE * Math.sin(tilt), fw = (seen.right - seen.left) * deep / width;
      if (fw > 0.35 && fw < 1.6) f = { fw, fh: fw * size.w / size.h };
    }
  }
  const deep = dist * Math.cos(tilt) + EYE * Math.sin(tilt), at = u => (u - 0.5) * deep / f.fw;
  if (both) shift = -(at(seen.left) + at(seen.right)) / 2;
  else if (seen.left != null) shift = -width / 2 - at(seen.left);
  else if (seen.right != null) shift = width / 2 - at(seen.right);
  if (Math.abs(shift) > width / 2) shift = 0;
  return { ...f, tilt, shift, dist, width };
}

// Place un meuble lu sur une photo. dims : [largeur, profondeur] courantes. Renvoie { x, z, rot, w, d, doubt }
export function placeSeen(it, room, n, cam, dims) {
  const [x0, z0, x1, z1] = roomBounds(room), [dx, dz] = TOWARDS[n], [tx, tz] = [-dz, dx]; // devant soi, et vers la droite de la photo
  const c = Math.cos(cam.tilt), s = Math.sin(cam.tilt), side = cam.width / 2;
  let [w, d] = dims;
  const turned = it.against === 'gauche' || it.against === 'droite' || (it.against === 'aucun' && (it.facing === 'gauche' || it.facing === 'droite'));
  const y = (it.bottom - 0.5) / cam.fh, down = s + y * c;
  const floor = down > 0.02 ? EYE * (c - y * s) / down : cam.dist; // distance au sol du bord le plus proche de nous
  const lateral = (u, a) => (u - 0.5) * (a * c + EYE * s) / cam.fw + cam.shift;
  const near = deep => it.against === 'fond' ? cam.dist - deep : clamp(floor, 0, Math.max(cam.dist - deep, 0));
  let a0 = near(turned ? w : d);
  // Vu de face et en entier : on peut aussi lire sa largeur
  if (!turned && !FIXED_SIZE.has(it.type) && it.left > 0.01 && it.right < 0.99) {
    const seen = lateral(it.right, a0) - lateral(it.left, a0);
    if (Math.abs(seen / w - 1) > 0.15) w = Math.round(clamp(seen, w * 0.5, w * 1.7) * 20) / 20;
  }
  const deep = turned ? w : d, across = turned ? d : w; a0 = near(deep);
  const left = lateral(it.left, a0), right = lateral(it.right, a0), cutL = it.left <= 0.01, cutR = it.right >= 0.99;
  // Coupé par le bord de la photo : seul l'autre bord est sûr
  let a = a0 + deep / 2, b = cutL && !cutR ? right - across / 2 : cutR && !cutL ? left + across / 2 : (left + right) / 2;
  if (it.against === 'gauche') b = -side + across / 2;
  if (it.against === 'droite') b = side - across / 2;
  const free = Math.max(side - across / 2, 0), off = Math.abs(b) - free;
  b = clamp(b, -free, free);
  const back = cam.dist + HALF_WALL - (dx ? x1 - x0 : z1 - z0) / 2; // l'appareil, vu du centre de la pièce
  const cx = (x0 + x1) / 2 - dx * back, cz = (z0 + z1) / 2 - dz * back;
  const facing = { fond: 'nous', gauche: 'droite', droite: 'gauche' }[it.against] ?? it.facing;
  const [fx, fz] = { nous: [-dx, -dz], fond: [dx, dz], gauche: [-tx, -tz], droite: [tx, tz] }[facing];
  return {
    x: r3(cx + dx * a + tx * b), z: r3(cz + dz * a + tz * b), rot: Math.round(Math.atan2(fx, fz) * 180 / Math.PI) || 0, w, d,
    doubt: off > 0.4 || it.against !== 'fond' && it.bottom >= 0.99, // la lecture le mettait dans le mur, ou son pied est hors de la photo
  };
}

const inPolygon = (p, x, z) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
  return r;
};
export const footprint = i => Math.abs(i.rot % 180) === 90 ? [i.d, i.w] : [i.w, i.d];
function shared(a, b) { // part du plus petit des deux qui est recouverte par l'autre
  const [aw, ad] = footprint(a), [bw, bd] = footprint(b);
  const x = Math.min(a.x + aw / 2, b.x + bw / 2) - Math.max(a.x - aw / 2, b.x - bw / 2), z = Math.min(a.z + ad / 2, b.z + bd / 2) - Math.max(a.z - ad / 2, b.z - bd / 2);
  return x > 0 && z > 0 ? x * z / Math.min(aw * ad, bw * bd) : 0;
}
const FLAT = new Set(['rug', 'rugRound', 'rugRunner']), OVER = new Set(['tv', 'kitchenWall', 'mirror']), TUCKED = new Set(['chair', 'stool', 'officeChair', 'bench']);
const mayOverlap = (a, b) => [a, b].some(i => FLAT.has(i.type) || OVER.has(i.type) || TUCKED.has(i.type));

// Un meuble lu → un meuble de Kutcho. room : { id, letter, polygon, sizes: { n: { w, h, f35 } } }
export function placeOne(seen, room, photos, catalog) {
  const n = +seen.photo.slice(1), dims = catalog[seen.type].dims;
  const { doubt, ...p } = placeSeen(seen, room, n, solveCamera(wallView(room, n), { ...room.sizes[n], f35: seen.f35 ||= room.sizes[n].f35 }, photos.get(seen.photo)), dims); // la focale apprise reste avec le meuble
  return { type: seen.type, ...p, h: dims[2], color: seen.color, sure: seen.sure && !doubt && inPolygon(room.polygon, p.x, p.z), seen }; // pièce en L : il peut tomber dehors
}
// Focale absente des fichiers : les photos où l'on voit les deux coins du mur la donnent, pour toutes les autres du même format
function learnLens({ photos }, rooms) {
  const found = [];
  for (const r of rooms) for (const [n, size] of Object.entries(r.sizes)) {
    const p = photos.get(r.letter + n); if (size.f35 || !size.w || !p || p.floor == null || p.left == null || p.right == null || p.right - p.left <= 0.15) continue;
    found.push(solveCamera(wallView(r, +n), size, p).fw * size.w / Math.hypot(size.w, size.h) * 43.267);
  }
  const f35 = found.sort((a, b) => a - b)[found.length >> 1];
  if (!f35) return rooms;
  return rooms.map(r => ({ ...r, sizes: Object.fromEntries(Object.entries(r.sizes).map(([n, s]) => [n, s.f35 || !s.w ? s : { ...s, f35 }])) }));
}
// Bas du mur pas lu : le pied d'un meuble posé contre ce mur le remplace (il est plus près de nous de sa profondeur)
function fillFloors({ photos, items }, rooms, catalog) {
  for (const it of items) {
    const p = photos.get(it.photo) || { floor: null, left: null, right: null };
    if (p.floor != null || it.against !== 'fond' || it.bottom >= 0.99 || catalog[it.type].mount) continue;
    const room = rooms.find(r => r.letter === it.photo[0]), n = +it.photo.slice(1), cam = solveCamera(wallView(room, n), room.sizes[n], p);
    const deep = cam.dist - catalog[it.type].dims[1]; if (deep < 0.3) continue;
    const tilt = Math.atan(EYE / deep) - Math.atan((it.bottom - 0.5) / cam.fh);
    photos.set(it.photo, { ...p, floor: 0.5 + cam.fh * Math.tan(Math.atan(EYE / cam.dist) - tilt) });
  }
}
// Renvoie { byRoom: Map id → meubles, twins }
export function placeAll(reply, rooms, catalog) {
  const byRoom = new Map(rooms.map(r => [r.id, []])); let twins = 0;
  rooms = learnLens(reply, rooms); fillFloors(reply, rooms, catalog);
  for (const seen of reply.items) {
    const room = rooms.find(r => r.letter === seen.photo[0]), item = placeOne(seen, room, reply.photos, catalog), list = byRoom.get(room.id);
    if (list.some(o => o.type === item.type && shared(o, item) > 0.5)) { twins++; continue; } // le même, vu sur deux photos
    if (list.some(o => !mayOverlap(o, item) && shared(o, item) > 0.35)) item.sure = false;
    list.push(item);
  }
  return { byRoom, twins };
}

// --- Focale notée par le téléphone dans un fichier JPEG (EXIF, équivalent 35 mm), ou null ---
export function readFocal(buffer) {
  try {
    const v = new DataView(buffer);
    if (v.getUint16(0) !== 0xffd8) return null;
    for (let p = 2; p + 4 < v.byteLength;) {
      const mark = v.getUint16(p), len = v.getUint16(p + 2);
      if (mark === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
        const t = p + 10, le = v.getUint16(t) === 0x4949;
        const find = (dir, tag) => {
          for (let i = 0, n = v.getUint16(dir, le); i < n; i++) { const e = dir + 2 + i * 12; if (v.getUint16(e, le) === tag) return e + 8; }
          return 0;
        };
        const sub = find(t + v.getUint32(t + 4, le), 0x8769); if (!sub) return null;
        const at = find(t + v.getUint32(sub, le), 0xa405), f = at && v.getUint16(at, le);
        return f >= 10 && f <= 100 ? f : null;
      }
      if ((mark & 0xff00) !== 0xff00 || mark === 0xffda) return null;
      p += 2 + len;
    }
  } catch {}
  return null;
}
