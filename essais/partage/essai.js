// Essai du partage vers une appli d'IA : six images (ou une seule) et un message, puis contrôle de la réponse collée.
import { VRAI } from './verite.js';

const FICHIERS = ['plan', 'sejour', 'chambre-1', 'couloir', 'salle-de-bain', 'chambre-2'];
const TYPES = {
  sofa2: 'canapé 2 places', sofa3: 'canapé 3 places', armchair: 'fauteuil', coffeeTable: 'table basse', rug: 'tapis', tvUnit: 'meuble TV', tv: 'télévision',
  bookshelf: 'bibliothèque', diningTable: 'table à manger', chair: 'chaise', fridge: 'réfrigérateur', kitchenSink: 'meuble évier', kitchenCooktop: 'plaque et four',
  dishwasher: 'lave-vaisselle', kitchenBase: 'meuble bas de cuisine', bedSingle: 'lit simple', bedDouble: 'lit 140', bedQueen: 'lit 160', nightstand: 'table de chevet',
  dresser: 'commode', wardrobe: 'armoire', desk: 'bureau', officeChair: 'chaise de bureau', bathtub: 'baignoire', shower: 'douche', sinkUnit: 'meuble vasque',
  toilet: 'WC', washer: 'lave-linge', shoeCabinet: 'meuble à chaussures', floorLamp: 'lampadaire', plant: 'plante',
};
// Rectangles volontairement approximatifs, comme ceux qu'une personne trace au doigt sur le plan.
const REPERES = [['Séjour', 0.1, 0.2, 4.7, 7.4], ['Chambre 1', 5, 0.1, 8.8, 3.2], ['Couloir', 4.9, 3.6, 5.9, 7.5], ['Salle de bain', 6.2, 3.5, 8.9, 5], ['Chambre 2', 6.1, 5.3, 8.8, 7.5]];

const DEBUT = {
  six: 'Reconstruis cet appartement à partir des 6 images : l\'image du plan, puis une image par pièce avec 4 photos numérotées, prises',
  une: 'Reconstruis cet appartement à partir de cette image, qui réunit 6 cases séparées par des bandes bleues : le plan en haut à gauche, puis une case par pièce, avec son nom et 4 photos numérotées, prises',
};
const message = envoi => `${DEBUT[envoi]} depuis les 4 coins de la pièce (« haut gauche » veut dire en haut à gauche de la pièce sur le plan).

Repère : en mètres, x vers la droite et y vers le bas du plan. Le point (0, 0) est le coin en haut à gauche de l'appartement. Il mesure 9,00 m de large et 7,60 m de haut, du milieu des murs au milieu des murs. Le plan est quadrillé tous les mètres.

ATTENTION au sens des photos : la gauche d'une photo n'est pas la gauche du plan. Par exemple, depuis le coin haut gauche, on voit le mur DROIT du plan à gauche de la photo. Des étiquettes jaunes, de part et d'autre de l'angle du fond, nomment les deux murs d'en face : HAUT, BAS, GAUCHE et DROIT désignent toujours les côtés de la pièce sur le plan.

Pièces, avec leur place approximative (x et y du coin haut gauche, puis du coin bas droite) :
${REPERES.map(([n, ...c]) => `- ${n} : ${c.join(', ')}`).join('\n')}

Réponds seulement avec un bloc de code JSON, sans autre texte, exactement dans ce format :
{"pieces":[{"nom":"Séjour","coins":[[0,0],[1,0],[1,1],[0,1]]}],
"portes":[{"x":0,"y":0,"largeur":0.8,"entree":false}],
"fenetres":[{"x":0,"y":0,"largeur":1.2}],
"meubles":[{"type":"sofa3","piece":"Séjour","mur":"aucun","x":0,"y":0,"largeur":2.2,"profondeur":0.95,"rotation":0,"certitude":"vu"}]}

Règles :
- Les coins suivent le milieu des murs. Deux pièces voisines partagent donc les mêmes coordonnées.
- x et y d'une porte ou d'une fenêtre sont son centre, sur le mur. Lis sur le quadrillage les deux bords de l'ouverture dans le mur, puis prends le milieu. Ne mesure pas l'arc de la porte. La porte d'entrée a "entree": true.
- mur est le mur du plan contre lequel le meuble est posé : "haut", "bas", "gauche", "droite" ou "aucun". Trouve-le d'abord avec les étiquettes jaunes, et vérifie-le sur une deuxième photo de la pièce.
- x et y d'un meuble sont son centre, en accord avec son mur : un meuble contre le mur de droite touche le grand x de sa pièce, un meuble contre le mur du bas touche le grand y. rotation est la direction de sa face avant : 0 vers le bas du plan, 90 vers la droite, 180 vers le haut, -90 vers la gauche.
- certitude vaut "vu" si le meuble est net sur une photo, "suppose" sinon. N'invente aucun meuble.
- Avant de répondre, vérifie que chaque meuble est dans sa pièce, qu'aucun ne se chevauche (sauf une chaise sous une table ou un meuble sur un tapis) et que rien ne bouche une porte.
- type est un de ces mots : ${Object.entries(TYPES).map(([k, v]) => `${k} (${v})`).join(', ')}.`;

const $ = id => document.getElementById(id);
const etat = t => { $('etat').textContent = t; };
let fichiers = [], planche = null, choix = 'six', essai = 'aucun partage';

$('imgs').innerHTML = FICHIERS.map(f => `<img src="./${f}.jpg" alt="${f.replaceAll('-', ' ')}">`).join('');

// Les fichiers sont prêts avant le clic : le téléphone refuse un partage qui attend un téléchargement.
Promise.all([...FICHIERS, 'tout-en-un'].map(async f => {
  const r = await fetch(`./${f}.jpg`);
  if (!r.ok) throw new Error(f);
  return new File([await r.blob()], `kutcho-${f}.jpg`, { type: 'image/jpeg' });
})).then(l => {
  planche = l.pop(); fichiers = l;
  $('garder').disabled = false;
  if (navigator.canShare?.({ files: l })) { $('tout').disabled = $('une').disabled = false; etat(''); }
  else etat('Ce navigateur ne sait pas partager des images. Utilise « Enregistrer les images » et « Copier le message ».');
}).catch(() => etat('Les images n\'ont pas pu être chargées. Recharge la page.'));

// Gemini garde les images mais perd le texte du partage : le message est donc aussi copié, juste avant.
async function partager(envoi) {
  choix = envoi;
  const nom = envoi === 'une' ? 'une seule image' : '6 images', texte = message(envoi);
  let copie = true;
  try { await navigator.clipboard.writeText(texte); } catch { copie = false; }
  try {
    await navigator.share({ files: envoi === 'une' ? [planche] : fichiers, text: texte });
    essai = `${nom} : partage envoyé`;
    etat(copie ? 'Si le message n\'est pas dans l\'appli d\'IA, il est déjà copié : appuie longuement dans la zone de texte, puis « Coller ».'
      : 'Si le message n\'est pas dans l\'appli d\'IA, touche « Copier le message » ci-dessous et colle-le là-bas.');
  } catch (e) {
    essai = `${nom} : ${e.name}`;
    etat(e.name === 'AbortError' ? 'Partage annulé.' : `Le partage n'a pas marché (${e.name}). Essaie les boutons du dessous.`);
  }
}
$('tout').onclick = () => partager('six');
$('une').onclick = () => partager('une');
$('garder').onclick = async () => {
  for (const f of choix === 'une' ? [planche] : fichiers) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    await new Promise(r => setTimeout(r, 400));
  }
};
async function copier(texte, bouton) {
  const avant = bouton.textContent;
  try { await navigator.clipboard.writeText(texte); bouton.textContent = 'Copié'; } catch { bouton.textContent = 'La copie n\'a pas marché'; }
  setTimeout(() => { bouton.textContent = avant; }, 2000);
}
$('copier').onclick = e => copier(message(choix), e.currentTarget);

// --- Lecture et contrôle de la réponse ---
const nb = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100;
export function lire(texte) {
  const a = texte.indexOf('{'), b = texte.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Je ne trouve pas de réponse codée dans ce texte.');
  let o;
  try { o = JSON.parse(texte.slice(a, b + 1).replace(/[“”]/g, '"')); } catch { throw new Error('La réponse est coupée ou abîmée. Copie-la en entier.'); }
  const liste = (k, ok) => {
    if (!Array.isArray(o[k])) throw new Error(`Il manque la partie « ${k} ».`);
    const bons = o[k].filter(x => x && ok(x));
    return { bons, rejets: o[k].length - bons.length };
  };
  const pt = x => nb(x.x) && nb(x.y);
  return {
    pieces: liste('pieces', p => typeof p.nom === 'string' && Array.isArray(p.coins) && p.coins.length >= 3 && p.coins.every(c => Array.isArray(c) && nb(c[0]) && nb(c[1]))),
    portes: liste('portes', x => pt(x) && nb(x.largeur)), fenetres: liste('fenetres', x => pt(x) && nb(x.largeur)),
    meubles: liste('meubles', x => pt(x) && Object.hasOwn(TYPES, x.type)),
  };
}
const bornes = c => { const x = c.map(p => p[0]), y = c.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const simple = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Associe chaque élément attendu au plus proche encore libre, à moins de max mètres.
function associer(attendus, recus, max, meme = () => true) {
  const paires = attendus.flatMap((a, i) => recus.map((r, j) => ({ i, j, d: Math.hypot(a.x - r.x, a.y - r.y), ok: meme(a, r) }))).filter(p => p.ok && p.d <= max).sort((p, q) => p.d - q.d);
  const I = new Set(), J = new Set();
  for (const p of paires) if (!I.has(p.i) && !J.has(p.j)) { I.add(p.i); J.add(p.j); }
  return { trouves: I.size, total: attendus.length, enTrop: recus.length - J.size };
}
export function comparer(r) {
  let ecart = 0; const absentes = [];
  for (const v of VRAI.pieces) {
    const p = r.pieces.bons.find(x => simple(x.nom) === simple(v.nom));
    if (!p) { absentes.push(v.nom); continue; }
    const a = bornes(v.coins), b = bornes(p.coins);
    ecart = Math.max(ecart, ...a.map((k, i) => Math.abs(k - b[i])));
  }
  const xy = l => l.map(([x, y]) => ({ x, y }));
  const m = VRAI.meubles.map(([type, x, y]) => ({ type, x, y })), meme = (a, b) => a.type === b.type;
  return {
    absentes, ecart, portes: associer(xy(VRAI.portes), r.portes.bons, 0.3), fenetres: associer(xy(VRAI.fenetres), r.fenetres.bons, 0.3),
    entree: r.portes.bons.some(p => p.entree === true && Math.hypot(p.x - 5.4, p.y - 7.6) < 0.4),
    reconnus: associer(m, r.meubles.bons, 99, meme), places: associer(m, r.meubles.bons, 0.5, meme),
    rejets: Object.values(r).reduce((n, l) => n + l.rejets, 0),
  };
}
const cm = m => `${Math.round(m * 100)} cm`;
function dessin(r) {
  const s = 40, X = v => (20 + v * s).toFixed(1);
  const poly = (c, a) => `<polygon points="${c.map(p => `${X(p[0])},${X(p[1])}`).join(' ')}" ${a}/>`;
  return `<svg viewBox="0 0 400 344" role="img" aria-label="Vrai plan en gris, réponse de l'IA en bleu">${VRAI.pieces.map(p => poly(p.coins, 'fill="none" stroke="#c9c1b4" stroke-width="9"')).join('')}`
    + r.pieces.bons.map(p => poly(p.coins, 'fill="#2f4fc6" fill-opacity=".07" stroke="#2f4fc6" stroke-width="2.5"')).join('')
    + VRAI.meubles.map(([, x, y]) => `<circle cx="${X(x)}" cy="${X(y)}" r="7" fill="#c9c1b4"/>`).join('')
    + r.meubles.bons.map(m => `<circle cx="${X(m.x)}" cy="${X(m.y)}" r="4" fill="${m.certitude === 'vu' ? '#2f4fc6' : '#e07b00'}"/>`).join('')
    + r.portes.bons.map(m => `<circle cx="${X(m.x)}" cy="${X(m.y)}" r="5" fill="#fff" stroke="#2f4fc6" stroke-width="2.5"/>`).join('') + '</svg>';
}
$('lire').onclick = () => {
  const bilan = $('bilan');
  let r;
  const reponse = $('rep').value;
  try { r = lire(reponse); } catch (e) { bilan.innerHTML = '<p class="msg"></p>'; bilan.firstChild.textContent = e.message; return; }
  const c = comparer(r);
  const lignes = [
    [!c.absentes.length, c.absentes.length ? `Pièces manquantes : ${c.absentes.join(', ')}` : `${VRAI.pieces.length} pièces sur ${VRAI.pieces.length}`],
    [c.ecart <= 0.15, `Plus grand écart sur un mur : ${cm(c.ecart)}`],
    [c.portes.trouves === c.portes.total && !c.portes.enTrop, `Portes bien placées : ${c.portes.trouves} sur ${c.portes.total}${c.portes.enTrop ? `, ${c.portes.enTrop} en trop ou mal placées` : ''}`],
    [c.entree, c.entree ? 'Porte d\'entrée au bon endroit' : 'Porte d\'entrée absente ou mal placée'],
    [c.fenetres.trouves === c.fenetres.total && !c.fenetres.enTrop, `Fenêtres bien placées : ${c.fenetres.trouves} sur ${c.fenetres.total}${c.fenetres.enTrop ? `, ${c.fenetres.enTrop} en trop ou mal placées` : ''}`],
    [c.reconnus.trouves === c.reconnus.total && !c.reconnus.enTrop, `Meubles reconnus : ${c.reconnus.trouves} sur ${c.reconnus.total}${c.reconnus.enTrop ? `, ${c.reconnus.enTrop} en trop` : ''}`],
    [c.places.trouves >= c.places.total * 0.8, `Meubles placés à moins de 50 cm : ${c.places.trouves} sur ${c.places.total}`],
    ...(c.rejets ? [[false, `Éléments illisibles : ${c.rejets}`]] : []),
  ];
  bilan.innerHTML = `<ul>${lignes.map(([ok, t]) => `<li class="${ok ? '' : 'no'}">${t}</li>`).join('')}</ul>${dessin(r)}
    <p><small>Gris : le vrai plan et ses meubles. Bleu : la réponse de l'IA. Orange : ce qu'elle a supposé.</small></p><button id="resume">Copier le résultat</button>`;
  $('resume').onclick = e => copier(`Essai Kutcho\nPartage : ${essai}\n${lignes.map(([ok, t]) => `${ok ? 'OK' : 'À VOIR'} : ${t}`).join('\n')}\n${navigator.userAgent}\n\nRéponse de l'IA :\n${JSON.stringify(JSON.parse(reponse.slice(reponse.indexOf('{'), reponse.lastIndexOf('}') + 1).replace(/[“”]/g, '"')))}`, e.currentTarget);
};
