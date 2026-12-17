// Prueba de carga: métricas y criterio de saturación (sin red)
// Ejecutar: node tests/loadTestMetrics.test.mjs  (la prueba completa: node tools/loadTest.mjs)
import assert from 'assert';
import { percentile, summarize, serverStepProblems, frontStepProblems, capacity, extractAssets } from '../tools/loadTest/metrics.mjs';

const v = Array.from({ length: 100 }, (_, i) => i + 1);
assert.strictEqual(percentile(v, 50), 50);
assert.strictEqual(percentile(v, 95), 95);
assert.strictEqual(percentile(v, 100), 100);
assert.strictEqual(percentile([], 95), null);
assert.deepStrictEqual(summarize([3, 1, 2]), { n: 3, p50: 2, p95: 3, p99: 3, max: 3, avg: 2 });
assert.strictEqual(summarize([]).p95, null);

// Escalón sano
const ok = { joined: 100, joinFailed: 0, move: { p95: 40 }, health: { p95: 20 }, delivery: 0.99, disconnects: 0 };
assert.deepStrictEqual(serverStepProblems(ok), []);
// Cada límite por separado
assert.ok(serverStepProblems({ ...ok, joinFailed: 5 })[0].includes('entradas'));
assert.ok(serverStepProblems({ ...ok, move: { p95: 400 } })[0].includes('movimiento'));
assert.ok(serverStepProblems({ ...ok, health: { p95: 1500 } })[0].includes('/health'));
assert.ok(serverStepProblems({ ...ok, delivery: 0.5 })[0].includes('50%'));
assert.ok(serverStepProblems({ ...ok, disconnects: 2 })[0].includes('desconexiones'));
assert.deepStrictEqual(serverStepProblems({ ...ok, move: { p95: 400 } }, { moveP95: 500, healthP95: 1000, joinFailRate: 0.02, deliveryMin: 0.9, disconnects: 0 }), []);

// Front
assert.deepStrictEqual(frontStepProblems({ requests: 1000, errors: 0, latency: { p95: 30 } }), []);
assert.strictEqual(frontStepProblems({ requests: 1000, errors: 50, latency: { p95: 30 } }).length, 1);
assert.strictEqual(frontStepProblems({ requests: 1000, errors: 0, latency: { p95: 3000 } }).length, 1);

// Capacidad: último escalón sin problemas antes del primero que falla
assert.strictEqual(capacity([{ load: 25, problems: [] }, { load: 50, problems: [] }, { load: 100, problems: ['x'] }, { load: 200, problems: [] }]), 50);
assert.strictEqual(capacity([{ load: 25, problems: ['x'] }]), null);
assert.strictEqual(capacity([{ load: 25, problems: [] }]), 25);

// Recursos de index.html: mismo origen, sin externos ni data:
const assets = extractAssets(`<link rel="stylesheet" href="styles.css"><script src="/js/main.js?v=2"></script>
  <script src="https://cdn.socket.io/x.js"></script><img src="data:image/png;base64,AA"><link rel="icon" href="./img/icon.png">`);
assert.deepStrictEqual(assets, ['/', '/styles.css', '/js/main.js', '/img/icon.png']);

console.log('✅ loadTestMetrics: OK');
