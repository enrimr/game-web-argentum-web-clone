// Efectos de estado encima de cualquier sprite: daño físico, daño mágico, parálisis y veneno (propuesta 5)
// Ejecutar: node tests/statusFx.test.mjs
import assert from 'assert';
import fs from 'fs';

const { STATUS_FX, triggerHit, isParalyzed, applyStatusChange, getActiveStatusFx, statusOffset, statusTint, drawWithStatusFx } =
    await import('../js/graphics/renderers/StatusFx.js');

assert.deepStrictEqual(Object.keys(STATUS_FX).sort(), ['hitM', 'hitP', 'para', 'poison']);

// Sin estado: no hay efectos ni desplazamiento
const e = { facing: 'right' };
assert.deepStrictEqual(getActiveStatusFx(e, 1000), []);

// Avisos del servidor (npc_status_changed / player_status_broadcast)
assert.ok(applyStatusChange(e, { effect: 'paralyzed', active: true, duration: 2000 }, 1000));
assert.ok(isParalyzed(e, 2500) && !isParalyzed(e, 3001), 'la parálisis dura lo que dice el servidor');
applyStatusChange(e, { effect: 'paralyzed', active: true }, 0);
assert.strictEqual(e.paralyzedUntil, 5000, 'sin duración: 5 s');
applyStatusChange(e, { effect: 'paralyzed', active: false }, 100);
assert.ok(!isParalyzed(e, 100));
applyStatusChange(e, { effect: 'poisoned', active: true });
assert.strictEqual(e.poisoned, true);
assert.ok(!applyStatusChange(e, { effect: 'confused', active: true }), 'otros efectos se ignoran');
// Parálisis local (MagicSystem: debuffs.paralyzed)
assert.ok(isParalyzed({ debuffs: { paralyzed: { duration: 1000, startTime: 0 } } }, 500));

// Veneno en bucle de 8 fotogramas a 140 ms
let fx = getActiveStatusFx(e, 140 * 3);
assert.deepStrictEqual(fx.map(x => [x.id, x.f]), [['poison', 3]]);
assert.strictEqual(statusOffset(fx).dx, 1, 'vaivén del veneno');

// Golpe físico: una sola vez (6 x 70 ms), con retroceso contrario a donde mira
triggerHit(e, 'physical', 'right', 10000);
fx = getActiveStatusFx(e, 10000);
assert.deepStrictEqual(fx.map(x => x.id), ['poison', 'hitP']);
assert.strictEqual(statusOffset([{ id: 'hitP', f: 0, dir: 'right' }]).dx, -3);
assert.strictEqual(statusOffset([{ id: 'hitP', f: 0, dir: 'left' }]).dx, 3);
assert.ok(getActiveStatusFx(e, 10000 + 6 * 70).every(x => x.id !== 'hitP'), 'el golpe se acaba');
assert.strictEqual(e.hitFx, null);
triggerHit(e, 'magic', null, 0);
assert.strictEqual(e.hitFx.kind, 'hitM');

// Tintes de la propuesta
assert.deepStrictEqual(statusTint('hitP', 0), ['#ffffff', 0.85]);
assert.strictEqual(statusTint('hitM', 5)[1], 0);
assert.strictEqual(statusTint('para', 2)[0], '#fff4a8');

// Dibujo con un contexto falso: dibuja el personaje desplazado y las partículas encima
const calls = [];
const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (t, k) => (k in t ? t[k] : (...a) => calls.push([k, ...a])),
    set: (t, k, v) => { t[k] = v; return true; },
});
let drawn = 0;
const sprite = { width: 32, height: 32 };
drawWithStatusFx(ctx, { poisoned: true, paralyzedUntil: 99999, facing: 'down' }, sprite, 10, 20, () => drawn++, { now: 140 * 2 });
assert.strictEqual(drawn, 1, 'el personaje se dibuja una vez');
assert.ok(calls.some(c => c[0] === 'translate'), 'se desplaza el sprite');
assert.ok(calls.filter(c => c[0] === 'fillRect').length > 10, 'pinta partículas');
assert.strictEqual(calls.filter(c => c[0] === 'save').length, calls.filter(c => c[0] === 'restore').length, 'save/restore equilibrados');
calls.length = 0;
drawWithStatusFx(ctx, { facing: 'down' }, sprite, 0, 0, () => drawn++);
assert.deepStrictEqual(calls, [], 'sin estados no toca el contexto');

// Cliente: cualquier PNJ (no solo guardias) y aviso de veneno de otros jugadores
const game = fs.readFileSync(new URL('../js/core/Game.js', import.meta.url), 'utf8');
assert.ok(!/!data\.isGuard \|\| data\.effect !== 'paralyzed'/.test(game), 'ya no se filtra solo a guardias');
assert.ok(game.includes("socketClient.on('player_status_broadcast'"));
const sc = fs.readFileSync(new URL('../js/api/SocketClient.js', import.meta.url), 'utf8');
assert.ok(sc.includes("'player_status_broadcast'"), 'SocketClient reenvía el aviso');

console.log('✅ statusFx: todos los tests pasan');
