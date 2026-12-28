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
const { initMagicSystem, playerSpells, addSpellToPlayer, setPlayerSpellsFromServer, canLearnSpell } = await import('../js/systems/MagicSystem.js');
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

// No se añade ningún hechizo gratis; ids desconocidos se ignoran
setPlayerSpellsFromServer([{ spellId: 'NOPE', slot: 1 }, { spellId: 'FIREBALL', slot: 2 }]);
assert.deepStrictEqual(keys(), ['FIREBALL']);
// Personaje nuevo: el servidor manda la lista vacía y el libro de hechizos queda vacío
setPlayerSpellsFromServer([]);
assert.deepStrictEqual(keys(), [], 'personaje nuevo sin hechizos');
playerSpells.length = 0;

// Modo local: tampoco hay hechizos iniciales
gameState.isOnline = false;
initMagicSystem();
assert.deepStrictEqual(keys(), [], 'local tampoco regala hechizos');

// Comprar y usar un libro: se aprende el hechizo y el libro se gasta
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const { NPC_DEFINITIONS } = await import('../js/entities/NPCTypes.js');
const { SPELLS } = await import('../js/systems/SpellTypes.js');
const sold = new Set(Object.values(NPC_DEFINITIONS).flatMap(n => (n.inventory || []).map(i => i.itemType)));
const books = Object.entries(ITEM_TYPES).filter(([, d]) => d.type === 'spell' && d.spellKey).map(([id, d]) => [id, d.spellKey]);
for (const key of ['MAGIC_ARROW', 'HEAL_WOUNDS', 'ANTIDOTE', 'HEAL_ANIMAL', 'EMPOWER_ANIMAL']) {
    const book = books.find(([, k]) => k === key);
    assert.ok(book && sold.has(book[0]) && SPELLS[key], `${key}: se puede comprar su libro`);
}
assert.ok(canLearnSpell('HEAL_ANIMAL', 'shepherd') && !canLearnSpell('HEAL_ANIMAL', 'warrior') && canLearnSpell('FIREBALL', 'warrior'));

console.log('✅ serverSpells: OK');
process.exit(0);
