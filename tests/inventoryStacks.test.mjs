// Inventario de 30 huecos: objetos iguales agrupados en un hueco; tirar solo las unidades elegidas
// Ejecutar: node tests/inventoryStacks.test.mjs
import assert from 'assert';
import fs from 'fs';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { CONFIG } = await import('../js/config.js');
const { gameState } = await import('../js/state.js');
const { addItemToInventory, dropItem } = await import('../js/systems/Inventory.js');
const P = gameState.player;
P.inventory = [];
P.equipped = { weapon: null, shield: null, ammunition: null, body: null, head: null };
gameState.objects = [];

assert.strictEqual(CONFIG.MAX_INVENTORY_SLOTS, 30, 'el inventario tiene 30 huecos');

// Dos espadas -> un hueco con 2 unidades
assert.ok(addItemToInventory('SWORD', 1));
assert.ok(addItemToInventory('SWORD', 1));
assert.deepStrictEqual(P.inventory.map(i => [i.type, i.quantity]), [['SWORD', 2]]);

// Tirar 1 de 2: queda 1 y sigue equipada
P.equipped.weapon = 'SWORD';
assert.ok(dropItem(0, 1));
assert.strictEqual(P.inventory[0].quantity, 1);
assert.strictEqual(P.equipped.weapon, 'SWORD');
assert.strictEqual(gameState.objects.at(-1).quantity, 1, 'cae al suelo la cantidad elegida');
// Tirar la última la desequipa
assert.ok(dropItem(0, 1));
assert.strictEqual(P.inventory.length, 0);
assert.strictEqual(P.equipped.weapon, null);

// Lleno: 30 tipos distintos ocupan los 30 huecos; uno nuevo no cabe, uno repetido sí (se apila)
const ids = Object.keys((await import('../js/systems/ItemTypes.js')).ITEM_TYPES).filter(k => k !== 'SWORD').slice(0, 30);
for (const id of ids) assert.ok(addItemToInventory(id, 1), id);
assert.strictEqual(P.inventory.length, 30);
assert.strictEqual(addItemToInventory('SWORD', 1), false, 'inventario lleno: no cabe un tipo nuevo');
assert.ok(addItemToInventory(ids[0], 1), 'pero sí más unidades de uno que ya tienes');
assert.strictEqual(P.inventory.length, 30);

// La ventana de tirar pregunta cuántas unidades cuando hay más de 1
const ui = fs.readFileSync(new URL('../js/ui/UI.js', import.meta.url), 'utf8');
assert.match(ui, /if \(item\.quantity > 1\) \{\s*showQuantityPrompt/);
assert.match(ui, /¿Cuántas unidades/);

console.log('✅ inventoryStacks OK');
