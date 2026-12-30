// Modo local (offline) = modo online: mismas tablas y fórmulas que el servidor.
// Ejecutar: node tests/offlineParity.test.mjs
import assert from 'assert';
import fs from 'fs';
import * as D from '../js/systems/OfflineBalanceData.js';
import * as B from '../js/systems/OfflineBalance.js';
import { UNIQUE_ACCESSORIES } from '../js/systems/Accessories.js';
import { ENEMY_STATS, rollEnemyLoot } from '../js/entities/EnemyTypes.js';
import { getMonsterLook } from '../js/entities/MonsterLook.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';

// 1) Cada enemigo local tiene su monstruo online con el mismo dibujo y sus stats
for (const [type, npcTypeId] of Object.entries(B.OFFLINE_NPC_TYPE)) {
    assert.strictEqual(getMonsterLook({ npcTypeId }), type, `dibujo de ${type}`);
    const def = ENEMY_STATS[type];
    if (!def || def.animal) continue;
    const m = D.MONSTER_BALANCE[npcTypeId];
    assert.strictEqual(def.hp, m.hp, `${type} hp`);
    assert.deepStrictEqual(def.damage, { min: m.minHit, max: m.maxHit });
    assert.strictEqual(def.expReward, m.experience);
}
for (const [type, def] of Object.entries(ENEMY_STATS)) if (!def.animal) assert.ok(B.OFFLINE_NPC_TYPE[type], `${type} sin equivalente online`);

// 2) Accesorios únicos: se sueltan en local y suben los stats en el daño
const rng = () => 0;
const date = new Date('2026-06-01');
assert.ok(rollEnemyLoot('bear', rng, { date }).some(d => d.item === 'RING_BEAR'), 'el oso suelta el anillo');
for (const d of rollEnemyLoot('dragon', rng, { date })) assert.ok(ITEM_TYPES[d.item], `existe ${d.item}`);
const p = { level: 1, strength: 15, equipped: {} };
const base = B.playerMeleeDamage(1, null, rng, B.effectiveStats(p));
p.equipped.belt = 'BELT_GIANT';
assert.strictEqual(B.playerMeleeDamage(1, null, rng, B.effectiveStats(p)) - base, 2, '+8 Fuerza = +2 daño');
p.equipped.belt = 'BELT_TROLL';
assert.strictEqual(B.armorReduction(p.equipped), 3, 'defensa del cinturón');
delete p.equipped.belt;
assert.strictEqual(B.playerMeleeDamage(1, null, rng, B.effectiveStats(p)), base, 'al quitarlo vuelve el daño base');

// 3) Subida de nivel como el servidor
const w = { class: 'WARRIOR', strength: 18, dexterity: 10, intelligence: 8, constitution: 16, charisma: 10, maxHp: 100, maxMana: 20 };
const gained = B.applyLevelUpStats(w);
assert.strictEqual(w.strength, 21);
assert.strictEqual(gained.hp, D.CLASS_LEVEL_MODS.guerrero.hp + Math.floor(19 / 10));
assert.strictEqual(B.expForNextLevel(1), D.EXPERIENCE_TABLE[2]);

// 4) Si el repo del servidor está al lado: el archivo generado sigue igual y las fórmulas coinciden
const srvDir = new URL('../../related/calima-online-server/', import.meta.url);
if (fs.existsSync(new URL('src/config/balance.js', srvDir))) {
    const { readServerTables } = await import('../tools/sync-offline-balance.mjs');
    const srv = await readServerTables(srvDir.pathname);
    for (const k of Object.keys(srv)) assert.deepStrictEqual(D[k], srv[k], `${k} desactualizado: node tools/sync-offline-balance.mjs`);
    const { UNIQUE_ACCESSORIES: SA } = await import(new URL('src/config/accessories.js', srvDir));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(UNIQUE_ACCESSORIES)), JSON.parse(JSON.stringify(SA)));
    const bal = await import(new URL('src/config/balance.js', srvDir));
    const acc = await import(new URL('src/config/accessories.js', srvDir));
    const loot = await import(new URL('src/data/monsterLoot.js', srvDir));
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
        const eq = { weapon: ['SWORD', 'BOW', null][i % 3], belt: 'BELT_TROLL', ring: 'RING_BEAR', body: 'ARMOR_PLATE' };
        const st = { level: 1 + (i % 30), strength: 10 + i % 40, dexterity: 12, intelligence: 20 };
        const s1 = seed;
        const a = bal.playerMeleeDamage(st.level, eq.weapon, r, acc.effectiveStats(st, eq));
        seed = s1;
        const b = B.playerMeleeDamage(st.level, eq.weapon, r, B.effectiveStats({ ...st, equipped: eq }));
        assert.strictEqual(b, a, 'daño cuerpo a cuerpo');
        assert.strictEqual(B.applyArmor(40 + i, eq, 'trampantojo'), bal.applyArmor(40 + i, eq, 'trampantojo'));
        assert.strictEqual(B.spellDamage('FIREBALL', st.level, () => 0.5, st), bal.spellDamage('FIREBALL', st.level, () => 0.5, st));
        const s2 = seed;
        const lo = loot.rollMonsterLoot(16, r, date).map(d => d.itemId);
        seed = s2;
        const ll = rollEnemyLoot('bear', r, { date, isEquippable: loot.isEquippable }).map(d => d.item);
        assert.deepStrictEqual(ll, lo, 'botín');
    }
    console.log('  (paridad con el servidor comprobada)');
}
console.log('✅ offlineParity OK');
