// Manual: monstruos, objetos y hechizos usan dibujos/iconos que existen en el juego
// Ejecutar: node tests/manualCatalog.test.mjs
import assert from 'assert';
import { enemiesData } from '../manual/js/enemies-data.js';
import { GODOT_ENEMY_TYPES } from '../js/graphics/sprites/GodotEnemySprites.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { SPELLS } from '../js/systems/SpellTypes.js';
import { resolveItemIcon } from '../js/graphics/sprites/CozyItems.js';
import { SPELL_ICONS } from '../js/graphics/sprites/SpellIcons.js';

assert.ok(enemiesData.length >= 10, 'hay monstruos en el manual');
for (const e of enemiesData) {
    assert.ok(GODOT_ENEMY_TYPES.includes(e.look), `${e.name}: dibujo "${e.look}" existe`);
    assert.ok(e.hp > 0 && e.maxHit >= e.minHit && e.zones.length > 0, `${e.name}: datos completos`);
}
assert.deepStrictEqual(enemiesData.map(e => e.level), [...enemiesData.map(e => e.level)].sort((a, b) => a - b), 'ordenados por nivel');
for (const id of Object.keys(ITEM_TYPES)) assert.ok(resolveItemIcon(id), `${id} tiene icono`);
for (const key of Object.keys(SPELLS)) assert.ok(SPELL_ICONS[key], `${key} tiene icono`);
console.log('manualCatalog: OK');

// Criaturas salvajes: todos los tipos de los mapas aparecen en el manual (servidor o fauna local)
{
    const fs = await import('fs');
    const { buildWildCreatures, WILD_INFO } = await import('../manual/js/wild-creatures.js');
    const { WORLD_MAP_LAYOUT } = await import('../js/world/WorldMapLayout.js');
    const dir = new URL('../js/world/maps/', import.meta.url);
    const maps = {};
    for (const id of Object.keys(WORLD_MAP_LAYOUT.maps)) {
        const f = new URL(`${id}.json`, dir);
        if (fs.existsSync(f)) maps[id] = JSON.parse(fs.readFileSync(f, 'utf8'));
    }
    const allTypes = new Set();
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json'))) {
        const m = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
        if (m.enemies?.enabled) m.enemies.types.forEach(t => allTypes.add(t.type));
    }
    const online = enemiesData.map(e => e.look);
    const wild = buildWildCreatures(maps, online);
    const covered = new Set([...online, ...wild.map(w => w.look)]);
    for (const t of allTypes) assert.ok(covered.has(t), `${t} sale en el manual`);
    assert.ok(wild.some(w => w.look === 'slime'), 'el slime está en el manual');
    for (const w of wild) {
        assert.ok(WILD_INFO[w.look], `${w.look}: tiene nombre en español`);
        assert.ok(GODOT_ENEMY_TYPES.includes(w.look), `${w.look}: dibujo existe`);
        assert.ok(w.hp > 0 && w.maxHit >= w.minHit && w.zones.length > 0, `${w.look}: datos completos`);
    }
    console.log(`manualCatalog: ${wild.length} criaturas salvajes OK`);
}
