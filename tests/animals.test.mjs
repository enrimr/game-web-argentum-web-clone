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
