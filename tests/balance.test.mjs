// Equilibrio (web): el arma suma daño y escudo/armadura/casco reducen un % del daño recibido
// Ejecutar: node tests/balance.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { getEquippedWeaponDamage, getEquippedArmorDefense } = await import('../js/systems/Inventory.js');
const { calculatePlayerDamage, calculateEnemyDamage } = await import('../js/systems/Combat.js');
const { NPC_DEFINITIONS } = await import('../js/entities/NPCTypes.js');

gameState.player.level = 5;
gameState.player.equipped = { weapon: null, shield: null, body: null, head: null };
assert.strictEqual(getEquippedWeaponDamage(), 0);
assert.strictEqual(getEquippedArmorDefense(), 0);

// Antes un arma sustituía al daño base: con la Espada de hierro se pegaba menos que sin arma
const rnd = Math.random;
Math.random = () => 0;
const bare = calculatePlayerDamage();
gameState.player.equipped.weapon = 'SWORD';
const sword = calculatePlayerDamage();
gameState.player.equipped.weapon = 'SWORD_IRON';
const iron = calculatePlayerDamage();
assert(sword > bare && iron > sword, `${bare} < ${sword} < ${iron}`);

// Armadura: porcentaje (no resta fija que dejaba a 0 el daño de los monstruos débiles)
gameState.player.equipped = { weapon: null, shield: 'SHIELD', body: 'ARMOR_LEATHER', head: 'HELMET_LEATHER' };
assert.strictEqual(getEquippedArmorDefense(), 5 + 8 + 4);
assert.strictEqual(calculateEnemyDamage({ damage: { min: 10, max: 10 } }), 8);
assert.strictEqual(calculateEnemyDamage({ damage: { min: 1, max: 1 } }), 1);
gameState.player.equipped = { shield: 'SHIELD_IRON', body: 'ARMOR_PLATE_GOLD', head: 'HELMET_GOLD' };
assert.strictEqual(getEquippedArmorDefense(), 40); // 10 + 20 + 10 (máximo 45)
Math.random = rnd;

// Precios iguales a los del simulador del servidor (SHOP_REFERENCE)
const smith = Object.fromEntries(NPC_DEFINITIONS.blacksmith_ullathorpe.inventory.map(e => [e.itemType, e.price]));
assert.deepStrictEqual([smith.SWORD, smith.SWORD_IRON, smith.SHIELD, smith.ARMOR_LEATHER, smith.HELMET_LEATHER], [250, 900, 200, 400, 150]);
const red = NPC_DEFINITIONS.merchant_general.inventory.find(e => e.itemType === 'POTION_RED');
assert.strictEqual(red.price, 20);

// Curar Heridas escala con el nivel (igual que HEAL_WOUNDS.healPerLevel del servidor)
const { SPELLS } = await import('../js/systems/SpellTypes.js');
assert.strictEqual(SPELLS.HEAL_WOUNDS.healing.perLevel, 3);

console.log('✅ balance.test.mjs OK');
