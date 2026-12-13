// Objetos con rareza (Diablo): el id compuesto que manda el servidor se entiende en la web
// Ejecutar: node tests/itemRarity.test.mjs
import assert from 'assert';
import fs from 'fs';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { ITEM_TYPES, BASE_ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const { parseItemId, equipmentAffixes, AFFIXES } = await import('../js/systems/ItemRarity.js');
const { gameState } = await import('../js/state.js');
const { addItemToInventory, getEquippedWeaponDamage, getEquippedArmorDefense } = await import('../js/systems/Inventory.js');
const { inventoryFromServer, inventoryToServer } = await import('../js/systems/CharacterFormat.js');
const { getItemInfoLines } = await import('../js/ui/UI.js');

// Definición derivada: nombre con sufijo, stats del objeto base, rareza y propiedades
const id = 'SWORD_IRON~R~str4.def2';
const d = ITEM_TYPES[id];
assert.strictEqual(d.name, 'Espada de Hierro del Oso');
assert.strictEqual(d.damage, BASE_ITEM_TYPES.SWORD_IRON.damage);
assert.strictEqual(d.slot, 'weapon');
assert.strictEqual(d.rarity, 'rare');
assert.deepStrictEqual(d.affixLines, ['+4 fuerza (daño)', '+2% defensa']);
assert.ok(id in ITEM_TYPES);
assert.ok(!('SWORD_IRON~X~str4' in ITEM_TYPES), 'rareza desconocida');
assert.ok(!('NOPE~M~str4' in ITEM_TYPES), 'objeto base desconocido');
assert.ok(!Object.keys(ITEM_TYPES).some(k => k.includes('~')), 'Object.keys solo lista los base');
assert.strictEqual(ITEM_TYPES['SHIELD~L~def6.xp15.str8'].name, 'Escudo del Oso'.replace('Escudo', BASE_ITEM_TYPES.SHIELD.name));
assert.strictEqual(parseItemId('SWORD~L~str99').affixes.str, AFFIXES.str.max, 'valores manipulados se recortan');
assert.ok(getItemInfoLines(d).includes('Rareza: Raro'));

// Inventario: no se agrupa con la espada normal y sobrevive al formato del servidor
const P = gameState.player;
P.inventory = [];
P.equipped = { weapon: null, shield: null, ammunition: null, body: null, head: null };
assert.ok(addItemToInventory('SWORD_IRON', 1));
assert.ok(addItemToInventory(id, 1));
assert.strictEqual(P.inventory.length, 2);
const round = inventoryFromServer(inventoryToServer(P.inventory), t => !!ITEM_TYPES[t]);
assert.deepStrictEqual(round.map(i => i.type), ['SWORD_IRON', id]);

// Equipada: suma su fuerza al daño y su defensa a la armadura
P.equipped.weapon = 'SWORD_IRON';
const plain = getEquippedWeaponDamage();
const plainDef = getEquippedArmorDefense();
P.equipped.weapon = id;
assert.strictEqual(getEquippedWeaponDamage(), plain + 4);
assert.strictEqual(getEquippedArmorDefense(), plainDef + 2);
assert.deepStrictEqual(equipmentAffixes({ a: 'SWORD~L~xp15', b: 'SHIELD~L~xp15', c: 'HELMET_LEATHER~L~xp15', d: 'ARMOR_LEATHER~L~xp15' }).xp, 50);

// Mismo formato y rangos máximos que el servidor
const server = '../../related/calima-online-server/src/data/itemRarity.js';
if (fs.existsSync(new URL(server, import.meta.url))) {
    const S = await import(server);
    for (const k of Object.keys(AFFIXES)) assert.strictEqual(AFFIXES[k].max, S.AFFIXES[k].L[1], `máximo de ${k}`);
    assert.strictEqual(S.MAX_XP_BONUS, 50);
    for (let i = 0; i < 200; i++) {
        const rid = S.rollRarity('ARMOR_PLATE');
        assert.ok(ITEM_TYPES[rid], rid);
    }
}
console.log('✅ itemRarity OK');
