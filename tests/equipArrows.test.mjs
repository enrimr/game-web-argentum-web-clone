// Las flechas se equipan/desequipan con un toque (móvil) o clic, y se equipan solas al empuñar un arco
// Ejecutar: node tests/equipArrows.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { toggleEquipItem, hasAmmunitionEquipped } = await import('../js/systems/Inventory.js');
const P = gameState.player;
gameState.isOnline = false;
P.isGhost = false;
P.inventory = [{ type: 'BOW', quantity: 1 }, { type: 'ARROW', quantity: 50 }];
P.equipped = { weapon: null, shield: null, ammunition: null, body: null, head: null };

// Tocar las flechas las equipa; tocarlas otra vez las quita
toggleEquipItem(1);
assert.strictEqual(P.equipped.ammunition, 'ARROW');
assert.ok(hasAmmunitionEquipped());
toggleEquipItem(1);
assert.strictEqual(P.equipped.ammunition, null);

// Empuñar el arco equipa las flechas que llevas
toggleEquipItem(0);
assert.strictEqual(P.equipped.weapon, 'BOW');
assert.strictEqual(P.equipped.ammunition, 'ARROW');

console.log('✅ equipArrows OK');
