// Manual: monstruos, objetos y hechizos usan dibujos/iconos que existen en el juego
// Ejecutar: node tests/manualCatalog.test.mjs
import assert from 'assert';
import { enemiesData } from '../manual/js/enemies-data.js';
import { animalsData } from '../manual/js/animals-data.js';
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
assert.deepStrictEqual(animalsData.map(a => a.look).sort(), ['bird', 'camel', 'chicken', 'cow', 'horse', 'jellyfish', 'majorera_goat', 'sea_turtle', 'seahorse', 'sheep', 'worm'], 'los once animales en el manual');
for (const a of animalsData) {
    assert.ok(GODOT_ENEMY_TYPES.includes(a.look), `${a.name}: dibujo "${a.look}" existe`);
    assert.ok(a.hp > 0 && a.maxHit >= a.minHit && a.zones.length > 0 && a.zones.every(Boolean), `${a.name}: datos completos`);
}
assert.deepStrictEqual(enemiesData.map(e => e.level), [...enemiesData.map(e => e.level)].sort((a, b) => a - b), 'ordenados por nivel');
for (const id of Object.keys(ITEM_TYPES)) assert.ok(resolveItemIcon(id), `${id} tiene icono`);
for (const key of Object.keys(SPELLS)) assert.ok(SPELL_ICONS[key], `${key} tiene icono`);
console.log('manualCatalog: OK');

// Criaturas salvajes: todos los tipos de enemigo de los mapas son monstruos del servidor y salen en el manual
{
    const fs = await import('fs');
    const dir = new URL('../js/world/maps/', import.meta.url);
    const allTypes = new Set();
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json'))) {
        const m = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
        if (m.enemies?.enabled) m.enemies.types.forEach(t => allTypes.add(t.type));
    }
    const online = new Set(enemiesData.map(e => e.look));
    for (const t of allTypes) assert.ok(online.has(t), `${t} es un monstruo del servidor y sale en el manual`);
    assert.ok(online.has('slime'), 'el slime está en el manual');
    console.log(`manualCatalog: ${allTypes.size} tipos de criatura de los mapas cubiertos por el servidor`);
}

