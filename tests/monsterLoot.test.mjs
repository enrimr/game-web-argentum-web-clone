// Monstruos que persiguen (detección por tipo), botín visible y cartel «Zona nivel X–Y»
// Ejecutar: node tests/monsterLoot.test.mjs
import assert from 'assert';
import fs from 'fs';
import { ENEMY_STATS, ENEMY_LOOT, getDetectionRange, rollEnemyLoot } from '../js/entities/EnemyTypes.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { zoneBannerInfo } from '../js/ui/ZoneBanner.js';

// 1) Detección: cada monstruo la suya, animales nunca persiguen
assert.ok(getDetectionRange('wolf') > getDetectionRange('slime'));
assert.strictEqual(getDetectionRange('cow'), 0);
for (const t of Object.keys(ENEMY_STATS)) {
    if (!ENEMY_STATS[t].animal) assert.ok(getDetectionRange(t) > 0, `${t} detecta`);
}

// 2) Botín: todos los objetos existen; el lobo suelta piel y colmillo
for (const [t, list] of Object.entries(ENEMY_LOOT)) {
    for (const e of list) assert.ok(ITEM_TYPES[e.item], `${t}: ${e.item} existe`);
}
// (modo local = botín online del Lobo Salvaje; fecha fuera de Navidad)
assert.deepStrictEqual(rollEnemyLoot('wolf', () => 0, { date: new Date('2026-06-01') }).map(d => d.item), ['PELT', 'FANG']);
assert.deepStrictEqual(rollEnemyLoot('wolf', () => 0.999), []);
for (const k of ['PELT', 'FANG', 'SLIME_GEL', 'DRAGON_SCALE']) assert.ok(ITEM_TYPES[k].sellPrice > 0, `${k} se vende`);

// 3) El botín del servidor usa objetos que la web conoce
const server = new URL('../../related/calima-online-server/src/data/monsterLoot.js', import.meta.url);
if (fs.existsSync(server)) {
    const { MONSTER_LOOT } = await import(server);
    for (const m of Object.values(MONSTER_LOOT)) for (const e of m.loot) assert.ok(ITEM_TYPES[e.item], `servidor: ${e.item}`);
}

// 4) Cartel de zona
const claro = JSON.parse(fs.readFileSync(new URL('../js/world/maps/dark_forest_south.json', import.meta.url)));
const info = zoneBannerInfo(claro, 1);
assert.ok(info, 'el mapa tiene niveles');
assert.match(info.title, /^Zona nivel \d+–\d+$/);
assert.strictEqual(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 3).danger, 'lethal');
assert.match(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 3).hint, /LETAL/);
assert.strictEqual(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 4).danger, 'high');
assert.strictEqual(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 6).danger, 'high');
assert.strictEqual(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 8).danger, 'medium');
assert.strictEqual(zoneBannerInfo({ name: 'X', description: 'Niveles 9-12.' }, 10).danger, 'low');
assert.strictEqual(zoneBannerInfo({ name: 'Ciudad', description: 'Zona segura' }, 1), null);
console.log('✅ monsterLoot.test OK', info);
