// Guardias online: NPC.update aplica las posiciones que manda el servidor (guards_state / guard_moved)
// Ejecutar: node tests/guards.test.mjs
import assert from 'assert';
import { NPC } from '../js/entities/NPC.js';

const guard = new NPC('guard_city', 22, 2, 'newbie_city');
guard.mapIndex = 0;
const gameState = { isOnline: true, guardState: { map: 'newbie_city', positions: { 0: { x: 20, y: 4 } } } };
guard.update(0, gameState);
assert.deepStrictEqual([guard.x, guard.y], [20, 4], 'aplica la posición del servidor');
gameState.guardState = { map: 'otro', positions: { 0: { x: 1, y: 1 } } };
guard.update(0, gameState);
assert.deepStrictEqual([guard.x, guard.y], [20, 4], 'ignora otros mapas');
const merchant = new NPC('guard_city', 5, 5, 'newbie_city');
merchant.update(0, { isOnline: true, guardState: { map: 'newbie_city', positions: { 0: { x: 9, y: 9 } } } });
assert.deepStrictEqual([merchant.x, merchant.y], [5, 5], 'sin mapIndex no se mueve');
console.log('✅ guards.test: OK');
