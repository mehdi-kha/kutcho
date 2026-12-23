// =============================================================================
//  PLAN DE L'APPARTEMENT — T3 A202, 66,18 m² + balcon (d'après le plan notaire)
// -----------------------------------------------------------------------------
//  Tout est en MÈTRES. Repère : x vers la droite (est), z vers le bas (sud)
//  quand on regarde le plan d'en haut. x = 0 : façade ouest du séjour ;
//  z = 0 : mur nord de la chambre 1.
//
//  rooms : les pièces (pour le sol). polygon = liste des coins [x, z].
//  walls : les murs. from / to = extrémités [x, z].
//          height / thickness (optionnels) ; railing: true = garde-corps.
//          openings = portes et fenêtres posées sur ce mur :
//            at     = distance (m) entre le début du mur (from) et le CENTRE de l'ouverture
//            width  = largeur de l'ouverture
//            type   = 'door' (porte), 'window' (fenêtre) ou 'opening' (passage sans porte)
//            height = hauteur (par défaut 2.04 pour une porte, 1.35 pour une fenêtre)
//            sill   = hauteur de l'allège pour une fenêtre (0 = porte-fenêtre)
//            hinge  = 'start' | 'end' : côté des gonds de la porte
//            side   = 1 | -1 : côté vers lequel la porte s'ouvre
//  furniture : les meubles présents aujourd'hui (repris dans la version « Appart actuel »).
//          type = identifiant du catalogue (voir js/catalog.js)
//          x, z = position du centre, y = hauteur du sol, rot = rotation en degrés
//          w, d, h = largeur / profondeur / hauteur (sinon taille par défaut)
//          parts = couleurs/matières, ex. { main: { mat: 'tissu', color: '#8a9a7b' } }
// =============================================================================

const TILE = '#8f8c87';      // grand carrelage gris
const OAK = '#cfae84';       // parquet chêne clair des chambres
const WHITE = '#f4f2ee';

export const PLAN = {
  name: 'Appartement A202 — T3',
  wallHeight: 2.5,
  wallThickness: 0.12,

  rooms: [
    { id: 'sejour', name: 'Séjour / cuisine', floor: { mat: 'carrelage', color: TILE, gloss: 0.35 },
      polygon: [[0, 3.14], [3.5, 3.14], [3.5, 4.6], [5.34, 4.6], [5.34, 5.84], [5.94, 5.84], [5.94, 8.08], [2.58, 8.08], [2.58, 9.64], [0, 9.64]] },
    { id: 'chambre2', name: 'Chambre 2', floor: { mat: 'parquet', color: OAK, gloss: 0.25 },
      polygon: [[3.5, 0.86], [6.26, 0.86], [6.26, 4.6], [3.5, 4.6]] },
    { id: 'chambre1', name: 'Chambre 1', floor: { mat: 'parquet', color: OAK, gloss: 0.25 },
      polygon: [[6.26, 0], [9.42, 0], [9.42, 4.04], [7.23, 4.04], [7.23, 4.6], [6.26, 4.6]] },
    { id: 'entree', name: 'Entrée', floor: { mat: 'carrelage', color: TILE, gloss: 0.35 },
      polygon: [[5.34, 4.6], [7.23, 4.6], [7.23, 9.76], [5.94, 9.76], [5.94, 5.84], [5.34, 5.84]] },
    { id: 'sdb', name: 'Salle de bain', floor: { mat: 'carrelage', color: TILE, gloss: 0.35 },
      polygon: [[7.23, 4.04], [9.42, 4.04], [9.42, 6.54], [7.23, 6.54]] },
    { id: 'wc', name: 'WC', floor: { mat: 'carrelage', color: TILE, gloss: 0.35 },
      polygon: [[7.23, 6.54], [9.42, 6.54], [9.42, 8.08], [7.23, 8.08]] },
    { id: 'balcon', name: 'Balcon', floor: { mat: 'carrelage', color: '#cfcdc8', gloss: 0.1 },
      polygon: [[-0.06, 3.16], [-1.14, 3.18], [-2.54, 4.36], [-2.78, 5.76], [-2.06, 9.76], [-0.06, 9.76]] },
  ],

  walls: [
    // --- Façade ouest (séjour → balcon) ---
    { from: [0, 9.64], to: [0, 3.14], openings: [
      { type: 'window', at: 0.66, width: 0.92, height: 2.15, sill: 0 },  // porte-fenêtre sud
      { type: 'window', at: 3.81, width: 0.86, height: 2.15, sill: 0 },  // porte-fenêtre nord
      { type: 'window', at: 5.17, width: 1.86, height: 2.15, sill: 0 },  // baie vitrée fixe
    ] },
    { from: [0, 3.14], to: [3.5, 3.14], openings: [] },
    { from: [3.5, 3.14], to: [3.5, 0.86], openings: [] },
    { from: [3.5, 0.86], to: [6.26, 0.86], openings: [
      { type: 'window', at: 2.02, width: 0.92, height: 1.52, sill: 0.63 }, // fenêtre chambre 2
    ] },
    { from: [6.26, 0], to: [9.42, 0], openings: [
      { type: 'window', at: 0.72, width: 0.96, height: 1.52, sill: 0.63 }, // fenêtre chambre 1
    ] },
    { from: [9.42, 0], to: [9.42, 8.08], openings: [] },
    { from: [9.42, 8.08], to: [7.23, 8.08], openings: [] },
    { from: [7.23, 8.08], to: [7.23, 9.76], openings: [] },
    { from: [7.23, 9.76], to: [5.94, 9.76], openings: [
      { type: 'door', at: 0.52, width: 0.9, hinge: 'start', side: 1 },   // porte d'entrée
    ] },
    { from: [5.94, 9.76], to: [5.94, 8.08], openings: [] },
    { from: [5.94, 8.08], to: [2.58, 8.08], openings: [] },
    { from: [2.58, 8.08], to: [2.58, 9.64], openings: [] },
    { from: [2.58, 9.64], to: [0, 9.64], openings: [] },

    // --- Cloisons ---
    { from: [6.26, 0], to: [6.26, 4.6], openings: [] },                 // chambre 1 | chambre 2
    { from: [3.5, 4.6], to: [6.26, 4.6], openings: [
      { type: 'door', at: 2.26, width: 0.84, hinge: 'start', side: -1 }, // porte chambre 2
    ] },
    { from: [6.26, 4.6], to: [7.23, 4.6], openings: [
      { type: 'door', at: 0.5, width: 0.84, hinge: 'start', side: -1 },  // porte chambre 1
    ] },
    { from: [7.23, 4.04], to: [9.42, 4.04], openings: [] },             // chambre 1 | salle de bain
    { from: [7.23, 4.04], to: [7.23, 8.08], openings: [
      { type: 'door', at: 1.12, width: 0.8, hinge: 'end', side: 1 },     // porte salle de bain
      { type: 'door', at: 3.66, width: 0.73, hinge: 'end', side: 1 },    // porte WC
    ] },
    { from: [7.23, 6.54], to: [9.42, 6.54], openings: [] },             // salle de bain | WC

    // --- Balcon ---
    { from: [-0.06, 3.16], to: [-1.14, 3.18], openings: [] },
    { from: [-1.14, 3.18], to: [-2.54, 4.36], railing: true, height: 1.0, thickness: 0.05, openings: [] },
    { from: [-2.54, 4.36], to: [-2.78, 5.76], railing: true, height: 1.0, thickness: 0.05, openings: [] },
    { from: [-2.78, 5.76], to: [-2.06, 9.76], railing: true, height: 1.0, thickness: 0.05, openings: [] },
    { from: [-2.06, 9.76], to: [-0.06, 9.76], railing: true, height: 1.0, thickness: 0.05, openings: [] },

    // --- Ajouts : toujours À LA FIN (peintures et portes sont enregistrées par numéro de mur) ---
    { from: [3.5, 3.14], to: [3.5, 4.6], openings: [] },                // séjour | chambre 2
    { from: [5.28, 5.84], to: [5.28, 8.08], openings: [] },             // cuisine | placard de l'entrée
    { from: [5.28, 5.84], to: [5.94, 5.84], openings: [] },             // côté du placard de l'entrée
  ],

  // Meubles actuels (d'après les photos de décembre 2026, positions approximatives)
  furniture: [
    // --- Salon ---
    { type: 'tvUnit', x: 1.6, z: 3.42, rot: 0, w: 1.6, parts: { main: { mat: 'laque', color: WHITE }, second: { color: '#d8b98f', mat: 'bois' } } },
    { type: 'tv', x: 1.6, z: 3.4, y: 0.45, rot: 0 },
    { type: 'genericPanel', x: 0.45, z: 3.24, rot: 0, w: 0.6, d: 0.04, h: 2.45, parts: { main: { mat: 'bois', color: '#c9a273' } } },
    { type: 'plant', x: 2.85, z: 3.55, rot: 0, h: 1.6, parts: { main: { color: '#f4f2ee' }, second: { color: '#2f5a3a' } } },
    { type: 'rug', x: 1.7, z: 4.85, rot: 0, w: 2.3, d: 1.6, parts: { main: { color: '#d7d3cc' } } },
    { type: 'coffeeRound', x: 1.45, z: 4.75, rot: 0, w: 0.7, d: 0.7, parts: { main: { mat: 'bois', color: '#dcc39f', gloss: 0.2 }, second: { mat: 'bois', color: '#dcc39f' } } },
    { type: 'coffeeRound', x: 2.0, z: 5.0, rot: 0, w: 0.5, d: 0.5, h: 0.45, parts: { main: { mat: 'bois', color: '#dcc39f', gloss: 0.2 }, second: { mat: 'bois', color: '#dcc39f' } } },
    { type: 'sofa3', x: 1.6, z: 6.05, rot: 180, parts: { main: { color: '#f1eee8' }, second: { color: '#d8b98f' } } },
    { type: 'sofa2', x: 2.98, z: 4.75, rot: -90, parts: { main: { color: '#f1eee8' }, second: { color: '#d8b98f' } } },
    { type: 'arcLamp', x: 0.55, z: 5.2, rot: 0, parts: { main: { mat: 'laque', color: '#f4f2ee' }, second: { color: '#ffffff' } } },
    { type: 'pouf', x: 0.55, z: 6.6, rot: 0, parts: { main: { mat: 'rotin', color: '#f3efe6' } } },
    // --- Coin repas ---
    { type: 'diningTable', x: 1.2, z: 8.45, rot: 90, w: 1.2, d: 0.8, parts: { main: { mat: 'laque', color: '#ffffff' }, second: { mat: 'laque', color: '#ffffff' } } },
    { type: 'chair', x: 0.6, z: 8.15, rot: 90, parts: { main: { mat: 'laque', color: '#ffffff' }, second: { mat: 'bois', color: '#ffffff' } } },
    { type: 'chair', x: 0.6, z: 8.75, rot: 90, parts: { main: { mat: 'laque', color: '#ffffff' }, second: { mat: 'bois', color: '#ffffff' } } },
    { type: 'chair', x: 1.8, z: 8.15, rot: -90, parts: { main: { mat: 'laque', color: '#ffffff' }, second: { mat: 'bois', color: '#ffffff' } } },
    { type: 'chair', x: 1.8, z: 8.75, rot: -90, parts: { main: { mat: 'laque', color: '#ffffff' }, second: { mat: 'bois', color: '#ffffff' } } },
    { type: 'dinette', x: 3.75, z: 6.25, rot: 90, h: 1.0, parts: { main: { color: '#d8b98f' }, second: { color: '#1e1e1f' } } },
    { type: 'barStool', x: 3.35, z: 6.0, rot: 90, parts: { main: { mat: 'plastique', color: '#ffffff', gloss: 0.6 }, second: { mat: 'metal', color: '#d9dadc', gloss: 0.8 } } },
    { type: 'barStool', x: 3.35, z: 6.55, rot: 90, parts: { main: { mat: 'plastique', color: '#ffffff', gloss: 0.6 }, second: { mat: 'metal', color: '#d9dadc', gloss: 0.8 } } },
    // --- Cuisine (façades blanches brillantes, plan de travail chêne) ---
    { type: 'dishwasher', x: 3.07, z: 7.71, rot: 180, parts: { main: { mat: 'laque', color: '#ffffff', gloss: 0.8 }, second: { color: '#c9a273' } } },
    { type: 'kitchenSink', x: 4.0, z: 7.71, rot: 180, w: 1.2, parts: { main: { color: '#ffffff', gloss: 0.8 }, second: { color: '#c9a273' } } },
    { type: 'kitchenBase', x: 4.9, z: 7.71, rot: 180, parts: { main: { color: '#ffffff', gloss: 0.8 }, second: { color: '#c9a273' } } },
    { type: 'kitchenCooktop', x: 4.91, z: 7.1, rot: -90, parts: { main: { color: '#ffffff', gloss: 0.8 }, second: { color: '#c9a273' } } },
    { type: 'kitchenBase', x: 4.91, z: 6.5, rot: -90, parts: { main: { color: '#ffffff', gloss: 0.8 }, second: { color: '#c9a273' } } },
    { type: 'fridge', x: 4.89, z: 5.88, rot: -90, parts: { main: { mat: 'metal', color: '#b9bbbd', gloss: 0.6 }, second: { color: '#8a8a8a' } } },
    { type: 'kitchenWall', x: 3.1, z: 7.85, y: 1.45, rot: 180, parts: { main: { color: '#ffffff', gloss: 0.8 } } },
    { type: 'kitchenWall', x: 3.7, z: 7.85, y: 1.45, rot: 180, parts: { main: { color: '#ffffff', gloss: 0.8 } } },
    { type: 'kitchenWall', x: 4.3, z: 7.85, y: 1.45, rot: 180, parts: { main: { color: '#ffffff', gloss: 0.8 } } },
    { type: 'hoodCombo', x: 4.98, z: 7.1, y: 1.55, rot: -90 },
    // --- Placards intégrés ---
    { type: 'wardrobe', x: 5.56, z: 6.94, rot: 90, w: 2.2, d: 0.66, h: 2.45, parts: { main: { color: '#ffffff', gloss: 0.4 } } },
    { type: 'wardrobe', x: 4.4, z: 4.22, rot: 180, w: 1.8, d: 0.66, h: 2.45, parts: { main: { color: '#ffffff', gloss: 0.4 } } },
    // --- Chambre 2 ---
    { type: 'bedDouble', x: 4.6, z: 2.0, rot: 90, parts: { main: { color: '#8e8e8c' }, second: { color: '#ffffff' } } },
    { type: 'floorMirror', x: 6.0, z: 2.6, rot: -90, parts: { main: { color: '#c9a273' } } },
    // --- Chambre 1 ---
    { type: 'rug', x: 7.75, z: 1.7, rot: 90, w: 2.4, d: 1.7, parts: { main: { color: '#b5ad9c' } } },
    { type: 'bedQueen', x: 8.3, z: 1.7, rot: -90, parts: { main: { color: '#d9d4ca' }, second: { color: '#5f6b4a' } } },
    { type: 'clothesRail', x: 6.6, z: 2.6, rot: 90, w: 1.1, parts: { main: { mat: 'bois', color: '#c9b49a' }, second: { color: '#3c3f44' } } },
    { type: 'nightstand', x: 9.1, z: 3.3, rot: -90, parts: { main: { color: '#f4f2ee' } } },
    // --- Salle de bain ---
    { type: 'bathtub', x: 8.13, z: 6.13, rot: 180, w: 1.6, d: 0.7 },
    { type: 'sinkUnit', x: 9.13, z: 5.14, rot: -90, parts: { main: { color: '#a9784d' } } },
    { type: 'mirror', x: 9.345, z: 5.14, y: 1.05, rot: -90, w: 0.7, h: 0.8, parts: { main: { mat: 'plastique', color: '#ffffff' } } },
    { type: 'washer', x: 9.1, z: 4.45, rot: -90, parts: { main: { color: '#b9bbbd' } } },
    { type: 'towelRadiator', x: 7.32, z: 4.5, y: 0.5, rot: 90 },
    // --- WC ---
    { type: 'toilet', x: 9.03, z: 7.4, rot: -90 },
    // --- Entrée ---
    { type: 'shoeCabinet', x: 7.03, z: 8.7, rot: -90, w: 0.6, h: 1.1, parts: { main: { color: '#ffffff' }, second: { color: '#ffffff' } } },
  ],
};
