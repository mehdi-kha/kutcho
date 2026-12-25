# Kutcho 🏠

Petite web app 3D (Three.js) pour imaginer l'aménagement de l'appartement, pensée pour le téléphone.
Aucune installation, aucune IA dans l'app : tout tourne dans le navigateur. Il faut se connecter avec un compte Google : chacun a ses projets et les retrouve sur tous ses appareils.

## Ce qu'on peut faire

- **Voir l'appart en 3D** (vue d'ensemble « maison de poupée », plan vu de dessus, ou « Visite » à hauteur d'yeux).
- **Bouger la vue comme une carte** (Google Earth, Apple Plans) : un doigt déplace, deux doigts zooment, tournent et inclinent. En visite, on regarde en glissant et on avance avec le bouton « Avancer » ou en touchant le sol.
- **Toucher ce qu'on veut changer** : un meuble, un mur, un sol ou une porte. Rien ne bouge par erreur : un meuble ne se déplace que si on a choisi « Déplacer », et chaque action s'annule.
- **Ajouter des meubles** depuis un catalogue d'environ 310 modèles génériques, du petit au grand gabarit, rangés par catégories en images, avec une recherche par nom (« frigo » trouve le réfrigérateur).
- **Déplacer, tourner, changer la taille et les couleurs** : quatre boutons quand un meuble est choisi. Avec « Déplacer », deux doigts le font tourner. La vue se décale pour que le panneau ne cache pas le meuble.
- **Installer l'appli** : un bouton à l'ouverture du lien (et dans les réglages). Android et ordinateur : la fenêtre d'installation du navigateur. iPhone, ou navigateur sans cette fenêtre : les gestes à faire, un par un (`js/install.js`). Rien ne s'affiche une fois l'app ouverte depuis son icône.
- **Partager l'appli** : dans les réglages, envoie le lien de Kutcho (pas ses projets).
- **Pensée pour l'iPhone** : respecte l'encoche, pas de zoom intempestif, plan présenté « debout » en portrait, résolution 3D qui s'adapte si le téléphone rame.
- **Personnaliser** chaque meuble : matière (tissu, velours, cuir, bois, laqué, métal, verre, marbre, rotin…), couleur et curseur « mat ↔ brillant », dimensions au centimètre.
- **Choisir le bois** d'un meuble (« Couleurs », matière « Bois ») : chêne, noyer, pin, bois brut ou contreplaqué, veines plus ou moins larges, horizontales ou verticales.
- **Couleur de base et couleurs différentes** : la couleur de base colore le meuble ; chaque partie (pieds, poignées, plateau…) peut la suivre ou avoir une couleur différente.
- **Enlever les poignées** des meubles qui en ont.
- **Repeindre** les murs (chaque face séparément) et changer les sols : une soixantaine de motifs en images (parquets, carrelages, carreaux de ciment, papiers peints…).
- **Personnaliser un motif** : couleur des joints ou du dessin, taille des lames ou des carreaux en cm, teintes plus ou moins nuancées, pose en diagonale.
- **Créer ses propres meubles** dans l'atelier (« Ajouter » → « Mes créations ») en assemblant des blocs, cylindres et boules.
- **Créer un projet avec son propre plan** (bouton de profil → « Nouveau projet ») : photo du plan en fond, pièces à poser et à étirer, puis portes et fenêtres en touchant les murs. Les murs se déduisent des pièces.
- **Maisons à étages** : dans l'éditeur de plan, le bouton « Étages » ajoute des étages ou un sous-sol. En 3D, on passe d'un étage à l'autre à droite de l'écran, ou en touchant un escalier. Les escaliers (droit, quart tournant, colimaçon) percent tout seuls le plafond.
- **Plusieurs versions** de l'aménagement (« Salon v2 »…), qu'on peut copier, renommer, exporter dans un fichier et importer sur un autre téléphone.
- **Retrouver mes meubles** (« Ajouter », « Mes meubles actuels ») : une photo de chaque mur, envoyée par la personne à sa propre appli d'IA (Claude, Gemini, ChatGPT…). L'IA dit où elle voit les meubles sur les photos, on colle sa réponse, et Kutcho calcule leur place. Rien n'est envoyé par Kutcho, et les meubles déjà posés restent dans leur version.
- **Dessiner sans plan** : l'éditeur de plan guide pièce par pièce, avec un mètre, étages compris.
- **Avec Claude** : chacun relie Kutcho à son propre compte Claude, qui dessine le logement à partir d'un plan ou de mesures, place les meubles d'après deux photos par pièce (depuis la porte, depuis le coin le plus loin), envoyées d'un coup, et se corrige. Le résultat s'ouvre dans un nouveau projet. Invisible tant que `SERVER` est vide dans `js/from-claude.js`.
- **Photo réaliste** : génère une image propre de la vue + un prompt tout prêt à coller dans l'app **Gemini** (gratuite) pour obtenir un rendu photoréaliste.

Les versions sont enregistrées automatiquement dans le navigateur du téléphone (localStorage), et en ligne dans le compte Google.

## Projets et enregistrement en ligne (Firebase)

- Un **projet** = un plan d'appartement et ses versions. Toute personne avec un compte Google peut créer les siens et les partager avec d'autres adresses Google (bouton de profil).
- Le téléphone reste la référence : une fois connecté, l'app marche hors ligne et envoie les changements au retour du réseau.
- Si une même version est modifiée à deux endroits en même temps, les deux sont gardées (« … – ma copie »).
- Une version ou un projet supprimé est seulement marqué `deleted` dans la base : son contenu reste récupérable dans la console Firebase (`projets/…`).
- La configuration est dans `js/firebase-config.js` (valeurs publiques).
- Les règles d'accès sont dans `firebase/firestore.rules`, à publier avec `npx firebase-tools deploy --only firestore:rules` (ou à copier dans Firestore → Règles).

Test de la synchronisation : `node --experimental-default-type=module tests/sync.test.mjs`

## Tester en local

Il faut juste un petit serveur web (les modules JavaScript ne marchent pas en ouvrant le fichier directement) :

```bash
git clone https://github.com/mehdi-kha/kutcho.git
cd kutcho
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour essayer sur un téléphone sur le même Wi-Fi : ouvrir `http://<IP-de-l-ordinateur>:8000`.
(En `http://` hors `localhost`, le partage direct vers Gemini et la copie automatique peuvent être bloqués par le navigateur : l'image est alors téléchargée. Tout marche une fois l'app en `https://` sur GitHub Pages.)

## Mise en ligne

Chaque push sur `main` déploie automatiquement le site sur GitHub Pages (workflow `.github/workflows/pages.yml`).

L'app ouverte ou installée compare ensuite `version.json` à sa propre version et se recharge toute seule (`js/update.js`) : tout de suite si on vient de l'ouvrir, sinon après 5 minutes sans toucher l'écran, et jamais pendant un travail non enregistré. La version et un bouton « Mettre à jour » sont dans le panneau du profil, sous « Réglages ».

## Où modifier quoi

| Fichier | Contenu |
|---|---|
| `js/start.js` | Le démarrage : ouvre l'app si on est connecté, sinon l'accueil. |
| `js/welcome.js` | L'accueil : connexion obligatoire et premier projet. |
| `js/plan-editor.js` | L'éditeur de plan (écran et gestes). |
| `js/plan-draw.js` | La géométrie des plans dessinés : pièces → murs, à angle droit ou en biais (un mur en biais est un coin de pièce déplacé). Les étages y sont aussi (`draw.levels`). Tests : `node tests/plan-draw.test.mjs` et `node tests/levels.test.mjs`. |
| `tools/homedesigner.mjs` | Convertit l’appartement du projet homedesigner au format de Kutcho : `node tools/homedesigner.mjs > appartement.json`. |
| `js/catalog.js` | Le catalogue de meubles (formes générées par code). |
| `js/ikea.js` | Les meubles inspirés d'IKEA (aucun nom de marque affiché) et leurs mesures. Test : `node tests/ikea.test.mjs`. |
| `js/marques.js` | Les meubles inspirés de marques françaises : aucun nom de marque affiché, mesures du modèle, dessin générique du catalogue. Les règles à suivre et la mention « aucun partenariat » y sont. Test : `node tests/marques.test.mjs`. |
| `js/search-names.js` | Les noms de magasins et de modèles que la recherche comprend sans les afficher. |
| `js/materials.js` | Matières, textures procédurales et nuancier. |
| `js/patterns.js` | Le dessin des motifs de sols et de murs. Pour en ajouter un : une fonction ici, une ligne dans `materials.js`. |
| `js/woods.js` | Le dessin des veines de bois des meubles. Pour en ajouter : une fonction ici, une ligne dans `WOODS` (`materials.js`). Test : `node tests/woods.test.mjs`. |
| `js/apartment.js` | Construction 3D des murs, sols, portes et fenêtres, et format d'un plan. |
| `js/walls.js` | Changer un mur, une porte ou une fenêtre en les touchant dans la 3D. |
| `js/plan-edit.js` | Les changements de plan eux-mêmes, murs en biais compris. Tests : `node tests/plan-edit.test.mjs`. |
| `js/distances.js` | Place autour d'un meuble, meubles qui se touchent. Tests : `node tests/distances.test.mjs`. |
| `js/scan.js`, `js/scan-geo.js` | « Relever mes pièces » : l'appareil photo mesure les pièces (WebXR, Chrome sur Android). L'écran, et sans écran la visée, l'aimant (angle droit, alignement, premier coin) et l'assemblage des pièces (`tests/scan.test.mjs`). `essais/releve/` reste une page d'essai à part. |
| `js/from-claude.js`, `js/home-exchange.js` | « Avec Claude » : l'écran qui guide, l'envoi d'un plan déjà dessiné, l'ouverture d'une maison reçue par un lien `#maison=…`. Kutcho prépare l'identifiant de la maison avant la conversation et la propose tout seul quand Claude l'a finie (sur iPhone, un lien ne s'ouvre jamais dans l'app installée). Et la vérification de ce qui passe entre Kutcho et le connecteur, la même des deux côtés. |
| `js/two-photos.js` | Les deux photos à prendre dans chaque pièce, en dessins : dans l'app et dans la conversation avec Claude. |
| `connecteur/` | Le connecteur Claude (serveur MCP) : `mcp.js` les outils, `home.js` ce que dit Claude → un plan, `picture.js` les images de contrôle, `view.js` la carte dans la conversation, `index.js` le serveur Cloudflare. Une fusion dans `main` ne le remet PAS en ligne tant que le dépôt n'est pas relié à Cloudflare (Worker `kutcho`, dossier `connecteur`, `npx wrangler deploy`). Il utilise des fichiers de `js/`. `src/sizes.js` est généré : `node tools/connector-sizes.mjs` après un changement du catalogue. Tests : `node --test tests/connecteur.test.mjs` ; en local : `cd connecteur && npm install && npm run dev`. |
| `js/guide.js`, `js/guide-ai.js` | « Retrouver mes meubles » : l'écran (photos, envoi, vérification), et sans écran le message pour l'IA, la lecture de sa réponse et le calcul des places (`tests/guide-ai.test.mjs`). |
| `js/compare.js`, `js/suggestions.js` | L'écran « Comparer », et les idées de meubles selon la pièce. |
| `js/photo.js` | L'image pour l'IA : format, place de chaque meuble, tapis. Test : `node tests/photo.test.mjs`. |
| `js/main.js` | L'application (interactions, panneaux, versions, capture IA). |
| `js/icons.js`, `css/style.css` | L'apparence « Maquette » : page blanche, grands mots, bleu pour l'action principale seulement, pictogrammes au trait (pas d'émojis, pas d'ombres). Lettres : Instrument Sans, dans `vendor/fonts/`. |
| `js/navigation.js` | Les gestes pour bouger la vue (3D, plan, visite). |
| `js/walk.js` | Marcher dans l'appart : où l'on peut se tenir et quel chemin prendre (murs, portes, meubles). |
| `js/workshop.js` | L'atelier de création de meubles. |
| `js/projects.js` | Les projets : plan ouvert, liste, partage. |
| `js/update.js`, `js/version.js` | Mise à jour automatique de l'app et version affichée dans les réglages. |
| `js/sync.js` | Synchronisation des versions entre le téléphone et la base en ligne. |
| `js/cloud.js` | Connexion Google et accès à Firebase. |
| `essais/partage/` | Page d'essai séparée de l'app : partager des images et un message vers une appli d'IA, puis contrôler sa réponse. |

Three.js (r187) et Firebase (13.5.1, imports rendus locaux) sont inclus dans `vendor/`.
