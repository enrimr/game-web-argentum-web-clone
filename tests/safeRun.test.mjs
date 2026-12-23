/**
 * Tests de SafeRun: un fallo puntual no debe dejar el mapa en negro.
 * Ejecutar con: node tests/safeRun.test.mjs
 */
import assert from 'assert';
import { readFileSync } from 'fs';

const { safeCall, reportError, getErrorCount, withTimeout, fetchWithTimeout } = await import('../js/core/SafeRun.js');

let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log('✓', name); }

const origError = console.error;
const logged = [];
console.error = (...a) => logged.push(a);

await test('safeCall devuelve el resultado o el fallback sin propagar', () => {
    assert.equal(safeCall('ok', () => 7), 7);
    assert.equal(safeCall('boom', () => { throw new Error('x'); }, 'fb'), 'fb');
});

await test('reportError limita el registro por etiqueta pero cuenta todos los fallos', () => {
    logged.length = 0;
    assert.equal(reportError('frame', new Error('a'), 5000, 1000), true);
    assert.equal(reportError('frame', new Error('a'), 5000, 2000), false);
    assert.equal(reportError('frame', new Error('a'), 5000, 7000), true);
    assert.equal(logged.length, 2);
    assert.equal(getErrorCount('frame'), 3);
});

await test('withTimeout rechaza una promesa colgada', async () => {
    await assert.rejects(withTimeout(new Promise(() => {}), 20, 'x'), /tiempo de espera/);
    assert.equal(await withTimeout(Promise.resolve(3), 50), 3);
});

await test('fetchWithTimeout aborta la petición al vencer', async () => {
    let signal;
    const fetchFn = (url, init) => { signal = init.signal; return new Promise(() => {}); };
    await assert.rejects(fetchWithTimeout(fetchFn, 'http://x/m', 20), /tiempo de espera/);
    assert.equal(signal.aborted, true);
});

await test('el bucle de juego programa el siguiente fotograma antes de ejecutar y aísla cada paso', () => {
    const src = readFileSync(new URL('../js/core/Game.js', import.meta.url), 'utf8');
    const body = src.slice(src.indexOf('function gameLoopWrapper('), src.indexOf('export function changeMap('));
    const raf = body.indexOf('requestAnimationFrame(gameLoopWrapper)');
    assert.ok(raf > 0 && raf < body.indexOf('gameLoop(timestamp)'), 'rAF debe ir antes de la lógica');
    for (const step of ['gameLoop', 'render', 'multiplayerManager.update']) {
        assert.ok(body.includes(`safeCall('${step}'`), `${step} protegido`);
    }
    // initGame arranca el bucle aunque falle la preparación del mapa
    const init = src.slice(src.indexOf('async function initGame('), src.indexOf('function setupInitialWorld('));
    assert.ok(init.includes("safeCall('initUI'"));
    assert.ok(/catch \(error\)[\s\S]*requestAnimationFrame\(gameLoopWrapper\)/.test(init));
});

await test('cada capa del render está aislada', () => {
    const src = readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
    const body = src.slice(src.indexOf('export function render()'), src.indexOf('function layer('));
    for (const l of ['renderMap', 'renderSyncedNPCs', 'renderOnlinePlayers', 'renderPlayer', 'renderNightLight']) {
        assert.ok(body.includes(`layer('${l}'`), `${l} aislada`);
    }
});

console.error = origError;
console.log(`\n${passed} tests OK`);
