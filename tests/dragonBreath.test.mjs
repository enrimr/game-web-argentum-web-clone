// Aliento de fuego de los dragones y nuevos enemigos (look del servidor -> dibujo web)
// Ejecutar: node tests/dragonBreath.test.mjs
import assert from 'assert';
import { addBreathFx, getBreathFx, clearBreathFx, renderBreathFx } from '../js/graphics/renderers/DragonBreath.js';
import { getMonsterLook } from '../js/entities/MonsterLook.js';
import { GODOT_ENEMY_TYPES } from '../js/graphics/sprites/GodotEnemySprites.js';

clearBreathFx();
assert.strictEqual(addBreathFx('fire', null, { x: 1, y: 1 }), null, 'sin origen no hay efecto');
addBreathFx('charge', { x: 5, y: 5 }, { x: 8, y: 5 }, 900, 1000);
addBreathFx('fire', { x: 5, y: 5 }, { x: 8, y: 5 }, 700, 1900);
assert.strictEqual(getBreathFx(1500).length, 2);
assert.strictEqual(getBreathFx(2000).length, 1, 'la toma de aire termina');
let arcs = 0;
const ctx = { save() {}, restore() {}, beginPath() {}, fill() {}, arc() { arcs++; },
    createRadialGradient: () => ({ addColorStop() {} }) };
renderBreathFx(ctx, (x, y) => ({ x: x * 32, y: y * 32 }), 32, 2100);
assert(arcs > 10, 'dibuja el chorro de llamas');
assert.strictEqual(getBreathFx(3000).length, 0);

// Nuevos enemigos del servidor: cada look tiene dibujo en la web
const server = new URL('../../related/calima-online-server/src/data/onlineSpawns.js', import.meta.url);
try {
    const { MONSTER_LOOKS, EXTRA_MONSTER_TYPES } = await import(server);
    for (const t of EXTRA_MONSTER_TYPES) {
        const look = MONSTER_LOOKS[t.npcTypeId];
        assert.strictEqual(getMonsterLook({ npcTypeId: t.npcTypeId }), look, `look web de ${t.name}`);
        assert(GODOT_ENEMY_TYPES.includes(look), `${t.name}: falta dibujo ${look}`);
    }
} catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
    console.log('(servidor no disponible: se omite la comparación de looks)');
}
for (const [id, look] of [[32, 'scorpion'], [33, 'crab'], [36, 'wyrmling'], [37, 'magma_dragon']]) {
    assert.strictEqual(getMonsterLook({ npcTypeId: id }), look);
}
console.log('✅ dragonBreath.test OK');
