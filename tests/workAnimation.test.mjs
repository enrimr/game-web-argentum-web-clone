// Herramienta visible y animación periódica al trabajar (talar, pescar...)
// Ejecutar: node tests/workAnimation.test.mjs
import assert from 'assert';
import { getWorkToolKind, getWorkPose, drawWorkAnimation, WORK_PERIODS, getWorkIconProgress, CATCH_ICON_MS } from '../js/graphics/renderers/WorkAnimation.js';
import { OnlinePlayer } from '../js/entities/OnlinePlayer.js';

assert.strictEqual(getWorkToolKind('AXE_IRON'), 'axe');
assert.strictEqual(getWorkToolKind('PICKAXE'), 'pickaxe');
assert.strictEqual(getWorkToolKind('FISHING_ROD_GOOD'), 'rod');
assert.strictEqual(getWorkToolKind('CARPENTER_SAW'), 'saw');
assert.strictEqual(getWorkToolKind('SWORD'), null);

// El hachazo se repite cada periodo: levanta, golpea (con partículas) y vuelve
const P = WORK_PERIODS.axe;
const raised = getWorkPose('axe', P * 0.55).angle;
const hit = getWorkPose('axe', P * 0.7).angle;
assert(raised < 0 && hit > 1, 'levanta hacia atrás y golpea hacia delante');
assert(getWorkPose('axe', P * 0.75).impact > 0, 'partículas tras el golpe');
assert.strictEqual(getWorkPose('axe', P * 0.3).impact, 0);
assert.deepStrictEqual(getWorkPose('axe', 123), getWorkPose('axe', 123 + P * 4), 'es periódica');
assert(getWorkPose('rod', WORK_PERIODS.rod * 0.9).impact > 0, 'tirón de la caña');

// Dibujo: no falla y no dibuja nada sin herramienta de profesión
const calls = [];
const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (t, k) => k in t ? t[k] : (...a) => calls.push(k),
    set: (t, k, v) => { t[k] = v; return true; }
});
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
for (const tool of ['AXE', 'PICKAXE', 'FISHING_ROD', 'SHEARS', 'CARPENTER_SAW']) {
    for (const ms of [0, 400, 650, 2000]) {
        assert.strictEqual(drawWorkAnimation(ctx, { x: 0, y: 0 }, 32, { tool, resource: 'tree', dirX: -1, dirY: 0, startTime: 0, now: ms }), true);
    }
}
assert(calls.includes('rotate') && calls.includes('fill'));
assert(calls.includes('drawImage'), 'el golpe muestra un icono del inventario');
assert.strictEqual(drawWorkAnimation(ctx, { x: 0, y: 0 }, 32, { tool: 'SWORD' }), false);

// Jugadores online: el trabajo llega por evento y se borra al moverse
const op = new OnlinePlayer({ socketId: 's', username: 'u', position: { x: 5, y: 5, map: 'm' } });
assert.strictEqual(op.work, null);
op.setWork({ active: true, tool: 'AXE', resource: 'tree', dirX: 1, dirY: 0 });
assert.strictEqual(op.work.tool, 'AXE');
op.updatePosition(5, 5);
assert(op.work, 'misma casilla: sigue trabajando');
op.updatePosition(6, 5);
assert.strictEqual(op.work, null, 'al moverse deja de trabajar');
op.setWork({ active: false });
assert.strictEqual(op.work, null);
const joined = new OnlinePlayer({ socketId: 's2', username: 'v', position: { x: 1, y: 1, map: 'm' }, work: { active: true, tool: 'FISHING_ROD' } });
assert.strictEqual(joined.work.tool, 'FISHING_ROD', 'al entrar al mapa se ve si ya estaba pescando');

// El pez solo sale tras una captura real, no en cada tirón de la caña
const bite = getWorkPose('rod', WORK_PERIODS.rod * 0.9);
assert.strictEqual(getWorkIconProgress('rod', bite, { tool: 'FISHING_ROD' }, 1000), null, 'sin captura no hay pez');
assert.ok(getWorkIconProgress('rod', bite, { tool: 'FISHING_ROD', successAt: 1000 }, 1300) > 0, 'pez tras la captura');
assert.strictEqual(getWorkIconProgress('rod', bite, { tool: 'FISHING_ROD', successAt: 1000 }, 1000 + CATCH_ICON_MS), null, 'el pez desaparece');
assert.ok(getWorkIconProgress('axe', getWorkPose('axe', WORK_PERIODS.axe * 0.75), {}, 0) > 0, 'el hacha sigue igual');
const fisher = new OnlinePlayer({ socketId: 'f', username: 'f', position: { x: 0, y: 0, map: 'm' } });
fisher.setWork({ active: true, tool: 'FISHING_ROD', resource: 'fishing_spot', dirX: 1 });
const st = fisher.work.startTime;
assert.ok(!fisher.work.successAt);
fisher.setWork({ active: true, tool: 'FISHING_ROD', resource: 'fishing_spot', dirX: 1, caught: true });
assert.ok(fisher.work.successAt && fisher.work.startTime === st, 'captura de otro jugador sin reiniciar la animación');
console.log('✅ workAnimation OK');
