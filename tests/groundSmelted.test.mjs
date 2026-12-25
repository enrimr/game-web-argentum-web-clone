// Lingotes en el suelo en el modo online: los tira y los devuelve el servidor (ground_drop / ground_pickup).
// Ejecutar: node tests/groundSmelted.test.mjs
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
const { dropItem } = await import('../js/systems/Inventory.js');

gameState.player.inventory = [{ type: 'IRON_INGOT', quantity: 5 }, { type: 'WOOD', quantity: 2 }];
gameState.player.x = 10; gameState.player.y = 10;
gameState.objects = [];

// Sin conexión: se tira en local como siempre
gameState.isOnline = false;
assert.strictEqual(gs.isServerGroundItem('IRON_INGOT'), false);
assert.ok(dropItem(0, 1));
assert.strictEqual(gameState.player.inventory[0].quantity, 4);
assert.strictEqual(gameState.objects.length, 1);
assert.strictEqual(gameState.objects[0].thrownByMe, true, 'lo tirado sin conexión queda marcado para el hada');
gameState.objects = [];

// Online: se pide al servidor y no se toca nada hasta que responde
const sent = [];
const prevSocket = socketClient.socket;
socketClient.socket = { connected: true, emit: (...a) => sent.push(a), on() {} };
gameState.isOnline = true;
assert.ok(dropItem(0, 3));
assert.strictEqual(sent[0][0], 'ground_drop');
assert.deepStrictEqual([sent[0][1].itemId, sent[0][1].qty], ['IRON_INGOT', 3]);
assert.strictEqual(gameState.player.inventory[0].quantity, 4, 'espera al servidor');
assert.strictEqual(gameState.objects.length, 0);
// Online todo se tira por el servidor (no acepta objetos sin origen), también la madera
assert.strictEqual(gs.isServerGroundItem('WOOD'), true);

// Respuesta: inventario del servidor y montón en el suelo con su id
gs.applyGroundDropped({ dropId: 'g1', itemId: 'IRON_INGOT', qty: 3, x: 10, y: 10,
    inventory: [{ slot: 1, itemId: 'IRON_INGOT', quantity: 1 }, { slot: 2, itemId: 'WOOD', quantity: 2 }] });
assert.deepStrictEqual(gameState.player.inventory.map(i => [i.type, i.quantity]), [['IRON_INGOT', 1], ['WOOD', 2]]);
assert.deepStrictEqual(gameState.objects[0], { type: 'item', x: 10, y: 10, itemType: 'IRON_INGOT', quantity: 3, groundDropId: 'g1', thrownByMe: true });

// Su hada no lo trae: el servidor lo rechaza (own_drop) y queda en el suelo sin aviso
gs.applyGroundPickupFailed({ dropId: 'g1', reason: 'own_drop' });
assert.strictEqual(gameState.objects.length, 1);
// Recoger a mano lo pide al servidor
assert.ok(gs.requestGroundPickup(gameState.objects[0]));
assert.deepStrictEqual([sent[1][0], sent[1][1].dropId], ['ground_pickup', 'g1']);
// Lejos: sigue en el suelo
gs.applyGroundPickupFailed({ dropId: 'g1', reason: 'too_far', inventory: [{ slot: 1, itemId: 'IRON_INGOT', quantity: 1 }] });
assert.strictEqual(gameState.objects.length, 1);
// Recogido: vuelve al inventario y desaparece del suelo
gs.applyGroundPicked({ dropId: 'g1', itemId: 'IRON_INGOT', qty: 3, inventory: [{ slot: 1, itemId: 'IRON_INGOT', quantity: 4 }] });
assert.strictEqual(gameState.objects.length, 0);
assert.strictEqual(gameState.player.inventory[0].quantity, 4);
// El servidor ya no lo conoce (reconexión): se quita del suelo
gameState.objects.push({ type: 'item', x: 1, y: 1, itemType: 'GOLD_INGOT', quantity: 1, groundDropId: 'g9' });
gs.applyGroundPickupFailed({ dropId: 'g9', reason: 'unknown' });
assert.strictEqual(gameState.objects.length, 0);

// Suelo compartido: lo que tiran otros jugadores del mapa también se ve y se puede recoger
gameState.currentMap = 'town';
gameState.objects = [{ type: 'tree', x: 3, y: 3 }];
gs.applyGroundItems({ map: 'town', items: [{ dropId: 'o1', itemId: 'WOOD', qty: 2, map: 'town', x: 5, y: 5 }] });
assert.deepStrictEqual(gameState.objects.map(o => o.groundDropId || o.type), ['tree', 'o1']);
gs.applyGroundItemAdded({ dropId: 'o2', itemId: 'IRON_INGOT', qty: 1, map: 'town', x: 6, y: 5 });
gs.applyGroundItemAdded({ dropId: 'x1', itemId: 'WOOD', qty: 1, map: 'forest', x: 6, y: 5 });
assert.deepStrictEqual(gameState.objects.map(o => o.groundDropId || o.type), ['tree', 'o1', 'o2']);
assert.ok(!gameState.objects.some(o => o.thrownByMe), 'lo de otros jugadores sí lo trae el hada');
// Al entrar al mapa, el servidor marca los que tiró este jugador (mine)
gs.applyGroundItems({ map: 'cueva', items: [{ dropId: 'm1', itemId: 'WOOD', qty: 1, map: 'cueva', x: 1, y: 1, mine: true }] });
gameState.currentMap = 'cueva'; gs.syncGroundObjects();
assert.strictEqual(gameState.objects.find(o => o.groundDropId === 'm1').thrownByMe, true);
gameState.currentMap = 'town'; gameState.objects = [{ type: 'tree', x: 3, y: 3 }]; gs.syncGroundObjects();
assert.ok(gs.requestGroundPickup(gameState.objects[1]));
assert.deepStrictEqual([sent.at(-1)[0], sent.at(-1)[1].dropId], ['ground_pickup', 'o1']);
// Otro lo recoge antes: desaparece
gs.applyGroundItemRemoved({ dropId: 'o2', map: 'town' });
assert.deepStrictEqual(gameState.objects.map(o => o.groundDropId || o.type), ['tree', 'o1']);
// Al regenerar los objetos del mapa (cambio de mapa) se vuelven a poner los del suelo
gameState.objects = [{ type: 'tree', x: 3, y: 3 }];
gs.syncGroundObjects();
assert.deepStrictEqual(gameState.objects.map(o => o.groundDropId || o.type), ['tree', 'o1']);
gameState.currentMap = 'forest';
gameState.objects = [];
gs.syncGroundObjects();
assert.deepStrictEqual(gameState.objects.map(o => o.groundDropId), ['x1']);

// Botín de monstruos: cae al suelo (ground_item_added), no al inventario; se recoge y cuenta para las misiones
{
    const { resolveQuest } = await import('../js/systems/SideQuests.js');
    gameState.currentMap = 'bosque';
    gameState.objects = [];
    gameState.player.inventory = [];
    const said = [];
    const msg = gs.announceGroundLoot({ npcName: 'Lobo Salvaje', onGround: true, items: [{ itemId: 'PELT', amount: 2 }] }, (t, m) => said.push(m));
    assert.ok(msg.includes('suelo') && msg.includes('Lobo Salvaje'));
    assert.strictEqual(gameState.player.inventory.length, 0, 'el botín no va al inventario');
    assert.strictEqual(gs.announceGroundLoot({ items: [] }, () => {}), null);
    gs.applyGroundItemAdded({ dropId: 'loot1', itemId: 'PELT', qty: 2, map: 'bosque', x: 4, y: 4 });
    assert.deepStrictEqual(gameState.objects[0], { type: 'item', x: 4, y: 4, itemType: 'PELT', quantity: 2, groundDropId: 'loot1' });
    const quest = { id: 'q', objective: 'collect', itemId: 'PELT', count: 5, status: 'active', progress: 0 };
    assert.strictEqual(resolveQuest(quest).progress, 0);
    assert.ok(gs.requestGroundPickup(gameState.objects[0]));
    assert.deepStrictEqual([sent.at(-1)[0], sent.at(-1)[1].dropId], ['ground_pickup', 'loot1']);
    gs.applyGroundPicked({ dropId: 'loot1', itemId: 'PELT', qty: 2, inventory: [{ slot: 0, itemId: 'PELT', quantity: 2 }] });
    assert.strictEqual(gameState.objects.length, 0);
    assert.strictEqual(resolveQuest(quest).progress, 2, 'las pieles recogidas cuentan para la misión');
}

socketClient.socket = prevSocket;
console.log('✅ groundSmelted OK');
