// Démarrage : l'app ne s'ouvre qu'avec un compte et un projet, sinon on passe par l'accueil.
import * as projects from './projects.js';

if (projects.current()) {
  document.body.classList.remove('starting');
  import('./main.js');
} else import('./welcome.js');
