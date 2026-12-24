// L'IA dit seulement ce qu'elle voit sur chaque photo, avec la règle de 0 à 10 dessinée au bord.
// Les positions dans l'appartement sont calculées ici : l'IA n'a pas à s'orienter sur le plan.
export const PRISE = { recul: 0.3, hauteur: 1.5, penche: 18, champ: 72, format: 4 / 3 }; // dos au mur, téléphone penché vers le bas

// Largeur et profondeur courantes de chaque type, en mètres.
export const TAILLES = {
  sofa2: [1.6, 0.9], sofa3: [2.2, 0.95], armchair: [0.8, 0.82], coffeeTable: [1.1, 0.6], rug: [2, 1.4], tvUnit: [1.8, 0.4], tv: [1.2, 0.2], bookshelf: [1, 0.33],
  diningTable: [1.6, 0.9], chair: [0.46, 0.52], fridge: [0.6, 0.65], kitchenSink: [0.8, 0.62], kitchenCooktop: [0.6, 0.62], dishwasher: [0.6, 0.62], kitchenBase: [0.6, 0.62],
  bedSingle: [0.98, 2], bedDouble: [1.48, 2.1], bedQueen: [1.68, 2.1], nightstand: [0.45, 0.38], dresser: [1, 0.48], wardrobe: [1.5, 0.6], desk: [1.2, 0.6], officeChair: [0.62, 0.62],
  bathtub: [1.7, 0.75], shower: [0.9, 0.9], sinkUnit: [0.8, 0.46], toilet: [0.38, 0.65], washer: [0.6, 0.6], shoeCabinet: [0.8, 0.28], floorLamp: [0.4, 0.4], plant: [0.4, 0.4],
};
// Vers où regarde chaque photo sur le plan : 1 haut, 2 droite, 3 bas, 4 gauche.
const VERS = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
const DEMI_MUR = 0.06;

/** Place un meuble. o : { type, gauche, droite, bas, contre, face } lu sur la photo n (1 à 4) d'une pièce [x0, y0, x1, y1]. */
export function placer(o, n, [x0, y0, x1, y1], prise = PRISE) {
  const [dx, dy] = VERS[n], [tx, ty] = [-dy, dx]; // devant soi, et vers la droite de la photo
  const long = Math.abs(dx) ? x1 - x0 : y1 - y0, large = Math.abs(dx) ? y1 - y0 : x1 - x0;
  const f = 0.5 / Math.tan(prise.champ * Math.PI / 360), p = prise.penche * Math.PI / 180, c = Math.cos(p), s = Math.sin(p);
  const fond = long - prise.recul - DEMI_MUR, cote = large / 2 - DEMI_MUR;
  const [l, prof] = TAILLES[o.type], v = o.bas / 10 - 0.5;
  // Distance au sol du bord du meuble le plus proche de nous.
  const pente = f * s + v * c;
  const sol = pente > 0.01 ? prise.hauteur * (f * c - v * s) / pente : fond;
  // Écart à droite d'un point au sol, à la distance d.
  const ecart = (u, d) => (u / 10 - 0.5) * prise.format * (d * c + prise.hauteur * s) / f;
  const tourne = o.contre === 'gauche' || o.contre === 'droite' || (o.contre === 'aucun' && (o.face === 'gauche' || o.face === 'droite'));
  const devant = tourne ? l : prof, travers = tourne ? prof : l; // place prise en profondeur et en largeur sur la photo
  const bord = o.contre === 'fond' ? fond - devant : Math.min(Math.max(sol, 0), Math.max(fond - devant, 0));
  let a = bord + devant / 2, b = ecart((o.gauche + o.droite) / 2, bord);
  if (o.contre === 'gauche') b = -cote + travers / 2;
  if (o.contre === 'droite') b = cote - travers / 2;
  const jeu = Math.max(cote - travers / 2, 0); b = Math.min(Math.max(b, -jeu), jeu);
  const cx = (x0 + x1) / 2 - dx * (long / 2 - prise.recul), cy = (y0 + y1) / 2 - dy * (long / 2 - prise.recul);
  // Face avant : à l'opposé du mur, sinon celle que l'IA a vue. 0 = bas du plan, 90 = droite.
  const face = { fond: 'nous', gauche: 'droite', droite: 'gauche' }[o.contre] ?? o.face;
  const [fx, fy] = { nous: [-dx, -dy], fond: [dx, dy], gauche: [-tx, -ty], droite: [tx, ty] }[face] ?? [-dx, -dy];
  return { x: cx + dx * a + tx * b, y: cy + dy * a + ty * b, rotation: Math.round(Math.atan2(fx, fy) * 180 / Math.PI) };
}
