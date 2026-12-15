// Arreglos tras jugar en local: conexiones, avisos de portal, límite de bots, copas, animales, panel Personaje
// Ejecutar: node tests/playtestFixes.test.mjs
import assert from 'assert';
import fs from 'fs';
import { MAP_DEFINITIONS, WORLD_CONNECTIONS } from '../js/world/MapDefinitions.js';
import { parseLevelRange, portalDangerWarning, createPortalDangerGate } from '../js/world/PortalStep.js';
import { ENEMY_STATS, LOCAL_ANIMAL_SPAWNS } from '../js/entities/EnemyTypes.js';
import { canopyHidesEntity } from '../js/graphics/renderers/CanopyReveal.js';

const json = (id) => JSON.parse(fs.readFileSync(new URL(`../js/world/maps/${id}.json`, import.meta.url)));

// 1) Las conexiones antiguas coinciden con los JSON (Sendero del Norte -> Pinar de Tamadaba -> Bosque Oscuro Sur)
assert.strictEqual(json('forest_outskirts_1').adjacentMaps.north, 'tamadaba_pines');
assert.strictEqual(json('tamadaba_pines').adjacentMaps.north, 'dark_forest_south');
assert.ok(MAP_DEFINITIONS.forest_outskirts_1.portals.some(p => p.targetMap === 'tamadaba_pines'));
assert.ok(!MAP_DEFINITIONS.forest_outskirts_1.portals.some(p => p.targetMap === 'dark_forest_north'));
const has = (a, b) => WORLD_CONNECTIONS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
for (const [id, adj] of Object.entries({ forest_outskirts_1: 1, tamadaba_pines: 1, dark_forest_south: 1, dark_forest_center: 1, dark_forest_north: 1, roque_nublo: 1, masca_ravine: 1 })) {
    for (const target of Object.values(json(id).adjacentMaps)) assert.ok(has(id, target), `${id} <-> ${target}`);
}

// 2) Aviso antes de un portal a una zona de nivel muy superior; el segundo intento deja pasar
const claro = json('dark_forest_center');
assert.deepStrictEqual(parseLevelRange(claro.description), { min: 9, max: 12 });
assert.match(portalDangerWarning(claro, 1), /nivel 9-12.*nivel 1/);
assert.match(portalDangerWarning(claro, 1), /ZONA LETAL/);
assert.match(portalDangerWarning(claro, 5), /^⚠️ Cuidado/);
assert.strictEqual(portalDangerWarning(claro, 8), null);
const warnings = [];
const allow = createPortalDangerGate(id => json(id), m => warnings.push(m));
const portal = { x: 1, y: 1, targetMap: 'dark_forest_center' };
assert.strictEqual(allow(portal, 1), false);
assert.strictEqual(allow(portal, 1), true);
assert.strictEqual(allow(portal, 1), false, 'vuelve a avisar la siguiente vez');
assert.strictEqual(warnings.length, 2);
assert.strictEqual(allow({ ...portal, targetMap: 'training_fields' }, 1), true);

// 3) Bots locales: máximo 5 por mapa
const { botManager } = await import('../js/systems/BotManager.js');
for (let i = 0; i < 9; i++) botManager.bots.push({ id: `b${i}`, name: `b${i}`, currentMap: 'training_fields', isGhost: i === 0 });
assert.strictEqual(botManager.spawnBot({}, 'training_fields'), null, 'no se crean bots en un mapa lleno');
botManager.enforceMapLimit('training_fields');
assert.strictEqual(botManager.getBotsInMap('training_fields').length, 5);
assert.ok(!botManager.bots.some(b => b.id === 'b0'), 'se quitan antes los fantasmas');

// 4) La copa de un árbol se aclara si tapa a alguien
const occ = new Set(['10,9']);
assert.ok(canopyHidesEntity(occ, 10, 10, -8, 48, 40));
assert.ok(!canopyHidesEntity(occ, 20, 10, -8, 48, 40));

// 5) Animales en modo local con los datos del servidor
for (const [map, table] of Object.entries(LOCAL_ANIMAL_SPAWNS)) {
    for (const type of Object.keys(table)) assert.ok(ENEMY_STATS[type]?.animal, `${map}: ${type}`);
}

// 6) Panel Personaje y consejos táctiles
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes('id="charLevel"') && html.includes('id="charClass"'));
assert.ok(!/stat-value">Guerrero</.test(html), 'la clase no está escrita fija');

console.log('✅ playtestFixes OK');
