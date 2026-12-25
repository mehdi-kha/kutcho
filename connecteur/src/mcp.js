// =============================================================================
//  CE QUE CLAUDE PEUT FAIRE DANS KUTCHO (protocole MCP, sans session)
// -----------------------------------------------------------------------------
//  Pour Claude : commencer, dessiner un étage, meubler une pièce, regarder comme sur une photo.
//  Pour la personne, avec une carte à l'écran : où prendre les photos, vérifier ensemble, ouvrir le résultat.
//  Chaque dessin revient à Claude en image et en texte, avec ce qui cloche : c'est ce qui lui permet de se corriger.
//  Les textes d'aide sont en anglais (ils sont pour Claude), qui répond dans la langue de la personne.
// =============================================================================
import { build, toPlan, emptyHome, keyOf, roomText, problemsText, Mistake, LIMITS } from './home.js';
import { housePicture, roomPicture, lookPicture, topPicture, photoSpots, spotIn, base64 } from './picture.js';
import { SIZES } from './sizes.js';
import { VIEW, VIEW_URI, VIEW_MIME } from './view.js';
import { KINDS } from '../../js/plan-draw.js';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SEEN = 'as seen from inside the room, standing in front of that wall and looking at it';

const GUIDE = `YOU ARE THE GUIDE
The person is probably on a phone, standing in their home, and knows nothing about plans. You lead, they follow.
- ONE thing to do per message, two or three short sentences, in their language. Every message ends with exactly what to do now ("Prends une photo du plan et envoie-la ici.").
- Open each message with where they are: "Étape 1 sur 3 · Les murs", "Étape 2 sur 3 · Les meubles · Salon (1 pièce sur 4)", "Étape 3 sur 3 · Ouvrir dans Kutcho".
- Never leave them wondering what is next, and never list all the coming steps. Never show ids, coordinates, JSON or tool names.
- If they are stuck, tired or can't do something, offer the easier way yourself (estimate, two photos instead of four, skip the room).
- Praise is not needed. Say what you understood, then the next thing.

STEP 1. THE WALLS
Skip it if the walls are already drawn. A plan is NOT needed, many people have none: never make it sound required. First question: "Tu as un plan de ton logement sous la main ? Sinon on le dessine ensemble, pièce par pièce."
 - They have a plan: ask for it flat, seen from above, whole and sharp. Read every printed size and area. Pass the printed area of each room, Kutcho checks it. If one size can't be read, ask for that one only.
 - No plan: build it room by room, one question per message. Ask which room is behind the front door, then for that room: its length and width (tell them how: from wall to wall at floor level, along the wall with the door first; an iPhone has the app "Mesures"; without any tool, they count big steps, or you estimate from a door, 83 cm wide, or a double bed, 160 × 200). Then: "Quelles portes y a-t-il dans cette pièce, et où mènent-elles ?" and go to the next room through a door. Draw after each room or two so that mistakes show early. Doors and windows: ask on which wall and how far from the nearest corner. Say which sizes are guesses.
 - Look yourself at the picture draw_floor returns and fix what is wrong. Then call check_with_person (without room): they see the plan with buttons to answer. Wait for the answer, fix, check again.

STEP 2. THE FURNITURE, one room at a time, starting with the main room
 a. Call photo_guide for the room: the person sees where to stand, with numbered spots. Photo 1 is then taken from spot 1, and so on. Wait for the photos. If they ask to be guided photo by photo, or got it wrong once, call photo_guide with spot 1, look at the photo they send, say in a few words if it is good or what to change ("Recule un peu, je ne vois pas la fenêtre"), then spot 2, and so on.
 b. Check that each photo shows what photo_guide says it should, and that together they show every wall down to the floor. If one is missing, blurred, dark or hides a wall, ask for that one only, with photo_guide and its spot. If they sent other photos than asked, use them: find the walls from the doors, windows and corners.
 c. Never invent pieces. For each wall, list the pieces from left to right ${SEEN}. That is the order you see in a photo. The same piece in two photos is one piece.
 d. Give each piece as a distance along its wall from the nearest fixed mark: a corner, or the edge of a door or window whose position you know. Judge sizes from known pieces in the same photo.
 e. Call place_furniture, then COMPARE with every photo: look_from with from "photo 1", then "photo 2"... The picture and the photo must show the same pieces, on the right wall, in the same order from left to right, at the same distance from doors, windows and corners, turned the right way. Fix and look again until it matches. Usually two or three rounds. Do this yourself, without telling or asking the person.
 f. Fix everything under "TO FIX". Then call check_with_person with the room. When they say it is right, go to the next room with photo_guide.
 They may skip a room or stop at any time: go to step 3.

STEP 3. OPEN IT
Call show_home and give the link. It opens in Kutcho as a NEW project and never changes an existing one. Each opening makes another project, so give the link when they are done, or if they ask to see it now.
When they want changes later in this conversation, use the same home id, then show_home again.`;

const cmType = d => ({ type: 'number', description: d }), str = (d, more = {}) => ({ type: 'string', description: d, ...more });
const DIR4 = ['top', 'right', 'bottom', 'left'];
const HOME = str('The home id returned by start_home.');

const ROOM = {
  type: 'object', required: ['name', 'kind'], additionalProperties: false,
  properties: {
    name: str('Short unique name, in the person\'s language ("Chambre 1").'),
    kind: str('Kind of room.', { enum: KINDS.map(k => k[0]) }),
    width: cmType('Inside size from left to right on the plan, wall to wall, cm.'),
    depth: cmType('Inside size from top to bottom on the plan, wall to wall, cm.'),
    corners: { type: 'array', items: { type: 'array', items: { type: 'number' } }, description: 'Only for a room that is not a rectangle, instead of width and depth: its inside corners [x, y] in cm, in order around the room, x to the right, y down, from its own top left. Slanted walls are fine.' },
    place: {
      type: 'object', required: ['of', 'side'], additionalProperties: false,
      description: 'Where the room is. Needed for every room but the first, unless x and y are given. Wall thickness is added for you.',
      properties: {
        of: str('Name of a room listed before this one (or on another floor with above_or_below).'),
        side: str('The side of that room, on the plan, where this room is. above_or_below: on another floor, over the same spot.', { enum: [...DIR4, 'above_or_below'] }),
        align: str('start: both line up at their top (rooms side by side) or left edge (rooms one above the other). end: bottom or right edge. Default start.', { enum: ['start', 'center', 'end'] }),
        shift: cmType('Then slide by this many cm, down or to the right (negative: up or left).'),
      },
    },
    x: cmType('Instead of place: x of the inside top left corner, cm, same origin for all rooms.'), y: cmType('Instead of place: y of the inside top left corner, cm, downwards.'),
    area: cmType('Area in m² printed on the plan, if any. Used to check the size.'),
  },
};
const OPENING = {
  type: 'object', required: ['type', 'room'], additionalProperties: false,
  properties: {
    type: str('no_wall: the two rooms are open to each other, without any wall between them (open kitchen). french_window: glass down to the floor.', { enum: ['door', 'window', 'french_window', 'passage', 'no_wall'] }),
    room: str('The room it is seen from.'),
    to: str('The room on the other side. Then the wall is found for you. For a door to the outside, leave it out and give wall.'),
    wall: str('Which wall of the room, on the plan: top, right, bottom, left, or its number in a room with more than four walls. Needed without "to".'),
    from_left: cmType(`Distance in cm from the LEFT end of the wall to the opening, ${SEEN}. Leave out both distances to centre it.`),
    from_right: cmType('Same from the right end of the wall. Give one of the two.'),
    width: cmType('cm. Default: door 83, window 120, french window 140, passage 90.'), height: cmType('cm.'), sill: cmType('Height of the bottom of a window above the floor, cm. Default 90.'),
    hinge: str(`Side of the hinges of a door, ${SEEN}.`, { enum: ['left', 'right'] }),
    opens_into: str('Name of the room the door swings into.'),
  },
};
const PIECE = {
  type: 'object', required: ['type'], additionalProperties: false,
  description: 'One piece of furniture. Say where it is in exactly one way: wall, next_to, at or on.',
  properties: {
    id: str('Short unique name in this room, in the person\'s language ("commode"). Other pieces refer to it.'),
    type: str('A type from the list given by start_home.'),
    wall: str('BEST WAY. The wall its back is against: top, right, bottom, left (on the plan), or the wall number.'),
    from_left: cmType(`Distance in cm from the LEFT end of the wall to the nearest edge of the piece, ${SEEN}. Leave out both to centre it.`),
    from_right: cmType('Same from the right end of the wall. With both, the piece fills what is between.'),
    gap: cmType('Space between the wall and the piece, cm. Default 0.'),
    next_to: {
      type: 'object', required: ['piece', 'side'], additionalProperties: false, description: 'Beside, in front of or behind a piece listed before: bedside tables, coffee table, chairs around a table.',
      properties: {
        piece: str('id of that piece.'), side: str('As seen by someone standing in front of that piece and looking at it.', { enum: ['front', 'back', 'left', 'right'] }),
        gap: cmType('Space between the two, cm. Negative tucks a chair under a table.'), shift: cmType('Slide, cm: to the right (front, back), or towards the front (left, right).'),
      },
    },
    at: { type: 'object', required: ['x', 'y'], additionalProperties: false, properties: { x: cmType('cm'), y: cmType('cm') }, description: 'For a piece in the middle of the room: its CENTRE, in cm from the room\'s inside top left corner on the plan.' },
    on: { type: 'object', required: ['piece'], additionalProperties: false, properties: { piece: str('id'), shift: cmType('Slide to the right, cm.') }, description: 'Standing on another piece: TV on its unit, lamp on a bedside table.' },
    facing: str('Where its front looks, on the plan. Default: away from its wall, or towards the piece it is next to. The front of a bed is its foot.', { enum: DIR4 }),
    width: cmType('cm, side to side when you look at its front. Default: usual size of the type.'), depth: cmType('cm, front to back.'), height: cmType('cm.'),
    raise: cmType('Height of its bottom above the floor, cm, for things on a wall.'), color: str('Main colour, like "#8a9a7b".'),
  },
};

const CARD = { ui: { resourceUri: VIEW_URI }, 'ui/resourceUri': VIEW_URI }; // affiché à la personne (view.js)
const TOOLS = [
  {
    name: 'start_home', title: 'Commencer une maison', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    description: 'ALWAYS call this first when someone wants to draw or furnish their home, flat or house in Kutcho, from a floor plan, photos or a description. Returns a home id, how to work and the list of furniture types. With a home id sent by Kutcho, opens that home: its walls are already drawn and only the furniture is missing.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { name: str('Name for the home, in the person\'s language ("Maison des parents").'), home: str('A home id the person already has, to continue it.') } },
  },
  {
    name: 'draw_floor', title: 'Dessiner un étage', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Draws all the rooms, doors and windows of ONE floor, replacing what was drawn on that floor. Always send the whole floor. Returns a picture of the plan, what is on each wall, and what to fix. All lengths in centimetres. On the plan, "top" is the top of the floor plan (or any direction you choose, kept for the whole home).',
    inputSchema: {
      type: 'object', required: ['home', 'rooms'], additionalProperties: false,
      properties: { home: HOME, floor: { type: 'integer', description: '0 = ground floor or a flat, 1 = first floor, -1 = basement. Default 0.' }, ceiling_height: cmType('cm, default 250.'), rooms: { type: 'array', items: ROOM }, openings: { type: 'array', items: OPENING, description: 'Doors, windows, passages and removed walls. Each door once.' } },
    },
  },
  {
    name: 'place_furniture', title: 'Meubler une pièce', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Places all the furniture of ONE room, replacing what this tool placed there before. Always send the full list for the room. Returns a picture (the room from above, then each wall seen from inside), the order of the pieces on each wall, and what to fix. Then use look_from to compare with the photos.',
    inputSchema: { type: 'object', required: ['home', 'room', 'pieces'], additionalProperties: false, properties: { home: HOME, room: str('Name of the room.'), pieces: { type: 'array', items: PIECE, description: 'A piece used by next_to or on must come before.' } } },
  },
  {
    name: 'look_from', title: 'Regarder la pièce', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows a room as simple boxes seen from a place in it, at eye height, like a phone photo. Use it after place_furniture with the place where each photo was taken, and compare the two: same pieces, same order from left to right, same distances.',
    inputSchema: {
      type: 'object', required: ['home', 'room', 'from'], additionalProperties: false,
      properties: {
        home: HOME, room: str('Name of the room.'),
        from: str('Where the photo was taken: "photo 1" for the first spot of photo_guide, a corner ("top left"), a wall ("bottom": back against it), the name of the room whose door it was taken from, "center", or "x,y" in cm from the top left corner of the room.'),
        towards: str('What the middle of the photo shows: a wall, a corner, a piece id, "center" or "x,y". Default: the middle of the room, as photo_guide asks.'),
      },
    },
  },
  {
    name: 'photo_guide', title: 'Où prendre les photos', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the person a drawing of ONE room with numbered spots from which to photograph it, and how to do it. Call it before asking for the photos of a room. Then photo 1 is the one taken from spot 1: use "photo 1" in look_from.',
    inputSchema: { type: 'object', required: ['home', 'room'], additionalProperties: false, properties: { home: HOME, room: str('Name of the room.'), spot: { type: 'integer', description: 'One spot only, to guide the person photo by photo or to ask for one photo again. Leave out to show all the spots.' } } },
    _meta: CARD,
  },
  {
    name: 'check_with_person', title: 'Vérifier ensemble', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the person what is drawn so far, with buttons to say it is right or what is wrong. Without room: the walls of the whole home. With room: the furniture of that room. Call it once you have checked and fixed everything you can yourself.',
    inputSchema: { type: 'object', required: ['home'], additionalProperties: false, properties: { home: HOME, room: str('Name of the room whose furniture to check. Leave out for the walls.') } },
    _meta: CARD,
  },
  {
    name: 'show_home', title: 'Montrer la maison', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the finished home to the person, with the button that opens it in Kutcho. Call it when the plan is ready, and after later changes.',
    inputSchema: { type: 'object', required: ['home'], additionalProperties: false, properties: { home: HOME } },
    _meta: CARD,
  },
];

const CATS = { salon: 'Living', repas: 'Dining', chambre: 'Bedroom', bureau: 'Office', cuisine: 'Kitchen', sdb: 'Bathroom', rangement: 'Storage', deco: 'Decoration and lamps', plantes: 'Plants', rideaux: 'Curtains', exterieur: 'Outdoor', escaliers: 'Stairs' };
const typeList = () => Object.entries(CATS).map(([cat, title]) => `${title}: ${Object.entries(SIZES).filter(([, s]) => s[1] === cat).map(([k, s]) => `${k} (${s[0]}, ${Math.round(s[2] * 100)}×${Math.round(s[3] * 100)})`).join(', ')}`).join('\n');

const say = text => ({ type: 'text', text });
const picture = async p => ({ type: 'image', data: base64(await p), mimeType: 'image/png' });
const list = (v, max, what) => { if (!Array.isArray(v) || v.some(x => !x || typeof x !== 'object')) throw new Mistake(`${what} must be a list of objects.`); if (v.length > max) throw new Mistake(`Too many ${what}: ${max} at most.`); return v; };

async function open(homes, id) {
  const state = await homes.read(String(id ?? '').trim());
  if (!state) throw new Mistake('This home id is unknown, or the home was erased after 30 days without changes. Check it, or call start_home.');
  return state;
}
const roomIn = (built, name) => {
  const R = built.rooms.get(keyOf(name));
  if (!R) throw new Mistake(`There is no room "${name}". Rooms: ${[...built.rooms.values()].map(r => r.room.name).join(', ') || 'none yet, call draw_floor first'}.`);
  return R;
};
const inFrench = o => o.type === 'window' ? (o.sill > 0.05 ? 'une fenêtre' : 'une porte-fenêtre') : o.type === 'door' ? (o.to ? `la porte « ${o.to} »` : 'la porte d\'entrée') : `le passage « ${o.to || 'dehors'} »`;
// Où en est la maison : sert à annoncer la suite, et à la carte affichée à la personne
const FIRST = ['sejour', 'cuisine', 'chambre'], isRoom = r => !['balcon', 'couloir', 'entree'].includes(r.room.kind);
const progress = built => [...built.rooms.values()].filter(isRoom).sort((a, b) => a.floor.n - b.floor.n || (FIRST.indexOf(a.room.kind) + 1 || 9) - (FIRST.indexOf(b.room.kind) + 1 || 9)).map(r => ({ name: r.room.name, pieces: r.items.length }));
function nextText(built, after = '') {
  const all = progress(built), left = all.filter(r => !r.pieces && keyOf(r.name) !== keyOf(after)).map(r => r.name);
  return `${all.length - left.length} of ${all.length} rooms furnished. ${left.length ? `Still empty, in this order: ${left.join(', ')}. Next: photo_guide for "${left[0]}", unless the person wants to stop.` : 'Next: show_home.'}`;
}
const about = (built, room) => built.problems.filter(p => !room || p.room === room.room.name);

const RUN = {
  async start_home(a, homes) {
    const types = `FURNITURE TYPES: type (name, width×depth in cm). Take the closest one, then set its real size.\n${typeList()}`;
    if (a.home) {
      const state = await open(homes, a.home), built = build(state), rooms = [...built.rooms.values()];
      return { content: [say(`Home "${state.name}", home id: ${a.home}\n\nIts walls are already drawn. Start at step 2. ${nextText(built)}\n\n${rooms.map(r => `${r.floor.n ? `[floor ${r.floor.n}] ` : ''}${roomText(r)}`).join('\n')}\n\n${GUIDE}\n\n${types}`), await picture(housePicture(built))] };
    }
    const state = emptyHome(a.name), id = await homes.create(state);
    return { content: [say(`New home "${state.name}", home id: ${id}\nUse this id in every call. Now: if the person has already sent a plan, read it. Otherwise ask the first question of step 1.\n\n${GUIDE}\n\n${types}`)] };
  },
  async draw_floor(a, homes) {
    const state = await open(homes, a.home), n = a.floor ?? 0;
    if (!Number.isInteger(n) || Math.abs(n) > LIMITS.floors) throw new Mistake('floor must be a whole number: 0, 1, 2, -1...');
    const rooms = list(a.rooms, LIMITS.rooms, 'rooms'), openings = list(a.openings ?? [], LIMITS.openings, 'openings');
    if (!rooms.length) throw new Mistake('Give at least one room.');
    if (state.floors[n]?.draw) throw new Mistake('This floor was drawn by the person in Kutcho. Its walls stay as they are: only place the furniture. To change walls, they use "Modifier le plan" in Kutcho.');
    const taken = new Set(Object.entries(state.floors).filter(([k]) => Number(k) !== n).flatMap(([, f]) => (f.rooms || f.draw.rooms).map(r => keyOf(r.name))));
    for (const r of rooms) { const k = keyOf(r.name); if (!k) throw new Mistake('Every room needs a name.'); if (taken.has(k)) throw new Mistake(`Two rooms are called "${r.name}". Give each its own name, on all floors.`); taken.add(k); }
    if (typeof a.ceiling_height === 'number') state.height = Math.min(600, Math.max(180, a.ceiling_height));
    state.floors[n] = { rooms, openings };
    const built = build(state); await homes.write(a.home, state);
    const floor = built.floors.find(f => f.n === n);
    return { content: [say(`${problemsText(about(built))}\n\nEach wall from left to right, ${SEEN}, in cm:\n${floor.rooms.map(roomText).join('\n')}\n\nNow compare with what the person gave you, fix, then check_with_person.`), await picture(housePicture({ floors: [floor] }))] };
  },
  async place_furniture(a, homes) {
    const state = await open(homes, a.home), pieces = list(a.pieces, LIMITS.pieces, 'pieces');
    const R0 = roomIn(build({ ...state, furniture: {} }), a.room), k = keyOf(R0.room.name);
    state.furniture[k] = pieces;
    const built = build(state), R = built.rooms.get(k); await homes.write(a.home, state);
    return { content: [say(`${R.items.length} of ${pieces.length} pieces placed in "${R.room.name}".\n${problemsText(about(built, R))}\n\nEach wall from left to right, ${SEEN}, in cm. Check this order against the photos:\n${roomText(R)}\n\nNow compare with the photos: look_from with from ${photoSpots(R).spots.map(p => `"photo ${p.n}"`).join(', ')} if they followed photo_guide. Once it matches, check_with_person with this room.`), await picture(roomPicture(R))] };
  },
  async look_from(a, homes) {
    const R = roomIn(build(await open(homes, a.home)), a.room);
    const spot = (v, what) => {
      const m = String(v ?? '').match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/), p = spotIn(R, m ? { x: +m[1], y: +m[2] } : v);
      if (!p) throw new Mistake(`${what}: "${v}" is not a place in "${R.room.name}". Use a corner ("top left"), a wall (${R.walls.map(w => w.name).join(', ')}), a neighbouring room with a door, a piece id, or "x,y" in cm.`);
      return p;
    };
    const eye = spot(a.from, 'from'), aimed = !a.towards && photoSpots(R).spots[(keyOf(a.from).match(/^photo (\d)$/) || [])[1] - 1], to = aimed ? aimed.to : spot(a.towards || 'center', 'towards');
    if (Math.hypot(eye[0] - to[0], eye[1] - to[1]) < 0.2) throw new Mistake('from and towards are the same place.');
    const { png, near } = lookPicture(R, eye, to);
    return { content: [say(`"${R.room.name}" seen from ${a.from}, looking towards ${a.towards || 'the middle'}. Blue: windows, brown: doors.${near.length ? ` Not drawn, too close to that place: ${near.join(', ')}.` : ''}`), await picture(png)] };
  },
  async photo_guide(a, homes) {
    const state = await open(homes, a.home), built = build(state), R = roomIn(built, a.room), guide = photoSpots(R), n = guide.spots.length, spot = guide.spots[a.spot - 1];
    if (a.spot !== undefined && !spot) throw new Mistake(`"${R.room.name}" has spots 1 to ${n}.`);
    if (spot) guide.only = spot.n;
    const seen = guide.spots.map(s => `Photo ${s.n} should show, from left to right: ${s.sees.map(o => o.says).join(', ') || 'no door or window'}.`).join('\n');
    return {
      content: [say(`The person now sees "${R.room.name}" with ${n} numbered spots (corners, clockwise, spot 1 being on the left when entering${guide.entry ? ` by the ${guide.entry.says}` : ''})${spot ? `, only spot ${spot.n} being highlighted` : ''}.\n${spot ? `Ask for photo ${spot.n} in one sentence, then wait for it. ${spot.n < n ? `After it, call photo_guide with spot ${spot.n + 1}, unless you already have that photo.` : 'It is the last one.'}` : `Tell them in two sentences: stand in each corner in turn, phone at eye level and held level, aim at the middle of the room, and send the ${n} photos together in that order. Then wait for the photos.`}\n${seen}\nIn look_from, "photo 1" to "photo ${n}" are these spots.`), await picture(topPicture(R, guide))],
      structuredContent: { kind: 'photos', name: state.name, room: R.room.name, photos: n, spot: spot?.n || 0, entry: !!guide.entry, sees: guide.spots.map(s => s.sees.map(inFrench)), rooms: progress(built) },
    };
  },
  async check_with_person(a, homes) {
    const state = await open(homes, a.home), built = build(state), R = a.room ? roomIn(built, a.room) : null, bad = about(built, R).filter(p => p.bad);
    if (!built.rooms.size) throw new Mistake('Nothing is drawn yet: call draw_floor first.');
    if (R && !R.items.length) throw new Mistake(`"${R.room.name}" has no furniture yet: call place_furniture first.`);
    return {
      content: [say(`The person now sees ${R ? `the furniture of "${R.room.name}"` : 'the plan'} and can answer with a button. ${R ? 'Ask if every piece is in its place, and if one is missing.' : 'Ask if the rooms, doors and windows are where they should be.'} One sentence, then wait for the answer.${bad.length ? `\n\nYou could have fixed this first:\n${problemsText(bad)}` : ''}\nWhen they say it is right: ${nextText(built)}`), await picture(R ? topPicture(R) : housePicture(built))],
      structuredContent: { kind: 'check', name: state.name, room: R?.room.name || '', pieces: R?.items.length || 0, rooms: progress(built) },
    };
  },
  async show_home(a, homes) {
    const state = await open(homes, a.home), built = build(state); toPlan(state, built);
    const link = `${homes.app}#maison=${a.home}`, bad = built.problems.filter(p => p.bad), n = [...built.rooms.values()].reduce((s, r) => s + r.items.length, 0);
    return {
      content: [say(`Give the person this link: [Ouvrir dans Kutcho](${link})\nIt opens as a new project, their other projects do not change.${bad.length ? `\n\nStill to fix before saying it is finished:\n${problemsText(bad)}` : ''}`), await picture(housePicture(built))],
      structuredContent: { kind: 'done', name: state.name, link, pieces: n, rooms: progress(built) },
    };
  },
};

/** Répond à un message MCP. null : c'était une notification, il n'y a rien à répondre. */
export async function answer(msg, homes) {
  if (msg.id === undefined || msg.id === null || typeof msg.method !== 'string') return null;
  const ok = result => ({ jsonrpc: '2.0', id: msg.id, result }), fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } }), p = msg.params || {};
  switch (msg.method) {
    case 'initialize': return ok({
      protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {}, resources: {} },
      serverInfo: { name: 'kutcho', title: 'Kutcho', version: '1.0.0', websiteUrl: homes.app },
      instructions: 'Kutcho draws homes in 3D. To draw or furnish a home from a floor plan, photos or a description, call start_home first and follow what it says: you lead the person one small step at a time: the walls, then the furniture room by room from photos taken where photo_guide shows, comparing each result with the photos, then show_home.',
    });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'resources/list': return ok({ resources: [{ uri: VIEW_URI, name: 'Maison Kutcho', mimeType: VIEW_MIME }] });
    case 'resources/templates/list': return ok({ resourceTemplates: [] });
    case 'resources/read': return p.uri === VIEW_URI ? ok({ contents: [{ uri: VIEW_URI, mimeType: VIEW_MIME, text: VIEW, _meta: { ui: { prefersBorder: true } } }] }) : fail(-32002, 'Resource not found');
    case 'tools/call': {
      const run = Object.hasOwn(RUN, p.name) && RUN[p.name]; if (!run) return fail(-32602, `Unknown tool: ${p.name}`);
      try { return ok(await run(p.arguments && typeof p.arguments === 'object' ? p.arguments : {}, homes)); }
      catch (e) {
        if (!(e instanceof Mistake)) console.error(p.name, e);
        return ok({ isError: true, content: [say(e instanceof Mistake ? e.message : 'Kutcho could not do this. Check the values and try again; if it fails again, tell the person.')] });
      }
    }
    default: return fail(-32601, 'Method not found');
  }
}
