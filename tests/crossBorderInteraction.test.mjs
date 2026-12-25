// Continuous world: players, monsters/NPCs and ground items of the neighbour map that are drawn
// next to the border can be clicked/targeted (attack, talk, pick up) with their real ids.
import assert from 'assert';
import { gameState } from '../js/state.js';
import * as nb from '../js/world/NeighborMaps.js';
import { getEntityAtPosition } from '../js/core/EntityDetection.js';
import { canAttackSyncedNPC } from '../js/entities/MonsterLook.js';

gameState.isOnline = true;
gameState.currentMap = 'training_fields';
gameState.onlinePlayers = new Map();
gameState.syncedNPCs = new Map();
gameState.npcs = []; gameState.enemies = []; gameState.objects = []; gameState.bots = [];
gameState.map = null; gameState.doorLayer = null;

nb.applyNeighborView({ map: 'training_fields',
  players: [{ socketId: 's1', username: 'Ana', x: 5, y: -1 }],
  npcs: [{ instanceId: 'w1', name: 'Lobo', type: 'hostile', x: 6, y: 0, hp: 10, maxHp: 20, behavior: { hostile: true, attackable: true } },
         { instanceId: 'm1', name: 'Mercader', type: 'merchant', x: 8, y: -1, behavior: { hostile: false, attackable: false } }],
  items: [{ dropId: 'd1', itemId: 'IRON_INGOT', qty: 2, x: 7, y: 0 }] });

// Ids reales (los que espera el servidor), no los 'nb:' del pintado
assert.deepStrictEqual(nb.neighborPlayerTargets('training_fields').map(([id]) => id), ['s1']);
assert.deepStrictEqual(nb.neighborNPCTargets('training_fields').map(([id]) => id), ['w1', 'm1']);
assert.deepStrictEqual(nb.neighborPlayerTargets('newbie_city'), [], 'vista de otro mapa: nada');

// Tocar la casilla encuentra la entidad del otro lado (también fuera del mapa: y = -1)
const p = getEntityAtPosition(5, -1);
assert.deepStrictEqual([p.type, p.socketId, p.entity.isNeighbor], ['onlinePlayer', 's1', true]);
const w = getEntityAtPosition(6, 0);
assert.deepStrictEqual([w.type, w.instanceId], ['syncedNPC', 'w1']);
assert.ok(canAttackSyncedNPC(w.entity), 'monstruo vecino atacable');
const m = getEntityAtPosition(8, -1);
assert.ok(!canAttackSyncedNPC(m.entity), 'mercader: se habla con él');
const o = getEntityAtPosition(7, 0);
assert.deepStrictEqual([o.type, o.entity.groundDropId, o.entity.isNeighbor], ['object', 'd1', true]);
assert.strictEqual(getEntityAtPosition(9, -1), null);

// Lo de este mapa tiene prioridad sobre lo que se ve del vecino
gameState.syncedNPCs.set('own', { name: 'Propio', map: 'training_fields', x: 6, y: 0, isAlive: true });
assert.strictEqual(getEntityAtPosition(6, 0).instanceId, 'own');
gameState.syncedNPCs.clear();

// Recogido (por mí o por otro): deja de verse al momento
nb.removeNeighborDrop('d1');
assert.strictEqual(getEntityAtPosition(7, 0), null);

// Sin conexión no se busca al otro lado
gameState.isOnline = false;
assert.strictEqual(getEntityAtPosition(5, -1), null);

console.log('✅ crossBorderInteraction OK');
