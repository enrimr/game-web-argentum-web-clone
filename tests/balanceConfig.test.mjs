// Configuración de balanceo recibida del servidor: sustituye a los valores fijos del cliente.
// Ejecutar: node tests/balanceConfig.test.mjs
import assert from 'assert';
import { canUseHeavyArmor, canUseMagic, canEquipItem, canUseSpell, HEAVY_ARMOR } from '../js/systems/Classes.js';
import { RACES } from '../js/systems/CharacterManager.js';
import { applyServerBalanceConfig, getBalanceConfig } from '../js/systems/BalanceConfig.js';

// Valores del código antes de recibir nada
assert.strictEqual(getBalanceConfig(), null);
assert.strictEqual(canEquipItem('MAGE', 'ARMOR_PLATE'), false);
assert.strictEqual(canUseSpell('WARRIOR', 'FIREBALL'), false);
assert.strictEqual(applyServerBalanceConfig(null), false);
assert.strictEqual(applyServerBalanceConfig('x'), false);

// Lo que envía el servidor (forma de clientBalanceConfig, claves de clase en español)
const cfg = {
    version: 1,
    classes: {
        abilities: {
            mago: { canUseHeavyArmor: true, canUseMagic: true },
            guerrero: { canUseHeavyArmor: false, canUseMagic: true },
            desconocida: { canUseHeavyArmor: true, canUseMagic: true }
        }
    },
    equipment: { heavyArmor: ['ARMOR_PLATE', 'ARMOR_LEATHER'], magicOnlySpells: ['LIGHTNING'] },
    races: { orc: { stats: { strengthBonus: 5 }, skillBonus: { COMBAT: 0.5 } } }
};
assert.strictEqual(applyServerBalanceConfig(cfg), true);
assert.strictEqual(getBalanceConfig(), cfg);

assert.strictEqual(canUseHeavyArmor('mago'), true);
assert.strictEqual(canUseHeavyArmor('MAGE'), true);
assert.strictEqual(canEquipItem('MAGE', 'ARMOR_PLATE~rare~x'), true);
assert.strictEqual(canUseHeavyArmor('WARRIOR'), false);
assert.strictEqual(canEquipItem('WARRIOR', 'ARMOR_LEATHER'), false, 'nueva pieza pesada desde la BD');
assert.strictEqual(canEquipItem('WARRIOR', 'HELMET_FULL'), true, 'ya no es pesada');
assert.deepStrictEqual(HEAVY_ARMOR, ['ARMOR_PLATE', 'ARMOR_LEATHER']);
assert.strictEqual(canUseMagic('guerrero'), true);
assert.strictEqual(canUseSpell('ARCHER', 'FIREBALL'), true, 'FIREBALL ya no es solo para magos');
assert.strictEqual(canUseSpell('ARCHER', 'LIGHTNING'), false);
assert.strictEqual(RACES.ORC.stats.strengthBonus, 5);
assert.strictEqual(RACES.ORC.stats.constitutionBonus, 1, 'lo que no llega se conserva');
assert.deepStrictEqual(RACES.ORC.skillBonus, { COMBAT: 0.5 });

// Datos con tipos erróneos se ignoran
applyServerBalanceConfig({ classes: { abilities: { mago: { canUseMagic: 'no' } } }, equipment: { heavyArmor: 'x' } });
assert.strictEqual(canUseMagic('mago'), true);
assert.deepStrictEqual(HEAVY_ARMOR, ['ARMOR_PLATE', 'ARMOR_LEATHER']);

console.log('✅ balanceConfig.test OK');
