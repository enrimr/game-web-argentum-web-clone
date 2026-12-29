// Restricciones de equipo y magia por clase en el cliente web: las mismas que el servidor
// (calima-online-server src/config/classes.js) y respuesta a equipment_rejected.
// Ejecutar: node tests/classRestrictions.test.mjs
import assert from 'assert';
import {
    canUseHeavyArmor, canUseMagic, canEquipItem, canUseSpell, HEAVY_ARMOR, MAGIC_ONLY_SPELLS
} from '../js/systems/Classes.js';
import { applyEquipmentRejected } from '../js/systems/EquipmentRules.js';

// Mismos valores que CLASS_ABILITIES del servidor (ids del servidor y del cliente)
const SERVER = {
    guerrero: [true, false], mago: [false, true], clerigo: [false, true], paladin: [true, true],
    asesino: [false, false], ladron: [false, false], bandido: [true, false], cazador: [false, false],
    arquero: [false, false], druida: [false, true], bardo: [false, true], trabajador: [false, false],
    pirata: [false, false], trampantojo: [false, false], pastor: [false, true]
};
const CLIENT = {
    guerrero: 'warrior', mago: 'mage', clerigo: 'cleric', paladin: 'paladin', asesino: 'assassin', ladron: 'thief',
    bandido: 'bandit', cazador: 'hunter', arquero: 'archer', druida: 'druid', bardo: 'bard', trabajador: 'worker',
    pirata: 'pirate', trampantojo: 'shapeshifter', pastor: 'shepherd'
};
for (const [srv, [heavy, magic]] of Object.entries(SERVER)) {
    for (const cls of [srv, CLIENT[srv], CLIENT[srv].toUpperCase()]) {
        assert.strictEqual(canUseHeavyArmor(cls), heavy, `armadura pesada ${cls}`);
        assert.strictEqual(canUseMagic(cls), magic, `magia ${cls}`);
    }
}
assert.deepStrictEqual(HEAVY_ARMOR, ['HELMET_FULL', 'SHIELD_IRON', 'ARMOR_PLATE', 'HELMET_GOLD', 'ARMOR_PLATE_GOLD']);
assert.deepStrictEqual(MAGIC_ONLY_SPELLS, ['FIREBALL', 'LIGHTNING']);
// Desconocida -> guerrero, como el servidor
assert.ok(canUseHeavyArmor(undefined) && !canUseMagic(undefined));

// Si el repo del servidor está al lado, comprobar que las tablas siguen iguales
try {
    const srv = await import(new URL('../../related/calima-online-server/src/config/classes.js', import.meta.url));
    for (const c of Object.keys(SERVER)) {
        assert.strictEqual(srv.canUseHeavyArmor(c), canUseHeavyArmor(c), `paridad armadura ${c}`);
        assert.strictEqual(srv.canUseMagic(c), canUseMagic(c), `paridad magia ${c}`);
    }
    assert.deepStrictEqual(srv.HEAVY_ARMOR, HEAVY_ARMOR);
    assert.deepStrictEqual(srv.MAGIC_ONLY_SPELLS, MAGIC_ONLY_SPELLS);
} catch (e) { if (e instanceof assert.AssertionError) throw e; }

// Equipo
assert.ok(!canEquipItem('mage', 'ARMOR_PLATE'));
assert.ok(!canEquipItem('thief', 'ARMOR_PLATE_GOLD~epic~xp'), 'con rareza cuenta su objeto base');
assert.ok(canEquipItem('warrior', 'ARMOR_PLATE') && canEquipItem('paladin', 'HELMET_FULL') && canEquipItem('bandit', 'SHIELD_IRON'));
assert.ok(canEquipItem('mage', 'ARMOR_LEATHER') && canEquipItem('mage', 'SWORD'));

// Hechizos
assert.ok(!canUseSpell('warrior', 'FIREBALL') && !canUseSpell('archer', 'LIGHTNING'));
assert.ok(canUseSpell('mage', 'FIREBALL') && canUseSpell('paladin', 'LIGHTNING') && canUseSpell('shepherd', 'FIREBALL'));
assert.ok(canUseSpell('warrior', 'HEAL_WOUNDS'), 'el resto de hechizos no cambia');

// equipment_rejected: se desequipa lo rechazado y el resto sigue
const p = { class: 'mage', equipped: { weapon: 'SWORD', body: 'ARMOR_PLATE', head: 'HELMET_FULL', shield: null } };
assert.deepStrictEqual(applyEquipmentRejected(p, ['ARMOR_PLATE', 'HELMET_FULL']).sort(), ['ARMOR_PLATE', 'HELMET_FULL']);
assert.deepStrictEqual(p.equipped, { weapon: 'SWORD', body: null, head: null, shield: null });
const r = { class: 'mage', equipped: { body: 'ARMOR_PLATE~rare~def' } };
applyEquipmentRejected(r, ['ARMOR_PLATE~rare~def']);
assert.strictEqual(r.equipped.body, null);
// Clase con permiso: el servidor no rechaza nada y no se toca
const w = { class: 'warrior', equipped: { body: 'ARMOR_PLATE' } };
assert.deepStrictEqual(applyEquipmentRejected(w, []), []);
assert.strictEqual(w.equipped.body, 'ARMOR_PLATE');
assert.deepStrictEqual(applyEquipmentRejected(null, ['X']), []);

console.log('✅ classRestrictions OK');
