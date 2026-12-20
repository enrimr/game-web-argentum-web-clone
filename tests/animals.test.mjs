// Animales no hostiles del servidor (caballo, gallina, pájaro, gusano, vaca, oveja)
// Ejecutar: node tests/animals.test.mjs
import assert from 'assert';
import { getMonsterLook, isAnimalNPC, canAttackSyncedNPC } from '../js/entities/MonsterLook.js';
import { getEnemyPose, getMotionStyle, FLIGHT_MIN_MS } from '../js/graphics/renderers/EnemyAnimator.js';
import { ANIMAL_LOOKS, CREATURE_LOOKS, GODOT_ENEMY_TYPES, drawCreature } from '../js/graphics/sprites/GodotEnemySprites.js';

const LOOKS = { 25: 'horse', 26: 'chicken', 27: 'bird', 28: 'worm', 29: 'cow', 30: 'sheep' };
for (const [id, look] of Object.entries(LOOKS)) {
    assert.strictEqual(getMonsterLook({ npcTypeId: Number(id) }), look);
    assert.ok(ANIMAL_LOOKS.includes(look) && CREATURE_LOOKS.includes(look) && GODOT_ENEMY_TYPES.includes(look), `${look} tiene dibujo`);
    // Cada animal tiene su propio dibujo (no cae en la criatura genérica roja)
    const fills = [];
    drawCreature({ set fillStyle(v) { fills.push(v); }, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, arc() {}, stroke() {}, set strokeStyle(v) {}, set lineWidth(v) {} }, look);
    assert.ok(!fills.includes('#8a3030'), `${look} no usa el dibujo genérico`);
}

// Se pueden atacar los animales y los monstruos, no el sacerdote
const cow = { behavior: { hostile: false, attackable: true, animal: true } };
assert.ok(isAnimalNPC(cow) && canAttackSyncedNPC(cow));
assert.ok(canAttackSyncedNPC({ behavior: { hostile: true, attackable: true } }));
// Mascota de un Domador: nunca se ataca
assert.ok(!canAttackSyncedNPC({ petOf: { name: "Ana" }, behavior: { hostile: true, attackable: true } }));
assert.ok(!canAttackSyncedNPC({ behavior: { hostile: false, attackable: true } }), 'sacerdote');

// Pájaro: un salto largo se anima como vuelo (sube y aterriza), no como teletransporte
assert.strictEqual(getMotionStyle('bird'), 'fly');
const key = 'bird-1';
getEnemyPose(key, 5, 5, 8, 0, 'bird');
const mid = getEnemyPose(key, 15, 5, 8, 10, 'bird');
assert.ok(mid.flying && mid.x < 6, 'empieza el vuelo desde donde estaba');
const half = getEnemyPose(key, 15, 5, 8, 10 + FLIGHT_MIN_MS / 2, 'bird');
assert.ok(half.offsetY < -30 && half.x > 6 && half.x < 15, 'a media altura del vuelo');
const end = getEnemyPose(key, 15, 5, 8, 10 + FLIGHT_MIN_MS * 3, 'bird');
assert.ok(!end.flying && end.x === 15, 'aterriza');
// Un monstruo normal que se aleja mucho aparece directamente
getEnemyPose('wolf-1', 5, 5, 10, 0, 'wolf');
assert.strictEqual(getEnemyPose('wolf-1', 15, 5, 10, 10, 'wolf').x, 15);
console.log('animals: OK');

// Variantes: caballos con distintos pelajes y pájaros de distintos colores, iguales para todos
{
    const { getLookVariant, hashString, LOOK_VARIANTS } = await import('../js/entities/MonsterLook.js');
    const { HORSE_COATS, BIRD_COLORS, VARIANT_LOOKS } = await import('../js/graphics/sprites/GodotEnemySprites.js');
    assert.strictEqual(hashString('abc'), 440920331, 'misma FNV-1a que el servidor');
    assert.deepStrictEqual(LOOK_VARIANTS, VARIANT_LOOKS);
    assert.strictEqual(getLookVariant({ look: 'horse', variant: 3 }), 3);
    assert.strictEqual(getLookVariant({ look: 'horse', instanceId: 'abc' }), 440920331 % 6, 'sin variant se deduce del instanceId');
    assert.strictEqual(getLookVariant({ look: 'cow', variant: 2 }), null);
    const fillsOf = (lk, v) => {
        const fills = [];
        drawCreature({ set fillStyle(x) { fills.push(x); }, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, arc() {}, stroke() {}, set strokeStyle(x) {}, set lineWidth(x) {} }, lk, v);
        return fills;
    };
    HORSE_COATS.forEach(([body], v) => assert.ok(fillsOf('horse', v).includes(body), `pelaje ${v}`));
    BIRD_COLORS.forEach(([body], v) => assert.ok(fillsOf('bird', v).includes(body), `color ${v}`));
    assert.strictEqual(new Set(HORSE_COATS.map(c => c[0])).size, HORSE_COATS.length);
    assert.strictEqual(new Set(BIRD_COLORS.map(c => c[0])).size, BIRD_COLORS.length);
}
