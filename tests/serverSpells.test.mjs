// Online: la lista de hechizos es la del servidor, sin hechizos de demostración del cliente
// Ejecutar: node tests/serverSpells.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { initMagicSystem, playerSpells, addSpellToPlayer, setPlayerSpellsFromServer } = await import('../js/systems/MagicSystem.js');
const keys = () => playerSpells.map(s => s.key);

// Online: initMagicSystem no añade hechizos de demostración
gameState.isOnline = true;
playerSpells.length = 0;
initMagicSystem();
assert.deepStrictEqual(keys(), [], 'online no añade hechizos de demostración');

// La lista del servidor sustituye a la del cliente, en orden de slot
addSpellToPlayer('FIREBALL'); // p. ej. de otro personaje o añadido sin libro
const S = ['MAGIC_ARROW', 'HEAL_WOUNDS', 'ANTIDOTE'];
setPlayerSpellsFromServer([{ spellId: 'ANTIDOTE', slot: 3 }, { spellId: 'PARALYZE', slot: 4 }, { spellId: 'HEAL_WOUNDS', slot: 2 }, { spellId: 'MAGIC_ARROW', slot: 1 }]);
assert.deepStrictEqual(keys(), [...S, 'PARALYZE'], 'solo los del servidor, en orden de slot');

// Se conserva el enfriamiento de los que siguen
playerSpells[3].lastCast = 1234;
setPlayerSpellsFromServer([...S.map((spellId, i) => ({ spellId, slot: i + 1 })), { spellId: 'PARALYZE', slot: 4 }, { spellId: 'POISON', slot: 5 }]);
assert.deepStrictEqual(keys(), [...S, 'PARALYZE', 'POISON']);
assert.strictEqual(playerSpells[3].lastCast, 1234, 'conserva el enfriamiento');
assert.strictEqual(playerSpells[4].lastCast, 0);

// Lista antigua sin iniciales: se ponen delante (como withStarterSpells del servidor); ids desconocidos se ignoran
setPlayerSpellsFromServer([{ spellId: 'NOPE', slot: 1 }, { spellId: 'FIREBALL', slot: 2 }]);
assert.deepStrictEqual(keys(), [...S, 'FIREBALL']);
playerSpells.length = 0;

// Modo local: sigue habiendo hechizos iniciales
gameState.isOnline = false;
initMagicSystem();
assert.deepStrictEqual(keys(), ['MAGIC_ARROW', 'HEAL_WOUNDS', 'ANTIDOTE'], 'local conserva los iniciales');

console.log('✅ serverSpells: OK');
process.exit(0);
