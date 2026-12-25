// Ce qui vient d'ailleurs (projet partagé, fichier importé) a pu être écrit par n'importe qui : on le nettoie avant de s'en servir.
// L'app met beaucoup de ces textes dans des pages HTML (identifiants, couleurs, matières…). Les noms, eux, sont libres :
// ils gardent tous leurs caractères et doivent toujours passer par esc() à l'affichage.
const NAMES = new Set(['name', 'label', 'nom']), UNSAFE = /[<>"]/g;
const strip = s => s.replace(UNSAFE, '');

/** Un identifiant de document qui peut servir tel quel. */
export const isSafeId = id => typeof id === 'string' && strip(id) === id;
/** La même donnée, sans rien qui puisse devenir du code. Une donnée normale ressort identique. */
export function clean(v, key) {
  if (typeof v === 'string') return key === 'photo' ? (/^(data:|photo-)/.test(v) ? v : '') : NAMES.has(key) ? v : strip(v); // pas d'image à une adresse : la charger dirait qui regarde
  if (Array.isArray(v)) return v.map(x => clean(x));
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) if (k !== '__proto__') out[strip(k)] = clean(x, k);
  return out;
}
