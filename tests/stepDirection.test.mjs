// Diagonales en la rejilla: pasos alternos vertical/horizontal
// Ejecutar: node tests/stepDirection.test.mjs
import assert from 'assert';
import { chooseStep } from '../js/core/StepDirection.js';

assert.strictEqual(chooseStep({}), null);
assert.deepStrictEqual(chooseStep({ up: true }), { dx: 0, dy: -1, dir: 'up', axis: 'y', facing: 'up' });
assert.deepStrictEqual(chooseStep({ right: true }, 'x'), { dx: 1, dy: 0, dir: 'right', axis: 'x', facing: 'right' });
// Diagonal arriba-derecha: alterna según el último paso
assert.strictEqual(chooseStep({ up: true, right: true }, null).dir, 'up');
assert.strictEqual(chooseStep({ up: true, right: true }, 'y').dir, 'right');
assert.strictEqual(chooseStep({ up: true, right: true }, 'x').dir, 'up');
// Simulación de 6 pasos: 3 arriba y 3 a la derecha → diagonal real
let axis = null, x = 0, y = 0;
for (let i = 0; i < 6; i++) { const s = chooseStep({ down: true, left: true }, axis); x += s.dx; y += s.dy; axis = s.axis; }
assert.deepStrictEqual([x, y], [-3, 3]);
// Pared: si el paso que toca está bloqueado, se da el otro
const blockedUp = s => s.dy !== -1;
assert.strictEqual(chooseStep({ up: true, right: true }, 'x', blockedUp).dir, 'right');
// Los dos bloqueados: se mantiene el que tocaba (gira hacia él)
assert.strictEqual(chooseStep({ up: true, right: true }, 'x', () => false).dir, 'up');
// En diagonal mira siempre al lado horizontal: no se gira en cada paso
const facings = new Set();
axis = null;
for (let i = 0; i < 6; i++) { const s = chooseStep({ up: true, left: true }, axis, () => true); facings.add(s.facing); axis = s.axis; }
assert.deepStrictEqual([...facings], ['left']);
// Con el lado horizontal bloqueado (resbala por una pared) mira hacia donde avanza
const blockedRight = s => s.dx !== 1;
const slide = chooseStep({ up: true, right: true }, 'y', blockedRight);
assert.strictEqual(slide.dir, 'up');
assert.strictEqual(slide.facing, 'up');
console.log('stepDirection OK');
