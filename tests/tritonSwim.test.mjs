// 🌊 Tritón nadador, caballito de mar y criaturas marinas (cliente web)
import assert from 'node:assert';
globalThis.Audio = class { play() { return Promise.resolve(); } pause() {} addEventListener() {} removeEventListener() {} load() {} };
const { gameState } = await import('../js/state.js');
const { TILES } = await import('../js/world/TileTypes.js');
const { canPlayerEnter, isSwimming } = await import('../js/systems/Boat.js');
const { togglePose, availablePoseButtons, dismountIfNoHorse, moveDelayFor } = await import('../js/systems/PoseSync.js');
const { roundAnimState } = await import('../js/graphics/sprites/RoundSprites.js');
const { getMonsterLook } = await import('../js/entities/MonsterLook.js');
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');

const W = TILES.WATER, G = TILES.GRASS;
gameState.map = [[G, G, W, W]];
const triton = { race: 'triton', x: 1, y: 0, inventory: [], equipped: {} };
const human = { race: 'human', x: 1, y: 0, inventory: [], equipped: {} };
gameState.player = human;
assert.strictEqual(canPlayerEnter(false, 2, 0), false, 'un humano sin barca no entra al mar');
gameState.player = triton;
assert.strictEqual(canPlayerEnter(false, 2, 0), true, 'el tritón entra al mar sin barca');
assert.strictEqual(isSwimming(triton), false);
triton.x = 2;
assert.strictEqual(isSwimming(triton), true);
assert.strictEqual(canPlayerEnter(true, 1, 0), true, 'y vuelve a tierra');
assert.strictEqual(roundAnimState({ swimming: true }).anim, 'swim');
assert.strictEqual(roundAnimState({ swimming: true, moving: true }).anim, 'swim:walk');
assert.strictEqual(roundAnimState({}).anim, 'idle', 'en tierra, animación normal');

// Caballito de mar: montura del tritón en el agua
assert.ok(ITEM_TYPES.SEAHORSE);
assert.ok(/No tienes caballito/.test(togglePose(triton, 'ride', { sailing: true, swimming: true })));
triton.inventory = [{ type: 'SEAHORSE', quantity: 1 }];
assert.deepStrictEqual(availablePoseButtons(triton), ['sleep', 'ride']);
assert.ok(/caballito de mar/.test(togglePose(triton, 'ride', { sailing: true, swimming: true })));
assert.strictEqual(triton.pose, 'ride');
assert.strictEqual(roundAnimState({ swimming: true, pose: 'ride', moving: true }).anim, 'sride:walk');
assert.ok(moveDelayFor(triton, 200, true) < 200, 'montado nada más rápido');
assert.strictEqual(dismountIfNoHorse(triton, true), false);
assert.strictEqual(dismountIfNoHorse(triton, false), true, 'en tierra se baja del caballito');
assert.ok(/solo nada por el mar/.test(togglePose(triton, 'ride', {})));
human.inventory = [{ type: 'SEAHORSE', quantity: 1 }];
assert.deepStrictEqual(availablePoseButtons(human), ['sleep'], 'solo el tritón lo monta');

assert.deepStrictEqual([43, 44, 45].map(id => getMonsterLook({ npcTypeId: id })), ['seahorse', 'jellyfish', 'sea_turtle']);
console.log('✅ tritonSwim OK');
