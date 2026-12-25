// Meubles de marques françaises : `node tests/marques.test.mjs`
// Vérifie que chaque modèle est rangé une seule fois, et que son dessin tient dans les mesures annoncées.
import assert from 'node:assert';
import { registerHooks } from 'node:module';

const vendor = new URL('../vendor/three/', import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three') return { url: new URL('three.module.js', vendor).href, shortCircuit: true };
    if (spec.startsWith('three/addons/')) return { url: new URL('addons/' + spec.split('/').pop(), vendor).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const THREE = await import('three');
const { CATALOG, CATEGORIES, BRANDS, FIXED, buildFurniture, catalogSections } = await import('../js/catalog.js');
const { FRENCH_BRANDS, FRENCH_SECTIONS } = await import('../js/marques.js');

const cats = FRENCH_BRANDS.map(([cat]) => cat), keys = Object.keys(CATALOG).filter(t => cats.includes(CATALOG[t].cat));
for (const [cat, name, pic] of FRENCH_BRANDS) {
  const own = keys.filter(t => CATALOG[t].cat === cat), listed = FRENCH_SECTIONS[cat].flatMap(([, types]) => types.split(' '));
  assert.deepEqual([...listed].sort(), [...own].sort(), `${name} : modèle absent des rubriques, ou rangé deux fois`);
  assert(own.includes(pic) && own.every(t => CATALOG[t].brand === name) && BRANDS.has(cat) && CATEGORIES.some(([k]) => k === cat));
  assert(!catalogSections(cat).some(([title]) => title === 'Autres'));
}

// La recherche connaît les vrais noms, mais l'écran ne les montre jamais
const { hiddenNames, namedKeys } = await import('../js/search-names.js');
const branded = Object.keys(CATALOG).filter(t => BRANDS.has(CATALOG[t].cat));
assert.deepEqual(namedKeys().sort(), branded.sort());
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
for (const t of branded) {
  const shown = plain(`${CATALOG[t].label} ${BRANDS.get(CATALOG[t].cat)[0]}`).split(/[^a-z0-9]+/);
  for (const w of plain(hiddenNames(t, CATALOG[t].cat)).split(' ').slice(1)) assert(!shown.includes(w), `${t} : « ${w} » est affiché`);
}

const mat = new THREE.MeshBasicMaterial(), bad = [];
for (const t of keys) {
  const def = CATALOG[t], used = new Set();
  const g = buildFurniture(t, ...def.dims, part => { used.add(part); return mat; });
  for (const p of used) if (!def.parts[p] && !FIXED[p]) bad.push(`${t} : partie inconnue ${p}`);
  for (const p of Object.keys(def.parts)) if (!used.has(p)) bad.push(`${t} : partie ${p} jamais dessinée`);
  const b = new THREE.Box3().setFromObject(g, true), [w, d, h] = def.dims, EPS = 0.031; // une poignée peut dépasser de 3 cm
  const size = [b.min.x + w / 2, w / 2 - b.max.x, b.min.z + d / 2, d / 2 - b.max.z, b.min.y, h - b.max.y];
  if (size.some(v => !Number.isFinite(v) || v < -EPS)) bad.push(`${t} : dépasse ses mesures (${size.map(v => Math.round(v * 1000)).join(' ')} mm)`);
  if (size.some((v, i) => v > (i === 3 || i === 2 ? 0.05 : 0.04))) bad.push(`${t} : plus petit que ses mesures (${size.map(v => Math.round(v * 1000)).join(' ')} mm)`);
  buildFurniture(t, w * 0.5, d * 0.6, h * 0.6, () => mat); buildFurniture(t, w * 1.7, d * 1.5, h * 1.3, () => mat); // redimensionné
}
assert.equal(bad.length, 0, '\n' + bad.join('\n'));
console.log(`${keys.length} modèles de marques françaises vérifiés`);
