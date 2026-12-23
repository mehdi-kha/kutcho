// Connexion avec un compte Google et accès à la base en ligne (Firebase).
// La bibliothèque n'est chargée que si on s'en sert, pour ne pas ralentir l'ouverture de l'app.
import { FIREBASE_CONFIG } from './firebase-config.js';

const config = () => window.__firebaseTest?.config || FIREBASE_CONFIG;
export const cloudAvailable = () => !!config();

let loading = null;
function load() {
  return loading ||= (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([
      import('../vendor/firebase/firebase-app.js'),
      import('../vendor/firebase/firebase-auth.js'),
      import('../vendor/firebase/firebase-firestore.js'),
    ]);
    const app = initializeApp(config());
    const auth = A.getAuth(app), db = F.getFirestore(app);
    auth.languageCode = 'fr';
    const test = window.__firebaseTest;
    if (test) {
      A.connectAuthEmulator(auth, test.auth, { disableWarnings: true });
      F.connectFirestoreEmulator(db, ...test.firestore);
    }
    await auth.authStateReady();
    return { A, F, auth, db };
  })().catch(e => { loading = null; throw e; });
}

// À appeler avant d'afficher le bouton : Safari bloque la fenêtre Google si elle s'ouvre après un chargement.
export const prepareCloud = () => load().then(() => {});

export async function watchUser(cb) {
  const { A, auth } = await load();
  return A.onAuthStateChanged(auth, u => cb(u && { name: u.displayName || u.email, email: (u.email || '').toLowerCase() }));
}
export async function signIn() {
  const { A, auth } = await load();
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await A.signInWithPopup(auth, provider);
}
export async function signOut() {
  const { A, auth } = await load();
  await A.signOut(auth);
}

// Suit une collection en direct. On ignore les réponses du cache : hors ligne, une base « vide »
// ne veut pas dire que les données ont disparu.
async function watch(makeQuery, onDocs, onError) {
  const { F, db } = await load();
  return F.onSnapshot(makeQuery(F, db), { includeMetadataChanges: true }, snap => {
    if (snap.metadata.fromCache) return;
    onDocs(new Map(snap.docs.map(d => [d.id, d.data()])));
  }, onError);
}
// Écrit un document seulement si personne ne l'a modifié depuis `rev`.
// Renvoie { ok, current } ; si ok est faux, current est ce qu'il y a maintenant en ligne.
async function write(path, rev, fields) {
  const { F, db } = await load();
  const ref = F.doc(db, path);
  return F.runTransaction(db, async tx => {
    // on ne peut pas lire un projet qui n'existe pas encore : la règle a besoin de ses membres
    const snap = rev || !/^projets\/[^/]+$/.test(path) ? await tx.get(ref) : null;
    if ((snap?.exists() ? snap.data().rev : 0) !== rev) return { ok: false, current: snap.data() };
    const doc = { ...fields, rev: rev + 1, at: F.serverTimestamp() };
    tx.set(ref, doc);
    return { ok: true, current: doc };
  });
}
export const listenProjects = (email, onDocs, onError) =>
  watch((F, db) => F.query(F.collection(db, 'projets'), F.where('membres', 'array-contains', email)), onDocs, onError);
export const pushProject = (id, rev, fields) => write(`projets/${id}`, rev, fields);
// Les versions et créations d'un projet (pour sync.js)
export const projectSpace = id => ({
  listen: (type, onDocs, onError) => watch((F, db) => F.collection(db, `projets/${id}/${type}`), onDocs, onError),
  push: (type, docId, rev, fields) => write(`projets/${id}/${type}/${docId}`, rev, fields),
});
