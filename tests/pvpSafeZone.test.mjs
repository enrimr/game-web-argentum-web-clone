// Web online: en las ciudades no se ataca a jugadores salvo evento «todos contra todos»
// Ejecutar: node tests/pvpSafeZone.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { canAttackPlayersHere, pvpEventCoversMap } = await import('../js/systems/Combat.js');

gameState.pvpEvent = null;
// Ciudad: zona segura
assert.equal(canAttackPlayersHere('newbie_city'), false);
// Fuera de la ciudad: se puede
assert.equal(canAttackPlayersHere('training_fields'), true);

// Evento en todas las ciudades
gameState.pvpEvent = { active: true, maps: null, endsAt: Date.now() + 60000 };
assert.equal(canAttackPlayersHere('newbie_city'), true);
// Evento en otra ciudad: aquí sigue siendo segura
gameState.pvpEvent = { active: true, maps: ['desert_city'], endsAt: Date.now() + 60000 };
assert.equal(canAttackPlayersHere('newbie_city'), false);
// Evento caducado
assert.equal(pvpEventCoversMap('newbie_city', { active: true, maps: null, endsAt: Date.now() - 1 }), false);

console.log('✅ pvpSafeZone OK');
