// Guardias online: NPC.update aplica las posiciones que manda el servidor (guards_state / guard_moved)
// Ejecutar: node tests/guards.test.mjs
import assert from 'assert';
import { NPC } from '../js/entities/NPC.js';

const guard = new NPC('guard_city', 22, 2, 'newbie_city');
guard.mapIndex = 0;
const gameState = { isOnline: true, guardState: { map: 'newbie_city', positions: { 0: { x: 20, y: 4 } } } };
guard.update(0, gameState);
assert.deepStrictEqual([guard.x, guard.y], [20, 4], 'aplica la posición del servidor');
gameState.guardState = { map: 'otro', positions: { 0: { x: 1, y: 1 } } };
guard.update(0, gameState);
assert.deepStrictEqual([guard.x, guard.y], [20, 4], 'ignora otros mapas');
const merchant = new NPC('guard_city', 5, 5, 'newbie_city');
merchant.update(0, { isOnline: true, guardState: { map: 'newbie_city', positions: { 0: { x: 9, y: 9 } } } });
assert.deepStrictEqual([merchant.x, merchant.y], [5, 5], 'sin mapIndex no se mueve');
console.log('✅ guards.test: OK');

// Online: el guardia ataca en local a los bots malvados adyacentes (los bots solo existen en el cliente)
{
    const g = new NPC('guard_city', 10, 10, 'newbie_city');
    const deps = { shouldGuardAttack: (f) => f === 'criminal', botEnterGhostMode: (b) => { b.isGhost = true; } };
    const evil = { name: 'Malo', faction: 'criminal', x: 11, y: 10, currentMap: 'newbie_city', hp: 1000, isGhost: false };
    const good = { name: 'Bueno', faction: 'ciudadano', x: 10, y: 11, currentMap: 'newbie_city', hp: 1000, isGhost: false };
    const far = { name: 'Lejos', faction: 'criminal', x: 15, y: 10, currentMap: 'newbie_city', hp: 1000, isGhost: false };
    const gs = { isOnline: true, bots: [good, far, evil] };
    assert.strictEqual(await g.attackAdjacentBots(gs, deps), evil, 'ataca al bot malvado adyacente');
    assert.ok(evil.hp < 1000 && good.hp === 1000 && far.hp === 1000, 'solo daña al adyacente malvado');
    assert.strictEqual(await g.attackAdjacentBots(gs, deps), null, 'respeta la cadencia de ataque');
    g.lastBotAttackTime = 0;
    evil.hp = 1;
    await g.attackAdjacentBots(gs, deps);
    assert.ok(evil.isGhost, 'el bot muere y pasa a fantasma');
    console.log('✅ guards.test (bots online): OK');
}
