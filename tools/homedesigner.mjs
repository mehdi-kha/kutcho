// Convertit l'appartement du projet homedesigner (scene.json, en cm) au format de Kutcho (en mètres).
//   node tools/homedesigner.mjs [scene.json ou adresse] > appartement.json
// Résultat : { plan, versions } ; plan = format décrit dans js/apartment.js, versions = format de js/main.js.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { register } from 'node:module';

const SOURCE = process.argv[2] || 'https://mehdi-kha.github.io/homedesigner/scene.json';
const scene = JSON.parse(/^https?:/.test(SOURCE) ? await (await fetch(SOURCE)).text() : await readFile(SOURCE, 'utf8'));

// catalog.js importe three par son nom court (importmap du site) : même correspondance ici
const vendor = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const { imports } = JSON.parse(vendor.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const root = new URL('..', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  const map = ${JSON.stringify(imports)}, root = ${JSON.stringify(root)};
  export async function resolve(s, c, next) {
    for (const [k, v] of Object.entries(map)) if (s === k || (k.endsWith('/') && s.startsWith(k))) return { url: new URL(v + s.slice(k.length), root).href, shortCircuit: true, format: 'module' };
    return next(s, c);
  }
  export async function load(u, c, next) { return next(u, u.startsWith(root) ? { ...c, format: 'module' } : c); }`));
globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
const { CATALOG } = await import('../js/catalog.js');

const m = v => Math.round(v * 10) / 1000; // cm → m, au millimètre
const apt = scene.apartment;

// --- Plan ---------------------------------------------------------------------
const FLOORS = {
  parquet: r => ({ mat: 'parquet', color: r.floor, gloss: 0.25 }),
  tiles: r => ({ mat: 'carrelage', color: r.floor, gloss: 0.35 }),
  slabs: r => ({ mat: 'carrelage', color: r.floor, gloss: 0.1 }),
};
// Le sol passe sous les portes : [après ce coin du contour, coins ajoutés]
const DOORSTEPS = {
  bureau: [[1, [[245, 354], [262, 354], [262, 439], [245, 439]]]],
  sejour: [[7, [[549, 257], [539, 257], [539, 172], [549, 172]]]],
  gang: [[2, [[365, 471], [365, 480], [285, 480], [285, 471]]]],
  vr: [[4, [[390, 972], [390, 984], [296, 984], [296, 972]]], [3, [[598, 744], [603, 744], [603, 824], [598, 824], [598, 863], [603, 863], [603, 943], [598, 943]]]],
};
// Sens d'ouverture des portes (absent de homedesigner) : side 1 = à droite du mur quand on va de from à to
const SWING = {
  'porte-bureau': ['end', 1], 'porte-chambre': ['end', 1], 'porte-bad': ['end', 1],
  'porte-ar': ['start', 1], 'porte-wc': ['end', 1], 'porte-entree': ['start', -1],
};
const area = p => Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0)) / 2;
const plan = {
  name: apt.title, wallHeight: m(apt.height), wallThickness: m(apt.wallThickness),
  rooms: apt.rooms.map(r => {
    const polygon = r.polygon.map(p => [...p]);
    for (const [i, pts] of DOORSTEPS[r.id] || []) polygon.splice(i + 1, 0, ...pts);
    return { id: r.id, name: r.label.replace(/\s*\(.*\)$/, ''), area: Math.round(area(r.polygon) / 100) / 100, floor: FLOORS[r.surface.type](r), polygon: polygon.map(p => p.map(m)) };
  }),
  walls: apt.walls.map(w => ({
    from: w.from.map(m), to: w.to.map(m), thickness: m(w.thickness ?? (w.exterior ? apt.exteriorThickness : apt.wallThickness)),
    ...(w.id === 'garde-corps' ? { railing: true, height: m(w.height) } : {}),
    openings: (w.openings || []).map(o => {
      const base = { type: o.kind, at: m(o.offset + o.width / 2), width: m(o.width), height: m(o.height) };
      return o.kind === 'door' ? { ...base, hinge: SWING[o.id][0], side: SWING[o.id][1] } : { ...base, sill: m(o.sill ?? 0) };
    }),
  })),
};

// --- Meubles --------------------------------------------------------------------
const c = (color, mat, gloss) => ({ color, ...(mat ? { mat } : {}), ...(gloss != null ? { gloss } : {}) });
const pot = o => ({ main: c(o.potColor ?? '#3d3d3d'), second: c(o.color ?? '#3f6b3a') });
const box = (mat, gloss) => o => ['genericBox', { main: c(o.color, mat, gloss) }];
const cyl = (mat, gloss) => o => ['genericCyl', { main: c(o.color, mat, gloss) }];
const poster = o => ['poster', { main: c(o.color), second: c(o.posterColor ?? '#dddddd') }, art(o)];
const WHITE = '#f4f3f0', TOP = c('#4a4d52', 'pierre', 0.3);
const plain = { noHandles: true };

// Un objet → [type du catalogue, couleurs, réglages] ; null = pas repris ; tableau de tableaux = plusieurs meubles.
// Par identifiant d'abord (cas particuliers), puis par type.
const BY_ID = {
  enceinte: cyl('plastique', 0.4), 'multi-effets': box('metal', 0.3), clavier: box('plastique', 0.3), gourde: cyl('metal', 0.5),
  bocal: cyl('verre', 1), 'casque-vr': box('plastique', 0.5), 'panier-echelle': box('tissu', 0), 'detecteur-fumee': cyl('plastique', 0.3),
  'tapis-bureau': box('tissu', 0), 'etagere-flottante': () => ['wallShelf', { main: c('#161616', 'metal') }], bougies: cyl('verre', 1),
  'table-appoint': o => ['sideTable', { main: c(o.color, 'metal'), second: c(o.color) }],
  bouilloire: o => ['kettle', { main: c(o.color) }], 'machine-cafe': o => ['coffeeMaker', { main: c(o.color) }],
  'panier-linge': o => ['laundryBasket', { main: c(o.color) }], 'poubelle-sdb': o => ['kitchenBin', { main: c(o.color) }],
  'panier-wc': o => ['basket', { main: c(o.color) }],
  'porte-manteau': o => ['genericBox', { main: c(o.color, 'metal') }],
  chariot: o => ['shoppingTrolley', { main: c(o.color) }], aspirateur: o => ['vacuum', { main: c(o.color) }],
  'chaises-pliantes': o => ['foldedChairs', { main: c(o.color) }], 'table-repasser': o => ['ironingBoard', { main: c(o.color) }],
  'miroir-ar': o => ['floorMirror', { main: c(o.color, 'metal') }, { d: 0.12, dz: 0.04 }],
  'bac-chaussures': box('plastique', 0.2), 'tableau-elec': box('laque', 0.3), 'tableau-media': box('laque', 0.3),
  'carrelage-wc': box('ceramique', 0.4), 'tapis-wc': box('bois', 0.2), 'abri-couvert': box('tissu', 0), 'garde-corps-verre': box('verre', 1),
  'trepied-projecteur': () => ['projectorTripod', {}, { w: 0.5, d: 0.5, h: 1.13 }],
  canape: o => ['sofa4', { main: c(o.color) }],
  'chevet-nord': () => ['nightstand', { main: c('#f3f2ef', 'laque') }, plain], 'chevet-sud': () => ['nightstand', { main: c('#f3f2ef', 'laque') }, plain],
  'meuble-tv': o => ['tvUnit', { main: c(o.color, 'laque'), second: c('#111111') }, plain],
  'etagere-bouilloire': () => ['cubeShelf', { main: c('#f3f2ef', 'laque'), second: c('#c8ae86', 'jute') }],
  'colonne-sdb': () => ['bathColumn', { main: c('#f3f2ef', 'laque'), second: c('#f3f2ef') }, plain],
  'meuble-chaussures': () => ['shoeCabinet', { main: c('#f3f2ef'), second: c('#2b2b2b', 'metal') }],
  'banc-chaussures': o => ['shoeBench', { main: c(o.color), second: c(o.color, 'cuir') }],
  'armoire-loggia': o => ['storageLow', { main: c(o.color, 'plastique'), second: c('#3a3b3d'), third: c(o.knobColor) }],
  'hauts-sud': o => [-1, 0, 1].map(i => ['kitchenWall', { main: c(o.color) }, { ...plain, w: 0.677, dx: i * 0.677 }]),
  'hauts-est-1': o => ['kitchenWall', { main: c(o.color) }, plain], 'hauts-est-2': o => ['kitchenWall', { main: c(o.color) }, plain],
  frigo: () => ['fridge', { main: c('#1d1e20', 'metal', 0.5), second: c('#3a3b3d') }],
  'colonne-four': o => ['kitchenOvenTower', { main: c(o.color) }],
  'lave-linge': () => ['washer', {}],
  'cuisine-est': () => [-1, 1].map(i => ['kitchenDrawers', { main: c(WHITE), second: TOP }, { ...plain, w: 0.75, dx: i * 0.375 }])
    .concat([['hobOnly', {}, { w: 0.58, d: 0.5, h: 0.01, dy: 0.9 }]]),
  // dos au mur sud : dx positif = vers l'ouest
  'cuisine-sud': () => [['dishwasher', 0.6, 0.715], ['kitchenSink', 0.78, 0.025], ['kitchenBase', 0.65, -0.69]]
    .map(([t, w, dx]) => [t, { main: c(WHITE), second: TOP }, { ...plain, w, dx }]),
  'table-loggia': o => ['gardenTable', { main: c(o.color), second: c(o.color, 'bois') }],
  'bureau-salon': o => ['deskSmall', { main: c(o.color), second: c(o.color) }],
  'table-manger': o => ['diningTable', { main: c(o.clothColor, 'tissu', 0), second: c(o.color) }],
  'banc-plantes': o => ['bench', { main: c(o.color), second: c(o.color) }],
  // sur l'étagère de la loggia, l'armoire plastique est au même endroit : l'étagère va juste à côté
  'etagere-loggia': o => ['metalShelf', { main: c(o.color), second: c(o.color, 'metal') }, { x: 6.55, z: -2.95, rot: 13 }],
  lampadaire: o => ['floorLamp', { main: c(o.color), second: c(o.baseColor) }],
  'chaise-bureau-salon': o => ['foldingChair', { main: c(o.color), second: c(o.color) }],
  'chaise-loggia-1': o => ['foldingChair', { main: c(o.color, 'bois'), second: c(o.color, 'bois') }],
  'sac-1': o => ['shoppingBag', { main: c('#f2f2f2', 'plastique') }], 'sac-2': o => ['shoppingBag', { main: c('#f2f2f2', 'plastique') }],
  tapis: o => ['rugChecker', { main: c(o.color), second: c(o.patternColor) }],
  'tapis-salon': o => ['rugArches', { main: c(o.color), second: c(o.patternColor) }],
  'lampe-chevet-nord': o => ['mushroomLamp', { main: c(o.color) }], 'lampe-chevet-sud': o => ['mushroomLamp', { main: c(o.color) }],
  suspension: o => ['domePendant', { main: c(o.color) }],
  'housse-guitare': o => ['gigBag', { main: c(o.color), second: c(o.accentColor) }],
  monstera: o => ['monstera', pot(o)], 'monstera-salon': o => ['monstera', pot(o)], 'monstera-sol': o => ['monstera', pot(o)], alocasia: o => ['monstera', pot(o)],
};
const BY_TYPE = {
  kallax: o => ['cubeShelfBooks', { main: c(o.color), second: c(o.binColor) }],
  trailingPlant: o => ['trailingPlant', { main: c(o.potColor) }],
  sculpture: o => ['wireSculpture', { main: c(o.color, o.style === 'wire' ? 'plastique' : 'metal') }],
  plant: o => [o.dims.h < 60 ? 'plantSmall' : 'plant', pot(o)],
  synth: () => ['midiKeyboardUp', {}, { w: 0.22, d: 0.07, h: 0.82 }],
  bag: o => ['shoppingBag', { main: c(o.color) }],
  amp: o => ['guitarAmp', { main: c(o.color), second: c(o.grilleColor) }],
  guitar: o => o.stand ? ['guitarStand', { main: c(o.color) }, { d: 0.36, h: 1.05 }] : ['guitarWall', { main: c(o.color) }, { d: 0.08 }],
  ladderShelf: o => ['ladderShelfMetal', { main: c(o.color), second: c(o.frameColor) }],
  frame: poster,
  laserPrinter: o => ['laserPrinter', { main: c(o.color) }],
  books: () => ['books', {}],
  desk: o => ['deskStanding', { main: c(o.color, 'laque', 0.2), second: c(o.legColor) }],
  monitorArm: o => ['monitorArm', { main: c(o.color) }],
  monitor: () => ['monitorOnArm', {}, { d: 0.06 }],
  laptop: box('metal', 0.5),
  printer3d: () => ['printer3d', {}],
  deskLamp: o => ['deskLamp', { main: c(o.color) }, { w: 0.2, d: 0.32 }],
  chair: o => ['gamingChair', { main: c(o.color, 'tissu'), second: c('#2b2b2c') }],
  pendant: () => ['bareBulb', {}],
  bed: o => ['bedQueen', { main: c(o.frameColor, 'laque'), second: c(o.duvetColor) }],
  wardrobe: () => ['wardrobeMirror', { main: c('#f3f2ef', 'laque') }, plain],
  tv: () => ['tv', {}],
  dryingRack: o => ['dryingRack', { second: c(o.clothColor) }],
  diningChair: () => ['chair', { main: c('#5b5f63', 'tissu', 0), second: c('#b48b5e') }],
  hood: () => ['hoodSlanted', {}],
  tree: () => ['christmasTree', {}],
  bathtub: () => ['bathtub', {}],
  curtain: o => o.room === 'bad' ? ['showerCurtain', { main: c(o.color) }, { d: 0.08 }] : ['curtainClosed', { main: c(o.color) }, { d: 0.1 }],
  washbasin: () => ['sinkUnit', { main: c('#f3f2ef', 'laque') }],
  mirror: () => ['ovalMirror', {}, { d: 0.03 }],
  towelRadiator: () => ['towelRadiator', { main: c('#f5f5f5') }],
  rug: o => ['rug', { main: c(o.color) }],
  vase: o => ['driedFlowers', { main: c(o.potColor) }, { w: 0.25, d: 0.25 }],
  shelf: o => ['metalShelf', { main: c(o.color), second: c(o.color, 'metal') }],
  toilet: () => ['toiletWall', { second: c('#9aa19d', 'ceramique') }, { w: 0.5, d: 0.62, h: 1.1 }],
  deckTiles: o => ['deckTiles', { main: c(o.color) }],
  pegboard: () => ['pegboard', {}, { d: 0.12, dz: 0.05 }],
  wallShelves: () => ['figurineShelves', {}],
  lamp: o => o.shape === 'globe' ? ['globeLamp', { main: c(o.color) }] : ['mushroomLamp', { main: c(o.color) }],
  projector: () => null, projection: () => null, // compris dans le trépied ; l'image projetée n'est pas un meuble
};

// Affiches : redessinées en SVG, enregistrées comme la photo du cadre
function art(o) {
  const { w, h } = o.dims, bg = o.posterColor ?? '#ece4d4', a = o.artColor ?? '#c4561c', b = o.accentColor ?? '#f2a019';
  const draw = {
    sunset: () => `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#3b1d4a"/><stop offset=".5" stop-color="#d9572b"/><stop offset=".7" stop-color="#f6b04a"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w / 2}" cy="${h * 0.62}" r="${h * 0.13}" fill="#ffe2a0"/><rect y="${h * 0.68}" width="${w}" height="${h * 0.32}" fill="#2a1420"/>`,
    lines: () => [0.42, 0.33, 0.24, 0.15].map(r => `<path d="M${w / 2 - w * r} ${h * 0.75}a${w * r} ${w * r} 0 0 1 ${2 * w * r} 0" fill="none" stroke="${a}" stroke-width="${w * 0.045}"/>`).join(''),
    sun: () => `<circle cx="${w / 2}" cy="${h * 0.42}" r="${w * 0.28}" fill="${a}"/>${[0.62, 0.7, 0.78].map(y => `<rect x="${w * 0.15}" y="${h * y}" width="${w * 0.7}" height="${h * 0.03}" fill="${b}"/>`).join('')}`,
    blobs: () => `<ellipse cx="${w * 0.38}" cy="${h * 0.36}" rx="${w * 0.22}" ry="${h * 0.17}" fill="${a}" transform="rotate(-25 ${w * 0.38} ${h * 0.36})"/><ellipse cx="${w * 0.62}" cy="${h * 0.66}" rx="${w * 0.25}" ry="${h * 0.16}" fill="${a}" transform="rotate(20 ${w * 0.62} ${h * 0.66})"/>`,
    text: () => o.artText.split(' ').map((t, i) => `<text x="${w / 2}" y="${h * (0.38 + i * 0.16)}" font-family="Helvetica,Arial,sans-serif" font-weight="700" font-size="${w * 0.19}" text-anchor="middle" fill="${a}">${t}</text>`).join(''),
  }[o.art];
  if (!draw) return {};
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 12}" height="${h * 12}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${draw()}</svg>`;
  return { photo: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') };
}

const OFFICE_Z = 456; // les objets du bureau (sans « room ») sont mesurés depuis le mur du fond
const top = o => o.type === 'ladderShelf' ? o.dims.h - 14 + 4 + 2.2 : o.dims.h; // hauteur où se posent les objets
const turn = (x, z, deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]; };
const shortId = s => createHash('sha256').update(s).digest('hex').slice(0, 10);

function place(o, all) {
  const p = o.position ?? {};
  if (!o.parent) return { x: p.x, y: p.y, z: o.room ? p.z : OFFICE_Z - p.z, rot: o.rotation ?? 0 };
  const parent = all.find(q => q.id === o.parent), at = place(parent, all), [dx, dz] = turn(p.x, p.z, at.rot);
  return { x: at.x + dx, y: at.y + top(parent) + p.y, z: at.z + dz, rot: at.rot + (o.rotation ?? 0) };
}
function convert(o, all, version) {
  const f = BY_ID[o.id] || BY_TYPE[o.type];
  if (!f) throw new Error(`pas d'équivalent pour ${o.id} (${o.type})`);
  const out = f(o); if (!out) return [];
  const at = place(o, all);
  return (Array.isArray(out[0]) ? out : [out]).map(([type, colors, extra = {}], i) => {
    const def = CATALOG[type]; if (!def) throw new Error(`type absent du catalogue : ${type}`);
    const { dx = 0, dy = 0, dz = 0, ...set } = JSON.parse(JSON.stringify(extra)), rot = set.rot ?? at.rot, [ox, oz] = turn(dx, dz, rot);
    const parts = {};
    for (const [k, q] of Object.entries(def.parts)) parts[k] = { mat: q.mat, color: q.color, gloss: q.gloss ?? 0.3, ...colors[k] };
    const mm = v => Math.round(v * 1000) / 1000;
    return {
      id: shortId(`${version}/${o.id}/${i}`), type, x: mm(at.x / 100 + ox), z: mm(at.z / 100 + oz), y: mm(at.y / 100 + dy),
      rot: ((rot + 540) % 360) - 180, w: m(o.dims.w), d: m(o.dims.d || 2), h: m(o.dims.h), parts, ...set,
    };
  });
}

// Une version de homedesigner ne redonne que les pièces modifiées : les autres viennent de la première.
// Un objet posé sur un meuble est dans la pièce de ce meuble.
const roomOf = (o, all) => o.parent ? roomOf(all.find(q => q.id === o.parent), all) : o.room ?? 'bureau';
const NAMES = { actuel: 'État actuel', direction: 'Direction « Le bureau »' };
const now = Date.now();
const versions = scene.versions.map((v, i) => {
  const own = new Set(v.objects.map(o => roomOf(o, v.objects)));
  const all = i ? [...v.objects, ...scene.versions[0].objects.filter((o, _, base) => !own.has(roomOf(o, base)))] : v.objects;
  return {
    id: shortId(`homedesigner/${v.id}`), name: NAMES[v.id] ?? v.label, created: now + i, updated: now + i,
    items: all.flatMap(o => convert(o, all, v.id)), walls: {}, doors: {},
    floors: Object.fromEntries(plan.rooms.map(r => [r.id, { gloss: 0.3, ...r.floor }])),
  };
});
plan.furniture = versions[0].items.map(({ id, ...f }) => f); // « Repartir de l'appart actuel »

process.stdout.write(JSON.stringify({ plan, versions }));
