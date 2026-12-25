// =============================================================================
//  MEUBLES IKEA COURANTS, à leurs vraies dimensions (relevées sur ikea.com/fr, décembre 2026)
// -----------------------------------------------------------------------------
//  Même format que js/catalog.js, qui charge ce fichier et lui prête ses gabarits.
//  Le nom commence par le type (« Canapé… ») pour que la recherche et ses synonymes trouvent le meuble.
//  Aucun nom de marque ou de modèle n'est affiché : voir les règles de js/marques.js.
//  Ne jamais renommer une clé : les projets enregistrés s'en servent.
// =============================================================================

export const IKEA_SECTIONS = [
  ['Canapés', 'ikeaEktorp3 ikeaEktorpChaise ikeaKivik3 ikeaVimle3 ikeaSoderhamn3 ikeaLandskrona3 ikeaGlostad3 ikeaGlostadChaise ikeaKlippan ikeaFriheten ikeaFrihetenLeft ikeaEktorp2 ikeaVimle4 ikeaSoderhamn4 ikeaLandskrona2 ikeaJattebo3 ikeaGlostad2 ikeaFriheten3 ikeaHammarn'],
  ['Fauteuils', 'ikeaPoang ikeaPoangRock ikeaStrandmon ikeaEktorpChair ikeaTullsta ikeaEkenaset ikeaGlostadPouf'],
  ['Tables basses & meubles TV', 'ikeaLackSide ikeaLackCoffee ikeaLackCoffeeLarge ikeaLackTv ikeaLackTvLong ikeaBestaTv180 ikeaBestaTv240 ikeaHemnesTv ikeaGladom ikeaBorgeby ikeaVittsjoCoffee ikeaIdanasCoffee ikeaLackTv120 ikeaBestaTv120 ikeaBestaTvOpen ikeaFjallboTv ikeaBrimnesTv ikeaBrimnesTv120 ikeaByas ikeaVihalsTv ikeaHaugaTv ikeaIdanasTv ikeaHavstaTv ikeaRadmansoTv ikeaTonstadTv ikeaStockholmTv ikeaFryksasTv'],
  ['Cubes à composer', 'ikeaEketCube25 ikeaEketCubeFloor ikeaEketDoor ikeaEketGlass ikeaEketDrawers ikeaEketMedia ikeaEketDrawersWide ikeaEketDoorTall ikeaEketDoors ikeaEketFourFloor ikeaEketRow2 ikeaEketRow4 ikeaEketRow6 ikeaEketRow8 ikeaEketWall5 ikeaEketShelf3 ikeaEketShelf5 ikeaEketLegs1 ikeaEketLegs2 ikeaEketLegs4 ikeaEketLow2 ikeaEketLow3 ikeaEketTall3 ikeaEketLow8'],
  ['Étagères & rangements', 'ikeaBilly80 ikeaBilly40 ikeaBillyLow ikeaBillyHigh ikeaBillyOxberg ikeaKallax4 ikeaKallax2x2 ikeaKallax2x4 ikeaKallax4x2 ikeaKallax3x4 ikeaKallax4x4 ikeaKallax5x5 ikeaBestaLow ikeaBestaTall ikeaEketCube ikeaEketFour ikeaLackShelf ikeaIvar ikeaHyllis ikeaVittsjo ikeaMilsbo ikeaTrofast ikeaBilly40Low ikeaBilly160 ikeaBilly200 ikeaKallax2x1 ikeaKallaxStand ikeaBaggebo ikeaHyllisLow ikeaIvarCabinet ikeaTonstadShelf ikeaIdanasShelf ikeaIdanasGlass ikeaIdanasBuffet ikeaHavstaLow ikeaHavstaBuffet ikeaHavstaGlass ikeaHavstaTall ikeaHaugaBuffet ikeaVihalsBuffet ikeaVihalsShelf ikeaVihalsShelfLow ikeaVihalsSliding ikeaFjallboBuffet ikeaStockholmCabinet'],
  ['Lits', 'ikeaMalmBed140 ikeaMalmBed160 ikeaMalmBed180 ikeaMalmBedDrawers ikeaBrimnesBed ikeaSlattum ikeaTarva ikeaHemnesDaybed ikeaBrimnesDaybed ikeaKura ikeaSundvik ikeaNeiden90 ikeaNeiden140 ikeaBrimnesLow ikeaKleppstadBed ikeaIdanasBed ikeaTuffingBunk ikeaMydal ikeaStora'],
  ['Armoires', 'ikeaPax50 ikeaPax100Low ikeaPax100 ikeaPax150 ikeaPaxSliding ikeaKleppstad ikeaBrimnesWardrobe ikeaPax175 ikeaPaxSliding150 ikeaKleppstad2 ikeaKleppstadSliding ikeaBrimnes2 ikeaLastare80 ikeaLastare120 ikeaVihalsWardrobe ikeaHaugaSliding ikeaVisthus ikeaIdanasWardrobe'],
  ['Commodes & chevets', 'ikeaMalm6 ikeaMalm4 ikeaMalm2 ikeaHemnes8 ikeaHemnes3 ikeaHemnesNight ikeaMalmVanity ikeaHemnes6 ikeaBrimnes3 ikeaBrimnes4 ikeaBrimnes4Narrow ikeaBrimnesNight ikeaStorklinta6 ikeaStorklinta6Tall ikeaStorklinta4 ikeaStorklinta3 ikeaStorklinta5 ikeaStorklinta2 ikeaRast ikeaRadmanso6 ikeaRadmanso3 ikeaIdanas6 ikeaIdanas4 ikeaHauga3 ikeaVihals4 ikeaVihals6 ikeaGullaberg8 ikeaLillberget5'],
  ['Tables', 'ikeaLisabo ikeaVihals ikeaNorden ikeaDocksta ikeaSkogsta ikeaSandsberg ikeaVihalsBar ikeaAlhult120 ikeaAlhult170 ikeaTonstad ikeaStrandtorp ikeaTjarkil ikeaKarskarTable ikeaNasinge ikeaSkalsta ikeaPinntorp ikeaSkogstaSmall ikeaRosentorp ikeaVihalsRound ikeaSkogstaHigh ikeaRonningeBar ikeaStensele'],
  ['Chaises & tabourets', 'ikeaLisaboChair ikeaTeodores ikeaOdger ikeaStefan ikeaKyrre ikeaBekvam ikeaKarskar ikeaSandsbergChair ikeaGunde ikeaMarius ikeaTobias ikeaPinntorpChair ikeaRonninge ikeaSkogstaChair ikeaTonstadChair ikeaKrylbo ikeaVihalsFold ikeaGronsta'],
  ['Tabourets de bar', 'ikeaStig ikeaBergmundBar ikeaDalfred ikeaFranklin ikeaJaninge ikeaGlenn ikeaNordviken'],
  ['Bureau', 'ikeaLagkaptenAlex ikeaAlex ikeaMicke ikeaMalmDesk ikeaMarkus ikeaAlexDesk ikeaAlexDeskSmall ikeaLinnmon ikeaTorald ikeaTrotten ikeaFlintan'],
  ['Cuisine', 'ikeaRaskog ikeaForhoja ikeaTornviken ikeaVadholma'],
  ['Entrée', 'ikeaTrones ikeaBissa ikeaStall ikeaHemnesShoes ikeaMackapar'],
  ['Lampes & miroirs', 'ikeaHektar ikeaFado ikeaHovet ikeaNissedal ikeaLindbyn'],
  ["Chambre d'enfant", 'ikeaSmastadWardrobe ikeaSmastadWardrobeLow ikeaSmastad3 ikeaSmastad6 ikeaSmastadBench ikeaFlisat ikeaLatt ikeaTrogen'],
  ['Jardin & balcon', 'ikeaNammaroLounger ikeaNammaroSofa ikeaTarno ikeaTarnoChair ikeaStackholmen'],
];

export function ikeaModels({ CATALOG, P, legs4, unit, shelves, bookRow, bedding, rep }) {
  const BLANC = '#f6f5f1', CHENE = '#d9bf98', BOULEAU = '#dcbf90', PIN = '#e0bd84', NOIR = '#2a2724';
  const tissu = (color, label = 'Revêtement') => P.tissu(color, label);
  const mur = (color, label) => P.laque(color, label);

  // --- Gabarits -------------------------------------------------------------
  // Canapé ou fauteuil. h = haut des coussins, back = haut du dossier, arm / armH = largeur et hauteur des accoudoirs,
  // chaise = largeur de la méridienne (0 = aucune), side = son côté (1 à droite, -1 à gauche), base = profondeur sans elle.
  function couch(k, w, d, h, { seats = 3, arm = 0.2, armH = 0.62, seatH = 0.45, leg = 0.08, back = h - 0.06, backT = 0.2, roll = false, chaise = 0, side = 1, base = d, loose = true } = {}) {
    base = Math.min(base, d);
    arm = Math.min(arm, w * 0.3); armH = Math.min(armH, h); seatH = Math.min(seatH, h - 0.1); back = Math.min(back, h);
    const bz = -d / 2 + base / 2, inner = w - 2 * arm, boxH = Math.max(0.05, seatH - 0.16 - leg);
    if (leg > 0.02) {
      for (const sx of [-1, 1]) for (const z of [-d / 2 + 0.08, -d / 2 + (chaise && sx === side ? d : base) - 0.08]) k.box('second', 0.045, leg, 0.045, sx * (w / 2 - 0.07), 0, z);
    }
    k.box('main', w - (roll ? 0.06 : 0.01), boxH, base - 0.01, 0, leg, bz, 0.02);
    k.box('main', w - (roll ? 0.1 : 0.01), back - leg, backT, 0, leg, -d / 2 + backT / 2, 0.05);
    const cw = inner / seats, sd = base - backT;
    for (let i = 0; i < seats; i++) {
      const x = -inner / 2 + cw * (i + 0.5), long = chaise && (side > 0 ? i === seats - 1 : i === 0);
      if (!long) k.box('main', cw - 0.008, 0.17, sd, x, seatH - 0.17, -d / 2 + backT + sd / 2, 0.045);
      if (loose) { const c = k.box('main', cw - 0.02, h - seatH + 0.02, 0.17, 0, 0, 0, 0.06); c.rotation.x = -0.12; c.position.set(x, seatH - 0.02, -d / 2 + backT + 0.09); }
    }
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - arm / 2);
      k.box('main', arm - (roll ? 0.05 : 0), armH - leg - (roll ? 0.12 : 0), base - (roll ? 0.02 : 0), x - (roll ? s * 0.025 : 0), leg, bz, 0.04);
      if (roll) { const r = Math.min(arm / 2, 0.12), c = k.cyl('main', r, r, base - 0.02, 0, 0, 0, 24); c.geometry.translate(0, -(base - 0.02) / 2, 0); c.rotation.x = Math.PI / 2; c.position.set(x, armH - r, bz); }
    }
    if (chaise) {
      const cl = d - backT, x = side * (inner / 2 - cw / 2), cx = side * (w / 2 - (arm + cw) / 2);
      k.box('main', arm + cw - 0.01, boxH, d - base + 0.02, cx, leg, d / 2 - (d - base) / 2 - 0.01, 0.02);
      k.box('main', cw - 0.008, 0.17, cl, x, seatH - 0.17, d / 2 - cl / 2, 0.045);
      k.box('main', arm, 0.17, d - base, side * (w / 2 - arm / 2), seatH - 0.17, d / 2 - (d - base) / 2, 0.045);
    }
  }
  // Meuble à tiroirs. rows = [[nombre de tiroirs, hauteur relative], …] de haut en bas ; knob : 'round', 'bar' ou '' (sans poignée).
  function chest(k, w, d, h, { rows, y0 = 0.03, legs = 0, knob = '', top = 0.025, over = 0 }) {
    if (legs) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.05, legs, 0.05, sx * (w / 2 - 0.03 - over), 0, sz * (d / 2 - 0.03 - over)); y0 = legs; } else k.box('black', w - 0.04, y0, d - 0.06, 0, 0, -0.02);
    const iw = w - 2 * over, fz = d / 2 - over - 0.01, bh = h - top - y0, total = rows.reduce((a, r) => a + r[1], 0);
    k.box('main', iw, bh, d - 2 * over - 0.02, 0, y0, -0.01);
    k.box('main', w, top, d, 0, h - top, 0, 0.004);
    let y = h - top;
    for (const [n, share] of rows) {
      const rh = bh * share / total, dw = (iw - 0.02) / n;
      y -= rh;
      for (let i = 0; i < n; i++) {
        const x = -iw / 2 + 0.01 + dw * (i + 0.5);
        k.box('black', dw - 0.002, rh - 0.002, 0.004, x, y + 0.001, fz - 0.0005);
        k.box('main', dw - 0.008, rh - 0.012, 0.018, x, y + 0.004, fz + 0.001, 0.003);
        if (knob === 'round') for (const s of dw > 0.45 ? [-1, 1] : [0]) k.handle('third', 0.03, 0.03, 0.025, x + s * dw * 0.3, y + rh / 2 - 0.015, fz + 0.02, 0.012);
        else if (knob === 'bar') k.handle('third', Math.min(0.14, dw * 0.4), 0.014, 0.02, x, y + rh * 0.65, fz + 0.018);
      }
    }
  }
  // Lit à panneaux droits, tête vers -z. foot = pied de lit, headT = épaisseur de la tête, drawers = tiroirs par côté.
  function panelBed(k, w, d, h, { foot = 0.38, headT = 0.06, y0 = 0.21, drawers = 0, pillows = 2, r = 0.004 } = {}) {
    foot = Math.min(foot, h);
    const len = d - headT, z = headT / 2;
    k.box('main', w, h, headT, 0, 0, -d / 2 + headT / 2, r);
    k.box('main', w, foot, 0.04, 0, 0, d / 2 - 0.02, r);
    for (const s of [-1, 1]) {
      const low = drawers ? 0.02 : y0;
      k.box('main', 0.04, foot - low, len - 0.04, s * (w / 2 - 0.02), low, z - 0.02, r);
      for (let i = 0; i < drawers; i++) { const l = (len - 0.1) / drawers; k.box('black', 0.004, 0.2, l, s * (w / 2), 0.03, -d / 2 + headT + 0.03 + l * (i + 0.5)); k.box('main', 0.01, 0.19, l - 0.014, s * (w / 2), 0.035, -d / 2 + headT + 0.03 + l * (i + 0.5), 0.003); }
    }
    k.box('main', w - 0.08, 0.02, len - 0.06, 0, foot - 0.12, z);
    bedding(k, w - 0.1, len - 0.07, foot - 0.1, 0, z - 0.01, pillows);
  }
  // Étagère à cases KALLAX : cadre épais, séparations fines, quelques livres et boîtes.
  function kallax(k, w, d, h) {
    const T = 0.04, t = 0.016, nx = Math.max(1, Math.round((w - 0.06) / 0.35)), ny = Math.max(1, Math.round((h - 0.06) / 0.35)), cw = (w - 2 * T) / nx, ch = (h - 2 * T) / ny;
    for (const s of [-1, 1]) k.box('main', T, h, d, s * (w / 2 - T / 2), 0, 0);
    for (const y of [0, h - T]) k.box('main', w - 2 * T, T, d, 0, y, 0);
    for (let i = 1; i < nx; i++) k.box('main', t, h - 2 * T, d - 0.004, -w / 2 + T + cw * i, T, 0);
    for (let j = 1; j < ny; j++) k.box('main', w - 2 * T, t, d - 0.004, 0, T + ch * j - t / 2, 0);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x0 = -w / 2 + T + cw * i + t / 2, iw = cw - t, y = T + ch * j + (j ? t / 2 : 0), ih = ch - t, q = (i * 2 + j * 3) % 5;
      if (q === 0) k.box('second', iw - 0.015, ih - 0.02, d - 0.04, x0 + iw / 2, y, 0.005, 0.01);
      else if (q === 3) bookRow(k, x0 + 0.005, x0 + iw * 0.85, y, ih, d, 11 + i * 31 + j * 97);
    }
  }
  function billy(k, w, d, h, { doors = false, solid = 0 } = {}) {
    const f = doors ? 0.02 : 0, t = 0.02, y0 = 0.06, n = Math.max(2, Math.round((h - y0) / 0.33)), g = (h - t - y0) / n;
    for (const s of [-1, 1]) k.box('main', t, h, d - f, s * (w / 2 - t / 2), 0, -f / 2);
    k.box('main', w - 2 * t, y0, 0.015, 0, 0, d / 2 - f - 0.02);
    k.box('main', w - 0.01, h - 0.02, 0.006, 0, 0.01, -d / 2 + 0.004);
    for (let i = 0; i <= n; i++) k.box('main', w - 2 * t, t, d - f - 0.012, 0, y0 + i * g, -f / 2);
    for (let i = 0; i < n; i++) if (i % 3 !== 2) bookRow(k, -w / 2 + 0.03, w / 2 - (i % 2 ? 0.05 : w * 0.3), y0 + i * g + t, g - t, d - 0.04, 5 + i * 13);
    if (!doors) return;
    for (const s of [-1, 1]) {
      const dw = w / 2 - 0.003, x = s * w / 4, z = d / 2 - 0.01, y1 = solid ? h * solid : 0.01;
      if (solid) k.box('main', dw, y1 - 0.01, 0.018, x, 0.01, z, 0.003);
      const gh = h - y1 - 0.005;
      for (const e of [-1, 1]) { k.box('main', 0.05, gh, 0.018, x + e * (dw / 2 - 0.025), y1, z); k.box('main', dw, 0.05, 0.018, x, e < 0 ? y1 : h - 0.055, z); }
      k.box('glass', dw - 0.1, gh - 0.1, 0.004, x, y1 + 0.05, z);
      k.handle('third', 0.014, 0.1, 0.02, s * 0.03, Math.min(1, h * 0.55), d / 2);
    }
  }
  // Table : plateau et quatre pieds. square = pieds carrés, inset = retrait, apron = ceinture sous le plateau.
  function table(k, w, d, h, { t = 0.03, leg = 0.05, inset = 0.05, apron = 0.07, round = false, top = 0.004 } = {}) {
    k.box('main', w, t, d, 0, h - t, 0, top);
    legs4(k, 'second', w, d, h - t, inset, leg / 2, round);
    if (apron) { for (const s of [-1, 1]) { k.box('second', w - 2 * inset, apron, 0.02, 0, h - t - apron, s * (d / 2 - inset)); k.box('second', 0.02, apron, d - 2 * inset, s * (w / 2 - inset), h - t - apron, 0); } }
  }
  const lack = (k, w, d, h, shelf) => {
    const t = 0.05;
    k.box('main', w, t, d, 0, h - t, 0, 0.002);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', t, h - t, t, sx * (w / 2 - t / 2), 0, sz * (d / 2 - t / 2));
    if (shelf) k.box('main', w - 2 * t, 0.018, d - 0.02, 0, h * 0.28, 0);
  };
  const door = (n, kind = 'door') => Array.from({ length: n }, (_, i) => ({ f: [[i % 2 ? kind + (kind === 'door' ? 'L' : '') : kind]] }));
  const plain = k => ({ ...k, handle() { return null; } }); // façades à ouverture par pression, sans poignée du tout
  // Chaise en bois à quatre pieds ; back(k, …) dessine le dossier
  function chair(k, w, d, h, sy, back) {
    const zb = -d / 2 + 0.03;
    k.box('main', w - 0.02, 0.03, d - 0.08, 0, sy - 0.03, 0.02, 0.012);
    for (const s of [-1, 1]) {
      k.rod('second', 0.016, [s * (w / 2 - 0.02), 0, d / 2 - 0.03], [s * (w / 2 - 0.045), sy - 0.03, d / 2 - 0.07]);
      k.rod('second', 0.016, [s * (w / 2 - 0.02), 0, -d / 2 + 0.018], [s * (w / 2 - 0.04), sy, zb + 0.035]);
      k.rod('second', 0.015, [s * (w / 2 - 0.04), sy, zb + 0.035], [s * (w / 2 - 0.035), h, zb - 0.012]);
      k.box('second', 0.018, 0.04, d - 0.14, s * (w / 2 - 0.045), sy - 0.07, 0);
    }
    back(zb);
  }
  const mirrorOf = (k, w, d, h, f) => { k.box('main', w, h, d * 0.8, 0, 0, -d * 0.1, 0.003); k.box('mirror', w - 2 * f, h - 2 * f, 0.004, 0, f, d * 0.3 + 0.001); };

  const SOFA = (color, foot = NOIR) => ({ main: tissu(color), second: P.bois(foot, 'Pieds') });
  const OUVERT = (color = BLANC) => ({ main: mur(color, 'Structure'), second: tissu('#9c8b7a', 'Boîtes') });
  const FACADE = (color = BLANC, knob = '#8b8b88') => ({ main: mur(color, 'Structure et façades'), third: P.metal(knob, 'Poignées') });
  const LIT = (main, couette = '#e9e4d8') => ({ main, second: tissu(couette, 'Couette') });

  const metalRack = (k, w, d, h) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('main', 0.003, h, 0.03, sx * (w / 2 - 0.0015), 0, sz * (d / 2 - 0.015)); k.box('main', 0.03, h, 0.003, sx * (w / 2 - 0.015), 0, sz * (d / 2 - 0.0015)); }
    const n = Math.max(2, Math.round(h / 0.36)); for (let i = 0; i < n; i++) k.box('main', w - 0.008, 0.028, d - 0.008, 0, 0.08 + i * (h - 0.12) / (n - 1), 0, 0.002);
  };
  const slidingWardrobe = (k, w, d, h) => {
    k.box('main', w, h, d - 0.07, 0, 0, -0.035);
    for (const y of [0, h - 0.04]) k.box('second', w, 0.04, 0.07, 0, y, d / 2 - 0.035);
    for (const s of [-1, 1]) { const z = d / 2 - (s < 0 ? 0.05 : 0.02), dw = w / 2 + 0.02, x = s * (w / 2 - dw / 2); k.box('main', dw - 0.004, h - 0.08, 0.022, x, 0.04, z, 0.002); for (const e of [-1, 1]) k.box('second', 0.022, h - 0.08, 0.026, x + e * (dw / 2 - 0.013), 0.04, z); }
  };
  const box = (cols, o) => (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols, ...o }); // caisson sans poignées
  // Cubes à assembler. grid = lignes de haut en bas, une lettre par cube de 35 cm : o ouvert, p porte, v porte vitrée, t 2 tiroirs, . vide.
  // Majuscule = élément double : O et T en largeur, P en hauteur. feet = hauteur des pieds.
  const cubes = (grid, feet = 0) => (k, w, d, h) => {
    const nx = grid[0] === 'O' || grid[0] === 'T' ? 1 : grid[0].length, tall = grid[0].includes('P'), ny = tall ? 1 : grid.length, cw = w / nx, ch = (h - feet) / ny, t = 0.014, z = d / 2 - 0.009;
    if (feet > 0.05) { legs4(k, 'second', w, d, feet, 0.04, 0.014, false); for (const s of [-1, 1]) k.box('second', w - 0.06, 0.02, 0.02, 0, feet - 0.02, s * (d / 2 - 0.04)); } else if (feet) k.box('black', w - 0.06, feet, d - 0.06, 0, 0, 0);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = grid[j][i].toLowerCase(), x = -w / 2 + cw * (i + 0.5), y = feet + ch * (ny - 1 - j);
      if (c === '.') continue;
      const dep = c === 'o' ? d : d - 0.02, zc = (dep - d) / 2;
      for (const s of [-1, 1]) k.box('main', t, ch - 0.002, dep, x + s * (cw / 2 - t / 2), y, zc);
      for (const e of [0, ch - t]) k.box('main', cw - 2 * t, t, dep, x, y + e, zc);
      k.box('main', cw - 0.002, ch - 0.002, 0.008, x, y, -d / 2 + 0.004);
      if (c === 'o' && (i * 2 + j * 3) % 5 === 3) bookRow(k, x - cw / 2 + 0.02, x + cw * 0.25, y + t, ch - 2 * t, d, 7 + i * 31 + j * 97);
      if (c === 'p') { const n = tall ? 1 : Math.max(1, Math.round(cw / 0.45)); for (let q = 0; q < n; q++) k.box('main', cw / n - 0.004, ch - 0.004, 0.018, x - cw / 2 + cw / n * (q + 0.5), y + 0.002, z, 0.002); }
      if (c === 't') for (let q = 0; q < 2; q++) { k.box('black', cw - 0.004, 0.004, 0.004, x, y + ch / 2 - 0.002, z + 0.0075); k.box('main', cw - 0.004, ch / 2 - 0.005, 0.018, x, y + 0.002 + q * ch / 2, z, 0.002); }
      if (c === 'v') { for (const s of [-1, 1]) { k.box('main', 0.03, ch - 0.004, 0.018, x + s * (cw / 2 - 0.017), y + 0.002, z); k.box('main', cw - 0.06, 0.03, 0.018, x, s < 0 ? y + 0.002 : y + ch - 0.032, z); } k.box('glass', cw - 0.06, ch - 0.06, 0.004, x, y + 0.03, z); }
    }
  };
  const billyRow = n => (k, w, d, h) => { for (let i = 0; i < n; i++) { const n0 = k.group.children.length; billy(k, w / n, d, h); k.group.children.slice(n0).forEach(m => { m.position.x += -w / 2 + w / n * (i + 0.5); }); } };
  // Meuble à deux portes coulissantes, sur pieds de y0 ; groove = largeur des stries des portes (0 = lisses)
  const slidingUnit = (y0, groove = 0) => (k, w, d, h) => {
    if (y0 > 0.05) legs4(k, 'main', w, d, y0, 0.05, 0.022, false); else k.box('black', w - 0.04, y0, d - 0.06, 0, 0, -0.02);
    k.box('main', w, h - y0, d - 0.05, 0, y0, -0.025); for (const y of [y0, h - 0.02]) k.box('main', w, 0.02, d, 0, y, 0);
    for (const s of [-1, 1]) k.box('main', 0.02, h - y0, d, s * (w / 2 - 0.01), y0, 0);
    for (const s of [-1, 1]) {
      const dw = w / 2, x = s * (w / 4 - 0.012), z = d / 2 - (s < 0 ? 0.036 : 0.016), dh = h - y0 - 0.05;
      k.box('main', dw - 0.01, dh, 0.016, x, y0 + 0.025, z, 0.002); k.box('black', 0.02, Math.min(0.16, dh * 0.4), 0.003, x + s * (dw / 2 - 0.05), y0 + 0.025 + dh * 0.4, z + 0.008);
      if (groove) for (let i = 1, n = Math.round(dw / groove / 1.6); i < n; i++) k.box('black', 0.003, dh - 0.01, 0.002, x - dw / 2 + dw * i / n, y0 + 0.03, z + 0.008);
    }
  };
  // Structure en métal, tablettes en bois ; doors = portes grillagées
  const industrial = (rows, doors = false) => (k, w, d, h) => {
    const u = 0.022;
    for (const x of doors ? [-1, 0, 1] : [-1, 1]) for (const z of [-1, 1]) k.box('main', u, h - 0.02, u, x * (w / 2 - u / 2), 0, z * (d / 2 - u / 2));
    for (let i = 0; i <= rows; i++) { const y = i === rows ? h - 0.025 : 0.1 + i * (h - 0.12) / rows; k.box(i === rows ? 'second' : 'main', w, 0.025, d - (i === rows ? 0 : 0.01), 0, y, 0); }
    if (!doors) return;
    k.box('main', w - 0.02, h - 0.14, 0.006, 0, 0.1, -d / 2 + 0.01);
    const n = Math.round(w / 0.03); for (let i = 1; i < n; i++) k.box('main', 0.004, h - 0.14, 0.004, -w / 2 + w * i / n, 0.115, d / 2 - 0.008);
  };
  const roundLow = glass => (k, w, d, h) => { // table basse ronde
    const sc = m => { m.scale.z = d / w; return m; };
    if (glass) { sc(k.cyl('glass', w / 2 - 0.004, w / 2 - 0.004, 0.008, 0, h - 0.008, 0, 48)); const r = k.torus('main', w / 2 - 0.01, 0.01, 0, h - 0.02, 0); r.scale.y = d / w; sc(k.cyl('main', w * 0.42, w * 0.42, 0.012, 0, 0.12, 0, 48)); }
    else sc(k.cyl('main', w / 2, w / 2, 0.022, 0, h - 0.022, 0, 48));
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * w * 0.42, z = Math.sin(a) * d * 0.42; k.rod('main', glass ? 0.01 : 0.018, [x, 0, z], [x * (glass ? 1 : 0.85), h - 0.02, z * (glass ? 1 : 0.85)]); }
  };
  const pineBed = pillows => (k, w, d, h) => { // lit bas en pin, tête à deux lattes
    for (const s of [-1, 1]) { k.box('main', 0.045, h, 0.045, s * (w / 2 - 0.0225), 0, -d / 2 + 0.0225); k.box('main', 0.045, 0.3, 0.045, s * (w / 2 - 0.0225), 0, d / 2 - 0.0225); k.box('main', 0.022, 0.12, d - 0.09, s * (w / 2 - 0.02), 0.16, 0); }
    k.box('main', w - 0.09, 0.12, 0.022, 0, 0.16, d / 2 - 0.0225); for (let i = 0; i < 2; i++) k.box('main', w - 0.09, 0.1, 0.022, 0, h - 0.11 - i * 0.15, -d / 2 + 0.0225);
    k.box('main', w - 0.05, 0.02, d - 0.06, 0, 0.18, 0); bedding(k, w - 0.06, d - 0.09, 0.2, 0, 0.01, pillows);
  };
  const openWardrobe = (k, w, d, h) => { // dressing sans portes : penderies, tablettes, tiroirs
    unit(plain(k), w, d, h, { y0: 0.06, cols: [{ f: [['open', 1]] }, { s: 0.6, f: [['open'], ['open'], ['open'], ['open'], ['drawer', 0.7], ['drawer', 0.7]] }, { f: [['open', 1.4], ['open', 1]] }] });
    const cw = w / 2.6;
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - cw / 2), y = h - 0.12; k.rod('chrome', 0.012, [x - cw / 2 + 0.02, y, 0], [x + cw / 2 - 0.02, y, 0]);
      const l = s < 0 ? 1.05 : 0.8; for (let i = 0; i < 7; i++) k.box('second', 0.035, Math.min(l, h * 0.4) - (i % 3) * 0.08, d * 0.7, x - cw * 0.35 + i * cw * 0.1, y - Math.min(l, h * 0.4) + (i % 3) * 0.08, 0, 0.012);
    }
  };
  const woodChair = (k, w, d, h) => { // fauteuil bas : cadre de bois carré, deux coussins
    for (const s of [-1, 1]) { const x = s * (w / 2 - 0.018); for (const z of [-1, 1]) k.box('second', 0.036, 0.54, 0.036, x, 0, z * (d / 2 - 0.018)); k.box('second', 0.036, 0.03, d, x, 0.54, 0, 0.005); k.box('second', 0.024, 0.05, d - 0.06, x, 0.22, 0); }
    k.box('second', w - 0.06, 0.03, d - 0.1, 0, 0.25, 0); k.box('main', w - 0.08, 0.14, d - 0.1, 0, 0.28, 0.05, 0.045);
    const tilt = 0.16, l = (h - 0.38) / Math.cos(tilt), b = k.box('main', w - 0.08, l, 0.14, 0, 0, 0, 0.05); b.rotation.x = -tilt; b.position.set(0, 0.36, -d / 2 + 0.09 + Math.sin(tilt) * l);
  };
  const sunbed = (k, w, d, h) => { // bain de soleil : lattes, dossier relevé vers -z
    const y = 0.3, l = d * 0.62, rise = h - y - 0.1, run = d - l - 0.06, a = Math.atan2(rise, run), len = Math.hypot(rise, run);
    legs4(k, 'main', w, d, y, 0.05, 0.025, false);
    for (const s of [-1, 1]) k.box('main', 0.03, 0.05, d, s * (w / 2 - 0.015), y - 0.05, 0);
    k.box('main', w, 0.02, l, 0, y, d / 2 - l / 2); k.box('second', w - 0.04, 0.05, l - 0.01, 0, y + 0.02, d / 2 - l / 2, 0.02);
    for (const [part, t, up] of [['main', 0.02, 0], ['second', 0.05, 0.02]]) { const m = k.box(part, w - (up ? 0.04 : 0), t, len, 0, 0, 0, up ? 0.02 : 0.002); m.geometry.translate(0, up, -len / 2); m.position.set(0, y + 0.01, d / 2 - l); m.rotation.x = a; }
  };
  const drawerDesk = (k, w, d, h) => { // bureau : bandeau à deux tiroirs sur deux pieds pleins
    k.box('main', w, 0.02, d, 0, h - 0.02, 0, 0.003); k.box('main', w - 0.02, 0.11, d - 0.03, 0, h - 0.13, -0.01);
    for (const s of [-1, 1]) { const x = s * w / 4; k.box('black', w / 2 - 0.016, 0.1, 0.003, x, h - 0.125, d / 2 - 0.0245); k.box('main', w / 2 - 0.024, 0.09, 0.016, x, h - 0.12, d / 2 - 0.016, 0.002); for (const z of [-1, 1]) k.box('main', 0.05, h - 0.02, 0.05, s * (w / 2 - 0.03), 0, z * (d / 2 - 0.04)); k.box('main', 0.02, 0.05, d - 0.1, s * (w / 2 - 0.03), 0.12, 0); }
  };

  const uTable = (k, w, d, h) => { // plateau sur deux cadres en U
    k.box('main', w, 0.032, d, 0, h - 0.032, 0, 0.005);
    for (const s of [-1, 1]) { const x = s * w * 0.36; for (const z of [-1, 1]) k.box('second', 0.045, h - 0.032, 0.045, x, 0, z * (d / 2 - 0.09)); for (const y of [0, h - 0.072]) k.box('second', 0.045, 0.04, d - 0.18, x, y, 0); }
  };
  // Chaise à assise et dossier rembourrés
  const padChair = (k, w, d, h, sy) => chair(k, w, d, h, sy, zb => { k.box('main', w - 0.03, 0.05, d - 0.09, 0, sy - 0.02, 0.02, 0.022); const b = k.box('main', w - 0.09, h - sy - 0.13, 0.04, 0, 0, 0, 0.018); b.rotation.x = -0.1; b.position.set(0, sy + 0.11, zb + 0.025); });
  const sledChair = (k, w, d, h) => { // coque sur piètement luge
    const sy = 0.44;
    for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02), y = 0.012; k.rod('second', 0.011, [x, y, -d / 2 + 0.03], [x, y, d / 2 - 0.02]); k.rod('second', 0.011, [x, y, d / 2 - 0.02], [x - s * 0.04, sy, d / 2 - 0.09]); k.rod('second', 0.011, [x - s * 0.04, sy, d / 2 - 0.09], [x - s * 0.06, sy, -d / 2 + 0.14]); }
    k.rod('second', 0.011, [-w / 2 + 0.02, 0.012, -d / 2 + 0.03], [w / 2 - 0.02, 0.012, -d / 2 + 0.03]);
    k.box('main', w - 0.09, 0.03, d - 0.14, 0, sy, 0.02, 0.013); const l = h - sy - 0.04, b = k.box('main', w - 0.11, l, 0.024, 0, 0, 0, 0.011); b.rotation.x = -0.2; b.position.set(0, sy + 0.02, -d / 2 + 0.02 + Math.sin(0.2) * l);
  };

  // --- Modèles : [nom, largeur, profondeur, hauteur en cm, couleurs, dessin, options] ---
  const defs = {
    ikeaEktorp3: ['Canapé 3 places à accoudoirs ronds', 218, 88, 88, SOFA('#e6dfd0'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.24, roll: true, leg: 0.03, armH: 0.64 })],
    ikeaEktorpChaise: ['Canapé à accoudoirs ronds avec méridienne', 252, 163, 88, SOFA('#e6dfd0'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.24, roll: true, leg: 0.03, armH: 0.64, chaise: 1, base: 0.88 })],
    ikeaKivik3: ['Canapé 3 places à larges accoudoirs', 228, 95, 83, SOFA('#b9b4a9'), (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.24, armH: 0.54, leg: 0.03 })],
    ikeaVimle3: ['Grand canapé 3 places', 241, 98, 83, SOFA('#8f8f8c'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.15, armH: 0.68, seatH: 0.48, leg: 0.04 })],
    ikeaSoderhamn3: ['Canapé 3 places bas et profond', 198, 99, 83, { main: tissu('#d8cdb8'), second: P.metal('#c4c4c2', 'Pieds') }, (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.06, armH: 0.69, seatH: 0.4, leg: 0.14, back: 0.69, backT: 0.1 })],
    ikeaLandskrona3: ['Canapé 3 places sur pieds', 204, 89, 78, SOFA('#97a48c', '#b98a5a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.14, armH: 0.64, seatH: 0.44, leg: 0.17 })],
    ikeaGlostad3: ['Canapé compact 3 places', 178, 78, 68, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.07, armH: 0.57, seatH: 0.41, leg: 0.2 })],
    ikeaGlostadChaise: ['Canapé compact avec méridienne', 171, 146, 68, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.04, armH: 0.57, seatH: 0.41, leg: 0.2, chaise: 1, base: 0.78 })],
    ikeaKlippan: ['Petit canapé 2 places', 177, 88, 66, { main: tissu('#8d8f90'), second: P.metal('#c4c4c2', 'Pieds') }, (k, w, d, h) => couch(k, w, d, h, { seats: 1, arm: 0.2, armH: 0.6, seatH: 0.43, leg: 0.1, back: h, backT: 0.24, loose: false })],
    ikeaFriheten: ["Canapé d'angle convertible (méridienne à droite)", 230, 151, 86, SOFA('#5b5c60'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.11, armH: 0.66, seatH: 0.44, leg: 0.03, back: h * 0.77, chaise: 1, base: 0.88 })],
    ikeaFrihetenLeft: ["Canapé d'angle convertible (méridienne à gauche)", 230, 151, 86, SOFA('#5b5c60'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.11, armH: 0.66, seatH: 0.44, leg: 0.03, back: h * 0.77, chaise: 1, side: -1, base: 0.88 })],

    ikeaPoang: ['Fauteuil en bois et coussin', 68, 82, 100, { main: tissu('#e3d9c6', 'Coussin'), second: P.bois(BOULEAU, 'Structure') }, (k, w, d, h) => { // fauteuil droit à cadre de bois
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.02); for (const z of [-1, 1]) k.box('second', 0.04, 0.56, 0.04, x, 0, z * (d / 2 - 0.02)); k.box('second', 0.05, 0.03, d, s * (w / 2 - 0.025), 0.56, 0, 0.006); k.box('second', 0.03, 0.05, d - 0.06, x, 0.26, 0); }
      k.box('second', w - 0.06, 0.04, d - 0.14, 0, 0.27, 0); k.box('main', w - 0.1, 0.12, d - 0.14, 0, 0.31, 0.06, 0.05);
      const tilt = 0.16, l = (h - 0.4) / Math.cos(tilt), b = k.box('main', w - 0.1, l, 0.12, 0, 0, 0, 0.05); b.rotation.x = -tilt; b.position.set(0, 0.38, -d / 2 + 0.07 + Math.sin(tilt) * l);
    }],
    ikeaPoangRock: ['Fauteuil à bascule', 68, 94, 95, { main: tissu('#48594a', 'Coussin'), second: P.bois(BOULEAU, 'Structure') }, CATALOG.rockingChair.build],
    ikeaStrandmon: ['Fauteuil à oreilles', 82, 96, 101, { main: { ...tissu('#5a5b5f'), mat: 'velours' }, second: P.bois(NOIR, 'Pieds') }, CATALOG.wingChair.build],
    ikeaEktorpChair: ['Fauteuil à accoudoirs ronds', 104, 88, 88, SOFA('#f0ebe0'), (k, w, d, h) => couch(k, w, d, h, { seats: 1, arm: 0.24, roll: true, leg: 0.03, armH: 0.64 })],
    ikeaTullsta: ['Petit fauteuil arrondi', 79, 69, 78, SOFA('#d9cfbd'), (k, w, d, h) => {
      legs4(k, 'second', w * 0.86, d * 0.86, 0.12, 0.05, 0.02);
      k.box('main', w - 0.04, 0.2, d - 0.04, 0, 0.12, 0, 0.09); k.box('main', w - 0.3, 0.14, d - 0.2, 0, 0.3, 0.08, 0.05);
      k.box('main', w, h - 0.14, 0.18, 0, 0.14, -d / 2 + 0.09, 0.085);
      for (const s of [-1, 1]) k.box('main', 0.16, h - 0.27, d - 0.04, s * (w / 2 - 0.08), 0.13, 0.02, 0.075);
    }],

    ikeaLackSide: ["Petite table d'appoint carrée", 55, 55, 45, { main: mur(BLANC, 'Table') }, lack],
    ikeaLackCoffee: ['Table basse simple', 90, 55, 45, { main: P.bois(CHENE, 'Table') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackCoffeeLarge: ['Grande table basse simple', 118, 78, 45, { main: P.bois(CHENE, 'Table') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackTv: ['Petit meuble TV ouvert', 90, 36, 45, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackTvLong: ['Grand meuble TV ouvert', 160, 35, 36, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaBestaTv180: ['Meuble TV sans poignées 180', 180, 42, 39, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaBestaTv240: ['Meuble TV sans poignées 240', 240, 42, 38, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaHemnesTv: ['Meuble TV classique', 148, 47, 57, FACADE(BLANC, '#3a3633'), (k, w, d, h) => {
      const low = 0.28 * h / 0.57;
      chest(k, w - 0.04, d - 0.03, low + 0.08, { rows: [[2, 1]], legs: 0.08, knob: 'round', top: 0.02 });
      for (const x of [-1, 0, 1]) k.box('main', 0.03, h - low - 0.1, d - 0.05, x * (w / 2 - 0.05), low + 0.08, 0);
      k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.005); k.box('main', w - 0.06, h - low - 0.1, 0.01, 0, low + 0.08, -d / 2 + 0.03);
    }],

    ikeaBilly80: ['Bibliothèque blanche 80', 80, 28, 202, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBilly40: ['Bibliothèque blanche 40', 40, 28, 202, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyLow: ['Bibliothèque blanche basse', 80, 28, 106, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyHigh: ['Bibliothèque blanche avec surmeuble', 80, 28, 237, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyOxberg: ['Bibliothèque blanche avec portes', 80, 30, 202, FACADE(), (k, w, d, h) => billy(k, w, d, h, { doors: true, solid: 0.42 })],
    ikeaKallax4: ['Étagère cubes 4 cases (colonne)', 42, 39, 147, OUVERT(), kallax],
    ikeaKallax2x2: ['Étagère cubes 4 cases (carrée)', 77, 39, 77, OUVERT(), kallax],
    ikeaKallax2x4: ['Étagère cubes 8 cases', 77, 39, 147, OUVERT(), kallax],
    ikeaKallax4x2: ['Étagère cubes 8 cases (couchée)', 147, 39, 77, OUVERT(), kallax],
    ikeaKallax3x4: ['Étagère cubes 12 cases', 112, 39, 147, OUVERT(), kallax],
    ikeaKallax4x4: ['Étagère cubes 16 cases', 147, 39, 147, OUVERT(), kallax],
    ikeaKallax5x5: ['Étagère cubes 25 cases', 182, 39, 182, OUVERT(), kallax],
    ikeaBestaLow: ['Meuble bas 2 portes', 120, 42, 64, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaBestaTall: ['Meuble haut étroit', 60, 42, 193, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: rep(Math.round(w / 0.6), [['door', 1], ['door', 2]]) })],
    ikeaEketCube: ['Cube mural', 35, 35, 35, { main: mur(BLANC, 'Cube') }, (k, w, d, h) => shelves(k, w, d, h, 1, 1, { t: 0.014, back: true }), { mount: 'wall', y: 1.3 }],
    ikeaEketFour: ['Étagère murale 4 cases', 70, 35, 70, { main: mur(BLANC, 'Structure') }, (k, w, d, h) => shelves(k, w, d, h, Math.max(1, Math.round(w / 0.35)), Math.max(1, Math.round(h / 0.35)), { t: 0.014, back: true }), { mount: 'wall', y: 1.1 }],
    ikeaLackShelf: ['Étagère murale', 110, 26, 5, { main: mur(BLANC, 'Tablette') }, (k, w, d, h) => k.box('main', w, h, d, 0, 0, 0, 0.002), { mount: 'wall', y: 1.5 }],
    ikeaIvar: ['Étagère en pin', 89, 30, 179, { main: P.bois(PIN, 'Pin') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.box('main', 0.032, h, 0.044, sx * (w / 2 - 0.016), 0, sz * (d / 2 - 0.022)); for (let i = 0; i < 5; i++) k.box('main', 0.018, 0.04, d - 0.08, sx * (w / 2 - 0.016), 0.1 + i * (h - 0.2) / 4, 0); }
      const n = Math.max(2, Math.round(h / 0.4)); for (let i = 0; i < n; i++) k.box('main', w - 0.066, 0.018, d, 0, 0.12 + i * (h - 0.2) / (n - 1), 0);
      k.rod('chrome', 0.004, [-w / 2 + 0.03, 0.35, -d / 2 + 0.01], [w / 2 - 0.03, h * 0.75, -d / 2 + 0.01]); k.rod('chrome', 0.004, [w / 2 - 0.03, 0.35, -d / 2 + 0.01], [-w / 2 + 0.03, h * 0.75, -d / 2 + 0.01]);
    }],
    ikeaHyllis: ['Étagère en métal simple', 60, 27, 140, { main: P.metal('#c3c7c9', 'Acier') }, metalRack],
    ikeaVittsjo: ['Étagère en métal et verre', 100, 36, 175, { main: P.metal('#2a2624', 'Structure') }, (k, w, d, h) => {
      const u = 0.022, n = Math.max(2, Math.round(h / 0.36));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', u, h, u, sx * (w / 2 - u / 2), 0, sz * (d / 2 - u / 2));
      for (let i = 0; i <= n; i++) {
        const y = i === n ? h - u : 0.05 + i * (h - 0.05 - u) / n;
        for (const s of [-1, 1]) { k.box('main', w - 2 * u, u, u, 0, y, s * (d / 2 - u / 2)); k.box('main', u, u, d - 2 * u, s * (w / 2 - u / 2), y, 0); }
        if (i === 0) k.box('main', w - 2 * u, 0.015, d - 2 * u, 0, y + 0.004, 0); else k.box('glass', w - 2 * u, 0.006, d - 2 * u, 0, y + u - 0.006, 0);
      }
    }],
    ikeaMilsbo: ['Vitrine en métal', 73, 42, 175, { main: P.metal('#33363a', 'Structure'), third: P.metal('#33363a', 'Poignées') }, (k, w, d, h) => {
      const u = 0.022, y0 = 0.08;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', u, h, u, sx * (w / 2 - u / 2), 0, sz * (d / 2 - u / 2));
      for (const y of [y0, h - 0.02]) k.box('main', w, 0.02, d, 0, y, 0);
      k.box('main', u, h - y0, u, 0, y0, d / 2 - u / 2); k.box('main', w - 2 * u, h - y0, 0.004, 0, y0, -d / 2 + 0.004);
      for (let i = 1; i < 4; i++) k.box('glass', w - 2 * u, 0.006, d - 0.05, 0, y0 + i * (h - y0) / 4, 0);
      k.box('glass', w - 2 * u, h - y0 - 0.02, 0.004, 0, y0 + 0.01, d / 2 - 0.008); for (const s of [-1, 1]) k.box('glass', 0.004, h - y0 - 0.02, d - 2 * u, s * (w / 2 - 0.008), y0 + 0.01, 0);
      k.handle('third', 0.02, 0.05, 0.02, -0.03, h * 0.55, d / 2);
    }],
    ikeaTrofast: ['Rangement jouets', 99, 44, 56, { main: mur(BLANC, 'Structure'), second: { label: 'Bacs', mat: 'plastique', color: '#7fa7a0', gloss: 0.3 } }, (k, w, d, h) => {
      const n = Math.max(1, Math.round(w / 0.33)), t = 0.02, cw = (w - t) / n;
      for (let i = 0; i <= n; i++) k.box('main', t, h, d, -w / 2 + t / 2 + i * cw, 0, 0);
      for (const y of [0.03, h - t]) k.box('main', w, t, d, 0, y, 0); k.box('main', w, h, 0.008, 0, 0, -d / 2 + 0.004);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + t / 2 + cw * (i + 0.5), rows = i % 3 === 1 ? 1 : 2, ih = h - 0.08;
        for (let j = 0; j < rows; j++) { const bh = ih / rows - 0.02, y = 0.055 + j * ih / rows; k.box('second', cw - 0.06, bh, d - 0.05, x, y, 0.01, 0.015); k.box('second', cw - 0.025, 0.02, d - 0.03, x, y + bh - 0.02, 0.012, 0.006); }
      }
    }],

    ikeaMalmBed140: ['Lit droit 140×200', 156, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBed160: ['Lit droit 160×200', 176, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBed180: ['Lit droit 180×200', 196, 209, 100, LIT(P.bois(CHENE, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBedDrawers: ['Lit droit 160×200 avec 4 tiroirs', 176, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h, { drawers: 2 })],
    ikeaBrimnesBed: ['Lit 160×200 avec rangements', 166, 234, 111, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => {
      const hd = Math.min(0.28, d * 0.15), n0 = k.group.children.length;
      panelBed(k, w, d - hd, Math.min(0.47, h), { foot: Math.min(0.47, h), headT: 0.02, drawers: 2 });
      k.group.children.slice(n0).forEach(m => { m.position.z += hd / 2; });
      const z = -d / 2 + hd / 2; // tête de lit à niches, ouverte vers le matelas
      for (const x of [-w / 2 + 0.01, -w / 6, w / 6, w / 2 - 0.01]) k.box('main', 0.02, h, hd, x, 0, z);
      k.box('main', w, h, 0.01, 0, 0, -d / 2 + 0.005); for (const y of [0.45, 0.78 * h, h - 0.02]) k.box('main', w, 0.02, hd, 0, y, z);
      k.box('main', w / 3, h - 0.47, 0.015, 0, 0.46, z + hd / 2 - 0.008);
    }],
    ikeaSlattum: ['Lit 160×200 matelassé', 164, 206, 85, LIT(tissu('#5e6063', 'Structure')), (k, w, d, h) => {
      panelBed(k, w, d, h * 0.4, { foot: 0.32, headT: 0.05, y0: 0.12, r: 0.015 });
      for (let i = 0; i < 4; i++) k.box('main', w / 4 - 0.004, h - 0.25, 0.07, -w / 2 + w / 4 * (i + 0.5), 0.25, -d / 2 + 0.035, 0.03);
    }],
    ikeaTarva: ['Lit 160×200 en pin', 168, 209, 92, LIT(P.bois(PIN, 'Pin')), (k, w, d, h) => {
      for (const s of [-1, 1]) { k.box('main', 0.055, h, 0.055, s * (w / 2 - 0.0275), 0, -d / 2 + 0.0275); k.box('main', 0.055, 0.32, 0.055, s * (w / 2 - 0.0275), 0, d / 2 - 0.0275); k.box('main', 0.025, 0.12, d - 0.1, s * (w / 2 - 0.03), 0.2, 0); }
      k.box('main', w - 0.1, 0.12, 0.025, 0, 0.2, d / 2 - 0.0275); for (let i = 0; i < 3; i++) k.box('main', w - 0.1, 0.13, 0.022, 0, h - 0.15 - i * 0.2, -d / 2 + 0.0275);
      k.box('main', w - 0.08, 0.02, d - 0.08, 0, 0.23, 0); bedding(k, w - 0.09, d - 0.1, 0.25, 0, 0.01, 2);
    }],
    ikeaHemnesDaybed: ['Lit banquette classique 80/160×200', 209, 89, 83, { ...LIT(mur(BLANC, 'Structure')), third: P.metal('#3a3633', 'Poignées') }, (k, w, d, h) => dayBed(k, w, d, h, { back: h, arms: h, drawers: 3 })],
    ikeaBrimnesDaybed: ['Lit banquette simple 80/160×200', 205, 87, 58, { ...LIT(mur(BLANC, 'Structure')), third: P.metal('#8b8b88', 'Poignées') }, (k, w, d, h) => dayBed(k, w, d, h, { back: h, arms: h, drawers: 2 })],
    ikeaKura: ['Lit enfant réversible 90×200', 99, 209, 116, { main: P.bois(PIN, 'Pin'), second: tissu('#a9c8dc', 'Couette'), third: mur('#ffffff', 'Panneaux') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.05, h, 0.05, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025));
      const y = 0.83 * h / 1.16;
      for (const s of [-1, 1]) {
        k.box('third', 0.012, h - y - 0.02, d - 0.1 - (s > 0 ? 0.45 : 0), s * (w / 2 - 0.02), y, s > 0 ? -0.225 : 0); k.box('main', 0.028, 0.06, d - 0.1, s * (w / 2 - 0.02), y - 0.03, 0);
        k.box('third', w - 0.1, h - y - 0.02, 0.012, 0, y, s * (d / 2 - 0.02)); k.box('main', w - 0.1, 0.06, 0.028, 0, y - 0.03, s * (d / 2 - 0.02)); k.box('main', 0.028, 0.06, d - 0.1, s * (w / 2 - 0.02), 0.02, 0);
      }
      k.box('main', w - 0.07, 0.02, d - 0.07, 0, y, 0); bedding(k, w - 0.1, d - 0.1, y + 0.02);
      for (const z of [d / 2 - 0.1, d / 2 - 0.46]) k.box('main', 0.03, h - 0.02, 0.04, w / 2 - 0.018, 0, z); for (let i = 1; i < 4; i++) k.box('main', 0.028, 0.035, 0.36, w / 2 - 0.018, i * y / 4, d / 2 - 0.28);
    }],
    ikeaSundvik: ['Lit bébé', 67, 125, 85, { main: mur('#ffffff', 'Structure'), second: tissu('#e8d9d2', 'Matelas') }, (k, w, d, h) => {
      for (const s of [-1, 1]) { // têtes pleines, côtés à barreaux
        k.box('main', w, h - 0.1, 0.025, 0, 0.1, s * (d / 2 - 0.0125), 0.01); for (const x of [-1, 1]) k.box('main', 0.04, 0.12, 0.025, x * (w / 2 - 0.02), 0, s * (d / 2 - 0.0125));
        for (const y of [0.18, h - 0.12]) k.box('main', 0.025, 0.04, d - 0.05, s * (w / 2 - 0.02), y, 0);
        const n = Math.round(d / 0.085); for (let i = 1; i < n; i++) k.cyl('main', 0.007, 0.007, h - 0.3, s * (w / 2 - 0.02), 0.2, -d / 2 + i * d / n, 8);
      }
      k.box('main', w - 0.05, 0.02, d - 0.05, 0, 0.28, 0); k.box('second', w - 0.07, 0.1, d - 0.06, 0, 0.3, 0, 0.03);
    }],

    ikeaPax50: ['Armoire blanche 50', 50, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(1) })],
    ikeaPax100Low: ['Armoire blanche 100 basse', 100, 60, 201, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPax100: ['Armoire blanche 100', 100, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPax150: ['Armoire blanche 150', 150, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPaxSliding: ['Armoire blanche 200 portes coulissantes', 200, 66, 236, { main: mur(BLANC, 'Structure et portes'), second: P.metal('#c9cacb', 'Rails') }, slidingWardrobe],
    ikeaKleppstad: ['Armoire simple 3 portes', 117, 55, 176, FACADE(BLANC, '#f6f5f1'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: door(Math.max(1, Math.round(w / 0.39))) })],
    ikeaBrimnesWardrobe: ['Armoire 3 portes avec poignées', 117, 50, 190, FACADE(), (k, w, d, h) => {
      unit(k, w, d, h, { y0: 0.05, cols: door(3) }); k.box('mirror', w / 3 - 0.05, h - 0.14, 0.004, 0, 0.09, d / 2 + 0.001);
    }],

    ikeaMalm6: ['Commode droite 6 tiroirs', 160, 48, 78, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1]] })],
    ikeaMalm4: ['Commode droite 4 tiroirs', 80, 48, 100, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaMalm2: ['Table de chevet droite', 40, 48, 55, { main: mur(BLANC, 'Chevet') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1]] })],
    ikeaHemnes8: ['Commode classique 8 tiroirs', 160, 50, 96, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[4, 0.75], [2, 1], [2, 1]], legs: 0.11, knob: 'round', over: 0.015 })],
    ikeaHemnes3: ['Commode classique 3 tiroirs', 108, 50, 96, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: 0.11, knob: 'round', over: 0.015 })],
    ikeaHemnesNight: ['Table de chevet classique', 46, 35, 70, FACADE('#8f9a86', '#3a3633'), (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.035, h - 0.02, 0.035, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
      k.box('main', w, 0.02, d, 0, h - 0.02, 0, 0.005); k.box('main', w - 0.06, 0.14, d - 0.05, 0, h - 0.16, 0); k.handle('third', 0.03, 0.03, 0.025, 0, h - 0.11, d / 2 - 0.012, 0.012); k.box('main', w - 0.05, 0.018, d - 0.05, 0, 0.25, 0);
    }],
    ikeaMalmVanity: ['Coiffeuse', 120, 41, 78, { main: mur(BLANC, 'Coiffeuse') }, (k, w, d, h) => {
      for (const s of [-1, 1]) k.box('main', 0.05, h, d, s * (w / 2 - 0.025), 0, 0, 0.002); k.box('main', w - 0.1, 0.13, d - 0.01, 0, h - 0.135, -0.005); k.box('glass', w - 0.1, 0.005, d, 0, h - 0.005, 0); k.box('black', w - 0.12, 0.004, 0.003, 0, h - 0.03, d / 2 - 0.009);
    }],

    ikeaLisabo: ['Table à manger', 140, 78, 74, { main: P.bois(BOULEAU, 'Plateau'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => {
      k.box('main', w, 0.022, d, 0, h - 0.022, 0, 0.01); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod('second', 0.024, [sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)], [sx * (w / 2 - 0.11), h - 0.02, sz * (d / 2 - 0.1)], 14);
      for (const s of [-1, 1]) { k.box('second', w - 0.24, 0.05, 0.02, 0, h - 0.072, s * (d / 2 - 0.1)); k.box('second', 0.02, 0.05, d - 0.2, s * (w / 2 - 0.11), h - 0.072, 0); }
    }],
    ikeaVihals: ['Table extensible (fermée)', 120, 74, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.06, inset: 0.04 })],
    ikeaNorden: ['Table à rabats (ouverte)', 152, 80, 74, { main: P.bois(BOULEAU, 'Bouleau') }, (k, w, d, h) => {
      const c = Math.min(0.26, w); k.box('main', c - 0.02, h - 0.1, d - 0.06, 0, 0.08, 0); k.box('main', c, 0.08, d - 0.04, 0, 0, 0);
      for (const e of [-1, 0, 1]) { const pw = e ? (w - c) / 2 - 0.004 : c; k.box('main', pw, 0.02, d, e * (c / 2 + (w - c) / 4), h - 0.02, 0, 0.003); }
      for (const z of [-1, 1]) for (let i = 0; i < 3; i++) { const dh = (h - 0.14) / 3, y = 0.09 + i * dh; k.box('main', c - 0.05, dh - 0.008, 0.012, 0, y, z * (d / 2 - 0.028), 0.003); k.box('black', 0.06, 0.012, 0.004, 0, y + dh * 0.7, z * (d / 2 - 0.021)); }
      for (const s of [-1, 1]) for (const z of [-1, 1]) k.box('main', 0.045, h - 0.02, 0.045, s * (w / 2 - 0.16), 0, z * (d / 2 - 0.12)); for (const s of [-1, 1]) for (const y of [0.05, h - 0.07]) k.box('main', 0.03, 0.045, d - 0.26, s * (w / 2 - 0.16), y, 0);
    }],
    ikeaDocksta: ['Table ronde', 103, 103, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pied') }, CATALOG.diningRound.build],
    ikeaSkogsta: ['Grande table en bois massif', 235, 100, 74, { main: P.bois('#9a6a42', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') }, (k, w, d, h) => {
      k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.006);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.3); for (const z of [-1, 1]) k.box('second', 0.05, h - 0.04, 0.05, x, 0, z * (d / 2 - 0.12)); for (const y of [0, h - 0.08]) k.box('second', 0.05, 0.04, d - 0.24, x, y, 0); }
    }],

    ikeaLisaboChair: ['Chaise en bois clair', 46, 51, 80, { main: P.bois(BOULEAU, 'Assise et dossier'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { const b = k.box('main', w - 0.05, 0.17, 0.016, 0, 0, 0, 0.006); b.rotation.x = -0.12; b.position.set(0, h - 0.18, zb + 0.013); })],
    ikeaStefan: ['Chaise en bois à barreaux', 42, 49, 90, { main: P.bois(NOIR, 'Assise et dossier'), second: P.bois(NOIR, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 3; i++) k.box('main', w - 0.09, 0.055, 0.016, 0, h - 0.08 - i * 0.12, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaTeodores: ['Chaise coque simple', 46, 54, 80, { main: { label: 'Coque', mat: 'plastique', color: '#f2f1ec', gloss: 0.3 }, second: P.metal('#f2f1ec', 'Pieds') }, (k, w, d, h) => {
      k.box('main', w - 0.03, 0.03, d - 0.12, 0, 0.42, 0.03, 0.014); const b = k.box('main', w - 0.05, h - 0.5, 0.022, 0, 0, 0, 0.01); b.rotation.x = -0.2; b.position.set(0, 0.5, -d / 2 + 0.105);
      for (const s of [-1, 1]) { k.rod('main', 0.014, [s * (w / 2 - 0.06), 0.43, -d / 2 + 0.12], [s * (w / 2 - 0.06), 0.52, -d / 2 + 0.1]); for (const z of [-1, 1]) k.rod('second', 0.01, [s * (w / 2 - 0.012), 0, z * (d / 2 - 0.012)], [s * (w / 2 - 0.08), 0.42, z * (d / 2 - 0.13)]); }
    }],
    ikeaOdger: ['Chaise coque arrondie', 45, 51, 81, { main: { label: 'Chaise', mat: 'plastique', color: '#45484c', gloss: 0.1 } }, (k, w, d, h) => {
      k.box('main', w, 0.04, d - 0.1, 0, 0.39, 0.03, 0.018); const b = k.box('main', w - 0.03, h - 0.42, 0.025, 0, 0, 0, 0.012); b.rotation.x = -0.17; b.position.set(0, 0.42, -d / 2 + 0.1);
      for (const sx of [-1, 1]) for (const z of [-1, 1]) k.rod('main', 0.017, [sx * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)], [sx * (w / 2 - 0.06), 0.4, z * (d / 2 - 0.1)]);
    }],
    ikeaKyrre: ['Tabouret', 42, 48, 45, { main: P.bois(BOULEAU, 'Bouleau') }, (k, w, d, h) => {
      const r = Math.min(w, d) * 0.41; k.cyl('main', r, r, 0.022, 0, h - 0.022, 0, 40);
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, x = Math.sin(a), z = Math.cos(a), f = [x * (w / 2 - 0.02) / 0.87, 0.012, z * (d / 2 - 0.02) * (z < 0 ? 1.9 : 1)]; k.rod('main', 0.017, f, [x * r * 0.8, h - 0.05, z * r * 0.8]); k.rod('main', 0.017, [x * r * 0.8, h - 0.05, z * r * 0.8], [x * r * 0.35, h - 0.035, z * r * 0.35]); }
    }],
    ikeaBekvam: ['Marchepied (tabouret)', 43, 39, 50, { main: P.bois('#d3ab78', 'Hêtre') }, (k, w, d, h) => {
      k.box('main', w - 0.04, 0.02, d * 0.55, 0, h - 0.02, -d * 0.2, 0.004); k.box('main', w - 0.06, 0.02, d * 0.5, 0, h / 2 - 0.02, d * 0.24, 0.004);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.012); k.rod('main', 0.017, [x, 0.01, d / 2 - 0.02], [s * (w / 2 - 0.04), h - 0.02, -d * 0.02], 4); k.rod('main', 0.017, [x, 0.01, -d / 2 + 0.02], [s * (w / 2 - 0.04), h - 0.02, -d * 0.4], 4); k.box('main', 0.018, 0.035, d * 0.75, s * (w / 2 - 0.03), h / 2 - 0.055, 0); }
    }],

    ikeaLagkaptenAlex: ['Bureau avec caisson à tiroirs', 140, 60, 73, { main: mur(BLANC, 'Plateau et caissons') }, (k, w, d, h) => {
      k.box('main', w, 0.034, d, 0, h - 0.034, 0, 0.003);
      for (const s of [-1, 1]) { const n0 = k.group.children.length; chest(k, 0.36, d - 0.02, h - 0.034, { rows: [[1, 0.6], [1, 0.6], [1, 0.6], [1, 1], [1, 1]], top: 0.015 }); k.group.children.slice(n0).forEach(m => { m.position.x += s * (w / 2 - 0.19); }); }
    }],
    ikeaAlex: ['Caisson à tiroirs', 36, 58, 70, { main: mur(BLANC, 'Caisson') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 0.6], [1, 0.6], [1, 0.6], [1, 1], [1, 1]], top: 0.018 })],
    ikeaMicke: ['Petit bureau', 105, 50, 75, { main: mur(BLANC, 'Bureau'), third: P.metal('#c9cacb', 'Poignées') }, (k, w, d, h) => {
      const cw = 0.33; k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.003);
      const n0 = k.group.children.length; unit(k, cw, d - 0.02, h - 0.03, { y0: 0.03, cols: [{ f: [['drawer', 0.35], ['door', 1]] }] }); k.group.children.slice(n0).forEach(m => { m.position.x += w / 2 - cw / 2; });
      k.box('main', 0.03, h - 0.03, d - 0.02, -w / 2 + 0.015, 0, 0); k.box('main', w - cw - 0.03, 0.1, d - 0.04, -cw / 2 + 0.015, h - 0.13, 0); k.box('main', w - cw - 0.03, 0.3, 0.015, -cw / 2 + 0.015, h - 0.43, -d / 2 + 0.06);
    }],
    ikeaMalmDesk: ['Bureau avec tablette', 151, 65, 73, { main: mur(BLANC, 'Bureau') }, (k, w, d, h) => { k.box('main', w, 0.05, d, 0, h - 0.05, 0, 0.002); for (const s of [-1, 1]) k.box('main', 0.05, h - 0.05, d, s * (w / 2 - 0.025), 0, 0, 0.002); k.box('main', w - 0.1, h - 0.3, 0.03, 0, 0.25, -d * 0.2); k.box('main', w - 0.12, 0.03, d - 0.05, 0, h - 0.09, 0.01); }],
    ikeaMarkus: ['Chaise de bureau à dossier haut', 62, 60, 140, { main: tissu('#3f4144', 'Assise et dossier'), second: P.metal('#1e1e1f', 'Piètement') }, (k, w, d, h) => {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, r = d / 2 - 0.03, x = Math.sin(a) * r, z = Math.cos(a) * r; k.rod('second', 0.016, [0, 0.11, 0], [x, 0.065, z]); k.sph('black', 0.027, x, 0.03, z); }
      k.cyl('second', 0.026, 0.026, 0.34, 0, 0.1, 0, 14); k.box('main', 0.53, 0.09, 0.5, 0, 0.45, 0.03, 0.04);
      const b = k.box('main', 0.5, h - 0.8, 0.05, 0, 0, 0, 0.022); b.rotation.x = -0.12; b.position.set(0, 0.55, -d / 2 + 0.13);
      const t = k.box('main', 0.42, 0.22, 0.07, 0, 0, 0, 0.03); t.rotation.x = -0.12; t.position.set(0, h - 0.225, -d / 2 + 0.065);
      for (const s of [-1, 1]) { k.box('black', 0.05, 0.03, 0.27, s * (w / 2 - 0.025), 0.68, 0.02, 0.012); k.box('second', 0.022, 0.22, 0.04, s * (w / 2 - 0.03), 0.47, 0.02); }
    }],

    ikeaRaskog: ['Desserte à roulettes', 35, 45, 77, { main: P.metal('#6f8078', 'Desserte'), second: P.metal('#6f8078', 'Structure') }, CATALOG.servingCart.build],
    ikeaForhoja: ['Desserte de cuisine', 100, 43, 90, { main: P.bois(BOULEAU, 'Bouleau'), third: P.metal('#c9cacb', 'Poignées') }, (k, w, d, h) => {
      k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.004); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('main', 0.045, h - 0.09, 0.045, sx * (w / 2 - 0.04), 0.06, sz * (d / 2 - 0.04)); k.sph('black', 0.03, sx * (w / 2 - 0.04), 0.03, sz * (d / 2 - 0.04)); }
      k.box('main', w - 0.12, 0.14, d - 0.06, 0, h - 0.17, 0); for (const s of [-1, 1]) { k.box('main', w / 2 - 0.08, 0.12, 0.015, s * (w / 4 - 0.03), h - 0.16, d / 2 - 0.025, 0.003); k.handle('third', 0.03, 0.03, 0.025, s * (w / 4 - 0.03), h - 0.115, d / 2 - 0.01, 0.012); }
      for (const y of [0.14, 0.44]) for (let i = 0; i < 4; i++) k.box('main', w - 0.09, 0.016, (d - 0.06) / 4 - 0.012, 0, y * h / 0.9, -d / 2 + 0.03 + (d - 0.06) / 4 * (i + 0.5));
    }],
    ikeaTornviken: ['Îlot de cuisine classique', 126, 77, 90, { main: P.bois('#cfa673', 'Plan de travail'), second: mur('#efeadd', 'Structure') }, (k, w, d, h) => island(k, w, d, h, 0.06)],
    ikeaVadholma: ['Îlot de cuisine en bois', 126, 79, 90, { main: P.bois('#cfa673', 'Plan de travail'), second: P.bois(NOIR, 'Structure') }, (k, w, d, h) => island(k, w, d, h, 0.055)],

    ikeaTrones: ['Rangement à chaussures', 52, 18, 39, { main: { label: 'Rangement', mat: 'plastique', color: '#f4f4f1', gloss: 0.4 } }, (k, w, d, h) => {
      k.box('main', w, h - 0.03, d - 0.02, 0, 0, -0.01, 0.025); k.box('main', w, 0.028, d, 0, h - 0.028, 0, 0.012); k.box('black', 0.14, 0.012, 0.003, 0, h - 0.045, d / 2 - 0.019);
    }, { mount: 'wall', y: 0.5 }],
    ikeaBissa: ['Meuble à chaussures étroit', 49, 28, 135, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], y0: 0.02, top: 0.018 })],
    ikeaStall: ['Meuble à chaussures haut', 79, 29, 148, FACADE(), (k, w, d, h) => { const y = 0.13; for (const s of [-1, 1]) for (const z of [-1, 1]) k.box('main', 0.03, y, 0.03, s * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)); chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: y, knob: 'round', top: 0.02 }); }],
    ikeaHemnesShoes: ['Meuble à chaussures classique', 107, 22, 101, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1]], legs: 0.13, knob: 'round', over: 0.01 })],
    ikeaMackapar: ["Banc d'entrée", 100, 37, 52, { main: mur(BLANC, 'Banc') }, (k, w, d, h) => {
      k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.004); for (const s of [-1, 1]) k.box('main', 0.025, h - 0.025, d - 0.01, s * (w / 2 - 0.0125), 0, 0); k.box('main', w - 0.05, 0.02, d - 0.03, 0, 0.06, 0); k.box('main', w - 0.05, h - 0.03, 0.01, 0, 0, -d / 2 + 0.01);
      for (const s of [-1, 1]) { const x = s * (w / 4 - 0.012); k.box('main', w / 2 - 0.015, h - 0.12, 0.012, x, 0.085, d / 2 - (s < 0 ? 0.035 : 0.018)); k.cyl('black', 0.018, 0.018, 0.003, 0, 0, 0, 20).rotation.x = Math.PI / 2; k.group.children.at(-1).position.set(x + s * w * 0.17, h * 0.52, d / 2 - (s < 0 ? 0.0285 : 0.0115)); }
    }],

    ikeaHektar: ['Lampadaire en métal', 53, 34, 181, { main: P.metal('#3b3d40', 'Lampe') }, (k, w, d, h) => {
      const r = Math.min(0.1575, w * 0.3), x0 = -w / 2 + d / 2, x1 = w / 2 - r;
      k.cyl('main', d / 2, d / 2, 0.025, x0, 0, 0, 40); k.cyl('main', 0.011, 0.011, h - 0.06, x0, 0.02, 0, 12); k.rod('main', 0.011, [x0, h - 0.045, 0], [x1, h - 0.045, 0]);
      const y = h - 0.3; k.lathe('main', [[r, 0], [r * 0.95, 0.08], [r * 0.7, 0.16], [r * 0.3, 0.2], [0.03, 0.21], [0.03, 0.25], [0.001, 0.25], [0.02, 0.2], [r * 0.66, 0.15], [r * 0.92, 0.07], [r * 0.98, 0]], x1, y, 0); k.sph('light', 0.045, x1, y + 0.07, 0);
    }],
    ikeaFado: ['Lampe à poser ronde', 25, 25, 24, { main: { label: 'Socle', mat: 'plastique', color: '#f4f2ec', gloss: 0.4 } }, (k, w, d, h) => { k.cyl('main', w * 0.22, w * 0.26, 0.02, 0, 0, 0, 28); k.sph('light', 0.5, 0, 0.012 + (h - 0.012) / 2, 0, w, h - 0.012, d); }, { mount: 'surface' }],
    ikeaHovet: ['Grand miroir', 78, 4, 196, { main: P.metal('#c9cacb', 'Cadre') }, (k, w, d, h) => mirrorOf(k, w, d, h, 0.012), { mount: 'wall', y: 0.1 }],
    ikeaNissedal: ['Miroir rectangulaire', 65, 4, 150, { main: mur('#ffffff', 'Cadre') }, (k, w, d, h) => mirrorOf(k, w, d, h, 0.03), { mount: 'wall', y: 0.4 }],
    ikeaLindbyn: ['Miroir rond', 80, 4, 80, { main: P.metal('#1e1e1f', 'Cadre') }, (k, w, d, h) => { const f = k.disc('main', 0.5, d * 0.8, 0, 0, 0); f.scale.set(w, h, 1); f.position.set(0, h / 2, -d * 0.1); const g = k.disc('mirror', 0.5, 0.004, 0, 0, 0); g.scale.set(w - 0.024, h - 0.024, 1); g.position.set(0, h / 2, d * 0.3 + 0.001); }, { mount: 'wall', y: 1.1 }],

    // --- Deuxième série (décembre 2026) ---
    ikeaEketCube25: ['Cube mural peu profond', 35, 25, 35, { main: mur('#e3d8c4', 'Cubes') }, cubes(['o']), { mount: 'wall', y: 1.3 }],
    ikeaEketCubeFloor: ['Cube à poser', 35, 35, 35, { main: mur(BLANC, 'Cubes') }, cubes(['o'])],
    ikeaEketDoor: ['Cube mural avec porte', 35, 35, 35, { main: P.bois('#7a573c', 'Cubes') }, cubes(['p']), { mount: 'wall', y: 1.3 }],
    ikeaEketGlass: ['Cube mural avec porte vitrée', 35, 35, 35, { main: mur(BLANC, 'Cubes') }, cubes(['v']), { mount: 'wall', y: 1.3 }],
    ikeaEketDrawers: ['Cube à 2 tiroirs', 35, 35, 35, { main: mur(BLANC, 'Cubes') }, cubes(['t'])],
    ikeaEketMedia: ['Cube large ouvert', 70, 35, 35, { main: P.bois('#7a573c', 'Cubes') }, cubes(['O'])],
    ikeaEketDrawersWide: ['Cube large à 2 tiroirs', 70, 35, 35, { main: mur('#55585b', 'Cubes') }, cubes(['T'])],
    ikeaEketDoorTall: ['Cube haut avec porte', 35, 35, 70, { main: mur(BLANC, 'Cubes') }, cubes(['P', ' '])],
    ikeaEketDoors: ['Cube double avec 2 portes', 70, 35, 70, { main: P.bois('#7a573c', 'Cubes') }, cubes(['PP', '  '])],
    ikeaEketFourFloor: ['Cube 4 cases à poser', 70, 35, 70, { main: mur('#55585b', 'Cubes') }, cubes(['oo', 'oo'])],
    ikeaEketRow2: ['Cubes muraux avec 2 tiroirs, 2 en ligne', 70, 35, 35, { main: mur(BLANC, 'Cubes') }, cubes(['ot']), { mount: 'wall', y: 1.1 }],
    ikeaEketRow4: ['Cubes muraux, 4 en ligne', 140, 35, 35, { main: mur('#e3d8c4', 'Cubes') }, cubes(['oooo']), { mount: 'wall', y: 1.2 }],
    ikeaEketRow6: ['Cubes muraux, 6 en ligne', 210, 35, 35, { main: P.bois('#7a573c', 'Cubes') }, cubes(['popopo']), { mount: 'wall', y: 0.4 }],
    ikeaEketRow8: ['Cubes muraux avec portes, 8 en ligne', 280, 35, 35, { main: mur(BLANC, 'Cubes') }, cubes(['ppooppoo']), { mount: 'wall', y: 0.4 }],
    ikeaEketWall5: ['Composition murale de cubes 175', 175, 35, 70, { main: mur(BLANC, 'Cubes') }, cubes(['opo.o', '.o.po']), { mount: 'wall', y: 1 }],
    ikeaEketShelf3: ['Étagère murale peu profonde, 6 cubes', 70, 25, 105, { main: P.bois('#7a573c', 'Cubes') }, cubes(['oo', 'oo', 'oo']), { mount: 'wall', y: 0.8 }],
    ikeaEketShelf5: ['Étagère murale peu profonde, 10 cubes', 70, 25, 175, { main: P.bois('#7a573c', 'Cubes') }, cubes(['oo', 'oo', 'oo', 'oo', 'oo']), { mount: 'wall', y: 0.3 }],
    ikeaEketLegs1: ['Cubes sur pieds, colonne', 35, 35, 80, { main: mur(BLANC, 'Cubes'), second: P.bois(BOULEAU, 'Pieds') }, cubes(['o', 'p'], 0.1)],
    ikeaEketLegs2: ['Cubes sur pieds, 4 cases', 70, 35, 80, { main: P.bois('#7a573c', 'Cubes'), second: P.metal(NOIR, 'Pieds') }, cubes(['op', 'to'], 0.1)],
    ikeaEketLegs4: ['Cubes sur pieds, buffet 140', 140, 35, 80, { main: mur('#55585b', 'Cubes'), second: P.bois(BOULEAU, 'Pieds') }, cubes(['oopp', 'ttoo'], 0.1)],
    ikeaEketLow2: ['Cubes à poser avec portes 70', 70, 35, 72, { main: mur(BLANC, 'Cubes') }, cubes(['oo', 'pp'], 0.02)],
    ikeaEketLow3: ['Cubes à poser avec portes 105', 105, 35, 72, { main: mur(BLANC, 'Cubes') }, cubes(['opo', 'pop'], 0.02)],
    ikeaEketTall3: ['Cubes à poser, 9 cases', 105, 35, 107, { main: P.bois('#7a573c', 'Cubes') }, cubes(['opo', 'oto', 'pop'], 0.02)],
    ikeaEketLow8: ['Cubes à poser, long buffet 280', 280, 35, 72, { main: mur(BLANC, 'Cubes') }, cubes(['ooppooot', 'ppoottoo'], 0.02)],

    ikeaEktorp2: ['Canapé 2 places à accoudoirs ronds', 179, 88, 88, SOFA('#e6dfd0'), (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.24, roll: true, leg: 0.03, armH: 0.64 })],
    ikeaVimle4: ['Grand canapé 4 places avec méridienne', 322, 164, 83, SOFA('#cfc4b0'), (k, w, d, h) => couch(k, w, d, h, { seats: 4, arm: 0.15, armH: 0.68, seatH: 0.48, leg: 0.04, chaise: 1, base: 0.98 })],
    ikeaSoderhamn4: ['Canapé 4 places bas avec méridienne', 285, 151, 83, { main: tissu('#c9b79d'), second: P.metal('#c4c4c2', 'Pieds') }, (k, w, d, h) => couch(k, w, d, h, { seats: 3, arm: 0.06, armH: 0.69, seatH: 0.4, leg: 0.14, back: 0.69, backT: 0.1, chaise: 1, base: 0.99 })],
    ikeaLandskrona2: ['Canapé 2 places sur pieds', 166, 93, 80, SOFA('#7d4a3c', '#b98a5a'), (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.14, armH: 0.64, seatH: 0.47, leg: 0.17 })],
    ikeaJattebo3: ['Canapé modulable 3 places', 240, 95, 71, SOFA('#8b8a4e'), (k, w, d, h) => couch(k, w, d, h, { seats: 3, arm: 0.12, armH: 0.6, seatH: 0.43, leg: 0.03 })],
    ikeaGlostad2: ['Canapé compact 2 places', 121, 78, 68, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.07, armH: 0.57, seatH: 0.41, leg: 0.2 })],
    ikeaFriheten3: ['Canapé convertible 3 places (fermé)', 225, 105, 83, SOFA('#5b5c60'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.11, armH: 0.64, seatH: 0.44, leg: 0.03 })],
    ikeaHammarn: ['Banquette convertible (fermée)', 128, 85, 78, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { seats: 1, arm: 0.02, armH: 0.3, seatH: 0.42, leg: 0.2, back: h, loose: false })],

    ikeaEkenaset: ['Fauteuil bas à structure en bois', 64, 78, 76, { main: tissu('#ddd2bf', 'Coussins'), second: P.bois('#a9764a', 'Structure') }, woodChair],
    ikeaGlostadPouf: ['Repose-pieds compact', 68, 58, 41, SOFA('#55565a'), (k, w, d, h) => { legs4(k, 'second', w, d, 0.2, 0.06, 0.02, false); k.box('main', w, h - 0.2, d, 0, 0.2, 0, 0.05); }],

    ikeaGladom: ["Petite table d'appoint avec plateau", 45, 45, 53, { main: P.metal('#1e1e1f', 'Table') }, (k, w, d, h) => { k.cyl('main', w / 2, w / 2, 0.012, 0, h - 0.06, 0, 40).scale.z = d / w; const r = k.torus('main', w / 2 - 0.006, 0.006, 0, h - 0.02, 0); r.scale.y = d / w; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; k.rod('main', 0.008, [Math.cos(a) * w * 0.42, 0, Math.sin(a) * d * 0.42], [Math.cos(a) * w * 0.42, h - 0.05, Math.sin(a) * d * 0.42]); } }],
    ikeaBorgeby: ['Table basse ronde en bouleau', 70, 70, 42, { main: P.bois(BOULEAU, 'Bouleau') }, roundLow()],
    ikeaVittsjoCoffee: ['Table basse ronde en verre', 75, 75, 45, { main: P.metal('#d8cdb8', 'Structure') }, roundLow(true)],
    ikeaIdanasCoffee: ['Table basse de style ancien', 107, 55, 49, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => { table(k, w, d, h, { leg: 0.06, inset: 0.05, apron: 0.09 }); k.box('second', w - 0.1, 0.02, d - 0.1, 0, 0.12, 0); }],
    ikeaLackTv120: ['Meuble TV ouvert 120', 120, 35, 36, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaBestaTv120: ['Meuble TV sans poignées 120', 120, 42, 48, { main: mur(BLANC, 'Structure et façades') }, box(door(2))],
    ikeaBestaTvOpen: ['Meuble TV à niches 180', 180, 40, 38, { main: mur(BLANC, 'Structure') }, box(rep(3, [['open']]))],
    ikeaFjallboTv: ['Meuble TV industriel', 150, 36, 54, { main: P.metal(NOIR, 'Structure'), second: P.bois('#a9764a', 'Tablettes') }, industrial(2)],
    ikeaBrimnesTv: ['Meuble TV à portes vitrées 180', 180, 41, 53, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.04, cols: [{ f: [['open', 0.5], ['glass', 1]] }, { f: [['open', 0.5], ['drawer', 1]] }, { f: [['open', 0.5], ['glass', 1]] }] })],
    ikeaBrimnesTv120: ['Meuble TV à portes vitrées 120', 120, 41, 53, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.04, cols: rep(2, [['open', 0.5], ['glass', 1]]) })],
    ikeaByas: ['Meuble TV brillant 160', 160, 42, 45, { main: mur(BLANC, 'Structure et façades') }, box([{ f: [['door']] }, { s: 1.6, f: [['open']] }, { f: [['door']] }])],
    ikeaVihalsTv: ['Meuble TV à tiroirs 146', 146, 37, 50, { main: mur(BLANC, 'Structure et façades') }, box(rep(2, [['open', 0.6], ['drawer', 1]]))],
    ikeaHaugaTv: ['Grand meuble TV à tiroirs 206', 206, 46, 54, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.12, base: 'legs', legs: 'main', cols: [{ f: [['drawer'], ['drawer']] }, { s: 1.4, f: [['open'], ['open']] }, { f: [['drawer'], ['drawer']] }] })],
    ikeaIdanasTv: ['Meuble TV de style ancien', 162, 40, 63, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', legs: 'main', cols: [{ f: [['door']] }, { s: 1.4, f: [['open'], ['drawer']] }, { f: [['doorL']] }] })],
    ikeaHavstaTv: ['Meuble TV en pin massif', 160, 47, 62, FACADE('#b9ae9c', '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: [{ f: [['door']] }, { s: 1.4, f: [['open'], ['drawer']] }, { f: [['doorL']] }] })],
    ikeaRadmansoTv: ['Meuble TV en noyer à tiroirs', 176, 48, 66, { main: P.bois('#7a573c', 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.16, base: 'legs', legs: 'main', cols: rep(2, [['open', 0.6], ['drawer', 1]]) })],
    ikeaTonstadTv: ['Meuble TV en chêne à portes coulissantes', 178, 37, 55, { main: P.bois(CHENE, 'Structure et portes') }, slidingUnit(0.1)],
    ikeaStockholmTv: ['Meuble TV en chêne strié', 179, 42, 56, { main: P.bois('#c89f6c', 'Structure et portes') }, slidingUnit(0.14, 0.03)],
    ikeaFryksasTv: ['Meuble TV en rotin', 157, 41, 49, { main: P.bois(CHENE, 'Structure'), second: { label: 'Rotin', mat: 'osier', color: '#d8b98a', gloss: 0 } }, (k, w, d, h) => { legs4(k, 'main', w, d, 0.12, 0.04, 0.02, false); k.box('main', w, 0.025, d, 0, h - 0.025, 0); k.box('second', w - 0.01, h - 0.145, d - 0.015, 0, 0.12, -0.005, 0.01); for (const x of [-1, 1]) k.box('black', 0.004, h - 0.17, 0.004, x * w / 6, 0.13, d / 2 - 0.013); }],

    ikeaBilly40Low: ['Bibliothèque blanche basse étroite', 40, 28, 106, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBilly160: ['Bibliothèque blanche 160', 160, 28, 202, { main: mur(BLANC, 'Structure') }, billyRow(2)],
    ikeaBilly200: ['Bibliothèque blanche 200 avec surmeubles', 200, 28, 237, { main: mur(BLANC, 'Structure') }, billyRow(3)],
    ikeaKallax2x1: ['Étagère cubes 2 cases', 77, 39, 41, OUVERT(), kallax],
    ikeaKallaxStand: ['Étagère cubes 8 cases sur pieds', 147, 39, 94, { ...OUVERT(), third: P.metal(NOIR, 'Pieds') }, (k, w, d, h) => { const y = Math.min(0.17, h * 0.2), n0 = k.group.children.length; kallax(k, w, d, h - y); k.group.children.slice(n0).forEach(m => { m.position.y += y; }); legs4(k, 'third', w, d, y, 0.03, 0.014, false); for (const s of [-1, 1]) k.box('third', w - 0.04, 0.02, 0.02, 0, y - 0.02, s * (d / 2 - 0.03)); }],
    ikeaBaggebo: ['Étagère fine en métal grillagé', 50, 25, 160, { main: P.metal(BLANC, 'Structure') }, (k, w, d, h) => { legs4(k, 'main', w, d, h, 0.012, 0.012, false); const n = Math.max(2, Math.round(h / 0.36)); for (let i = 0; i <= n; i++) k.box('main', w - 0.02, 0.014, d - 0.02, 0, 0.08 + i * (h - 0.1) / n, 0); }],
    ikeaHyllisLow: ['Étagère en métal basse', 60, 27, 74, { main: P.metal('#c3c7c9', 'Acier') }, metalRack],
    ikeaIvarCabinet: ['Meuble en pin à 2 portes', 80, 30, 83, { main: P.bois(PIN, 'Pin') }, box(door(2))],
    ikeaTonstadShelf: ['Bibliothèque en chêne', 82, 37, 201, { main: P.bois(CHENE, 'Structure') }, box(rep(1, [['open'], ['open'], ['open'], ['open'], ['open']]))],
    ikeaIdanasShelf: ['Bibliothèque de style ancien', 81, 39, 211, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', legs: 'main', cols: rep(1, [['open'], ['open'], ['open'], ['open'], ['drawer', 0.8]]) })],
    ikeaIdanasGlass: ['Vitrine de style ancien', 81, 39, 211, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', legs: 'main', cols: rep(1, [['glass', 5], ['drawer', 1]]) })],
    ikeaIdanasBuffet: ['Buffet de style ancien', 124, 50, 95, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', legs: 'main', cols: door(2).map(c => ({ f: [['drawer', 0.35], ...c.f] })) })],
    ikeaHavstaLow: ['Meuble bas en pin massif', 81, 47, 89, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: door(2) })],
    ikeaHavstaBuffet: ['Buffet en pin massif', 121, 47, 89, FACADE('#b9ae9c', '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: [...door(2), { f: [['drawer'], ['drawer'], ['drawer']] }] })],
    ikeaHavstaGlass: ['Vitrine basse en pin massif', 81, 37, 134, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: [{ f: [['glass']] }, { f: [['glass']] }] })],
    ikeaHavstaTall: ['Vaisselier en pin massif', 81, 47, 212, FACADE('#b9ae9c', '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: [{ f: [['glass', 1.4], ['door', 1]] }, { f: [['glass', 1.4], ['doorL', 1]] }] })],
    ikeaHaugaBuffet: ['Buffet à portes et tiroirs', 140, 46, 84, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.12, base: 'legs', legs: 'main', cols: [...door(2), { f: [['drawer'], ['drawer'], ['drawer']] }] })],
    ikeaVihalsBuffet: ['Buffet simple 140', 140, 37, 75, { main: mur(BLANC, 'Structure et façades') }, box(door(3))],
    ikeaVihalsShelf: ['Étagère double 10 tablettes', 95, 37, 200, { main: mur(BLANC, 'Structure') }, box(rep(2, [['open'], ['open'], ['open'], ['open'], ['open'], ['open']]))],
    ikeaVihalsShelfLow: ['Étagère double basse', 95, 37, 90, { main: mur(BLANC, 'Structure') }, box(rep(2, [['open'], ['open'], ['open']]))],
    ikeaVihalsSliding: ['Meuble bas à portes coulissantes', 95, 47, 90, { main: mur(BLANC, 'Structure et portes') }, slidingUnit(0.03)],
    ikeaFjallboBuffet: ['Buffet industriel à portes grillagées', 111, 47, 95, { main: P.metal(NOIR, 'Structure'), second: P.bois('#a9764a', 'Tablettes') }, industrial(2, true)],
    ikeaStockholmCabinet: ['Meuble haut en chêne à 2 portes', 80, 40, 126, { main: P.bois('#c89f6c', 'Structure et portes') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.16, base: 'legs', legs: 'main', cols: door(2) })],

    ikeaNeiden90: ['Lit simple en pin 90×200', 94, 205, 65, LIT(P.bois(PIN, 'Pin')), pineBed(1)],
    ikeaNeiden140: ['Lit en pin 140×200', 144, 205, 65, LIT(P.bois(PIN, 'Pin')), pineBed(2)],
    ikeaBrimnesLow: ['Lit 160×200 à tiroirs, sans tête de lit', 166, 206, 47, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h, { foot: h - 0.15, headT: 0.02, drawers: 2 })],
    ikeaKleppstadBed: ['Lit 140×200 à tête en tissu', 146, 207, 86, { ...LIT(mur(BLANC, 'Structure')), third: tissu('#d9cdb8', 'Tête de lit') }, (k, w, d, h) => { panelBed(k, w, d, h, { foot: 0.32 }); k.box('third', w - 0.08, h - 0.45, 0.02, 0, 0.42, -d / 2 + 0.07, 0.01); }],
    ikeaIdanasBed: ['Lit coffre matelassé 160×200', 170, 224, 120, LIT(tissu('#d8ccb8', 'Structure')), (k, w, d, h) => { panelBed(k, w, d, h, { foot: 0.39, headT: 0.1, y0: 0.05, r: 0.03 }); for (let i = 1; i < 6; i++) k.box('main', 0.008, h - 0.6, 0.006, -w / 2 + w * i / 6, 0.56, -d / 2 + 0.103); }],
    ikeaTuffingBunk: ['Lits superposés en métal bas 90×200', 96.5, 207, 130.5, { ...CATALOG.bunkBed.parts, main: P.metal('#45484c', 'Structure') }, CATALOG.bunkBed.build],
    ikeaMydal: ['Lits superposés en pin 90×200', 97, 206, 157, CATALOG.bunkBed.parts, CATALOG.bunkBed.build],
    ikeaStora: ['Lit mezzanine en bois 140×200', 152, 213, 214, { ...CATALOG.loftBed.parts, main: P.bois(PIN, 'Structure') }, CATALOG.loftBed.build],

    ikeaPax175: ['Dressing ouvert 175', 175, 58, 201, { main: mur(BLANC, 'Structure'), second: tissu('#8d99a6', 'Vêtements') }, openWardrobe],
    ikeaPaxSliding150: ['Armoire blanche 150 portes coulissantes', 150, 66, 201, { main: mur(BLANC, 'Structure et portes'), second: P.metal('#c9cacb', 'Rails') }, slidingWardrobe],
    ikeaKleppstad2: ['Armoire simple 2 portes', 79, 55, 176, FACADE(BLANC, '#f6f5f1'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: door(2) })],
    ikeaKleppstadSliding: ['Armoire simple à portes coulissantes', 117, 55, 176, { main: mur(BLANC, 'Structure et portes') }, slidingUnit(0.06)],
    ikeaBrimnes2: ['Armoire 2 portes avec poignées', 78, 50, 190, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.05, cols: door(2) })],
    ikeaLastare80: ['Armoire 80 avec 2 portes', 80, 62, 201, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(2) })],
    ikeaLastare120: ['Armoire 120 avec 3 portes', 120, 62, 201, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(3) })],
    ikeaVihalsWardrobe: ['Armoire droite 2 portes', 105, 57, 200, { main: mur(BLANC, 'Structure et façades') }, box(door(2))],
    ikeaHaugaSliding: ['Armoire à portes coulissantes 118', 118, 55, 199, { main: mur(BLANC, 'Structure et portes') }, slidingUnit(0.12)],
    ikeaVisthus: ['Armoire bicolore à tiroirs', 122, 59, 216, FACADE('#8a8d90'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: [{ s: 2, f: [['doors', 3], ['drawer', 0.6]] }, { f: [['door', 1.2], ['drawer', 0.6], ['drawer', 0.6], ['drawer', 0.6]] }] })],
    ikeaIdanasWardrobe: ['Grande armoire de style ancien', 180, 59, 211, FACADE(BLANC, '#3a3633'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.1, base: 'legs', legs: 'main', cols: door(4) })],

    ikeaHemnes6: ['Commode classique haute 6 tiroirs', 108, 50, 131, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 0.75], [1, 1], [1, 1], [1, 1], [1, 1]], legs: 0.11, knob: 'round', over: 0.015 })],
    ikeaBrimnes3: ['Commode 3 tiroirs avec poignées', 78, 46, 95, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], knob: 'bar' })],
    ikeaBrimnes4: ['Commode 4 tiroirs avec poignées', 78, 46, 124, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]], knob: 'bar' })],
    ikeaBrimnes4Narrow: ['Chiffonnier étroit 4 tiroirs', 39, 46, 124, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]], knob: 'bar' })],
    ikeaBrimnesNight: ['Table de chevet avec niche', 39, 41, 53, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.03, cols: rep(1, [['open'], ['drawer']]) })],
    ikeaStorklinta6: ['Commode sans poignées 6 tiroirs', 140, 50, 75, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1]] })],
    ikeaStorklinta6Tall: ['Commode sans poignées haute 6 tiroirs', 70, 50, 120, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 0.8], [1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaStorklinta4: ['Commode sans poignées 4 tiroirs', 70, 50, 98, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaStorklinta3: ['Commode sans poignées 3 tiroirs', 70, 50, 75, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]] })],
    ikeaStorklinta5: ['Chiffonnier sans poignées 5 tiroirs', 40, 50, 120, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaStorklinta2: ['Table de chevet sans poignées', 40, 50, 53, { main: mur(BLANC, 'Chevet') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1]] })],
    ikeaRast: ['Petite commode en pin 3 tiroirs', 60, 35, 59, { main: P.bois(PIN, 'Pin'), third: P.bois(PIN, 'Boutons') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: 0.06, knob: 'round' })],
    ikeaRadmanso6: ['Commode en noyer 6 tiroirs', 159, 48, 81, { main: P.bois('#7a573c', 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1]], legs: 0.14 })],
    ikeaRadmanso3: ['Commode en noyer 3 tiroirs', 90, 48, 81, { main: P.bois('#7a573c', 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: 0.14 })],
    ikeaIdanas6: ['Commode de style ancien 6 tiroirs', 162, 50, 95, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1]], legs: 0.1, knob: 'round', over: 0.01 })],
    ikeaIdanas4: ['Commode de style ancien 4 tiroirs', 104, 50, 118, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]], legs: 0.1, knob: 'round', over: 0.01 })],
    ikeaHauga3: ['Commode sur pieds 3 tiroirs', 70, 46, 84, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: 0.12, knob: 'bar' })],
    ikeaVihals4: ['Commode simple 4 tiroirs', 70, 47, 90, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaVihals6: ['Commode simple haute 6 tiroirs', 70, 47, 120, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaGullaberg8: ['Grande commode 8 tiroirs', 168, 48, 100, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1], [2, 1]], knob: 'round' })],
    ikeaLillberget5: ['Commode peu profonde 5 tiroirs', 70, 43, 108, FACADE(), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]], knob: 'bar' })],

    ikeaSandsberg: ['Petite table carrée', 67, 67, 73, { main: mur(NOIR, 'Plateau'), second: P.metal(NOIR, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { t: 0.02, leg: 0.03, inset: 0.03, apron: 0.04 })],
    ikeaVihalsBar: ['Table haute', 125, 74, 92, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.06, inset: 0.04 })],

    ikeaKarskar: ['Chaise en bois exotique', 43, 49, 85, { main: P.bois('#a86f42', 'Assise et dossier'), second: P.bois('#a86f42', 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 2; i++) k.box('main', w - 0.09, 0.08, 0.016, 0, h - 0.1 - i * 0.16, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaSandsbergChair: ['Chaise simple en métal', 45, 45, 76, { main: mur(NOIR, 'Assise et dossier'), second: P.metal(NOIR, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 1; i++) k.box('main', w - 0.09, 0.12, 0.016, 0, h - 0.1 - i * 0.16, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaGunde: ['Chaise pliante en métal', 41, 45, 78, CATALOG.foldingChair.parts, CATALOG.foldingChair.build],
    ikeaMarius: ['Tabouret empilable en métal', 40, 40, 45, { main: { label: 'Assise', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 }, second: P.metal('#1e1e1f', 'Pieds') }, (k, w, d, h) => { const s = k.cyl('main', w * 0.4, w * 0.4, 0.025, 0, h - 0.025, 0, 36); s.scale.z = d / w; for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod('second', 0.01, [x * (w / 2 - 0.012), 0, z * (d / 2 - 0.012)], [x * w * 0.24, h - 0.02, z * d * 0.24]); }],

    ikeaAlexDesk: ['Bureau à 2 tiroirs 132', 132, 58, 76, { main: mur(BLANC, 'Bureau') }, drawerDesk],
    ikeaAlexDeskSmall: ['Bureau à 2 tiroirs 100', 100, 48, 76, { main: mur(BLANC, 'Bureau') }, drawerDesk],
    ikeaLinnmon: ['Bureau simple sur 4 pieds', 100, 60, 74, { main: mur(BLANC, 'Plateau'), second: P.metal(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.04, inset: 0.04, apron: 0, round: true })],
    ikeaTorald: ['Très petit bureau', 65, 40, 75, { main: mur(BLANC, 'Plateau'), second: P.metal(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.04, inset: 0.04, apron: 0, round: true })],
    ikeaTrotten: ['Bureau assis-debout électrique (position assise)', 160, 80, 71, { main: mur(BLANC, 'Plateau'), second: P.metal(BLANC, 'Pieds') }, (k, w, d, h) => { k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.004); for (const s of [-1, 1]) { const x = s * (w / 2 - 0.25); k.box('second', 0.07, 0.03, d - 0.06, x, 0, 0, 0.006); k.box('second', 0.08, h - 0.055, 0.05, x, 0.03, 0, 0.004); k.box('second', 0.05, 0.04, d - 0.2, x, h - 0.065, 0); } k.box('second', w - 0.5, 0.04, 0.05, 0, h - 0.065, 0); }],
    ikeaFlintan: ['Chaise de bureau à accoudoirs', 71, 71, 114, CATALOG.officeChair.parts, CATALOG.officeChair.build],

    ikeaSmastadWardrobe: ['Armoire enfant avec 3 tiroirs', 60, 57, 181, { main: mur(BLANC, 'Structure et façades') }, box(rep(1, [['doors', 2], ['drawer', 0.5], ['drawer', 0.5], ['drawer', 0.5]]))],
    ikeaSmastadWardrobeLow: ['Petite armoire enfant', 60, 57, 123, { main: mur(BLANC, 'Structure et façades') }, box(rep(1, [['doors']]))],
    ikeaSmastad3: ['Commode enfant 3 tiroirs', 60, 57, 63, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]] })],
    ikeaSmastad6: ['Commode enfant haute 6 tiroirs', 60, 57, 123, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaSmastadBench: ['Banc coffre à jouets', 90, 52, 48, { main: mur(BLANC, 'Banc') }, (k, w, d, h) => { k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.004); for (const s of [-1, 1]) k.box('main', 0.02, h - 0.03, d - 0.02, s * (w / 2 - 0.01), 0, 0); k.box('main', w - 0.04, h - 0.03, 0.01, 0, 0, -d / 2 + 0.02); k.box('main', w - 0.06, h - 0.12, d - 0.06, 0, 0.04, 0.02, 0.006); k.box('black', 0.2, 0.025, 0.004, 0, h - 0.14, d / 2 - 0.009); }],
    ikeaFlisat: ['Table de jeu enfant en pin', 83, 58, 48, { main: P.bois(PIN, 'Pin'), second: P.bois(PIN, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.045, inset: 0.05, apron: 0.1 })],
    ikeaLatt: ['Petite table enfant', 63, 48, 45, { main: mur(BLANC, 'Plateau'), second: P.bois(PIN, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { t: 0.018, leg: 0.035, inset: 0.02, apron: 0.05 })],
    ikeaTrogen: ['Marchepied enfant', 40, 38, 33, { main: P.bois('#e8b93c', 'Marchepied') }, (k, w, d, h) => { k.box('main', w, 0.02, d * 0.55, 0, h - 0.02, -d * 0.225, 0.004); k.box('main', w - 0.04, 0.02, d * 0.5, 0, h / 2 - 0.02, d * 0.25, 0.004); for (const s of [-1, 1]) { k.box('main', 0.02, h - 0.02, d * 0.5, s * (w / 2 - 0.02), 0, -d * 0.25); k.box('main', 0.02, h / 2 - 0.02, d * 0.5, s * (w / 2 - 0.03), 0, d * 0.25); } }],

    ikeaNammaroLounger: ['Bain de soleil en bois', 67, 193, 78, CATALOG.lounger.parts, sunbed],
    ikeaNammaroSofa: ['Canapé de jardin 2 places en bois', 162, 92, 87, CATALOG.outdoorSofa.parts, CATALOG.outdoorSofa.build],
    ikeaTarno: ['Petite table de balcon', 55, 54, 70, { main: P.bois('#a9764a', 'Plateau'), second: P.metal(NOIR, 'Pieds') }, (k, w, d, h) => { for (let i = 0; i < 6; i++) k.box('main', w, 0.018, d / 6 - 0.008, 0, h - 0.018, -d / 2 + d / 6 * (i + 0.5)); for (const z of [-1, 1]) { k.rod('second', 0.01, [-w / 2 + 0.03, 0, z * (d / 2 - 0.04)], [w / 2 - 0.06, h - 0.02, z * (d / 2 - 0.04)]); k.rod('second', 0.01, [w / 2 - 0.03, 0, z * (d / 2 - 0.06)], [-w / 2 + 0.06, h - 0.02, z * (d / 2 - 0.06)]); } }],
    ikeaTarnoChair: ['Chaise pliante de balcon', 39, 40, 79, CATALOG.foldingChair.parts, CATALOG.foldingChair.build],
    ikeaStackholmen: ['Tabouret de jardin en bois', 48, 35, 43, { main: P.bois('#a9764a', 'Bois') }, (k, w, d, h) => { for (let i = 0; i < 5; i++) k.box('main', w, 0.02, d / 5 - 0.01, 0, h - 0.02, -d / 2 + d / 5 * (i + 0.5)); legs4(k, 'main', w, d, h - 0.02, 0.04, 0.02, false); for (const z of [-1, 1]) k.box('main', w - 0.08, 0.04, 0.02, 0, h - 0.06, z * (d / 2 - 0.04)); }],

    ikeaAlhult120: ['Table extensible sombre 120 (fermée)', 120, 80, 75, { main: P.bois('#5b4030', 'Plateau'), second: mur(NOIR, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.06, inset: 0.05 })],
    ikeaAlhult170: ['Table extensible claire 170 (fermée)', 170, 80, 75, { main: P.bois('#a9764a', 'Plateau'), second: mur('#e3d8c4', 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.06, inset: 0.05 })],
    ikeaTonstad: ['Table extensible en chêne (fermée)', 140, 85, 75, { main: P.bois(CHENE, 'Plateau'), second: P.bois(CHENE, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.055, inset: 0.06, round: true })],
    ikeaStrandtorp: ['Grande table extensible brune (fermée)', 150, 95, 75, { main: P.bois('#6b4a34', 'Plateau'), second: P.bois('#6b4a34', 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { t: 0.035, leg: 0.08, inset: 0.05, apron: 0.09 })],
    ikeaTjarkil: ['Très grande table extensible en noyer (fermée)', 180, 100, 75, { main: P.bois('#7a573c', 'Plateau'), second: mur(NOIR, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.07, inset: 0.07, round: true })],
    ikeaKarskarTable: ['Table extensible en bois exotique (fermée)', 160, 90, 75, { main: P.bois('#a86f42', 'Plateau'), second: P.bois('#a86f42', 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.07, inset: 0.04, apron: 0.09 })],
    ikeaNasinge: ['Table extensible classique (fermée)', 130, 80, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.07, inset: 0.04, apron: 0.1 })],
    ikeaSkalsta: ['Table à deux pieds en U', 140, 80, 75, { main: P.bois(CHENE, 'Plateau'), second: P.metal('#45484c', 'Pieds') }, uTable],
    ikeaPinntorp: ['Table bicolore en pin', 125, 75, 75, { main: P.bois('#c08a52', 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.065, inset: 0.05, apron: 0.09 })],
    ikeaSkogstaSmall: ['Table en bois massif 160', 160, 81, 74, { main: P.bois('#9a6a42', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') }, uTable],
    ikeaRosentorp: ['Table ronde extensible (fermée)', 110, 110, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pied') }, CATALOG.diningRound.build],
    ikeaVihalsRound: ['Table ronde à 4 pieds', 107, 107, 75, { main: mur(BLANC, 'Table') }, roundLow()],
    ikeaSkogstaHigh: ['Table haute en bois massif', 150, 74, 92, { main: P.bois('#9a6a42', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') }, uTable],
    ikeaRonningeBar: ['Table de bar carrée en bouleau', 75, 75, 105, { main: P.bois(BOULEAU, 'Plateau'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.045, inset: 0.04 })],
    ikeaStensele: ['Table de bar ronde', 70, 70, 105, { main: mur('#45484c', 'Plateau'), second: P.metal('#45484c', 'Pied') }, (k, w, d, h) => { const c = k.cyl('main', w / 2, w / 2, 0.025, 0, h - 0.025, 0, 44); c.scale.z = d / w; k.cyl('second', 0.03, 0.03, h - 0.04, 0, 0.015, 0, 18); k.cyl('second', w * 0.32, w * 0.32, 0.018, 0, 0, 0, 40); }],

    ikeaTobias: ['Chaise coque sur pied luge', 55, 56, 82, { main: { label: 'Coque', mat: 'plastique', color: '#3a3b3d', gloss: 0.4 }, second: P.metal('#1e1e1f', 'Pieds') }, sledChair],
    ikeaPinntorpChair: ['Chaise en pin à dossier haut', 42, 49, 90, { main: P.bois('#c08a52', 'Assise et dossier'), second: P.bois('#c08a52', 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 3; i++) k.box('main', w - 0.09, 0.06, 0.016, 0, h - 0.08 - i * 0.13, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaRonninge: ['Chaise en bouleau à dossier bas', 46, 49, 79, { main: P.bois(BOULEAU, 'Assise et dossier'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 1; i++) k.box('main', w - 0.09, 0.12, 0.016, 0, h - 0.14 - i * 0, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaSkogstaChair: ['Chaise en bois massif à dossier haut', 46, 55, 94, { main: P.bois('#9a6a42', 'Assise et dossier'), second: P.bois('#9a6a42', 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.46, zb => { for (let i = 0; i < 2; i++) k.box('main', w - 0.09, 0.13, 0.016, 0, h - 0.15 - i * 0.2, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaTonstadChair: ['Chaise en chêne à assise en tissu', 42, 48, 88, { main: tissu('#ddd2bf', 'Assise et dossier'), second: P.bois(CHENE, 'Pieds') }, (k, w, d, h) => padChair(k, w, d, h, 0.47)],
    ikeaKrylbo: ['Chaise enveloppante en tissu', 55, 51, 75, { main: tissu('#c9b79d', 'Assise et dossier'), second: P.metal(NOIR, 'Pieds') }, CATALOG.velvetChair.build],
    ikeaVihalsFold: ['Chaise pliante simple', 43, 47, 80, { main: { label: 'Assise et dossier', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 }, second: P.metal('#1e1e1f', 'Armature') }, CATALOG.foldingChair.build],
    ikeaGronsta: ['Chaise à accoudoirs intérieur et extérieur', 59, 49, 78, { main: { label: 'Assise et dossier', mat: 'plastique', color: '#f2f1ec', gloss: 0.3 }, second: P.bois('#c08a52', 'Pieds') }, (k, w, d, h) => { chair(k, w - 0.06, d, h, 0.45, zb => k.box('main', w - 0.14, 0.2, 0.02, 0, h - 0.22, zb, 0.008)); for (const s of [-1, 1]) { k.box('second', 0.04, 0.025, d - 0.06, s * (w / 2 - 0.02), 0.65, 0.01, 0.006); k.rod('second', 0.014, [s * (w / 2 - 0.05), 0.42, d / 2 - 0.08], [s * (w / 2 - 0.02), 0.65, d / 2 - 0.06]); } }],

    ikeaStig: ['Chaise de bar en métal 63', 40, 42, 90, { main: { label: 'Assise et dossier', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 }, second: P.metal('#1e1e1f', 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.63, zb => { for (let i = 0; i < 1; i++) k.box('main', w - 0.09, 0.09, 0.016, 0, h - 0.11 - i * 0, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaBergmundBar: ['Chaise de bar rembourrée 62', 45, 48, 97, { main: tissu('#8f8f8c', 'Assise et dossier'), second: P.bois('#8a5f3e', 'Pieds') }, (k, w, d, h) => padChair(k, w, d, h, 0.62)],
    ikeaDalfred: ['Tabouret de bar à vis en bois', 50, 50, 74, { main: P.bois(BOULEAU, 'Bouleau') }, (k, w, d, h) => { k.cyl('main', 0.15, 0.15, 0.035, 0, h - 0.035, 0, 36); k.cyl('main', 0.022, 0.022, 0.3, 0, h - 0.33, 0, 16); k.cyl('main', 0.07, 0.07, 0.035, 0, h - 0.2, 0, 24); for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod('main', 0.017, [x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)], [x * 0.045, h - 0.18, z * 0.045]); const y = 0.24, q = 0.17 * w / 0.5; for (const e of [-1, 1]) { k.rod('main', 0.011, [-q, y, e * q], [q, y, e * q]); k.rod('main', 0.011, [e * q, y, -q], [e * q, y, q]); } }],
    ikeaFranklin: ['Chaise de bar pliante 63', 50, 44, 95, { main: { label: 'Assise et dossier', mat: 'plastique', color: '#1e1e1f', gloss: 0.3 }, second: P.metal('#1e1e1f', 'Armature') }, (k, w, d, h) => { const sy = 0.63; for (const s of [-1, 1]) { const x = s * (w / 2 - 0.012); k.rod('second', 0.011, [x, 0, d / 2 - 0.012], [x, h, -d / 2 + 0.05]); k.rod('second', 0.011, [x - s * 0.025, 0, -d / 2 + 0.012], [x - s * 0.025, sy, d / 2 - 0.08]); } k.box('main', w - 0.08, 0.022, d * 0.6, 0, sy - 0.01, 0.02, 0.008); const b = k.box('main', w - 0.04, 0.12, 0.016, 0, 0, 0, 0.006); b.rotation.x = -0.35; b.position.set(0, h - 0.15, -d / 2 + 0.1); k.rod('second', 0.01, [-w / 2 + 0.012, 0.25, d / 2 - 0.1], [w / 2 - 0.012, 0.25, d / 2 - 0.1]); }],
    ikeaJaninge: ['Tabouret de bar réglable sur pied', 42, 42, 84, { main: { label: 'Assise', mat: 'plastique', color: '#f2f1ec', gloss: 0.3 }, second: P.metal('#c9cacb', 'Pied') }, (k, w, d, h) => { const sy = h - 0.08; k.cyl('second', w / 2, w / 2, 0.02, 0, 0, 0, 44).scale.z = d / w; k.cyl('second', 0.026, 0.026, sy - 0.03, 0, 0.015, 0, 18); k.box('main', 0.38, 0.03, 0.34, 0, sy - 0.03, 0, 0.012); k.box('main', 0.36, 0.09, 0.025, 0, sy - 0.01, -0.158, 0.01); k.torus('second', 0.13, 0.009, 0, 0.28, 0.06); }],
    ikeaGlenn: ['Tabouret de bar à dossier bas 66', 50, 48, 89, { main: { label: 'Assise et dossier', mat: 'plastique', color: '#f2f1ec', gloss: 0.4 }, second: P.metal('#c9cacb', 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.66, zb => { for (let i = 0; i < 1; i++) k.box('main', w - 0.09, 0.16, 0.016, 0, h - 0.18 - i * 0, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaNordviken: ['Chaise de bar en bois 75', 40, 48, 101, { main: P.bois(NOIR, 'Assise et dossier'), second: P.bois(NOIR, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.75, zb => { for (let i = 0; i < 2; i++) k.box('main', w - 0.09, 0.05, 0.016, 0, h - 0.07 - i * 0.11, zb - 0.004 + i * 0.012, 0.004); })],
  };

  // Lit banquette : dossier et côtés pleins, tiroirs devant
  function dayBed(k, w, d, h, { back, arms, drawers }) {
    const f = 0.3;
    k.box('main', w, back, 0.03, 0, 0, -d / 2 + 0.015, 0.004); for (const s of [-1, 1]) k.box('main', 0.03, arms, d, s * (w / 2 - 0.015), 0, 0, 0.004);
    k.box('main', w - 0.06, f, d - 0.05, 0, 0.02, -0.005);
    for (let i = 0; i < drawers; i++) { const dw = (w - 0.07) / drawers, x = -w / 2 + 0.035 + dw * (i + 0.5); k.box('black', dw - 0.002, f - 0.03, 0.003, x, 0.035, d / 2 - 0.029); k.box('main', dw - 0.01, f - 0.04, 0.018, x, 0.04, d / 2 - 0.02, 0.003); for (const s of [-1, 1]) k.handle('third', 0.03, 0.03, 0.02, x + s * dw * 0.28, 0.17, d / 2 - 0.004, 0.01); }
    const top = f + 0.02;
    k.box('mattress', w - 0.08, 0.13, d - 0.06, 0, top, 0.005, 0.04); k.box('second', w - 0.075, 0.04, d - 0.05, 0, top + 0.11, 0.005, 0.018);
    if (back > 0.75) for (const s of [-1, 0, 1]) { const c = k.box('white', w * 0.26, 0.3, 0.11, 0, 0, 0, 0.05); c.rotation.x = -0.2; c.position.set(s * w * 0.3, top + 0.14, -d / 2 + 0.14); }
  }
  // Îlot : grand plateau en bois débordant d'un côté, deux étagères ouvertes
  function island(k, w, d, h, leg) {
    const back = Math.min(0.2, d * 0.25), fd = d - back, z = back / 2; // le plateau déborde à l'arrière, pour s'asseoir
    k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.004);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('second', leg, h - 0.04, leg, sx * (w / 2 - leg / 2 - 0.01), 0, z + sz * (fd / 2 - leg / 2 - 0.01));
    for (const s of [-1, 1]) k.box('second', w - 0.1, 0.07, 0.02, 0, h - 0.11, z + s * (fd / 2 - 0.03));
    for (const y of [0.14, 0.46]) k.box('second', w - 0.05, 0.025, fd - 0.05, 0, y * h / 0.9, z);
  }

  return Object.fromEntries(Object.entries(defs).map(([key, [label, w, d, h, parts, build, more]]) =>
    [key, { label, cat: 'ikea', dims: [w / 100, d / 100, h / 100], parts, build, ...more }]));
}
