// Tibicena, Guayota, Tubo Volcánico y mar de nubes
// Ejecutar: node tests/canaryBosses.test.mjs
import assert from 'assert';
import fs from 'fs';
import { addBreathFx, getBreathFx, clearBreathFx, renderBreathFx, ABILITY_FX } from '../js/graphics/renderers/DragonBreath.js';
import { getMonsterLook } from '../js/entities/MonsterLook.js';
import { GODOT_ENEMY_TYPES, CREATURE_LOOKS } from '../js/graphics/sprites/GodotEnemySprites.js';
import { isHighMap, cloudLayout } from '../js/graphics/renderers/CloudSea.js';
import { MAP_DEFINITIONS } from '../js/world/MapDefinitions.js';

assert.strictEqual(getMonsterLook({ npcTypeId: 41 }), 'tibicena');
assert.strictEqual(getMonsterLook({ npcTypeId: 42 }), 'guayota');
for (const l of ['tibicena', 'guayota']) assert(GODOT_ENEMY_TYPES.includes(l) && CREATURE_LOOKS.includes(l), l);

assert.strictEqual(ABILITY_FX.shadow_leap, 'shadow');
assert.strictEqual(ABILITY_FX.lava_eruption, 'eruption');
clearBreathFx();
const fx = addBreathFx('charge', { x: 5, y: 5 }, { x: 8, y: 5 }, 1200, 1000, { ability: 'lava_eruption', aoe: 2 });
assert.strictEqual(fx.ability, 'lava_eruption'); assert.strictEqual(fx.aoe, 2);
addBreathFx('shadow', { x: 5, y: 5 }, { x: 8, y: 5 }, 700, 1000);
addBreathFx('eruption', { x: 5, y: 5 }, { x: 8, y: 5 }, 900, 1000, { aoe: 1 });
// Render con un contexto falso: no debe lanzar
const grad = { addColorStop() {} };
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k.startsWith('create') ? () => grad : () => {}), set: (t, k, v) => (t[k] = v, true) });
renderBreathFx(ctx, (x, y) => ({ x: x * 32, y: y * 32 }), 32, 1400);
assert.strictEqual(getBreathFx(1400).length, 3);

// Mapa nuevo: el cráter lleva al tubo y el tubo vuelve al cráter
const tube = JSON.parse(fs.readFileSync(new URL('../js/world/maps/lava_tube.json', import.meta.url)));
const crater = JSON.parse(fs.readFileSync(new URL('../js/world/maps/volcano_crater.json', import.meta.url)));
assert(crater.portals.some(p => p.targetMap === 'lava_tube'));
assert(tube.portals.some(p => p.targetMap === 'volcano_crater'));
assert(MAP_DEFINITIONS.lava_tube.portals[0].targetMap === 'volcano_crater');

// Mar de nubes solo en mapas altos
assert(isHighMap('roque_nublo') && isHighMap('mountain_peak') && isHighMap('volcano_crater'));
assert(!isHighMap('newbie_city') && !isHighMap('lava_tube'));
const a = cloudLayout(800, 600, 0, 0, 32, 0), b = cloudLayout(800, 600, 0, 0, 32, 10000);
assert.strictEqual(a.length, b.length);
assert(a.some((c, i) => c.x !== b[i].x), 'las nubes se mueven con el tiempo');
assert(a.filter(c => c.y > 600 * 0.5).length > a.length / 2, 'la mayoría van por la franja baja');
console.log('✅ canaryBosses OK');
