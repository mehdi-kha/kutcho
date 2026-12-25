// =============================================================================
//  CE QUE CLAUDE PEUT FAIRE DANS KUTCHO (protocole MCP, sans session)
// -----------------------------------------------------------------------------
//  Pour Claude : commencer, dessiner un étage, meubler une pièce, regarder comme sur une photo.
//  Pour la personne, avec une carte à l'écran : quelles photos prendre, vérifier les murs, ouvrir le résultat.
//  Le but : elle envoie tout d'un coup, Claude travaille seul, elle ouvre sa maison.
//  Chaque dessin revient à Claude en image et en texte, avec ce qui cloche : c'est ce qui lui permet de se corriger.
//  Les textes d'aide sont en anglais (ils sont pour Claude), qui répond dans la langue de la personne.
// =============================================================================
import { build, toPlan, emptyHome, keyOf, roomText, problemsText, Mistake, LIMITS } from './home.js';
import { housePicture, roomPicture, lookPicture, photoSpots, spotIn, base64 } from './picture.js';
import { SIZES } from './sizes.js';
import { VIEW, VIEW_URI, VIEW_MIME } from './view.js';
import { PHOTOS } from '../../js/two-photos.js';
import { KINDS } from '../../js/plan-draw.js';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SEEN = 'as seen from inside the room, standing in front of that wall and looking at it';

const GUIDE = `HOW TO WORK WITH THE PERSON
They are on a phone, standing in their home, know nothing about plans and want it SHORT. The whole thing is: they send photos once, you work, they get their home. You do the hard part.
- Aim for ONE message from them before the result, two at most. Never go room by room with them. Never ask what you can see, estimate or guess: guess, and say it at the end.
- Your messages: two or three short sentences, in their language, ending with the one thing to do now. No list of coming steps, no ids, coordinates or tool names.

1. ASK FOR EVERYTHING AT ONCE
Call photo_guide: it shows two small drawings, the same two photos in every room: photo 1 from the door, photo 2 from the far corner towards the door. Then write only something like:
"Envoie-moi 2 photos par pièce, comme sur le dessin, une pièce après l'autre. Ajoute une photo de ton plan si tu en as un. Sinon, dis-moi juste la surface de ton logement si tu la connais."
If the walls are already drawn, or they already sent a plan, don't ask for a plan or an area. One room only is fine too. Never explain more about where to stand, unless they ask.

2. WORK ALONE
When the photos are there, say in one short sentence that you start, then do all of this without asking anything.
 a. WHICH PHOTO IS WHAT. Find it out yourself: the furniture tells the room, two photos in a row usually belong together, doors, windows and corners tell where it was taken from. People don't follow the drawing exactly: use whatever they sent. Ask only if you really can't tell which room a photo shows, all such questions in one message.
 b. WALLS, if not drawn yet. With a plan: read every printed size and area, pass the areas, Kutcho checks them. Without: estimate from the photos (a door is 204 cm high and 83 wide, a double bed 160 × 200, a kitchen unit 60 wide, a ceiling often 250) and make the total match the area they gave; what is seen through a door tells which rooms touch. Call draw_floor, look at its picture, fix.
    ONLY when there was no plan: call check_with_person once and wait. The drawing carries the sizes: they correct what they know, in one go.
 c. FURNITURE, every room, one place_furniture call per room. Never invent pieces. For each wall, list the pieces from left to right ${SEEN}: that is the order in a photo. The same piece in two photos is one piece. Give each as a distance along its wall from the nearest corner, door or window.
 d. COMPARE. place_furniture returns the room as seen from the door and from the far corner. Put them beside the photos: same pieces, right wall, same order from left to right, same distance from doors, windows and corners, turned the right way. Send the corrected list once if something is off, twice at most. If a photo was taken from another place, use look_from.
 A room without photos stays empty. A wall no photo shows stays empty.

3. SHOW IT
Call show_home as soon as every photographed room is done. In two sentences: it is ready, and the one or two things you were least sure of (a size, a wall nobody photographed). Ask for one more photo only if a whole part of a room is missing, and give the result anyway.
It opens in Kutcho as a NEW project and never changes an existing one. When they want changes, fix them and call show_home again, with the same home id.`;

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
    description: 'ALWAYS call this first when someone wants to draw or furnish their home, flat or house in Kutcho, from a floor plan, photos or a description. Returns a home id, how to work and the list of furniture types. If the person\'s message gives a home id, always pass it: Kutcho waits for the result under that id.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { name: str('Name for the home, in the person\'s language ("Maison des parents").'), home: str('The home id written in the person\'s message, if any.') } },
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
    description: 'Places all the furniture of ONE room, replacing what this tool placed there before. Always send the full list for the room. Returns the order of the pieces on each wall, what to fix, and pictures: the room from above with each wall seen from inside, then the room as in the two photos of photo_guide (from the door, from the far corner), to compare with the real ones.',
    inputSchema: { type: 'object', required: ['home', 'room', 'pieces'], additionalProperties: false, properties: { home: HOME, room: str('Name of the room.'), pieces: { type: 'array', items: PIECE, description: 'A piece used by next_to or on must come before.' } } },
  },
  {
    name: 'look_from', title: 'Regarder la pièce', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows a room as simple boxes seen from a place in it, at eye height, like a phone photo. Only needed for a photo that was not taken from the door or the far corner: place_furniture already returns these two.',
    inputSchema: {
      type: 'object', required: ['home', 'room', 'from'], additionalProperties: false,
      properties: {
        home: HOME, room: str('Name of the room.'),
        from: str('Where the photo was taken: "photo 1" (from the door), "photo 2" (from the far corner), a corner ("top left"), a wall ("bottom": back against it), the name of the room whose door it was taken from, "center", or "x,y" in cm from the top left corner of the room.'),
        towards: str('What the middle of the photo shows: a wall, a corner, a piece id, "center" or "x,y". Default: as photo_guide asks, or the middle of the room.'),
      },
    },
  },
  {
    name: 'photo_guide', title: 'Quelles photos prendre', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the person two small drawings: the two photos to take in every room, always the same (1: from the door, 2: from the far corner towards the door). Call it once, before asking for the photos of all the rooms. With room and photo: to ask for one missing photo.',
    inputSchema: { type: 'object', required: ['home'], additionalProperties: false, properties: { home: HOME, room: str('Only to ask for one room again: its name.'), photo: { type: 'integer', enum: [1, 2], description: 'Only to ask for one photo again.' } } },
    _meta: CARD,
  },
  {
    name: 'check_with_person', title: 'Vérifier les murs', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the person the walls you drew, with sizes, and a button to say they are right. Only for walls you had to estimate without a plan, once, before the furniture.',
    inputSchema: { type: 'object', required: ['home'], additionalProperties: false, properties: { home: HOME } },
    _meta: CARD,
  },
  {
    name: 'show_home', title: 'Montrer la maison', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Shows the finished home to the person, with the button that opens it in Kutcho, and tells Kutcho it is ready. Call it when the plan is ready, and after later changes.',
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
// Où en est la maison
const isRoom = r => !['balcon', 'couloir', 'entree'].includes(r.room.kind);
const progress = built => [...built.rooms.values()].filter(isRoom).map(r => ({ name: r.room.name, pieces: r.items.length }));
function nextText(built) {
  const left = progress(built).filter(r => !r.pieces).map(r => r.name);
  return left.length ? `Still empty: ${left.join(', ')}. Go on with those you have photos of, without asking the person, then show_home.` : 'Every room is furnished. Next: show_home.';
}
const PLACES = ['from the door', 'from the far corner'];
const about = (built, room) => built.problems.filter(p => !room || p.room === room.room.name);

const RUN = {
  async start_home(a, homes) {
    const types = `FURNITURE TYPES: type (name, width×depth in cm). Take the closest one, then set its real size.\n${typeList()}`;
    if (a.home) {
      const state = await open(homes, a.home), built = build(state), rooms = [...built.rooms.values()];
      if (!rooms.length) { // préparée vide par Kutcho
        if (a.name) { state.name = emptyHome(a.name).name; await homes.write(a.home, state); }
        return { content: [say(`Home "${state.name}", home id: ${a.home}\nNothing is drawn yet. Use this id in every call. Now: call photo_guide, unless they already sent the photos.\n\n${GUIDE}\n\n${types}`)] };
      }
      return { content: [say(`Home "${state.name}", home id: ${a.home}\n\nIts walls are already drawn, by the person: don't ask for a plan or sizes, and don't check them. Only the photos are missing: call photo_guide. Empty rooms: ${progress(built).filter(r => !r.pieces).map(r => r.name).join(', ') || 'none'}.\n\n${rooms.map(r => `${r.floor.n ? `[floor ${r.floor.n}] ` : ''}${roomText(r)}`).join('\n')}\n\n${GUIDE}\n\n${types}`), await picture(housePicture(built))] };
    }
    const state = emptyHome(a.name), id = await homes.create(state);
    return { content: [say(`New home "${state.name}", home id: ${id}\nUse this id in every call. Now: call photo_guide, unless they already sent the photos.\n\n${GUIDE}\n\n${types}`)] };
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
    return { content: [say(`${problemsText(about(built))}\n\nEach wall from left to right, ${SEEN}, in cm:\n${floor.rooms.map(roomText).join('\n')}\n\nCompare with what the person gave you and fix. Then the furniture if there was a plan; check_with_person first if you estimated the walls.`), await picture(housePicture({ floors: [floor] }))] };
  },
  async place_furniture(a, homes) {
    const state = await open(homes, a.home), pieces = list(a.pieces, LIMITS.pieces, 'pieces');
    const R0 = roomIn(build({ ...state, furniture: {} }), a.room), k = keyOf(R0.room.name);
    state.furniture[k] = pieces;
    const built = build(state), R = built.rooms.get(k); await homes.write(a.home, state);
    const views = R.items.length ? photoSpots(R) : [];
    return { content: [say(`${R.items.length} of ${pieces.length} pieces placed in "${R.room.name}".\n${problemsText(about(built, R))}\n\nEach wall from left to right, ${SEEN}, in cm. Check this order against the photos:\n${roomText(R)}${views.length ? `\n\nPictures: the room from above and its walls, then ${views.map(s => `as in photo ${s.n} (${PLACES[s.n - 1]})`).join(', then ')}. Compare them with the photos.` : ''}\n${nextText(built)}`), await picture(roomPicture(R)), ...await Promise.all(views.map(s => picture(lookPicture(R, s.at, s.to).png)))] };
  },
  async look_from(a, homes) {
    const R = roomIn(build(await open(homes, a.home)), a.room);
    const spot = (v, what) => {
      const m = String(v ?? '').match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/), p = spotIn(R, m ? { x: +m[1], y: +m[2] } : v);
      if (!p) throw new Mistake(`${what}: "${v}" is not a place in "${R.room.name}". Use a corner ("top left"), a wall (${R.walls.map(w => w.name).join(', ')}), a neighbouring room with a door, a piece id, or "x,y" in cm.`);
      return p;
    };
    const eye = spot(a.from, 'from'), aimed = !a.towards && photoSpots(R)[(keyOf(a.from).match(/^photo (\d)$/) || [])[1] - 1], to = aimed ? aimed.to : spot(a.towards || 'center', 'towards');
    if (Math.hypot(eye[0] - to[0], eye[1] - to[1]) < 0.2) throw new Mistake('from and towards are the same place.');
    const { png, near } = lookPicture(R, eye, to);
    return { content: [say(`"${R.room.name}" seen from ${a.from}, looking towards ${a.towards || (aimed?.n === 2 ? 'the door' : 'the middle')}. Blue: windows, brown: doors.${near.length ? ` Not drawn, too close to that place: ${near.join(', ')}.` : ''}`), await picture(png)] };
  },
  async photo_guide(a, homes) {
    const state = await open(homes, a.home), built = build(state), room = a.room ? roomIn(built, a.room).room.name : '', one = PHOTOS[a.photo - 1] ? a.photo : 0;
    return {
      content: [say(`The person now sees ${one ? `the drawing of photo ${one} (${PLACES[one - 1]})` : 'the two photos to take in every room: 1 from the door, 2 from the far corner towards the door'}${room ? `, for "${room}"` : ''}. Write your short message, without describing the drawing again, then wait for the photos.`)],
      structuredContent: { kind: 'photos', room, photo: one, rooms: progress(built) },
    };
  },
  async check_with_person(a, homes) {
    const state = await open(homes, a.home), built = build(state), bad = about(built).filter(p => p.bad);
    if (!built.rooms.size) throw new Mistake('Nothing is drawn yet: call draw_floor first.');
    return {
      content: [say(`The person now sees the plan with its sizes. Ask in one sentence whether it looks like their home and which sizes to correct, then wait.${bad.length ? `\n\nYou could have fixed this first:\n${problemsText(bad)}` : ''}\nWhen they answer: correct the walls, don't check again, and place the furniture of every room.`), await picture(housePicture(built))],
      structuredContent: { kind: 'check', name: state.name, rooms: progress(built) },
    };
  },
  async show_home(a, homes) {
    const state = await open(homes, a.home), built = build(state); toPlan(state, built);
    state.ready = (state.ready || 0) + 1; await homes.write(a.home, state); // Kutcho la propose alors à la personne
    const link = `${homes.app}#maison=${a.home}`, bad = built.problems.filter(p => p.bad), n = [...built.rooms.values()].reduce((s, r) => s + r.items.length, 0);
    return {
      content: [say(`Give the person this link: [Ouvrir dans Kutcho](${link})\nIt opens as a new project, their other projects do not change.${state.app ? '\nThey started from Kutcho: tell them they can also just go back to Kutcho, where the home is waiting for them. On an iPhone this is the way to get it in the app.' : ''}${bad.length ? `\n\nStill to fix before saying it is finished:\n${problemsText(bad)}` : ''}`), await picture(housePicture(built))],
      structuredContent: { kind: 'done', name: state.name, link, waits: !!state.app, pieces: n, rooms: progress(built) },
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
      instructions: 'Kutcho draws homes in 3D. To draw or furnish a home from a floor plan, photos or a description, call start_home first and follow what it says: the person sends all their photos once (photo_guide shows them the two to take in each room), you draw the walls and place the furniture on your own, comparing with the photos, then show_home. Keep it short for them.',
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
