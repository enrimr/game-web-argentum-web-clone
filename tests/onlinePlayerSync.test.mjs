// Jugadores online: movimientos aplicados una vez por fotograma y sin pintar/interpolar fuera de vista
import assert from 'assert';
import fs from 'fs';
import { OnlinePlayer } from '../js/entities/OnlinePlayer.js';
import {
    queuePlayerMove, pendingMoveCount, clearPendingMoves, flushPlayerMoves,
    isPlayerInView, getVisibleOnlinePlayers, updateOnlinePlayers
} from '../js/core/OnlinePlayerSync.js';

const mk = (id, x, y, map = 'm1') => new OnlinePlayer({ socketId: id, username: id, position: { x, y, map } });
const view = { currentMap: 'm1', camera: { x: 0, y: 0 }, viewWidth: 10, viewHeight: 8 };

// Cola: varios pasos entre fotogramas -> solo cuenta el último; desconocidos se ignoran
const players = new Map([['a', mk('a', 2, 2)], ['b', mk('b', 50, 50)]]);
queuePlayerMove('a', { x: 3, y: 2 });
queuePlayerMove('a', { x: 4, y: 2 });
queuePlayerMove('zz', { x: 1, y: 1 });
queuePlayerMove('b', null);
assert.strictEqual(pendingMoveCount(), 2);
assert.strictEqual(players.get('a').targetX, 2, 'no se aplica hasta el fotograma');
assert.strictEqual(flushPlayerMoves(players), 1);
assert.strictEqual(pendingMoveCount(), 0);
assert.strictEqual(players.get('a').targetX, 4);
assert.strictEqual(flushPlayerMoves(players), 0);

// Vista
assert.ok(isPlayerInView({ x: 9.5, y: 7.5 }, view.camera, 10, 8, 0));
assert.ok(isPlayerInView({ x: -0.5, y: 0 }, view.camera, 10, 8, 0), 'medio dentro por el borde');
assert.ok(!isPlayerInView({ x: 10, y: 0 }, view.camera, 10, 8, 0));
assert.ok(!isPlayerInView({ x: 20, y: 20, targetX: 20, targetY: 20 }, view.camera, 10, 8));
assert.ok(isPlayerInView({ x: 12, y: 3, targetX: 9, targetY: 3 }, view.camera, 10, 8, 0), 'entrando: su destino es visible');

// Qué se pinta: mismo mapa, no oculto, dentro de la vista
const all = new Map([
    ['in', mk('in', 3, 3)], ['out', mk('out', 40, 3)],
    ['other', mk('other', 3, 3, 'm2')], ['hidden', Object.assign(mk('hidden', 4, 4), { isHidden: true })]
]);
assert.deepStrictEqual(getVisibleOnlinePlayers(all, view).map(e => e[0]), ['in']);

// Actualización por fotograma: interpola visibles, fuera de vista y otros mapas saltan a destino
clearPendingMoves();
queuePlayerMove('in', { x: 4, y: 3 });
queuePlayerMove('out', { x: 41, y: 3 });
queuePlayerMove('other', { x: 4, y: 3 });
const r = updateOnlinePlayers(all, view);
assert.deepStrictEqual(r, { applied: 3, interpolated: 1, snapped: 2 });
assert.ok(all.get('in').x > 3 && all.get('in').x < 4, 'visible: movimiento suave');
assert.strictEqual(all.get('out').x, 41);
assert.strictEqual(all.get('other').x, 4);
// Quietos: no hacen nada
for (let i = 0; i < 200; i++) updateOnlinePlayers(all, view);
assert.strictEqual(all.get('in').x, 4);
assert.deepStrictEqual(updateOnlinePlayers(all, view), { applied: 0, interpolated: 0, snapped: 0 });

// Cableado en el cliente
const game = fs.readFileSync(new URL('../js/core/Game.js', import.meta.url), 'utf8');
const handler = game.slice(game.indexOf("socketClient.on('player_moved'"), game.indexOf("socketClient.on('hide_result'"));
assert.match(handler, /queuePlayerMove\(/);
assert.doesNotMatch(handler, /updatePosition\(/, 'no se aplica al llegar el mensaje');
assert.match(game, /clearPendingMoves\(\)/);
const mm = fs.readFileSync(new URL('../js/core/MultiplayerManager.js', import.meta.url), 'utf8');
assert.match(mm, /updateOnlinePlayers\(/);
const rc = fs.readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
assert.match(rc, /getVisibleOnlinePlayers\(/);

console.log('✅ onlinePlayerSync tests OK');
