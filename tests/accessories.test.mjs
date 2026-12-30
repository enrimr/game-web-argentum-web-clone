// Accesorios únicos (anillos, amuletos, cinturones): objetos equipables, bonus de atributos
// que desaparecen al desequipar y definiciones que llegan del servidor.
// Ejecutar: node tests/accessories.test.mjs
import assert from 'assert';
import { ITEM_TYPES, BASE_ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { UNIQUE_ACCESSORIES, accessoryBonuses, effectiveAttributes, bonusText } from '../js/systems/Accessories.js';
import { applyServerBalanceConfig } from '../js/systems/BalanceConfig.js';
import { equipmentToServer } from '../js/systems/CharacterFormat.js';
import { canEquipItem } from '../js/systems/Classes.js';

// Objetos registrados con su hueco
const rings = Object.keys(UNIQUE_ACCESSORIES).filter(id => ITEM_TYPES[id]?.slot === 'ring');
const belts = Object.keys(UNIQUE_ACCESSORIES).filter(id => ITEM_TYPES[id]?.slot === 'belt');
assert(rings.length >= 2 && belts.length >= 2, 'varios anillos y cinturones');
assert.strictEqual(ITEM_TYPES.RING_BEAR.type, 'accessory');
assert.strictEqual(ITEM_TYPES.RING_BEAR.unique, true);
assert.match(ITEM_TYPES.RING_BEAR.description, /\+6 Fuerza/);
assert(canEquipItem('MAGE', 'BELT_GIANT'), 'los accesorios no son armadura pesada');

// Equipar suma, desequipar restaura
const player = { strength: 30, dexterity: 20, intelligence: 25, constitution: 18, charisma: 15,
    equipped: { weapon: null, ring: 'RING_BEAR', belt: 'BELT_TROLL', amulet: null } };
let a = effectiveAttributes(player);
assert.deepStrictEqual(a.strength, { base: 30, bonus: 6, total: 36 });
assert.strictEqual(a.constitution.total, 18 + 2 + 6);
assert.strictEqual(a.defense, 3);
assert.strictEqual(player.strength, 30, 'no cambia el atributo guardado');
player.equipped.ring = null; player.equipped.belt = null;
a = effectiveAttributes(player);
assert.strictEqual(a.strength.total, 30);
assert.strictEqual(a.constitution.bonus, 0);
// En un hueco que no es el suyo no cuenta
assert.strictEqual(accessoryBonuses({ belt: 'RING_BEAR' }).strength, 0);
assert.strictEqual(bonusText({ strength: 3, defense: 2 }), '+3 Fuerza, +2 % defensa');

// Se envían al servidor
assert.strictEqual(equipmentToServer({ amulet: 'AMULET_DRAGON' }).amulet, 'AMULET_DRAGON');

// Definiciones de la BD del servidor (balance_config)
assert(applyServerBalanceConfig({ equipment: { accessories: {
    RING_BEAR: { name: 'Anillo del Oso', slot: 'ring', bonuses: { strength: 12 } },
    BELT_NEW: { name: 'Faja nueva', slot: 'belt', bonuses: { dexterity: 4 } },
    BAD: { name: 'x', slot: 'boots', bonuses: { strength: 99 } }
} } }));
assert.strictEqual(ITEM_TYPES.RING_BEAR.name, 'Anillo del Oso');
assert.strictEqual(accessoryBonuses({ ring: 'RING_BEAR' }).strength, 12);
assert.strictEqual(ITEM_TYPES.BELT_NEW.slot, 'belt');
assert(!('BAD' in BASE_ITEM_TYPES), 'hueco desconocido ignorado');
assert(!('RING_HAWK' in BASE_ITEM_TYPES), 'los que ya no están en la BD desaparecen');
// Sin accesorios en la config: se queda lo que había
applyServerBalanceConfig({ equipment: {} });
assert.strictEqual(ITEM_TYPES.BELT_NEW.name, 'Faja nueva');

console.log('✅ accessories.test OK');
