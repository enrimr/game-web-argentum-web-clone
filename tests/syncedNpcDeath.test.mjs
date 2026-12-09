// NPC del servidor muerto: no debe quedarse visible aunque falte el aviso npc_died
// Ejecutar: node tests/syncedNpcDeath.test.mjs
import assert from 'assert';

globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };

const { gameState } = await import('../js/state.js');
const { markSyncedNPCDead, isGoneNPCReason } = await import('../js/core/SyncedNPCs.js');

assert.ok(isGoneNPCReason('NPC ya está muerto'));
assert.ok(isGoneNPCReason('NPC no encontrado'));
assert.ok(!isGoneNPCReason('Demasiados ataques, espera un momento'));
assert.ok(!isGoneNPCReason(undefined));

const wolf = { instanceId: 'w1', hp: 3, isAlive: true };
gameState.syncedNPCs = new Map([['w1', wolf]]);
markSyncedNPCDead('w1', 0);
assert.strictEqual(wolf.isAlive, false);
assert.strictEqual(wolf.hp, 0);
await new Promise(r => setTimeout(r, 5));
assert.ok(!gameState.syncedNPCs.has('w1'), 'se quita del mapa');

// Si respawnea antes de que venza el borrado, no se borra el nuevo
const old = { instanceId: 'w2', hp: 1, isAlive: true };
gameState.syncedNPCs.set('w2', old);
markSyncedNPCDead('w2', 0);
const respawned = { instanceId: 'w2', hp: 50, isAlive: true };
gameState.syncedNPCs.set('w2', respawned);
await new Promise(r => setTimeout(r, 5));
assert.strictEqual(gameState.syncedNPCs.get('w2'), respawned);

markSyncedNPCDead('nope', 0); // no existe: no falla
console.log('✅ syncedNpcDeath OK');
