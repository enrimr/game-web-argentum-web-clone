// Web online: tocar a un guardia lo ataca (como en Godot); hablar es con el botón de acción
// Ejecutar: node tests/guardAttack.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { attackGuardFromClick, meleeGuardOnArrival, isServerGuard, resetGuardWarning } = await import('../js/core/GuardAttack.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');

const sent = [];
socketClient.socket = { connected: true, emit: (ev, data) => sent.push({ ev, data }) };

const guard = { name: 'Guardia', type: 'guard', mapIndex: 3, x: 11, y: 10 };
Object.assign(gameState, { isOnline: true, currentMap: 'newbie_city', npcs: [guard], enemies: [], syncedNPCs: new Map() });
Object.assign(gameState.player, { x: 10, y: 10, isGhost: false, criminalStatus: 0 });

assert.ok(isServerGuard(guard));

// Ciudadano: el primer toque solo avisa
assert.strictEqual(attackGuardFromClick(guard), 'warned');
assert.strictEqual(sent.length, 0);

// Segundo toque: golpe cuerpo a cuerpo con el ID "mapa#índice"
assert.strictEqual(attackGuardFromClick(guard), 'melee');
assert.deepStrictEqual(sent.at(-1), { ev: 'attack_npc', data: { instanceId: 'newbie_city#3', weaponType: 'melee', position: { x: 10, y: 10 } } });

// Con arco y a distancia -> ranged
guard.x = 15;
assert.strictEqual(attackGuardFromClick(guard, { hasRanged: true }), 'ranged');
assert.strictEqual(sent.at(-1).data.weaponType, 'ranged');

// Sin arco y lejos -> camina hasta él y al llegar golpea
let moved = null;
assert.strictEqual(attackGuardFromClick(guard, { moveTo: (x, y) => { moved = { x, y }; } }), 'move');
assert.deepStrictEqual(moved, { x: 15, y: 10 });
gameState.player.x = 14;
assert.ok(meleeGuardOnArrival(guard));
assert.strictEqual(sent.at(-1).data.instanceId, 'newbie_city#3');
guard.x = 20;
assert.ok(!meleeGuardOnArrival(guard), 'si se ha ido, no ataca');

// Criminal: sin aviso
resetGuardWarning();
gameState.player.criminalStatus = 50;
guard.x = 15;
assert.strictEqual(attackGuardFromClick(guard), 'melee');

// Fantasma: no ataca
gameState.player.isGhost = true;
assert.strictEqual(attackGuardFromClick(guard), 'ghost');
gameState.player.isGhost = false;

// Sin conexión: los guardias locales no son del servidor (sigue el diálogo)
gameState.isOnline = false;
assert.ok(!isServerGuard(guard));

console.log('✅ guardAttack.test.mjs OK');
