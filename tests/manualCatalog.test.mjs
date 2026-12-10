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
