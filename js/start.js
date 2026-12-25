// Démarrage : l'app ne s'ouvre qu'avec un compte et un projet, sinon on passe par l'accueil.
import * as update from './update.js';
import * as projects from './projects.js';
import * as install from './install.js';
import { catchLink } from './from-claude.js';

update.start(); // en premier : même une version qui ne démarre pas pourra se remplacer
install.start(); // avant le reste : le navigateur ne propose l'installation qu'une fois
catchLink(); // une maison préparée avec Claude : ouverte plus tard, une fois l'app ou l'accueil prêt
if (projects.current()) {
  document.body.classList.remove('starting');
  import('./main.js');
} else import('./welcome.js');
