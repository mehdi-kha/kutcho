# Maison Safia & Junior 🏠

Petite web app 3D (Three.js) pour imaginer l'aménagement de l'appartement, pensée pour le téléphone.
Aucune installation, aucun compte, aucune IA ni clé d'API dans l'app : tout tourne dans le navigateur.

## Ce qu'on peut faire

- **Voir l'appart en 3D** (vue d'ensemble « maison de poupée », plan vu de dessus, ou à hauteur d'yeux).
- **Ajouter des meubles** depuis un catalogue d'environ 270 modèles génériques, du petit au grand gabarit, rangés par sous-rubriques avec leurs dimensions.
- **Tout déplacer au doigt** : appui long sur un meuble puis glisser sans lever le doigt (ou toucher pour sélectionner, puis glisser) ; deux doigts posés dessus pour le tourner. Le panneau du bas se ferme en le glissant vers le bas.
- **Pensée pour l'iPhone** : ajoutable à l'écran d'accueil (Safari → Partager → « Sur l'écran d'accueil »), respecte l'encoche, pas de zoom intempestif, plan présenté « debout » en portrait, résolution 3D qui s'adapte si le téléphone rame.
- **Personnaliser** chaque meuble : matière (tissu, velours, cuir, bois, laqué, métal, verre, marbre, rotin…), couleur et curseur « mat ↔ brillant », dimensions au centimètre.
- **Couleur de base et couleurs différentes** : la couleur de base colore le meuble ; chaque partie (pieds, poignées, plateau…) peut la suivre ou avoir une couleur différente.
- **Enlever les poignées** des meubles qui en ont.
- **Repeindre** les murs (chaque face séparément) et changer les sols (parquet, chevrons, carrelage, tomettes, béton ciré…).
- **Créer ses propres meubles** dans l'atelier (« Meubles » → « Mes créations ») en assemblant des blocs, cylindres et boules.
- **Plusieurs versions** de l'aménagement (« Salon v2 »…), qu'on peut copier, renommer, exporter dans un fichier et importer sur un autre téléphone.
- **Capture pour l'IA** : génère une image propre de la vue + un prompt tout prêt à coller dans l'app **Gemini** (gratuite) pour obtenir un rendu photoréaliste.

Les versions sont enregistrées automatiquement dans le navigateur du téléphone (localStorage).

## Tester en local

Il faut juste un petit serveur web (les modules JavaScript ne marchent pas en ouvrant le fichier directement) :

```bash
git clone https://github.com/mehdi-kha/sajun-home.git
cd sajun-home
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour essayer sur un téléphone sur le même Wi-Fi : ouvrir `http://<IP-de-l-ordinateur>:8000`.
(En `http://` hors `localhost`, le partage direct vers Gemini et la copie automatique peuvent être bloqués par le navigateur : l'image est alors téléchargée. Tout marche une fois l'app en `https://` sur GitHub Pages.)

## Mise en ligne

Chaque push sur `main` déploie automatiquement le site sur GitHub Pages (workflow `.github/workflows/pages.yml`).

## Où modifier quoi

| Fichier | Contenu |
|---|---|
| `js/plan.js` | Le plan de l'appart (pièces, murs, portes, fenêtres) et les meubles actuels. Tout est en mètres et commenté. |
| `js/catalog.js` | Le catalogue de meubles (formes générées par code). |
| `js/materials.js` | Matières, textures procédurales et nuancier. |
| `js/apartment.js` | Construction 3D des murs, sols, portes et fenêtres. |
| `js/main.js` | L'application (interactions, panneaux, versions, capture IA). |
| `js/workshop.js` | L'atelier de création de meubles. |

Three.js (r187) est inclus dans `vendor/` : le site ne dépend d'aucun CDN.
