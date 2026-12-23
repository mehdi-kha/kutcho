// Démarrage : l'app ne s'ouvre qu'avec un compte et un projet, sinon on passe par l'accueil.
import * as update from './update.js';
import * as projects from './projects.js';

update.start(); // en premier : même une version qui ne démarre pas pourra se remplacer
if (projects.current()) {
  document.body.classList.remove('starting');
  import('./main.js');
} else import('./welcome.js');
