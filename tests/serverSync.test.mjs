// Contratos con el servidor: avisos de veneno/estado, dibujo de monstruos (look) y facciones comunes
// Ejecutar: node tests/serverSync.test.mjs
import assert from 'assert';

globalThis.window = globalThis.window || { addEventListener() {}, location: { hostname: 'localhost' } };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };

const { default: socketClient } = await import('../js/api/SocketClient.js');
const { getMonsterLook } = await import('../js/entities/MonsterLook.js');
const { toServerFaction, fromServerFaction, FACTIONS } = await import('../js/systems/Factions.js');

// 1) SocketClient reenvía los avisos del servidor que antes se perdían
const handlers = {};
const sent = [];
socketClient.socket = { connected: true, on: (ev, fn) => { handlers[ev] = fn; }, emit: (ev, data) => sent.push({ ev, data }) };
socketClient.setupEventListeners();
for (const ev of ['player_status_changed', 'player_poison_tick', 'npc_status_changed', 'faction_changed', 'player_faction_changed']) {
    assert(handlers[ev], `falta reenviar ${ev}`);
    let got = null;
    socketClient.on(ev, d => { got = d; });
    handlers[ev]({ ok: ev });
    assert.deepStrictEqual(got, { ok: ev }, ev);
}
// Poses: las mías se ignoran (ya las dibujo yo) salvo el rechazo del servidor (montar sin caballo)
{
    const poses = [], swings = [];
    socketClient.on('player_pose', d => poses.push(d));
    socketClient.on('player_swing', d => swings.push(d));
    socketClient.mySocketId = 'me';
    handlers.player_pose({ socketId: 'me', pose: 'sleep' });
    handlers.player_swing({ socketId: 'me', facing: 'up' });
    handlers.player_pose({ socketId: 'me', pose: null, reason: 'no_horse' });
    handlers.player_pose({ socketId: 'otro', pose: 'play' });
    assert.deepStrictEqual(poses.map(p => p.reason || p.pose), ['no_horse', 'play']);
    assert.strictEqual(swings.length, 0);
}

// 2) Dibujo de monstruos: manda el campo look del servidor; sin él, tabla por tipo
assert.strictEqual(getMonsterLook({ npcTypeId: 1, look: 'orc' }), 'orc');
assert.strictEqual(getMonsterLook({ npcTypeId: 7 }), 'orc');
assert.strictEqual(getMonsterLook({ npcTypeId: 8 }), 'wolf');
assert.strictEqual(getMonsterLook({ npcTypeId: 9 }), 'spider');
assert.strictEqual(getMonsterLook({ npcTypeId: 10 }), 'orc');

// 3) Facciones: misma lista que servidor y Godot
assert.deepStrictEqual(Object.values(FACTIONS).map(f => f.id).sort(), ['armada', 'caos', 'ciudadano', 'criminal', 'neutral']);
assert.strictEqual(toServerFaction('Ciudadano'), 'ciudadano');
assert.strictEqual(toServerFaction('Reino'), 'ciudadano');
assert.strictEqual(toServerFaction('Legión'), 'criminal');
assert.strictEqual(fromServerFaction('armada'), 'Armada');
sent.length = 0;
assert.strictEqual(socketClient.setFaction('caos'), true);
assert.deepStrictEqual(sent, [{ ev: 'set_faction', data: { faction: 'caos' } }]);

console.log('✅ serverSync: avisos de estado, look de monstruos y facciones OK');
