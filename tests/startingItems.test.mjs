// Objetos de inicio: los de Classes.js existen en ItemTypes.js y coinciden con los kits del servidor
// (calima-online-server/src/config/startingKits.js, que es quien los da al crear el personaje).
// Ejecutar: node tests/startingItems.test.mjs
import assert from 'assert';
import { CHARACTER_CLASSES } from '../js/systems/Classes.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';

// Copia de los kits del servidor (id del web -> clave del servidor y objetos)
const SERVER_KITS = {
    WARRIOR: ['SWORD', 'SHIELD', 'POTION_RED'],
    MAGE: ['ROBE_MAGE', 'HOOD_MAGE', 'POTION_BLUE', 'POTION_RED'],
    CLERIC: ['SWORD', 'POTION_RED', 'POTION_BLUE'],
    PALADIN: ['SWORD', 'SHIELD', 'POTION_RED', 'POTION_BLUE'],
    ASSASSIN: ['BOW', 'ARROW', 'POTION_RED'],
    THIEF: ['SWORD', 'HELMET_LEATHER', 'POTION_RED'],
    BANDIT: ['SWORD', 'HELMET_LEATHER', 'POTION_RED'],
    HUNTER: ['BOW', 'ARROW', 'POTION_RED', 'AXE'],
    DRUID: ['ROBE_MAGE', 'POTION_BLUE', 'POTION_RED'],
    BARD: ['ROBE_MAGE', 'POTION_BLUE', 'POTION_RED'],
    WORKER: ['AXE', 'PICKAXE', 'FISHING_ROD', 'POTION_RED'],
    PIRATE: ['SWORD', 'HELMET_LEATHER', 'POTION_RED', 'FISHING_ROD']
};

for (const [id, cls] of Object.entries(CHARACTER_CLASSES)) {
    for (const item of cls.startingItems) assert(ITEM_TYPES[item], `${id}: ${item} no existe en ItemTypes`);
    if (SERVER_KITS[id]) assert.deepStrictEqual([...cls.startingItems].sort(), [...SERVER_KITS[id]].sort(), id);
    if (!cls.canUseHeavyArmor) {
        for (const item of cls.startingItems) assert(!['SHIELD_IRON', 'ARMOR_PLATE', 'ARMOR_PLATE_GOLD', 'HELMET_FULL'].includes(item), `${id}: ${item}`);
    }
}
console.log('startingItems.test: OK');
