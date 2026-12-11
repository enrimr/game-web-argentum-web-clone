// Fauna no hostil online (gallina, pájaro, gusano, oveja, vaca, caballo): dibujo y vuelo de los pájaros
// Ejecutar: node tests/passiveCreatures.test.mjs
import assert from 'assert';
import { getMonsterLook, PASSIVE_LOOKS } from '../js/entities/MonsterLook.js';
import { CREATURE_LOOKS, GODOT_ENEMY_TYPES, drawCreature } from '../js/graphics/sprites/GodotEnemySprites.js';
import { getMotionStyle, getFlightOffset, FLY_DURATION } from '../js/graphics/renderers/EnemyAnimator.js';

// Mismos números de tipo que el servidor (data/onlineSpawns.js)
const ids = { 30: 'chicken', 31: 'bird', 32: 'worm', 33: 'sheep', 34: 'cow', 35: 'horse' };
for (const [id, look] of Object.entries(ids)) {
    assert.strictEqual(getMonsterLook({ npcTypeId: Number(id) }), look);
    assert.ok(PASSIVE_LOOKS.includes(look));
    assert.ok(CREATURE_LOOKS.includes(look) && GODOT_ENEMY_TYPES.includes(look), `${look} tiene sprite`);
    // Cada animal tiene su propio dibujo (no el genérico rojo)
    const fills = [];
    const ctx = new Proxy({}, {
        get: (t, k) => k === 'fillStyle' ? undefined : (typeof k === 'string' ? (...a) => {} : undefined),
        set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); return true; }
    });
    drawCreature(ctx, look);
    assert.ok(!fills.includes('#8a3030'), `${look}: dibujo propio`);
}
assert.strictEqual(getMotionStyle('horse'), 'gallop');
assert.strictEqual(getMotionStyle('worm'), 'crawl');

// Pájaros: llegan bajando del cielo y se van subiendo hasta desaparecer
assert.strictEqual(getFlightOffset(0, 0, 1000), null);
const arriving = getFlightOffset(1000, 0, 1000);
assert.ok(arriving.offsetY < -100 && arriving.alpha === 0, 'empieza arriba e invisible');
assert.strictEqual(getFlightOffset(1000, 0, 1000 + FLY_DURATION), null, 'ya ha aterrizado');
const leaving = getFlightOffset(0, 1000, 1000 + FLY_DURATION);
assert.ok(leaving.done && leaving.alpha === 0 && leaving.offsetY < -100, 'se va hacia arriba');
console.log('passiveCreatures: OK');
