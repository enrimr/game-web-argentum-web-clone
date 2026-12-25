// Tirar oro al suelo y recogerlo (online lo valida el servidor con ground_drop / ground_pickup e itemId GOLD).
// Ejecutar: node tests/goldDrop.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { gameState } = await import('../js/state.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');
const gs = await import('../js/systems/GroundSmelted.js');
const { dropGoldCommand } = await import('../js/ui/GoldDropDialog.js');

gameState.player.x = 3; gameState.player.y = 4;
gameState.player.gold = 50;
gameState.player.isGhost = false;
gameState.objects = [];
gameState.currentMap = 'plaza';

// Sin conexión: se deja un montón local
gameState.isOnline = false;
assert.ok(gs.requestGoldDrop(20).ok);
assert.strictEqual(gameState.player.gold, 30);
assert.deepStrictEqual(gameState.objects[0], { type: 'gold', x: 3, y: 4, amount: 20, thrownByMe: true });
gameState.objects = [];

// Cantidades inválidas: no se manda nada ni cambia el oro
const said = [];
for (const bad of [0, -1, 2.5, NaN, 31]) {
    const r = dropGoldCommand(bad, (t, m) => said.push(m));
    assert.strictEqual(r.ok, false, `cantidad ${bad}`);
}
assert.strictEqual(gameState.player.gold, 30);
assert.ok(said.some(m => m.includes('No tienes tanto oro')));
assert.ok(said.some(m => m.includes('entero')));

// Online: se pide al servidor y el oro no baja hasta que responde
const sent = [];
const prevSocket = socketClient.socket;
socketClient.socket = { connected: true, emit: (...a) => sent.push(a), on() {} };
gameState.isOnline = true;
assert.ok(gs.requestGoldDrop(10).pending);
assert.deepStrictEqual(sent.at(-1), ['ground_drop', { itemId: 'GOLD', qty: 10 }]);
assert.strictEqual(gameState.player.gold, 30, 'espera al servidor');
gs.applyGroundDropped({ dropId: 'g1', itemId: 'GOLD', qty: 10, map: 'plaza', x: 3, y: 4, gold: 20, inventory: [] });
assert.strictEqual(gameState.player.gold, 20);
assert.deepStrictEqual(gameState.objects.find(o => o.groundDropId === 'g1'), { type: 'gold', x: 3, y: 4, amount: 10, groundDropId: 'g1', thrownByMe: true });

// Oro de otro jugador / de un monstruo: se ve como montón de oro y se recoge por el servidor
gs.applyGroundItemAdded({ dropId: 'g2', itemId: 'GOLD', qty: 75, map: 'plaza', x: 5, y: 5 });
const pile = gameState.objects.find(o => o.groundDropId === 'g2');
assert.strictEqual(pile.type, 'gold');
assert.ok(gs.requestGroundPickup(pile));
assert.deepStrictEqual([sent.at(-1)[0], sent.at(-1)[1].dropId], ['ground_pickup', 'g2']);
gs.applyGroundPicked({ dropId: 'g2', itemId: 'GOLD', qty: 75, gold: 95, inventory: [] });
assert.strictEqual(gameState.player.gold, 95);
assert.ok(!gameState.objects.some(o => o.groundDropId === 'g2'));
// Fallo: el servidor manda su oro
gs.applyGroundPickupFailed({ dropId: 'g1', reason: 'too_far', gold: 95, inventory: [] });
assert.strictEqual(gameState.player.gold, 95);

// Aviso del botín con oro extra
const msg = gs.announceGroundLoot({ npcName: 'Dragón', items: [{ itemId: 'DRAGON_SCALE', amount: 2 }, { itemId: 'GOLD', amount: 120 }] }, () => {});
assert.ok(msg.includes('💰 120 de oro'), msg);

socketClient.socket = prevSocket;
console.log('✅ goldDrop OK');
