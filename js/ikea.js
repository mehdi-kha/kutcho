// =============================================================================
//  MEUBLES IKEA COURANTS, à leurs vraies dimensions (relevées sur ikea.com/fr, décembre 2026)
// -----------------------------------------------------------------------------
//  Même format que js/catalog.js, qui charge ce fichier et lui prête ses gabarits.
//  Le nom commence par le type (« Canapé EKTORPE ») pour que la recherche et ses
//  synonymes trouvent le meuble aussi bien par « canapé » que par « ektorpe ».
//  Les noms affichés sont détournés (« Ikeo », « BILLI »), au choix de Mehdi : voir js/marques.js.
//  Ne jamais renommer une clé : les projets enregistrés s'en servent.
// =============================================================================

export const IKEA_SECTIONS = [
  ['Canapés', 'ikeaEktorp3 ikeaEktorpChaise ikeaKivik3 ikeaVimle3 ikeaSoderhamn3 ikeaLandskrona3 ikeaGlostad3 ikeaGlostadChaise ikeaKlippan ikeaFriheten ikeaFrihetenLeft'],
  ['Fauteuils', 'ikeaPoang ikeaPoangRock ikeaStrandmon ikeaEktorpChair ikeaTullsta'],
  ['Tables basses & meubles TV', 'ikeaLackSide ikeaLackCoffee ikeaLackCoffeeLarge ikeaLackTv ikeaLackTvLong ikeaBestaTv180 ikeaBestaTv240 ikeaHemnesTv'],
  ['Étagères & rangements', 'ikeaBilly80 ikeaBilly40 ikeaBillyLow ikeaBillyHigh ikeaBillyOxberg ikeaKallax4 ikeaKallax2x2 ikeaKallax2x4 ikeaKallax4x2 ikeaKallax3x4 ikeaKallax4x4 ikeaKallax5x5 ikeaBestaLow ikeaBestaTall ikeaEketCube ikeaEketFour ikeaLackShelf ikeaIvar ikeaHyllis ikeaVittsjo ikeaMilsbo ikeaTrofast'],
  ['Lits', 'ikeaMalmBed140 ikeaMalmBed160 ikeaMalmBed180 ikeaMalmBedDrawers ikeaBrimnesBed ikeaSlattum ikeaTarva ikeaHemnesDaybed ikeaBrimnesDaybed ikeaKura ikeaSundvik'],
  ['Armoires', 'ikeaPax50 ikeaPax100Low ikeaPax100 ikeaPax150 ikeaPaxSliding ikeaKleppstad ikeaBrimnesWardrobe'],
  ['Commodes & chevets', 'ikeaMalm6 ikeaMalm4 ikeaMalm2 ikeaHemnes8 ikeaHemnes3 ikeaHemnesNight ikeaMalmVanity'],
  ['Tables', 'ikeaLisabo ikeaVihals ikeaNorden ikeaDocksta ikeaSkogsta'],
  ['Chaises & tabourets', 'ikeaLisaboChair ikeaTeodores ikeaOdger ikeaStefan ikeaKyrre ikeaBekvam'],
  ['Bureau', 'ikeaLagkaptenAlex ikeaAlex ikeaMicke ikeaMalmDesk ikeaMarkus'],
  ['Cuisine', 'ikeaRaskog ikeaForhoja ikeaTornviken ikeaVadholma'],
  ['Entrée', 'ikeaTrones ikeaBissa ikeaStall ikeaHemnesShoes ikeaMackapar'],
  ['Lampes & miroirs', 'ikeaHektar ikeaFado ikeaHovet ikeaNissedal ikeaLindbyn'],
];

export function ikeaModels({ P, legs4, unit, shelves, bookRow, bedding, rep }) {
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
  // POÄNG : deux côtés en bois cintré, assise et dossier d'un seul coussin
  function poang(k, w, d, h, rock) {
    const seat = 0.42 * h, zf = d / 2 - 0.04, zb = -d / 2 + 0.06, bw = 0.055;
    const strip = (x, pts) => { for (let i = 1; i < pts.length; i++) { const [z0, y0] = pts[i - 1], [z1, y1] = pts[i], l = Math.hypot(z1 - z0, y1 - y0); const m = k.box('second', bw, 0.024, l + 0.012, 0, -0.012, 0, 0.004); m.rotation.x = -Math.atan2(y1 - y0, z1 - z0); m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); } };
    const curve = (a, b, c, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - bw / 2);
      if (rock) strip(x, curve([-d / 2 + 0.01, 0.1], [0, -0.065], [d / 2 - 0.01, 0.09], 10)); else strip(x, [[-d / 2 + 0.01, 0.013], [zf, 0.013]]);
      strip(x, [...curve([zf - 0.02, 0.02], [zf + 0.03, seat * 0.75], [zf - 0.03, seat + 0.1], 6), ...curve([zf - 0.03, seat + 0.1], [zf - 0.09, seat + 0.17], [zf - 0.2, seat + 0.16], 4), [-d * 0.28, seat + 0.09]]);
    }
    for (const [y, z] of [[seat - 0.1, zf - 0.08], [seat - 0.17, -d * 0.12]]) k.box('second', w - 0.08, 0.05, 0.024, 0, y, z);
    // la coque et son coussin suivent la même courbe, de l'avant de l'assise au haut du dossier
    const line = [[zf - 0.03, seat - 0.02], [zf - 0.2, seat - 0.045], [-d * 0.02, seat - 0.11], [-d * 0.13, seat - 0.08], [-d * 0.21, seat + 0.09], [-d * 0.3, seat + 0.3], [zb + 0.01, h - 0.04]];
    for (let i = 1; i < line.length; i++) {
      const [z0, y0] = line[i - 1], [z1, y1] = line[i], l = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z0 - z1);
      const put = (part, cw, t, off, r) => { const m = k.box(part, cw, t, l + (r ? 0.04 : 0.01), 0, off, 0, r); m.rotation.x = a; m.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); };
      put('second', w - 0.16, 0.014, -0.014, 0); put('main', w - 0.13, 0.075, 0, 0.03);
    }
  }

  const SOFA = (color, foot = NOIR) => ({ main: tissu(color), second: P.bois(foot, 'Pieds') });
  const OUVERT = (color = BLANC) => ({ main: mur(color, 'Structure'), second: tissu('#9c8b7a', 'Boîtes') });
  const FACADE = (color = BLANC, knob = '#8b8b88') => ({ main: mur(color, 'Structure et façades'), third: P.metal(knob, 'Poignées') });
  const LIT = (main, couette = '#e9e4d8') => ({ main, second: tissu(couette, 'Couette') });

  // --- Modèles : [nom, largeur, profondeur, hauteur en cm, couleurs, dessin, options] ---
  const defs = {
    ikeaEktorp3: ['Canapé EKTORPE 3 places', 218, 88, 88, SOFA('#e6dfd0'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.24, roll: true, leg: 0.03, armH: 0.64 })],
    ikeaEktorpChaise: ['Canapé EKTORPE avec méridienne', 252, 163, 88, SOFA('#e6dfd0'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.24, roll: true, leg: 0.03, armH: 0.64, chaise: 1, base: 0.88 })],
    ikeaKivik3: ['Canapé KIVIC 3 places', 228, 95, 83, SOFA('#b9b4a9'), (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.24, armH: 0.54, leg: 0.03 })],
    ikeaVimle3: ['Canapé VIMLO 3 places', 241, 98, 83, SOFA('#8f8f8c'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.15, armH: 0.68, seatH: 0.48, leg: 0.04 })],
    ikeaSoderhamn3: ['Canapé SODERAMNE 3 places', 198, 99, 83, { main: tissu('#d8cdb8'), second: P.metal('#c4c4c2', 'Pieds') }, (k, w, d, h) => couch(k, w, d, h, { seats: 2, arm: 0.06, armH: 0.69, seatH: 0.4, leg: 0.14, back: 0.69, backT: 0.1 })],
    ikeaLandskrona3: ['Canapé LANDSCRONE 3 places', 204, 89, 78, SOFA('#97a48c', '#b98a5a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.14, armH: 0.64, seatH: 0.44, leg: 0.17 })],
    ikeaGlostad3: ['Canapé GLOSTADE 3 places', 178, 78, 68, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.07, armH: 0.57, seatH: 0.41, leg: 0.2 })],
    ikeaGlostadChaise: ['Canapé GLOSTADE avec méridienne', 171, 146, 68, SOFA('#55565a'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.04, armH: 0.57, seatH: 0.41, leg: 0.2, chaise: 1, base: 0.78 })],
    ikeaKlippan: ['Canapé KLIPANE 2 places', 177, 88, 66, { main: tissu('#8d8f90'), second: P.metal('#c4c4c2', 'Pieds') }, (k, w, d, h) => couch(k, w, d, h, { seats: 1, arm: 0.2, armH: 0.6, seatH: 0.43, leg: 0.1, back: h, backT: 0.24, loose: false })],
    ikeaFriheten: ["Canapé d'angle convertible FRIETENE (méridienne à droite)", 230, 151, 86, SOFA('#5b5c60'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.11, armH: 0.66, seatH: 0.44, leg: 0.03, back: h * 0.77, chaise: 1, base: 0.88 })],
    ikeaFrihetenLeft: ["Canapé d'angle convertible FRIETENE (méridienne à gauche)", 230, 151, 86, SOFA('#5b5c60'), (k, w, d, h) => couch(k, w, d, h, { arm: 0.11, armH: 0.66, seatH: 0.44, leg: 0.03, back: h * 0.77, chaise: 1, side: -1, base: 0.88 })],

    ikeaPoang: ['Fauteuil POINGUE', 68, 82, 100, { main: tissu('#e3d9c6', 'Coussin'), second: P.bois(BOULEAU, 'Structure') }, (k, w, d, h) => poang(k, w, d, h, false)],
    ikeaPoangRock: ['Fauteuil à bascule POINGUE', 68, 94, 95, { main: tissu('#48594a', 'Coussin'), second: P.bois(BOULEAU, 'Structure') }, (k, w, d, h) => poang(k, w, d, h, true)],
    ikeaStrandmon: ['Fauteuil à oreilles STRANDMONE', 82, 96, 101, { main: { ...tissu('#5a5b5f'), mat: 'velours' }, second: P.bois(NOIR, 'Pieds') }, (k, w, d, h) => {
      legs4(k, 'second', w, d, 0.16, 0.09, 0.022);
      k.box('main', w - 0.08, 0.16, d - 0.1, 0, 0.16, 0.02, 0.04); k.box('main', w - 0.33, 0.15, d - 0.3, 0, 0.3, 0.1, 0.05);
      const b = k.box('main', w - 0.2, h - 0.34, 0.16, 0, 0, 0, 0.07); b.rotation.x = -0.12; b.position.set(0, 0.32, -d / 2 + 0.2);
      for (const s of [-1, 1]) {
        k.box('main', 0.15, 0.3, d - 0.2, s * (w / 2 - 0.095), 0.28, 0.05, 0.06);
        const e = k.box('main', 0.09, h - 0.55, 0.3, 0, 0, 0, 0.045); e.rotation.x = -0.12; e.position.set(s * (w / 2 - 0.1), 0.53, -d / 2 + 0.27);
      }
    }],
    ikeaEktorpChair: ['Fauteuil EKTORPE', 104, 88, 88, SOFA('#f0ebe0'), (k, w, d, h) => couch(k, w, d, h, { seats: 1, arm: 0.24, roll: true, leg: 0.03, armH: 0.64 })],
    ikeaTullsta: ['Fauteuil TULSTO', 79, 69, 78, SOFA('#d9cfbd'), (k, w, d, h) => {
      legs4(k, 'second', w * 0.86, d * 0.86, 0.12, 0.05, 0.02);
      k.box('main', w - 0.04, 0.2, d - 0.04, 0, 0.12, 0, 0.09); k.box('main', w - 0.3, 0.14, d - 0.2, 0, 0.3, 0.08, 0.05);
      k.box('main', w, h - 0.14, 0.18, 0, 0.14, -d / 2 + 0.09, 0.085);
      for (const s of [-1, 1]) k.box('main', 0.16, h - 0.27, d - 0.04, s * (w / 2 - 0.08), 0.13, 0.02, 0.075);
    }],

    ikeaLackSide: ["Table d'appoint LAKKE", 55, 55, 45, { main: mur(BLANC, 'Table') }, lack],
    ikeaLackCoffee: ['Table basse LAKKE', 90, 55, 45, { main: P.bois(CHENE, 'Table') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackCoffeeLarge: ['Grande table basse LAKKE', 118, 78, 45, { main: P.bois(CHENE, 'Table') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackTv: ['Meuble TV LAKKE', 90, 36, 45, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaLackTvLong: ['Grand meuble TV LAKKE', 160, 35, 36, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => lack(k, w, d, h, true)],
    ikeaBestaTv180: ['Meuble TV BESTO 180', 180, 42, 39, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaBestaTv240: ['Meuble TV BESTO 240', 240, 42, 38, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaHemnesTv: ['Meuble TV HEMNESSE', 148, 47, 57, FACADE(BLANC, '#3a3633'), (k, w, d, h) => {
      const low = 0.28 * h / 0.57;
      chest(k, w - 0.04, d - 0.03, low + 0.08, { rows: [[2, 1]], legs: 0.08, knob: 'round', top: 0.02 });
      for (const x of [-1, 0, 1]) k.box('main', 0.03, h - low - 0.1, d - 0.05, x * (w / 2 - 0.05), low + 0.08, 0);
      k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.005); k.box('main', w - 0.06, h - low - 0.1, 0.01, 0, low + 0.08, -d / 2 + 0.03);
    }],

    ikeaBilly80: ['Bibliothèque BILLI 80', 80, 28, 202, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBilly40: ['Bibliothèque BILLI 40', 40, 28, 202, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyLow: ['Bibliothèque BILLI basse', 80, 28, 106, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyHigh: ['Bibliothèque BILLI avec surmeuble', 80, 28, 237, { main: mur(BLANC, 'Structure') }, billy],
    ikeaBillyOxberg: ['Bibliothèque BILLI portes OXBERGUE', 80, 30, 202, FACADE(), (k, w, d, h) => billy(k, w, d, h, { doors: true, solid: 0.42 })],
    ikeaKallax4: ['Étagère KALAXE 4 cases (colonne)', 42, 39, 147, OUVERT(), kallax],
    ikeaKallax2x2: ['Étagère KALAXE 4 cases (carrée)', 77, 39, 77, OUVERT(), kallax],
    ikeaKallax2x4: ['Étagère KALAXE 8 cases', 77, 39, 147, OUVERT(), kallax],
    ikeaKallax4x2: ['Étagère KALAXE 8 cases (couchée)', 147, 39, 77, OUVERT(), kallax],
    ikeaKallax3x4: ['Étagère KALAXE 12 cases', 112, 39, 147, OUVERT(), kallax],
    ikeaKallax4x4: ['Étagère KALAXE 16 cases', 147, 39, 147, OUVERT(), kallax],
    ikeaKallax5x5: ['Étagère KALAXE 25 cases', 182, 39, 182, OUVERT(), kallax],
    ikeaBestaLow: ['Meuble bas BESTO 2 portes', 120, 42, 64, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: door(Math.max(1, Math.round(w / 0.6))) })],
    ikeaBestaTall: ['Meuble haut BESTO', 60, 42, 193, { main: mur(BLANC, 'Structure et façades') }, (k, w, d, h) => unit(plain(k), w, d, h, { y0: 0.02, cols: rep(Math.round(w / 0.6), [['door', 1], ['door', 2]]) })],
    ikeaEketCube: ['Cube mural EKETTE', 35, 35, 35, { main: mur(BLANC, 'Cube') }, (k, w, d, h) => shelves(k, w, d, h, 1, 1, { t: 0.014, back: true }), { mount: 'wall', y: 1.3 }],
    ikeaEketFour: ['Étagère murale EKETTE 4 cases', 70, 35, 70, { main: mur(BLANC, 'Structure') }, (k, w, d, h) => shelves(k, w, d, h, Math.max(1, Math.round(w / 0.35)), Math.max(1, Math.round(h / 0.35)), { t: 0.014, back: true }), { mount: 'wall', y: 1.1 }],
    ikeaLackShelf: ['Étagère murale LAKKE', 110, 26, 5, { main: mur(BLANC, 'Tablette') }, (k, w, d, h) => k.box('main', w, h, d, 0, 0, 0, 0.002), { mount: 'wall', y: 1.5 }],
    ikeaIvar: ['Étagère IVARD en pin', 89, 30, 179, { main: P.bois(PIN, 'Pin') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.box('main', 0.032, h, 0.044, sx * (w / 2 - 0.016), 0, sz * (d / 2 - 0.022)); for (let i = 0; i < 5; i++) k.box('main', 0.018, 0.04, d - 0.08, sx * (w / 2 - 0.016), 0.1 + i * (h - 0.2) / 4, 0); }
      const n = Math.max(2, Math.round(h / 0.4)); for (let i = 0; i < n; i++) k.box('main', w - 0.066, 0.018, d, 0, 0.12 + i * (h - 0.2) / (n - 1), 0);
      k.rod('chrome', 0.004, [-w / 2 + 0.03, 0.35, -d / 2 + 0.01], [w / 2 - 0.03, h * 0.75, -d / 2 + 0.01]); k.rod('chrome', 0.004, [w / 2 - 0.03, 0.35, -d / 2 + 0.01], [-w / 2 + 0.03, h * 0.75, -d / 2 + 0.01]);
    }],
    ikeaHyllis: ['Étagère HILISSE en métal', 60, 27, 140, { main: P.metal('#c3c7c9', 'Acier') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('main', 0.003, h, 0.03, sx * (w / 2 - 0.0015), 0, sz * (d / 2 - 0.015)); k.box('main', 0.03, h, 0.003, sx * (w / 2 - 0.015), 0, sz * (d / 2 - 0.0015)); }
      const n = Math.max(2, Math.round(h / 0.36)); for (let i = 0; i < n; i++) k.box('main', w - 0.008, 0.028, d - 0.008, 0, 0.08 + i * (h - 0.12) / (n - 1), 0, 0.002);
    }],
    ikeaVittsjo: ['Étagère VITSJO en verre', 100, 36, 175, { main: P.metal('#2a2624', 'Structure') }, (k, w, d, h) => {
      const u = 0.022, n = Math.max(2, Math.round(h / 0.36));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', u, h, u, sx * (w / 2 - u / 2), 0, sz * (d / 2 - u / 2));
      for (let i = 0; i <= n; i++) {
        const y = i === n ? h - u : 0.05 + i * (h - 0.05 - u) / n;
        for (const s of [-1, 1]) { k.box('main', w - 2 * u, u, u, 0, y, s * (d / 2 - u / 2)); k.box('main', u, u, d - 2 * u, s * (w / 2 - u / 2), y, 0); }
        if (i === 0) k.box('main', w - 2 * u, 0.015, d - 2 * u, 0, y + 0.004, 0); else k.box('glass', w - 2 * u, 0.006, d - 2 * u, 0, y + u - 0.006, 0);
      }
    }],
    ikeaMilsbo: ['Vitrine MILSBEAU', 73, 42, 175, { main: P.metal('#33363a', 'Structure'), third: P.metal('#33363a', 'Poignées') }, (k, w, d, h) => {
      const u = 0.022, y0 = 0.08;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', u, h, u, sx * (w / 2 - u / 2), 0, sz * (d / 2 - u / 2));
      for (const y of [y0, h - 0.02]) k.box('main', w, 0.02, d, 0, y, 0);
      k.box('main', u, h - y0, u, 0, y0, d / 2 - u / 2); k.box('main', w - 2 * u, h - y0, 0.004, 0, y0, -d / 2 + 0.004);
      for (let i = 1; i < 4; i++) k.box('glass', w - 2 * u, 0.006, d - 0.05, 0, y0 + i * (h - y0) / 4, 0);
      k.box('glass', w - 2 * u, h - y0 - 0.02, 0.004, 0, y0 + 0.01, d / 2 - 0.008); for (const s of [-1, 1]) k.box('glass', 0.004, h - y0 - 0.02, d - 2 * u, s * (w / 2 - 0.008), y0 + 0.01, 0);
      k.handle('third', 0.02, 0.05, 0.02, -0.03, h * 0.55, d / 2);
    }],
    ikeaTrofast: ['Rangement jouets TROFASTE', 99, 44, 56, { main: mur(BLANC, 'Structure'), second: { label: 'Bacs', mat: 'plastique', color: '#7fa7a0', gloss: 0.3 } }, (k, w, d, h) => {
      const n = Math.max(1, Math.round(w / 0.33)), t = 0.02, cw = (w - t) / n;
      for (let i = 0; i <= n; i++) k.box('main', t, h, d, -w / 2 + t / 2 + i * cw, 0, 0);
      for (const y of [0.03, h - t]) k.box('main', w, t, d, 0, y, 0); k.box('main', w, h, 0.008, 0, 0, -d / 2 + 0.004);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + t / 2 + cw * (i + 0.5), rows = i % 3 === 1 ? 1 : 2, ih = h - 0.08;
        for (let j = 0; j < rows; j++) { const bh = ih / rows - 0.02, y = 0.055 + j * ih / rows; k.box('second', cw - 0.06, bh, d - 0.05, x, y, 0.01, 0.015); k.box('second', cw - 0.025, 0.02, d - 0.03, x, y + bh - 0.02, 0.012, 0.006); }
      }
    }],

    ikeaMalmBed140: ['Lit MALME 140×200', 156, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBed160: ['Lit MALME 160×200', 176, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBed180: ['Lit MALME 180×200', 196, 209, 100, LIT(P.bois(CHENE, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h)],
    ikeaMalmBedDrawers: ['Lit MALME 160×200 avec 4 tiroirs', 176, 209, 100, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => panelBed(k, w, d, h, { drawers: 2 })],
    ikeaBrimnesBed: ['Lit BRIMNESSE 160×200 avec rangements', 166, 234, 111, LIT(mur(BLANC, 'Structure')), (k, w, d, h) => {
      const hd = Math.min(0.28, d * 0.15), n0 = k.group.children.length;
      panelBed(k, w, d - hd, Math.min(0.47, h), { foot: Math.min(0.47, h), headT: 0.02, drawers: 2 });
      k.group.children.slice(n0).forEach(m => { m.position.z += hd / 2; });
      const z = -d / 2 + hd / 2; // tête de lit à niches, ouverte vers le matelas
      for (const x of [-w / 2 + 0.01, -w / 6, w / 6, w / 2 - 0.01]) k.box('main', 0.02, h, hd, x, 0, z);
      k.box('main', w, h, 0.01, 0, 0, -d / 2 + 0.005); for (const y of [0.45, 0.78 * h, h - 0.02]) k.box('main', w, 0.02, hd, 0, y, z);
      k.box('main', w / 3, h - 0.47, 0.015, 0, 0.46, z + hd / 2 - 0.008);
    }],
    ikeaSlattum: ['Lit SLATOME 160×200 matelassé', 164, 206, 85, LIT(tissu('#5e6063', 'Structure')), (k, w, d, h) => {
      panelBed(k, w, d, h * 0.4, { foot: 0.32, headT: 0.05, y0: 0.12, r: 0.015 });
      for (let i = 0; i < 4; i++) k.box('main', w / 4 - 0.004, h - 0.25, 0.07, -w / 2 + w / 4 * (i + 0.5), 0.25, -d / 2 + 0.035, 0.03);
    }],
    ikeaTarva: ['Lit TARVO 160×200 en pin', 168, 209, 92, LIT(P.bois(PIN, 'Pin')), (k, w, d, h) => {
      for (const s of [-1, 1]) { k.box('main', 0.055, h, 0.055, s * (w / 2 - 0.0275), 0, -d / 2 + 0.0275); k.box('main', 0.055, 0.32, 0.055, s * (w / 2 - 0.0275), 0, d / 2 - 0.0275); k.box('main', 0.025, 0.12, d - 0.1, s * (w / 2 - 0.03), 0.2, 0); }
      k.box('main', w - 0.1, 0.12, 0.025, 0, 0.2, d / 2 - 0.0275); for (let i = 0; i < 3; i++) k.box('main', w - 0.1, 0.13, 0.022, 0, h - 0.15 - i * 0.2, -d / 2 + 0.0275);
      k.box('main', w - 0.08, 0.02, d - 0.08, 0, 0.23, 0); bedding(k, w - 0.09, d - 0.1, 0.25, 0, 0.01, 2);
    }],
    ikeaHemnesDaybed: ['Lit banquette HEMNESSE 80/160×200', 209, 89, 83, { ...LIT(mur(BLANC, 'Structure')), third: P.metal('#3a3633', 'Poignées') }, (k, w, d, h) => dayBed(k, w, d, h, { back: h, arms: h, drawers: 3 })],
    ikeaBrimnesDaybed: ['Lit banquette BRIMNESSE 80/160×200', 205, 87, 58, { ...LIT(mur(BLANC, 'Structure')), third: P.metal('#8b8b88', 'Poignées') }, (k, w, d, h) => dayBed(k, w, d, h, { back: h, arms: h, drawers: 2 })],
    ikeaKura: ['Lit enfant réversible KURO 90×200', 99, 209, 116, { main: P.bois(PIN, 'Pin'), second: tissu('#a9c8dc', 'Couette'), third: mur('#ffffff', 'Panneaux') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.05, h, 0.05, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025));
      const y = 0.83 * h / 1.16;
      for (const s of [-1, 1]) {
        k.box('third', 0.012, h - y - 0.02, d - 0.1 - (s > 0 ? 0.45 : 0), s * (w / 2 - 0.02), y, s > 0 ? -0.225 : 0); k.box('main', 0.028, 0.06, d - 0.1, s * (w / 2 - 0.02), y - 0.03, 0);
        k.box('third', w - 0.1, h - y - 0.02, 0.012, 0, y, s * (d / 2 - 0.02)); k.box('main', w - 0.1, 0.06, 0.028, 0, y - 0.03, s * (d / 2 - 0.02)); k.box('main', 0.028, 0.06, d - 0.1, s * (w / 2 - 0.02), 0.02, 0);
      }
      k.box('main', w - 0.07, 0.02, d - 0.07, 0, y, 0); bedding(k, w - 0.1, d - 0.1, y + 0.02);
      for (const z of [d / 2 - 0.1, d / 2 - 0.46]) k.box('main', 0.03, h - 0.02, 0.04, w / 2 - 0.018, 0, z); for (let i = 1; i < 4; i++) k.box('main', 0.028, 0.035, 0.36, w / 2 - 0.018, i * y / 4, d / 2 - 0.28);
    }],
    ikeaSundvik: ['Lit bébé SUNDVIC', 67, 125, 85, { main: mur('#ffffff', 'Structure'), second: tissu('#e8d9d2', 'Matelas') }, (k, w, d, h) => {
      for (const s of [-1, 1]) { // têtes pleines, côtés à barreaux
        k.box('main', w, h - 0.1, 0.025, 0, 0.1, s * (d / 2 - 0.0125), 0.01); for (const x of [-1, 1]) k.box('main', 0.04, 0.12, 0.025, x * (w / 2 - 0.02), 0, s * (d / 2 - 0.0125));
        for (const y of [0.18, h - 0.12]) k.box('main', 0.025, 0.04, d - 0.05, s * (w / 2 - 0.02), y, 0);
        const n = Math.round(d / 0.085); for (let i = 1; i < n; i++) k.cyl('main', 0.007, 0.007, h - 0.3, s * (w / 2 - 0.02), 0.2, -d / 2 + i * d / n, 8);
      }
      k.box('main', w - 0.05, 0.02, d - 0.05, 0, 0.28, 0); k.box('second', w - 0.07, 0.1, d - 0.06, 0, 0.3, 0, 0.03);
    }],

    ikeaPax50: ['Armoire PAXO 50', 50, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(1) })],
    ikeaPax100Low: ['Armoire PAXO 100 basse', 100, 60, 201, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPax100: ['Armoire PAXO 100', 100, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPax150: ['Armoire PAXO 150', 150, 60, 236, FACADE(), (k, w, d, h) => unit(k, w, d, h, { y0: 0.06, cols: door(Math.max(1, Math.round(w / 0.5))) })],
    ikeaPaxSliding: ['Armoire PAXO 200 portes coulissantes', 200, 66, 236, { main: mur(BLANC, 'Structure et portes'), second: P.metal('#c9cacb', 'Rails') }, (k, w, d, h) => {
      k.box('main', w, h, d - 0.07, 0, 0, -0.035);
      for (const y of [0, h - 0.04]) k.box('second', w, 0.04, 0.07, 0, y, d / 2 - 0.035);
      for (const s of [-1, 1]) { const z = d / 2 - (s < 0 ? 0.05 : 0.02), dw = w / 2 + 0.02, x = s * (w / 2 - dw / 2); k.box('main', dw - 0.004, h - 0.08, 0.022, x, 0.04, z, 0.002); for (const e of [-1, 1]) k.box('second', 0.022, h - 0.08, 0.026, x + e * (dw / 2 - 0.013), 0.04, z); }
    }],
    ikeaKleppstad: ['Armoire KLEPSTADE 3 portes', 117, 55, 176, FACADE(BLANC, '#f6f5f1'), (k, w, d, h) => unit(k, w, d, h, { y0: 0.08, cols: door(Math.max(1, Math.round(w / 0.39))) })],
    ikeaBrimnesWardrobe: ['Armoire BRIMNESSE 3 portes', 117, 50, 190, FACADE(), (k, w, d, h) => {
      unit(k, w, d, h, { y0: 0.05, cols: door(3) }); k.box('mirror', w / 3 - 0.05, h - 0.14, 0.004, 0, 0.09, d / 2 + 0.001);
    }],

    ikeaMalm6: ['Commode MALME 6 tiroirs', 160, 48, 78, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1], [2, 1]] })],
    ikeaMalm4: ['Commode MALME 4 tiroirs', 80, 48, 100, { main: mur(BLANC, 'Commode') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1], [1, 1]] })],
    ikeaMalm2: ['Table de chevet MALME', 40, 48, 55, { main: mur(BLANC, 'Chevet') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1]] })],
    ikeaHemnes8: ['Commode HEMNESSE 8 tiroirs', 160, 50, 96, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[4, 0.75], [2, 1], [2, 1]], legs: 0.11, knob: 'round', over: 0.015 })],
    ikeaHemnes3: ['Commode HEMNESSE 3 tiroirs', 108, 50, 96, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: 0.11, knob: 'round', over: 0.015 })],
    ikeaHemnesNight: ['Table de chevet HEMNESSE', 46, 35, 70, FACADE('#8f9a86', '#3a3633'), (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('main', 0.035, h - 0.02, 0.035, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
      k.box('main', w, 0.02, d, 0, h - 0.02, 0, 0.005); k.box('main', w - 0.06, 0.14, d - 0.05, 0, h - 0.16, 0); k.handle('third', 0.03, 0.03, 0.025, 0, h - 0.11, d / 2 - 0.012, 0.012); k.box('main', w - 0.05, 0.018, d - 0.05, 0, 0.25, 0);
    }],
    ikeaMalmVanity: ['Coiffeuse MALME', 120, 41, 78, { main: mur(BLANC, 'Coiffeuse') }, (k, w, d, h) => {
      for (const s of [-1, 1]) k.box('main', 0.05, h, d, s * (w / 2 - 0.025), 0, 0, 0.002); k.box('main', w - 0.1, 0.13, d - 0.01, 0, h - 0.135, -0.005); k.box('glass', w - 0.1, 0.005, d, 0, h - 0.005, 0); k.box('black', w - 0.12, 0.004, 0.003, 0, h - 0.03, d / 2 - 0.009);
    }],

    ikeaLisabo: ['Table à manger LISABEAU', 140, 78, 74, { main: P.bois(BOULEAU, 'Plateau'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => {
      k.box('main', w, 0.022, d, 0, h - 0.022, 0, 0.01); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod('second', 0.024, [sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)], [sx * (w / 2 - 0.11), h - 0.02, sz * (d / 2 - 0.1)], 14);
      for (const s of [-1, 1]) { k.box('second', w - 0.24, 0.05, 0.02, 0, h - 0.072, s * (d / 2 - 0.1)); k.box('second', 0.02, 0.05, d - 0.2, s * (w / 2 - 0.11), h - 0.072, 0); }
    }],
    ikeaVihals: ['Table extensible VIHALSE (fermée)', 120, 74, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pieds') }, (k, w, d, h) => table(k, w, d, h, { leg: 0.06, inset: 0.04 })],
    ikeaNorden: ['Table à rabats NORDENE (ouverte)', 152, 80, 74, { main: P.bois(BOULEAU, 'Bouleau') }, (k, w, d, h) => {
      const c = Math.min(0.26, w); k.box('main', c - 0.02, h - 0.1, d - 0.06, 0, 0.08, 0); k.box('main', c, 0.08, d - 0.04, 0, 0, 0);
      for (const e of [-1, 0, 1]) { const pw = e ? (w - c) / 2 - 0.004 : c; k.box('main', pw, 0.02, d, e * (c / 2 + (w - c) / 4), h - 0.02, 0, 0.003); }
      for (const z of [-1, 1]) for (let i = 0; i < 3; i++) { const dh = (h - 0.14) / 3, y = 0.09 + i * dh; k.box('main', c - 0.05, dh - 0.008, 0.012, 0, y, z * (d / 2 - 0.028), 0.003); k.box('black', 0.06, 0.012, 0.004, 0, y + dh * 0.7, z * (d / 2 - 0.021)); }
      for (const s of [-1, 1]) for (const z of [-1, 1]) k.box('main', 0.045, h - 0.02, 0.045, s * (w / 2 - 0.16), 0, z * (d / 2 - 0.12)); for (const s of [-1, 1]) for (const y of [0.05, h - 0.07]) k.box('main', 0.03, 0.045, d - 0.26, s * (w / 2 - 0.16), y, 0);
    }],
    ikeaDocksta: ['Table ronde DOKSTO', 103, 103, 75, { main: mur(BLANC, 'Plateau'), second: mur(BLANC, 'Pied') }, (k, w, d, h) => {
      k.cyl('main', w / 2, w / 2 - 0.012, 0.02, 0, h - 0.02, 0, 56, d / w); k.lathe('second', [[0.001, 0], [w * 0.29, 0], [w * 0.28, 0.012], [w * 0.12, 0.05], [0.045, 0.16], [0.035, h * 0.55], [0.06, h - 0.1], [0.17, h - 0.02], [0.001, h - 0.02]]);
    }],
    ikeaSkogsta: ['Grande table SKOGSTO', 235, 100, 74, { main: P.bois('#9a6a42', 'Plateau'), second: P.metal('#1e1e1f', 'Pieds') }, (k, w, d, h) => {
      k.box('main', w, 0.04, d, 0, h - 0.04, 0, 0.006);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.3); for (const z of [-1, 1]) k.box('second', 0.05, h - 0.04, 0.05, x, 0, z * (d / 2 - 0.12)); for (const y of [0, h - 0.08]) k.box('second', 0.05, 0.04, d - 0.24, x, y, 0); }
    }],

    ikeaLisaboChair: ['Chaise LISABEAU', 46, 51, 80, { main: P.bois(BOULEAU, 'Assise et dossier'), second: P.bois(BOULEAU, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { const b = k.box('main', w - 0.05, 0.17, 0.016, 0, 0, 0, 0.006); b.rotation.x = -0.12; b.position.set(0, h - 0.18, zb + 0.013); })],
    ikeaStefan: ['Chaise STEFANE', 42, 49, 90, { main: P.bois(NOIR, 'Assise et dossier'), second: P.bois(NOIR, 'Pieds') }, (k, w, d, h) => chair(k, w, d, h, 0.45, zb => { for (let i = 0; i < 3; i++) k.box('main', w - 0.09, 0.055, 0.016, 0, h - 0.08 - i * 0.12, zb - 0.004 + i * 0.012, 0.004); })],
    ikeaTeodores: ['Chaise TEODORE', 46, 54, 80, { main: { label: 'Coque', mat: 'plastique', color: '#f2f1ec', gloss: 0.3 }, second: P.metal('#f2f1ec', 'Pieds') }, (k, w, d, h) => {
      k.box('main', w - 0.03, 0.03, d - 0.12, 0, 0.42, 0.03, 0.014); const b = k.box('main', w - 0.05, h - 0.5, 0.022, 0, 0, 0, 0.01); b.rotation.x = -0.2; b.position.set(0, 0.5, -d / 2 + 0.105);
      for (const s of [-1, 1]) { k.rod('main', 0.014, [s * (w / 2 - 0.06), 0.43, -d / 2 + 0.12], [s * (w / 2 - 0.06), 0.52, -d / 2 + 0.1]); for (const z of [-1, 1]) k.rod('second', 0.01, [s * (w / 2 - 0.012), 0, z * (d / 2 - 0.012)], [s * (w / 2 - 0.08), 0.42, z * (d / 2 - 0.13)]); }
    }],
    ikeaOdger: ['Chaise ODGERE', 45, 51, 81, { main: { label: 'Chaise', mat: 'plastique', color: '#45484c', gloss: 0.1 } }, (k, w, d, h) => {
      k.box('main', w, 0.04, d - 0.1, 0, 0.39, 0.03, 0.018); const b = k.box('main', w - 0.03, h - 0.42, 0.025, 0, 0, 0, 0.012); b.rotation.x = -0.17; b.position.set(0, 0.42, -d / 2 + 0.1);
      for (const sx of [-1, 1]) for (const z of [-1, 1]) k.rod('main', 0.017, [sx * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)], [sx * (w / 2 - 0.06), 0.4, z * (d / 2 - 0.1)]);
    }],
    ikeaKyrre: ['Tabouret KIRRO', 42, 48, 45, { main: P.bois(BOULEAU, 'Bouleau') }, (k, w, d, h) => {
      const r = Math.min(w, d) * 0.41; k.cyl('main', r, r, 0.022, 0, h - 0.022, 0, 40);
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, x = Math.sin(a), z = Math.cos(a), f = [x * (w / 2 - 0.02) / 0.87, 0.012, z * (d / 2 - 0.02) * (z < 0 ? 1.9 : 1)]; k.rod('main', 0.017, f, [x * r * 0.8, h - 0.05, z * r * 0.8]); k.rod('main', 0.017, [x * r * 0.8, h - 0.05, z * r * 0.8], [x * r * 0.35, h - 0.035, z * r * 0.35]); }
    }],
    ikeaBekvam: ['Marchepied BEKVAME (tabouret)', 43, 39, 50, { main: P.bois('#d3ab78', 'Hêtre') }, (k, w, d, h) => {
      k.box('main', w - 0.04, 0.02, d * 0.55, 0, h - 0.02, -d * 0.2, 0.004); k.box('main', w - 0.06, 0.02, d * 0.5, 0, h / 2 - 0.02, d * 0.24, 0.004);
      for (const s of [-1, 1]) { const x = s * (w / 2 - 0.012); k.rod('main', 0.017, [x, 0.01, d / 2 - 0.02], [s * (w / 2 - 0.04), h - 0.02, -d * 0.02], 4); k.rod('main', 0.017, [x, 0.01, -d / 2 + 0.02], [s * (w / 2 - 0.04), h - 0.02, -d * 0.4], 4); k.box('main', 0.018, 0.035, d * 0.75, s * (w / 2 - 0.03), h / 2 - 0.055, 0); }
    }],

    ikeaLagkaptenAlex: ['Bureau LAGKAPTENE / ALEXO', 140, 60, 73, { main: mur(BLANC, 'Plateau et caissons') }, (k, w, d, h) => {
      k.box('main', w, 0.034, d, 0, h - 0.034, 0, 0.003);
      for (const s of [-1, 1]) { const n0 = k.group.children.length; chest(k, 0.36, d - 0.02, h - 0.034, { rows: [[1, 0.6], [1, 0.6], [1, 0.6], [1, 1], [1, 1]], top: 0.015 }); k.group.children.slice(n0).forEach(m => { m.position.x += s * (w / 2 - 0.19); }); }
    }],
    ikeaAlex: ['Caisson à tiroirs ALEXO', 36, 58, 70, { main: mur(BLANC, 'Caisson') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 0.6], [1, 0.6], [1, 0.6], [1, 1], [1, 1]], top: 0.018 })],
    ikeaMicke: ['Bureau MIKKO', 105, 50, 75, { main: mur(BLANC, 'Bureau'), third: P.metal('#c9cacb', 'Poignées') }, (k, w, d, h) => {
      const cw = 0.33; k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.003);
      const n0 = k.group.children.length; unit(k, cw, d - 0.02, h - 0.03, { y0: 0.03, cols: [{ f: [['drawer', 0.35], ['door', 1]] }] }); k.group.children.slice(n0).forEach(m => { m.position.x += w / 2 - cw / 2; });
      k.box('main', 0.03, h - 0.03, d - 0.02, -w / 2 + 0.015, 0, 0); k.box('main', w - cw - 0.03, 0.1, d - 0.04, -cw / 2 + 0.015, h - 0.13, 0); k.box('main', w - cw - 0.03, 0.3, 0.015, -cw / 2 + 0.015, h - 0.43, -d / 2 + 0.06);
    }],
    ikeaMalmDesk: ['Bureau MALME avec tablette', 151, 65, 73, { main: mur(BLANC, 'Bureau') }, (k, w, d, h) => { k.box('main', w, 0.05, d, 0, h - 0.05, 0, 0.002); for (const s of [-1, 1]) k.box('main', 0.05, h - 0.05, d, s * (w / 2 - 0.025), 0, 0, 0.002); k.box('main', w - 0.1, h - 0.3, 0.03, 0, 0.25, -d * 0.2); k.box('main', w - 0.12, 0.03, d - 0.05, 0, h - 0.09, 0.01); }],
    ikeaMarkus: ['Chaise de bureau MARKUSSE', 62, 60, 140, { main: tissu('#3f4144', 'Assise et dossier'), second: P.metal('#1e1e1f', 'Piètement') }, (k, w, d, h) => {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, r = d / 2 - 0.03, x = Math.sin(a) * r, z = Math.cos(a) * r; k.rod('second', 0.016, [0, 0.11, 0], [x, 0.065, z]); k.sph('black', 0.027, x, 0.03, z); }
      k.cyl('second', 0.026, 0.026, 0.34, 0, 0.1, 0, 14); k.box('main', 0.53, 0.09, 0.5, 0, 0.45, 0.03, 0.04);
      const b = k.box('main', 0.5, h - 0.8, 0.05, 0, 0, 0, 0.022); b.rotation.x = -0.12; b.position.set(0, 0.55, -d / 2 + 0.13);
      const t = k.box('main', 0.42, 0.22, 0.07, 0, 0, 0, 0.03); t.rotation.x = -0.12; t.position.set(0, h - 0.225, -d / 2 + 0.065);
      for (const s of [-1, 1]) { k.box('black', 0.05, 0.03, 0.27, s * (w / 2 - 0.025), 0.68, 0.02, 0.012); k.box('second', 0.022, 0.22, 0.04, s * (w / 2 - 0.03), 0.47, 0.02); }
    }],

    ikeaRaskog: ['Desserte RASKOGUE à roulettes', 35, 45, 77, { main: P.metal('#6f8078', 'Desserte') }, (k, w, d, h) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.sph('black', 0.024, sx * (w / 2 - 0.03), 0.026, sz * (d / 2 - 0.05)); k.cyl('main', 0.008, 0.008, h - 0.06, sx * (w / 2 - 0.012), 0.05, sz * (d / 2 - 0.05), 8); }
      for (const y of [0.09, 0.36 * h / 0.77 + 0.02, h - 0.14]) { k.box('main', w - 0.03, 0.006, d - 0.01, 0, y, 0); for (const s of [-1, 1]) { k.box('main', w - 0.03, 0.09, 0.004, 0, y, s * (d / 2 - 0.004)); k.box('main', 0.004, 0.09, d - 0.008, s * (w / 2 - 0.016), y, 0); } }
      for (const s of [-1, 1]) k.rod('main', 0.008, [s * (w / 2 - 0.012), h - 0.01, -d / 2 + 0.05], [s * (w / 2 - 0.012), h - 0.01, d / 2 - 0.05], 8);
    }],
    ikeaForhoja: ['Desserte de cuisine FORHOJO', 100, 43, 90, { main: P.bois(BOULEAU, 'Bouleau'), third: P.metal('#c9cacb', 'Poignées') }, (k, w, d, h) => {
      k.box('main', w, 0.03, d, 0, h - 0.03, 0, 0.004); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('main', 0.045, h - 0.09, 0.045, sx * (w / 2 - 0.04), 0.06, sz * (d / 2 - 0.04)); k.sph('black', 0.03, sx * (w / 2 - 0.04), 0.03, sz * (d / 2 - 0.04)); }
      k.box('main', w - 0.12, 0.14, d - 0.06, 0, h - 0.17, 0); for (const s of [-1, 1]) { k.box('main', w / 2 - 0.08, 0.12, 0.015, s * (w / 4 - 0.03), h - 0.16, d / 2 - 0.025, 0.003); k.handle('third', 0.03, 0.03, 0.025, s * (w / 4 - 0.03), h - 0.115, d / 2 - 0.01, 0.012); }
      for (const y of [0.14, 0.44]) for (let i = 0; i < 4; i++) k.box('main', w - 0.09, 0.016, (d - 0.06) / 4 - 0.012, 0, y * h / 0.9, -d / 2 + 0.03 + (d - 0.06) / 4 * (i + 0.5));
    }],
    ikeaTornviken: ['Îlot de cuisine TORNVIKENE', 126, 77, 90, { main: P.bois('#cfa673', 'Plan de travail'), second: mur('#efeadd', 'Structure') }, (k, w, d, h) => island(k, w, d, h, 0.06)],
    ikeaVadholma: ['Îlot de cuisine VADHOLMO', 126, 79, 90, { main: P.bois('#cfa673', 'Plan de travail'), second: P.bois(NOIR, 'Structure') }, (k, w, d, h) => island(k, w, d, h, 0.055)],

    ikeaTrones: ['Rangement à chaussures TRONESSE', 52, 18, 39, { main: { label: 'Rangement', mat: 'plastique', color: '#f4f4f1', gloss: 0.4 } }, (k, w, d, h) => {
      k.box('main', w, h - 0.03, d - 0.02, 0, 0, -0.01, 0.025); k.box('main', w, 0.028, d, 0, h - 0.028, 0, 0.012); k.box('black', 0.14, 0.012, 0.003, 0, h - 0.045, d / 2 - 0.019);
    }, { mount: 'wall', y: 0.5 }],
    ikeaBissa: ['Meuble à chaussures BISSO', 49, 28, 135, { main: mur(BLANC, 'Meuble') }, (k, w, d, h) => chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], y0: 0.02, top: 0.018 })],
    ikeaStall: ['Meuble à chaussures STALLE', 79, 29, 148, FACADE(), (k, w, d, h) => { const y = 0.13; for (const s of [-1, 1]) for (const z of [-1, 1]) k.box('main', 0.03, y, 0.03, s * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)); chest(k, w, d, h, { rows: [[1, 1], [1, 1], [1, 1]], legs: y, knob: 'round', top: 0.02 }); }],
    ikeaHemnesShoes: ['Meuble à chaussures HEMNESSE', 107, 22, 101, FACADE(BLANC, '#3a3633'), (k, w, d, h) => chest(k, w, d, h, { rows: [[2, 1], [2, 1]], legs: 0.13, knob: 'round', over: 0.01 })],
    ikeaMackapar: ["Banc d'entrée MAKAPARE", 100, 37, 52, { main: mur(BLANC, 'Banc') }, (k, w, d, h) => {
      k.box('main', w, 0.025, d, 0, h - 0.025, 0, 0.004); for (const s of [-1, 1]) k.box('main', 0.025, h - 0.025, d - 0.01, s * (w / 2 - 0.0125), 0, 0); k.box('main', w - 0.05, 0.02, d - 0.03, 0, 0.06, 0); k.box('main', w - 0.05, h - 0.03, 0.01, 0, 0, -d / 2 + 0.01);
      for (const s of [-1, 1]) { const x = s * (w / 4 - 0.012); k.box('main', w / 2 - 0.015, h - 0.12, 0.012, x, 0.085, d / 2 - (s < 0 ? 0.035 : 0.018)); k.cyl('black', 0.018, 0.018, 0.003, 0, 0, 0, 20).rotation.x = Math.PI / 2; k.group.children.at(-1).position.set(x + s * w * 0.17, h * 0.52, d / 2 - (s < 0 ? 0.0285 : 0.0115)); }
    }],

    ikeaHektar: ['Lampadaire EKTARE', 53, 34, 181, { main: P.metal('#3b3d40', 'Lampe') }, (k, w, d, h) => {
      const r = Math.min(0.1575, w * 0.3), x0 = -w / 2 + d / 2, x1 = w / 2 - r;
      k.cyl('main', d / 2, d / 2, 0.025, x0, 0, 0, 40); k.cyl('main', 0.011, 0.011, h - 0.06, x0, 0.02, 0, 12); k.rod('main', 0.011, [x0, h - 0.045, 0], [x1, h - 0.045, 0]);
      const y = h - 0.3; k.lathe('main', [[r, 0], [r * 0.95, 0.08], [r * 0.7, 0.16], [r * 0.3, 0.2], [0.03, 0.21], [0.03, 0.25], [0.001, 0.25], [0.02, 0.2], [r * 0.66, 0.15], [r * 0.92, 0.07], [r * 0.98, 0]], x1, y, 0); k.sph('light', 0.045, x1, y + 0.07, 0);
    }],
    ikeaFado: ['Lampe à poser FADEAU', 25, 25, 24, { main: { label: 'Socle', mat: 'plastique', color: '#f4f2ec', gloss: 0.4 } }, (k, w, d, h) => { k.cyl('main', w * 0.22, w * 0.26, 0.02, 0, 0, 0, 28); k.sph('light', 0.5, 0, 0.012 + (h - 0.012) / 2, 0, w, h - 0.012, d); }, { mount: 'surface' }],
    ikeaHovet: ['Grand miroir HOVETTE', 78, 4, 196, { main: P.metal('#c9cacb', 'Cadre') }, (k, w, d, h) => mirrorOf(k, w, d, h, 0.012), { mount: 'wall', y: 0.1 }],
    ikeaNissedal: ['Miroir NISSEDALE', 65, 4, 150, { main: mur('#ffffff', 'Cadre') }, (k, w, d, h) => mirrorOf(k, w, d, h, 0.03), { mount: 'wall', y: 0.4 }],
    ikeaLindbyn: ['Miroir rond LINDBINE', 80, 4, 80, { main: P.metal('#1e1e1f', 'Cadre') }, (k, w, d, h) => { const f = k.disc('main', 0.5, d * 0.8, 0, 0, 0); f.scale.set(w, h, 1); f.position.set(0, h / 2, -d * 0.1); const g = k.disc('mirror', 0.5, 0.004, 0, 0, 0); g.scale.set(w - 0.024, h - 0.024, 1); g.position.set(0, h / 2, d * 0.3 + 0.001); }, { mount: 'wall', y: 1.1 }],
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
