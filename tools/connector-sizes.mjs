// Écrit connecteur/src/sizes.js : le nom et la taille de chaque meuble, sans la 3D (le serveur du connecteur n'en a pas besoin).
// À relancer quand le catalogue change : node tools/connector-sizes.mjs (tests/connecteur.test.mjs vérifie qu'il est à jour).
import { registerHooks } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const vendor = new URL('../vendor/three/', import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three') return { url: new URL('three.module.js', vendor).href, shortCircuit: true };
    if (spec.startsWith('three/addons/')) return { url: new URL('addons/' + spec.split('/').pop(), vendor).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const { CATALOG, BRANDS } = await import('../js/catalog.js');
const LEFT_OUT = new Set([...BRANDS.keys(), 'formes', 'perso']);

export function sizesFile() {
  const rows = Object.entries(CATALOG).filter(([, c]) => !LEFT_OUT.has(c.cat)).map(([k, c]) => {
    const base = 'main' in c.parts ? 'main' : Object.keys(c.parts)[0];
    return `  ${k}: ${JSON.stringify([c.label, c.cat, ...c.dims, c.mount || 'floor', c.y ?? 0, base ?? ''])},`;
  });
  return `// Écrit par tools/connector-sizes.mjs, ne pas modifier à la main.
// type: [nom, catégorie, largeur, profondeur, hauteur (m), pose, hauteur au sol, partie qui porte la couleur]
export const SIZES = {\n${rows.join('\n')}\n};\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../connecteur/src/sizes.js', import.meta.url), sizesFile());
