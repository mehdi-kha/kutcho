// Veines du bois des meubles : `node tests/woods.test.mjs`
// Un meuble enregistré avant les veines doit rester exactement pareil, et une matière changée ne garde pas de veines.
import assert from 'node:assert';
import { registerHooks } from 'node:module';

const vendor = new URL('../vendor/three/', import.meta.url);
registerHooks({ resolve: (spec, ctx, next) => spec === 'three' ? { url: new URL('three.module.js', vendor).href, shortCircuit: true } : next(spec, ctx) });
const { WOODS, lookOf, setLook, sameLook, describeLook } = await import('../js/materials.js');
const { GRAINS } = await import('../js/woods.js');

// clés enregistrées dans les versions : on peut en ajouter, jamais en enlever
for (const k of ['chene', 'noyer', 'pin', 'brut', 'contreplaque']) assert(GRAINS[WOODS[k]?.tex], k);

const old = { mat: 'bois', color: '#d8b98f', gloss: 0.3 };
const oak = { ...old, wood: 'chene', size: 1.5, angle: 90 };
assert.deepEqual(lookOf(old), old, 'aucun réglage ajouté à un ancien meuble');
assert.deepEqual(lookOf({ ...oak, label: 'Bois', base: true }), oak);
assert(!sameLook(old, oak) && sameLook(oak, { ...oak }));
assert.deepEqual(setLook({ ...oak, label: 'Bois' }, old), { ...old, label: 'Bois' }, 'retour aux veines d\'origine');
assert.deepEqual(setLook({ ...oak }, { ...oak, mat: 'laque' }), { ...old, mat: 'laque' });
assert.equal(describeLook(old), 'bois chêne clair satiné');
assert.equal(describeLook(oak), 'bois chêne clair satiné, veines de chêne verticales');
console.log('veines du bois : OK');
