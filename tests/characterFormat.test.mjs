// Compatibilidad del personaje entre el front web y el servidor/Godot.
// Ejecutar: node tests/characterFormat.test.mjs
import assert from 'assert';
import {
    inventoryFromServer, inventoryToServer, equipmentFromServer, equipmentToServer,
    spellKeysFromServer, spellsToServer
} from '../js/systems/CharacterFormat.js';

// Inventario guardado por Godot / servidor
const godotInv = [{ slot: 3, itemId: 'SWORD', quantity: 1 }, { slot: 1, itemId: 'POTION_RED', quantity: 5 }, { slot: 2, itemId: 'NOPE', quantity: 1 }];
const web = inventoryFromServer(godotInv, id => id !== 'NOPE');
assert.deepStrictEqual(web, [{ type: 'POTION_RED', quantity: 5 }, { type: 'SWORD', quantity: 1 }], 'lee el formato del servidor por orden de slot');
// Formato antiguo del web
assert.deepStrictEqual(inventoryFromServer([{ type: 'AXE', quantity: 1 }]), [{ type: 'AXE', quantity: 1 }], 'lee el formato antiguo');
assert.deepStrictEqual(inventoryToServer(web), [{ slot: 1, itemId: 'POTION_RED', quantity: 5 }, { slot: 2, itemId: 'SWORD', quantity: 1 }], 'guarda en formato del servidor');
assert.strictEqual(inventoryToServer(Array.from({ length: 35 }, () => ({ type: 'WOOD', quantity: 1 }))).length, 30, 'máximo 30 slots');
assert.deepStrictEqual(inventoryFromServer([{ slot: 1, itemId: 'SWORD', quantity: 1 }, { slot: 2, itemId: 'SHIELD', quantity: 1 }, { slot: 3, itemId: 'SWORD', quantity: 1 }]),
    [{ type: 'SWORD', quantity: 2 }, { type: 'SHIELD', quantity: 1 }], 'agrupa los objetos iguales en un hueco');

// Equipo
const eq = equipmentFromServer({ weapon: 'SWORD', helmet: 'HELMET_LEATHER', armor: null, shield: null });
assert.strictEqual(eq.weapon, 'SWORD');
assert.strictEqual(eq.head, 'HELMET_LEATHER', 'helmet -> head');
assert.deepStrictEqual(equipmentToServer({ weapon: 'BOW', body: 'ARMOR_LEATHER', ammunition: 'ARROW' }),
    { weapon: 'BOW', shield: null, helmet: null, armor: 'ARMOR_LEATHER', ring: null, amulet: null, belt: null }, 'head/body -> helmet/armor');
assert.deepStrictEqual(equipmentToServer({ ring: 'RING_BEAR', belt: 'BELT_GIANT' }),
    { weapon: null, shield: null, helmet: null, armor: null, ring: 'RING_BEAR', amulet: null, belt: 'BELT_GIANT' }, 'accesorios');
assert.strictEqual(equipmentFromServer({ amulet: 'AMULET_GUAYOTA' }).amulet, 'AMULET_GUAYOTA');

// Hechizos
assert.deepStrictEqual(spellKeysFromServer([{ spellId: 'FIREBALL', slot: 2 }, { spellId: 'MAGIC_ARROW', slot: 1 }, 'HEAL_WOUNDS']),
    ['MAGIC_ARROW', 'FIREBALL', 'HEAL_WOUNDS'], 'lee hechizos de Godot');
assert.deepStrictEqual(spellsToServer([{ key: 'MAGIC_ARROW', name: 'x' }, { key: 'PARALYZE' }]),
    [{ spellId: 'MAGIC_ARROW', slot: 1 }, { spellId: 'PARALYZE', slot: 2 }], 'guarda hechizos en formato del servidor');

console.log('✅ characterFormat.test: todos los tests pasan');
