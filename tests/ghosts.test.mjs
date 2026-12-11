// Los fantasmas (jugadores/bots muertos) se pueden atravesar
// Ejecutar: node tests/ghosts.test.mjs
import assert from 'assert';
import { isGhostEntity } from '../js/core/Ghosts.js';
import { NPC } from '../js/entities/NPC.js';

assert.strictEqual(isGhostEntity({ isGhost: true }), true);
assert.strictEqual(isGhostEntity({ isAlive: false }), true);
assert.strictEqual(isGhostEntity({ isGhost: false, isAlive: true }), false);
assert.strictEqual(isGhostEntity(null), false);

const npc = new NPC('guard_city', 5, 5, 'newbie_city');
const gs = { player: { x: 6, y: 5, isGhost: false }, npcs: [npc], enemies: [] };
assert.strictEqual(npc.canMoveTo(6, 5, gs), false, 'un jugador vivo bloquea');
gs.player.isGhost = true;
assert.strictEqual(npc.canMoveTo(6, 5, gs), true, 'un jugador fantasma no bloquea');
console.log('✅ ghosts.test: OK');
