// =============================================================================
//  MEUBLES DE MARQUES FRANÇAISES, aux mesures relevées sur le site de chaque marque (décembre 2026)
// -----------------------------------------------------------------------------
//  Règle (25 décembre 2026) : on évoque l'univers d'une enseigne par une description, jamais par son nom,
//  un nom qui lui ressemble ou un nom de modèle. La mention NO_PARTNER s'affiche avec ces rubriques.
//  Clés : laredoute = La Redoute Intérieurs, but = BUT, miliboo = Miliboo, tikamoon = Tikamoon, gautier = Gautier.
//  - Le DESSIN est celui d'un meuble générique de js/catalog.js, étiré aux mesures du modèle.
//    Ne jamais imiter la forme d'un meuble de marque, ni ajouter de logo, de photo ou de texte de la marque ;
//  - pas de pièce de designer connue pour sa forme (Togo, chaise Tolix, Bistro de Fermob…) ;
//  - seulement les produits de la marque elle-même, pas ceux d'autres vendeurs de son site.
//  Ne jamais renommer une clé : les projets enregistrés s'en servent.
// =============================================================================

// La mention affichée avec ces noms, dans le catalogue et dans les réglages
export const NO_PARTNER = "Ces rubriques sont des styles, pas des marques. Kutcho n'a de partenariat avec aucune marque. Les dessins et les mesures sont donnés à titre indicatif.";

// [clé de la catégorie, nom affiché, clé du meuble montré sur la carte]
export const FRENCH_BRANDS = [
  ['laredoute', 'Catalogue à la française', 'lrdIsla'],
  ['but', 'Petits prix malins', 'butKim'],
  ['miliboo', 'Scandinave en ligne', 'milYumi'],
  ['tikamoon', 'Tout en bois massif', 'tikaEsmeeBuffet'],
  ['gautier', 'Esprit vendéen', 'gauSymphonieBed'],
];

export const FRENCH_SECTIONS = {
  laredoute: [
    ['Canapés', 'lrdIsla lrdIvete'], ['Meubles TV', 'lrdBilbao lrdMiva'], ['Tables & bureau', 'lrdHiba lrdMalio lrdTopim'],
    ['Lits', 'lrdMiji140 lrdMiji160 lrdMizo160'], ['Rangements', 'lrdQuilda lrdGabin lrdPoiret'],
  ],
  but: [
    ['Canapés', 'butLouis butKim butKimLeft butCampus butCampusLeft'], ['Lits', 'butBrugges140 butIkast160'],
    ['Rangements', 'butBest butBruggesDresser butEscale butPrimero'],
  ],
  miliboo: [
    ['Canapés & fauteuils', 'milOslo milKyo milUlla milFjord milYumi'], ['Tables', 'milBaltik milAssa milVibes'],
    ['Rangements & meuble TV', 'milSkye milMillor milLothaire milEnaelle'],
  ],
  tikamoon: [
    ['Salon', 'tikaArtoTv tikaEsmeeTv tikaArtoCoffee tikaMilla tikaSera'], ['Repas', 'tikaEsmeeTable tikaAbel tikaEsmeeBuffet'],
    ['Chambre & bureau', 'tikaAdrien tikaEsmeeNight tikaCome tikaSenson tikaEden'],
  ],
  gautier: [
    ['Séjour', 'gauAdulis gauAdulisLarge gauNatura gauArco gauArcoCoffee gauLodge'], ['Chambre', 'gauSymphonieBed gauSymbioseBed gauGraphic gauMervent'],
  ],
};

export function frenchModels({ CATALOG, P, unit, sofa, legs4, bedding, rep }) {
  const CHENE = '#d0ab78', CLAIR = '#dcc39c', NOYER = '#7a5338', TECK = '#a8743f', PIN = '#ddb981', GRIS = '#8f8f8c', NOIR = '#2a2724';
  const bois = (color, label = 'Caisson') => P.bois(color, label), pieds = (color = NOIR) => P.metal(color, 'Pieds'), poignees = (color = NOIR) => P.metal(color, 'Poignées');
  // Un meuble générique du catalogue, repeint. parts : seulement ce qui change.
  const like = (type, parts = {}) => {
    const g = CATALOG[type], own = {};
    for (const [p, v] of Object.entries(g.parts)) own[p] = parts[p] ? { ...parts[p], label: v.label } : v;
    return [own, g.build];
  };
  const tissu = (color, foot = NOIR) => ({ main: P.tissu(color), second: P.bois(foot) });
  const angle = (base, side) => [{ main: P.tissu(GRIS, 'Revêtement'), second: P.metal('#1e1e1f', 'Pieds') }, (k, w, d, h) => sofa(k, w, d, h, { chaise: 1, side, base })];
  const box = (color, opt, third) => [{ main: bois(color), ...(opt.base === 'legs' ? { second: pieds() } : {}), third: third || poignees() }, (k, w, d, h) => unit(k, w, d, h, opt)];
  // Lit sans tête de lit. La hauteur compte un matelas de 20 cm posé sur le cadre.
  const lowBed = color => [{ main: bois(color, 'Cadre'), second: P.tissu('#e9e4d8', 'Couette') }, (k, w, d, h) => {
    const top = Math.max(0.16, h - 0.24), rail = 0.14; // le matelas s'enfonce de 4 cm dans le cadre
    legs4(k, 'main', w, d, top - rail, 0.06, 0.025);
    k.box('main', w, rail, d, 0, top - rail, 0, 0.01);
    bedding(k, w - 0.06, d - 0.06, top, 0, 0, 2);
  }];
  const DOORS3 = { y0: 0.08, cols: [{ f: [['door']] }, { f: [['door']] }, { f: [['doorL']] }] };

  // clé: [nom, largeur, profondeur, hauteur en cm, [couleurs, dessin]]
  const models = {
    laredoute: {
      lrdIsla: ['Canapé 3 places profond', 209, 117, 96, like('sofa3', tissu('#cfc8ba'))],
      lrdIvete: ['Canapé convertible bas 3 places (fermé)', 188, 107, 67, like('sofa3', tissu('#6f7f73'))],
      lrdBilbao: ['Meuble TV en chêne', 160, 42.2, 58, like('tvUnit', { main: bois(CHENE) })],
      lrdMiva: ['Meuble TV en métal', 160, 40, 51, like('tvUnit', { main: P.metal('#e8e4da') })],
      lrdHiba: ['Table à manger bois et métal', 180, 90, 76, like('oakTable', { main: bois(CHENE) })],
      lrdMalio: ['Grande table à manger en pin', 200, 90, 75, like('diningTable', { main: bois(PIN), second: bois(PIN) })],
      lrdTopim: ['Bureau bois foncé et doré', 120, 60, 75.3, like('desk', { main: bois(NOYER), second: P.metal('#c9a227') })],
      lrdMiji140: ['Lit bas 140×190 (avec matelas)', 143.8, 193.8, 55.8, lowBed(CHENE)],
      lrdMiji160: ['Lit bas 160×200 (avec matelas)', 163.8, 203.8, 55.8, lowBed(CHENE)],
      lrdMizo160: ['Lit bas large 160×200 (avec matelas)', 171, 211, 55, lowBed(CLAIR)],
      lrdQuilda: ['Armoire vintage', 104, 57, 180, like('wardrobeSliding', { main: bois(CHENE), second: bois(CHENE) })],
      lrdGabin: ['Commode en pin', 102, 47, 91, box(PIN, { y0: 0.06, cols: rep(1, [['drawer'], ['drawer'], ['drawer'], ['drawer']]) })],
      lrdPoiret: ['Vaisselier en pin', 163, 40.5, 191, like('hutch', { main: bois(PIN) })],
    },
    but: {
      butLouis: ['Canapé gris 3 places', 209, 93, 91, like('sofa3', tissu(GRIS))],
      butKim: ["Canapé d'angle convertible gris (méridienne à droite)", 202, 135, 86, angle(0.77, 1)],
      butKimLeft: ["Canapé d'angle convertible gris (méridienne à gauche)", 202, 135, 86, angle(0.77, -1)],
      butCampus: ["Canapé d'angle convertible compact (méridienne à droite)", 198, 137, 88, angle(0.77, 1)],
      butCampusLeft: ["Canapé d'angle convertible compact (méridienne à gauche)", 198, 137, 88, angle(0.77, -1)],
      butBrugges140: ['Lit large tête 140×190', 177, 200, 88, like('bedDouble', { main: bois('#b08a62') })],
      butIkast160: ['Lit bois clair 160×200', 169.9, 216, 96.8, like('bedQueen', { main: bois('#e3d8c4') })],
      butBest: ['Armoire en chêne clair', 177, 60, 200.4, like('wardrobeSliding', { main: bois(CHENE), second: bois(CHENE) })],
      butBruggesDresser: ['Commode large 3 tiroirs', 123, 45, 80, box('#b08a62', { y0: 0.06, cols: rep(1, [['drawer'], ['drawer'], ['drawer']]) })],
      butEscale: ['Commode 3 tiroirs 1 porte', 109.8, 50, 76.8, box(CHENE, { y0: 0.06, cols: [{ s: 1.4, f: [['drawer'], ['drawer'], ['drawer']] }, { f: [['doorL']] }] })],
      butPrimero: ['Petite commode 3 tiroirs', 60, 29.8, 70.9, box(CHENE, { y0: 0.05, cols: rep(1, [['drawer'], ['drawer'], ['drawer']]) })],
    },
    miliboo: {
      milOslo: ['Canapé 2 places pieds bois', 140, 82, 82, like('sofa2', tissu('#c9c9c6', CLAIR))],
      milKyo: ['Canapé 3 places pieds bois', 189, 89, 78, like('sofa3', tissu('#ece5d6', CLAIR))],
      milUlla: ['Canapé convertible 3 places pieds bois (fermé)', 205, 82.5, 80.5, like('sofa3', tissu('#d8ccb6', CLAIR))],
      milFjord: ['Fauteuil clair pieds bois', 88, 75, 78, like('armchair', tissu('#efe9dc', CLAIR))],
      milYumi: ['Grand fauteuil pieds bois', 96, 84, 89, like('armchair', tissu('#c9c9c6', CHENE))],
      milBaltik: ['Table basse bois clair', 120, 59, 45, like('coffeeTable', { main: bois(CLAIR), second: bois(CLAIR) })],
      milAssa: ['Table basse ovale bois foncé', 120, 55, 38, like('coffeeOval', { main: bois(NOYER), second: bois(NOYER) })],
      milVibes: ['Table à manger bois et métal noir', 160, 90, 76, like('oakTable', { main: bois(TECK) })],
      milSkye: ['Meuble TV bois foncé', 180.5, 40, 50.3, like('tvUnit', { main: bois(NOYER) })],
      milMillor: ['Buffet clair 4 portes', 180, 40, 75, like('sideboard', { main: bois(CLAIR), second: P.metal('#1e1e1f') })],
      milLothaire: ['Commode bois foncé 3 tiroirs', 90, 40, 80, like('dresser', { main: bois(NOYER), second: bois(NOYER) })],
      milEnaelle: ['Bibliothèque bois clair', 90, 35, 179.5, like('bookshelf', { main: bois(CLAIR) })],
    },
    tikamoon: {
      tikaArtoTv: ['Meuble TV en chêne massif bas', 180, 40, 45, like('tvUnitLong', { main: bois(CHENE) })],
      tikaEsmeeTv: ['Meuble TV en chêne massif haut', 130, 35, 60, like('tvUnitSmall', { main: bois(CHENE), second: bois(CHENE) })],
      tikaArtoCoffee: ['Table basse en chêne massif', 100, 56, 42, like('coffeeTable', { main: bois(CHENE), second: bois(CHENE) })],
      tikaMilla: ['Table basse ronde en teck', 90, 90, 35, like('coffeeRound', { main: bois(TECK), second: bois(TECK) })],
      tikaSera: ['Bibliothèque basse en teck', 80, 40, 115, like('bookshelf', { main: bois(TECK) })],
      tikaEsmeeTable: ['Table à manger en chêne massif', 180, 90, 78, like('diningTable', { main: bois(CHENE), second: bois(CHENE) })],
      tikaAbel: ['Chaise en chêne massif', 48, 49, 85, like('chair', { main: bois(CHENE), second: bois(CHENE) })],
      tikaEsmeeBuffet: ['Buffet en chêne massif', 177, 45, 76, like('sideboardMixed', { main: bois(CHENE), second: bois(CHENE) })],
      tikaAdrien: ['Lit en chêne massif 160×200 (avec matelas)', 165, 208, 55, lowBed(CHENE)],
      tikaEsmeeNight: ['Chevet en chêne massif', 48, 35, 42, like('nightstand', { main: bois(CHENE), second: bois(CHENE) })],
      tikaCome: ['Commode en chêne massif 3 tiroirs', 80, 40, 72, like('dresser', { main: bois(CHENE), second: P.metal('#1e1e1f') })],
      tikaSenson: ['Armoire de rangement en chêne massif', 110, 43, 128, like('highboard', { main: bois(CHENE), second: bois(CHENE) })],
      tikaEden: ['Bureau en chêne massif avec caisson', 160, 60, 74, like('deskLarge', { main: bois(CHENE), second: bois(CHENE) })],
    },
    gautier: {
      gauAdulis: ['Buffet gris 3 colonnes', 189, 50, 85, like('sideboardMixed', { main: bois('#b9b2a6'), second: P.metal('#6b5a48') })],
      gauAdulisLarge: ['Grand buffet gris 3 colonnes', 227, 50, 85, like('sideboardMixed', { main: bois('#b9b2a6'), second: P.metal('#6b5a48') })],
      gauNatura: ['Buffet chêne 3 portes', 170, 51, 84, box(CHENE, DOORS3)],
      gauArco: ['Buffet chêne clair 3 portes', 171, 51, 86, box(CLAIR, DOORS3)],
      gauArcoCoffee: ['Table basse chêne clair', 100, 60, 38, like('coffeeTable', { main: bois(CLAIR), second: bois(CLAIR) })],
      gauLodge: ['Bibliothèque étroite', 45, 39, 173, like('shelfNarrow', { main: bois(CLAIR) })],
      gauSymphonieBed: ['Lit en chêne à tête haute', 166, 200, 112, like('bedQueen', { main: bois(CHENE) })],
      gauSymbioseBed: ['Lit bois foncé à tête haute', 154, 202, 118, like('bedDouble', { main: bois(NOYER) })],
      gauGraphic: ['Armoire 2 portes coulissantes', 150, 63, 209, like('wardrobeSliding', { main: bois(CLAIR), second: bois('#b9ae9f') })],
      gauMervent: ['Commode 4 tiroirs', 120, 48, 85, box('#c39a69', { y0: 0.06, cols: rep(1, [['drawer'], ['drawer'], ['drawer'], ['drawer']]) })],
    },
  };
  return Object.fromEntries(FRENCH_BRANDS.flatMap(([cat, brand]) => Object.entries(models[cat]).map(([key, [label, w, d, h, [parts, build]]]) =>
    [key, { label, cat, brand, dims: [w / 100, d / 100, h / 100], parts, build }])));
}
