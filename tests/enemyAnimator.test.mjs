// Animación procedimental de monstruos
// Ejecutar: node tests/enemyAnimator.test.mjs
import assert from 'assert';
import { getEnemyPose, notifyEnemyAttack, resetEnemyAnimation, getMotionStyle, MOVE_DURATION, HIT_DURATION, ATTACK_DURATION } from '../js/graphics/renderers/EnemyAnimator.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// Desplazamiento suave entre casillas
let p = getEnemyPose('a', 5, 5, 10, 1000);
assert.strictEqual(p.x, 5); assert.strictEqual(p.moving, false);
p = getEnemyPose('a', 6, 5, 10, 2000);
assert(near(p.x, 5) && p.moving, 'empieza en la casilla anterior');
p = getEnemyPose('a', 6, 5, 10, 2000 + MOVE_DURATION / 2);
assert(p.x > 5 && p.x < 6, 'a mitad de camino');
assert(p.offsetY < 0, 'da un paso (se eleva)');
assert.strictEqual(p.facing, 1);
p = getEnemyPose('a', 6, 5, 10, 2000 + MOVE_DURATION + 1);
assert.strictEqual(p.x, 6); assert.strictEqual(p.moving, false);
// Mira hacia la izquierda al volver
p = getEnemyPose('a', 5, 5, 10, 3000);
assert.strictEqual(p.facing, -1);

// Teletransporte (respawn lejos): sin deslizarse
p = getEnemyPose('a', 30, 30, 10, 4000);
assert.strictEqual(p.x, 30); assert.strictEqual(p.y, 30);

// Daño: destello que se apaga
p = getEnemyPose('a', 30, 30, 6, 5000);
assert(p.flash > 0.9);
p = getEnemyPose('a', 30, 30, 6, 5000 + HIT_DURATION + 1);
assert.strictEqual(p.flash, 0);

// Ataque: embestida hacia el objetivo y vuelta
notifyEnemyAttack('a', 31, 30, 6000);
p = getEnemyPose('a', 30, 30, 6, 6000 + ATTACK_DURATION * 0.6);
assert(p.offsetX > 3, 'se lanza hacia la derecha');
p = getEnemyPose('a', 30, 30, 6, 6000 + ATTACK_DURATION + 1);
assert(Math.abs(p.offsetX) < 0.01);

// Estado por objeto (enemigos offline) y reinicio
const obj = {};
p = getEnemyPose(obj, 1, 1, 5, 0);
p = getEnemyPose(obj, 2, 1, 5, 10);
assert(p.moving);
resetEnemyAnimation(obj);
p = getEnemyPose(obj, 2, 1, 5, 20);
assert(!p.moving);

// Estilos y respiración acotada
assert.strictEqual(getMotionStyle('bat'), 'hover');
assert.strictEqual(getMotionStyle('wolf'), 'gallop');
assert.strictEqual(getMotionStyle('orc'), 'walk');
for (let t = 0; t < 3000; t += 97) {
    const q = getEnemyPose('idle', 0, 0, 1, 100000 + t, 'orc');
    assert(Math.abs(q.scaleY - 1) < 0.05 && Math.abs(q.offsetY) < 0.01);
    const b = getEnemyPose('bat1', 0, 0, 1, 100000 + t, 'bat');
    assert(b.offsetY < 0, 'los voladores flotan');
}
console.log('enemyAnimator OK');
