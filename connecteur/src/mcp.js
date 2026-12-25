// =============================================================================
//  CE QUE CLAUDE PEUT FAIRE DANS KUTCHO (protocole MCP, sans session)
// -----------------------------------------------------------------------------
//  Cinq outils : commencer, dessiner un étage, meubler une pièce, regarder comme sur une photo, montrer le résultat.
//  Chaque dessin revient à Claude en image et en texte, avec ce qui cloche : c'est ce qui lui permet de se corriger.
//  Les textes d'aide sont en anglais (ils sont pour Claude), qui répond dans la langue de la personne.
// =============================================================================
import { build, toPlan, emptyHome, keyOf, roomText, problemsText, Mistake, LIMITS } from './home.js';
import { housePicture, roomPicture, lookPicture, spotIn, base64 } from './picture.js';
import { SIZES } from './sizes.js';
import { VIEW, VIEW_URI, VIEW_MIME } from './view.js';
import { KINDS } from '../../js/plan-draw.js';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SEEN = 'as seen from inside the room, standing in front of that wall and looking at it';

const GUIDE = `HOW TO WORK
Speak the person's language, in short, simple sentences: they are often on a phone and know nothing about plans. Ask ONE question at a time. Never show them ids, coordinates or JSON.

1. WALLS. Best source first: a floor plan (photo, PDF, screenshot), then measurements, then a description.
 - With a floor plan: read every printed size and area. Pass the printed area of each room, Kutcho checks it.
 - Without a plan: ask which rooms there are, starting from the entrance door, which rooms touch which, and the length and width of each. If they have no tape measure, estimate from things of known size (a door is about 83 cm wide and 204 high, a double bed 160 × 200, a floor tile...) and tell them which sizes are guesses.
 - draw_floor takes a whole floor. Draw as soon as you have something plausible, look at the picture that comes back, fix, then show the person and ask what is wrong.
2. FURNITURE, one room at a time, only for what the photos or the person show. Never invent pieces. For each photo:
 a. Find which walls you see. Use the doors, windows and corners: room by room, the reply lists what is on each wall from left to right.
 b. For each wall, list the pieces from left to right ${SEEN}. That is the order you see in the photo.
 c. Give each piece as a distance along its wall from the nearest fixed mark: a corner, or the edge of a door or window whose position you know. Judge sizes from known pieces in the same photo.
 d. Call place_furniture, then COMPARE: call look_from with the place where the photo was taken and what it looks at, and check against the photo that every piece is on the right wall, in the same order from left to right, at the same distance from doors, windows and corners, and turned the right way. Fix and call again until it matches. Usually two or three rounds. Do this yourself, without asking the person.
 e. The same piece in two photos is one piece. If a wall is in no photo, ask for a photo of it instead of guessing.
3. Fix everything under "TO FIX". Then call show_home and give the person the link. It opens in Kutcho as a NEW project and never changes an existing one.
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
      type: 'object', required: ['home', 'room', 'from', 'towards'], additionalProperties: false,
      properties: {
        home: HOME, room: str('Name of the room.'),
        from: str('Where the photo was taken: a corner ("top left"), a wall ("bottom": back against it), the name of the room whose door it was taken from, "center", or "x,y" in cm from the top left corner of the room.'),
        towards: str('What the middle of the photo shows: a wall, a corner, a piece id, or "x,y".'),
      },
    },
  },
  {
    name: 'show_home', title: 'Montrer la maison', annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Shows the finished home to the person, with the button that opens it in Kutcho. Call it when the plan is ready, and after later changes.',
    inputSchema: { type: 'object', required: ['home'], additionalProperties: false, properties: { home: HOME } },
    _meta: { ui: { resourceUri: VIEW_URI }, 'ui/resourceUri': VIEW_URI },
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
const about = (built, room) => built.problems.filter(p => !room || p.room === room.room.name);

const RUN = {
  async start_home(a, homes) {
    const types = `FURNITURE TYPES: type (name, width×depth in cm). Take the closest one, then set its real size.\n${typeList()}`;
    if (a.home) {
      const state = await open(homes, a.home), built = build(state), rooms = [...built.rooms.values()];
      return { content: [say(`Home "${state.name}", home id: ${a.home}\n\nIts walls are already drawn. ${rooms.some(r => r.items.length) ? '' : 'Ask for the photos of a first room, then place its furniture.'}\n\n${rooms.map(r => `${r.floor.n ? `[floor ${r.floor.n}] ` : ''}${roomText(r)}`).join('\n')}\n\n${GUIDE}\n\n${types}`), await picture(housePicture(built))] };
    }
    const state = emptyHome(a.name), id = await homes.create(state);
    return { content: [say(`New home "${state.name}", home id: ${id}\nUse this id in every call.\n\n${GUIDE}\n\n${types}`)] };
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
    return { content: [say(`${problemsText(about(built))}\n\nEach wall from left to right, ${SEEN}, in cm:\n${floor.rooms.map(roomText).join('\n')}`), await picture(housePicture({ floors: [floor] }))] };
  },
  async place_furniture(a, homes) {
    const state = await open(homes, a.home), pieces = list(a.pieces, LIMITS.pieces, 'pieces');
    const R0 = roomIn(build({ ...state, furniture: {} }), a.room), k = keyOf(R0.room.name);
    state.furniture[k] = pieces;
    const built = build(state), R = built.rooms.get(k); await homes.write(a.home, state);
    return { content: [say(`${R.items.length} of ${pieces.length} pieces placed in "${R.room.name}".\n${problemsText(about(built, R))}\n\nEach wall from left to right, ${SEEN}, in cm. Check this order against the photos:\n${roomText(R)}\n\nNow compare with the photos, using look_from.`), await picture(roomPicture(R))] };
  },
  async look_from(a, homes) {
    const R = roomIn(build(await open(homes, a.home)), a.room);
    const spot = (v, what) => {
      const m = String(v ?? '').match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/), p = spotIn(R, m ? { x: +m[1], y: +m[2] } : v);
      if (!p) throw new Mistake(`${what}: "${v}" is not a place in "${R.room.name}". Use a corner ("top left"), a wall (${R.walls.map(w => w.name).join(', ')}), a neighbouring room with a door, a piece id, or "x,y" in cm.`);
      return p;
    };
    const eye = spot(a.from, 'from'), to = spot(a.towards, 'towards');
    if (Math.hypot(eye[0] - to[0], eye[1] - to[1]) < 0.2) throw new Mistake('from and towards are the same place.');
    const { png, near } = lookPicture(R, eye, to);
    return { content: [say(`"${R.room.name}" seen from ${a.from}, looking towards ${a.towards}. Blue: windows, brown: doors.${near.length ? ` Not drawn, too close to that place: ${near.join(', ')}.` : ''}`), await picture(png)] };
  },
  async show_home(a, homes) {
    const state = await open(homes, a.home), built = build(state); toPlan(state, built);
    const link = `${homes.app}#maison=${a.home}`, bad = built.problems.filter(p => p.bad), n = [...built.rooms.values()].reduce((s, r) => s + r.items.length, 0);
    return {
      content: [say(`Give the person this link: [Ouvrir dans Kutcho](${link})\nIt opens as a new project, their other projects do not change.${bad.length ? `\n\nStill to fix before saying it is finished:\n${problemsText(bad)}` : ''}`), await picture(housePicture(built))],
      structuredContent: { name: state.name, link, rooms: built.rooms.size, pieces: n },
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
      instructions: 'Kutcho draws homes in 3D. To draw or furnish a home from a floor plan, photos or a description, call start_home first and follow what it says: draw the walls, place the furniture room by room, compare each result with the photos and fix it, then show_home.',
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
