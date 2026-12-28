// Mismos valores que el servidor (calima-online-server: SpellRules.js y AttackRange.js):
// maná y enfriamiento de cada hechizo, hechizos iniciales y alcance de cada arco.
// Y la lista de hechizos que corrige el servidor (spells_sync).
// Ejecutar: node tests/spellAmmoParity.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { SPELLS } = await import('../js/systems/SpellTypes.js');
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const { playerSpells, initMagicSystem, setPlayerSpellsFromServer, addSpellToPlayer } = await import('../js/systems/MagicSystem.js');

const SERVER_SPELLS = {
    MAGIC_ARROW: { mana: 10, cooldown: 2000 }, FIREBALL: { mana: 20, cooldown: 3000 },
    LIGHTNING: { mana: 35, cooldown: 4000 }, HEAL_WOUNDS: { mana: 15, cooldown: 3000 },
    PARALYZE: { mana: 25, cooldown: 10000 }, POISON: { mana: 22, cooldown: 8000 },
    STRENGTHEN: { mana: 18, cooldown: 15000 }, ANTIDOTE: { mana: 12, cooldown: 5000 },
    HEAL_ANIMAL: { mana: 12, cooldown: 2500 }, EMPOWER_ANIMAL: { mana: 40, cooldown: 20000 }
};
for (const [key, s] of Object.entries(SPELLS)) {
    assert.ok(SERVER_SPELLS[key], `el servidor no conoce ${key}`);
    assert.strictEqual(s.manaRequired, SERVER_SPELLS[key].mana, `maná de ${key}`);
    assert.strictEqual(s.cooldown, SERVER_SPELLS[key].cooldown, `enfriamiento de ${key}`);
}
const SERVER_BOW_RANGES = { BOW: 8, BOW_ELVEN: 10, BOW_LONG_ELVEN: 11 };
for (const [id, r] of Object.entries(SERVER_BOW_RANGES)) assert.strictEqual(ITEM_TYPES[id].range, r, `alcance de ${id}`);

// Iniciales = los del servidor (STARTER_SPELLS)
initMagicSystem();
assert.deepStrictEqual(playerSpells.map(s => s.key), ['MAGIC_ARROW', 'HEAL_WOUNDS', 'ANTIDOTE']);
// Aprendido sin libro (rechazado por el servidor): desaparece; los del servidor se mantienen
addSpellToPlayer('LIGHTNING');
setPlayerSpellsFromServer([{ spellId: 'FIREBALL', slot: 1 }]);
assert.deepStrictEqual(playerSpells.map(s => s.key).sort(), ['ANTIDOTE', 'FIREBALL', 'HEAL_WOUNDS', 'MAGIC_ARROW']);

console.log('✅ spellAmmoParity OK');
