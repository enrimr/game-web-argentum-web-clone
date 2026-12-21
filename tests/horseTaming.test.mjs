// Domar un caballo salvaje (online): la web manda tame_npc con el inventario y, si el servidor
// contesta horse: true + success, copia el inventario con el «Caballo» (sirve para /cabalgar).
// Ejecutar: node tests/horseTaming.test.mjs
import assert from 'assert';
const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, dispatchEvent() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { gameState } = await import('../js/state.js');
const socketClient = (await import('../js/api/SocketClient.js')).default;
const { tryTame } = await import('../js/ui/ProfessionMenu.js');
const { hasHorse, POSE_MISSING_MSG } = await import('../js/systems/PoseSync.js');

const handlers = {}, sent = [];
socketClient.socket = { connected: true, on: (ev, fn) => { handlers[ev] = fn; }, off() {}, emit: (ev, d) => sent.push([ev, d]) };
const p = gameState.player;
Object.assign(p, { x: 10, y: 10, map: 1, inventory: [{ itemId: 'GOFIO', quantity: 3 }] });
p.skills = p.skills || {};
gameState.syncedNPCs = new Map([['npc_h', { instanceId: 'npc_h', name: 'Caballo', x: 11, y: 10, map: 1, hp: 60 }]]);

// Falta Domar: no cambia el inventario
assert.strictEqual(tryTame(), 'sent');
assert.strictEqual(sent[0][0], 'tame_npc');
assert.strictEqual(sent[0][1].instanceId, 'npc_h');
assert.ok(Array.isArray(sent[0][1].inventory), 'manda el inventario');
handlers.tame_result({ instanceId: 'npc_h', success: false, horse: true, reason: 'low_skill', required: 30, taming: 5, name: 'Caballo' });
assert.ok(!hasHorse(p));

// Clase que no puede domar caballos: tampoco cambia el inventario
tryTame();
handlers.tame_result({ instanceId: 'npc_h', success: false, horse: true, reason: 'class_cannot', name: 'Caballo' });
assert.ok(!hasHorse(p));

// El frontal ya bloquea a las clases que no doman caballos: no llega a pedirlo al servidor
const prevClass = p.class, nSent = sent.length;
for (const cls of ['PIRATE', 'shapeshifter', 'Ladrón', 'bandido']) {
    p.class = cls;
    assert.strictEqual(tryTame(), 'class_cannot', cls);
}
// Tampoco doman otros animales o criaturas (ni sin nada cerca)
gameState.syncedNPCs.set('npc_w', { instanceId: 'npc_w', name: 'Perro salvaje', x: 9, y: 10, map: 1, hp: 30 });
p.class = 'pirata';
assert.strictEqual(tryTame(), 'class_cannot', 'pirata con perro cerca');
gameState.syncedNPCs.delete('npc_w');
assert.strictEqual(sent.length, nSent, 'no manda tame_npc');
const { canClassTame } = await import('../js/systems/ProfessionCrafting.js');
for (const cls of ['PIRATE', 'trampantojo', 'THIEF', 'bandido']) assert.ok(!canClassTame(cls), cls);
for (const cls of ['MAGE', 'druida', 'ASSASSIN', 'WARRIOR']) assert.ok(canClassTame(cls), cls);
p.class = 'MAGE';
assert.strictEqual(tryTame(), 'sent', 'el mago sí puede intentarlo');
handlers.tame_result({ instanceId: 'npc_h', success: false, horse: true, reason: 'low_skill', required: 30, taming: 5, name: 'Caballo' });
p.class = prevClass;

// Domado: el caballo llega en el inventario del servidor
tryTame();
handlers.tame_result({ instanceId: 'npc_h', success: true, horse: true, name: 'Caballo', itemId: 'HORSE',
  inventory: [{ slot: 1, itemId: 'GOFIO', quantity: 3 }, { slot: 2, itemId: 'HORSE', quantity: 1 }] });
assert.ok(hasHorse(p), 'ya puede cabalgar');
assert.ok(/doma/i.test(POSE_MISSING_MSG.no_horse), 'el aviso sin caballo menciona domar');

console.log('✅ horseTaming OK');
process.exit(0);
