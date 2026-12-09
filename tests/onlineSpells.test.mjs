// Hechizos en partida online: se envían al servidor (monstruos sincronizados y guardias)
// Ejecutar: node tests/onlineSpells.test.mjs
import assert from 'assert';

// Stubs mínimos de navegador para poder cargar los módulos en Node
const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { castSpell, addSpellToPlayer, isServerGuard, serverGuardId } = await import('../js/systems/MagicSystem.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');

const sent = [];
socketClient.socket = { connected: true, emit: (ev, data) => sent.push({ ev, data }) };

Object.assign(gameState, { isOnline: true, currentMap: 'newbie_city', enemies: [], npcs: [], syncedNPCs: new Map() });
Object.assign(gameState.player, { x: 10, y: 10, mana: 1000, maxMana: 1000, hp: 50, maxHp: 100, skills: { MAGIC: 100 }, isGhost: false });
let offset = 0;
const realNow = Date.now;
Date.now = () => realNow() + offset;
const tick = () => { offset += 100000; };
const realRandom = Math.random;
Math.random = () => 0; // el lanzamiento nunca falla

for (const k of ['MAGIC_ARROW', 'PARALYZE', 'ANTIDOTE']) addSpellToPlayer(k);

const wolf = { instanceId: 'npc_1', name: 'Lobo', x: 12, y: 10, map: 'newbie_city', isAlive: true, behavior: { hostile: true, attackable: true } };
gameState.syncedNPCs.set('npc_1', wolf);

// Daño a un monstruo del servidor -> attack_npc con spellId
assert.ok(castSpell('MAGIC_ARROW', wolf), 'lanza Flecha Mágica sobre el monstruo online');
let last = sent.at(-1);
assert.strictEqual(last.ev, 'attack_npc');
assert.deepStrictEqual(last.data, { instanceId: 'npc_1', weaponType: 'magic', position: { x: 10, y: 10 }, spellId: 'MAGIC_ARROW' });

// Parálisis -> cast_status_spell
tick();
assert.ok(castSpell('PARALYZE', wolf));
assert.deepStrictEqual(sent.at(-1), { ev: 'cast_status_spell', data: { instanceId: 'npc_1', spellId: 'PARALYZE' } });

// Fuera de alcance / no hostil: no se envía nada
const n = sent.length;
const far = { ...wolf, instanceId: 'npc_2', x: 40 };
gameState.syncedNPCs.set('npc_2', far);
tick();
assert.ok(!castSpell('MAGIC_ARROW', far), 'fuera de alcance');
const friendly = { ...wolf, instanceId: 'npc_3', behavior: { hostile: false, attackable: false } };
gameState.syncedNPCs.set('npc_3', friendly);
tick();
assert.ok(!castSpell('MAGIC_ARROW', friendly), 'no hostil');
assert.strictEqual(sent.length, n);

// Con poca vida sí se le puede atacar; con 0 (ya muerto) no
const weak = { ...wolf, instanceId: 'npc_4', hp: 3, maxHp: 100 };
gameState.syncedNPCs.set('npc_4', weak);
tick();
assert.ok(castSpell('MAGIC_ARROW', weak), 'flecha mágica sobre un monstruo con poca vida');
const dead = { ...wolf, instanceId: 'npc_5', hp: 0, maxHp: 100 };
gameState.syncedNPCs.set('npc_5', dead);
tick();
const n2 = sent.length;
assert.ok(!castSpell('MAGIC_ARROW', dead), 'no se lanza sobre un monstruo con 0 de vida');
assert.strictEqual(sent.length, n2);

// Guardia de ciudad online -> instanceId "mapa#índice"
const guard = { type: 'guard_city', name: 'Guardia', x: 11, y: 11, mapIndex: 3 };
gameState.npcs.push(guard);
assert.ok(isServerGuard(guard));
assert.strictEqual(serverGuardId(guard), 'newbie_city#3');
tick();
assert.ok(castSpell('MAGIC_ARROW', guard), 'lanza sobre el guardia');
assert.deepStrictEqual(sent.at(-1).data.instanceId, 'newbie_city#3');

// Antídoto online: pide al servidor que cure el veneno
gameState.player.poisoned = true;
tick();
assert.ok(castSpell('ANTIDOTE', gameState.player));
assert.deepStrictEqual(sent.at(-1), { ev: 'cure_status', data: { effect: 'poisoned' } });
assert.strictEqual(gameState.player.poisoned, false);

// Offline: no se envía nada al servidor
gameState.isOnline = false;
const m = sent.length;
const enemy = { type: 'goblin', x: 11, y: 10, hp: 100 };
gameState.enemies.push(enemy);
tick();
assert.ok(castSpell('MAGIC_ARROW', enemy));
assert.ok(enemy.hp < 100 && sent.length === m, 'offline el daño es local');

Math.random = realRandom;
console.log('✅ onlineSpells.test: OK');
process.exit(0);
