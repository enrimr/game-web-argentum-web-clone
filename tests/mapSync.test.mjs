/**
 * Tests de MapSync (sincronización de mapas con el servidor).
 * Ejecutar con: node tests/mapSync.test.mjs
 */
import assert from 'assert';

globalThis.window = { ENV: { API_URL: 'http://srv/api' }, __PRELOADED_MAPS__: {} };
const { syncMapsFromServer, diffManifest, MAP_CACHE_KEY } = await import('../js/world/MapSync.js');

function memStorage(init = {}) {
    const d = { ...init };
    return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, _d: d };
}

function fakeServer(maps, version) {
    const calls = [];
    const fetchFn = async (url) => {
        calls.push(url);
        const u = new URL(url);
        if (u.pathname.endsWith('/maps/manifest')) {
            return { ok: true, json: async () => ({ version, maps: Object.entries(maps).map(([id, m]) => ({ id, hash: m.hash })) }) };
        }
        if (u.pathname.endsWith('/maps/bundle')) {
            const ids = u.searchParams.get('ids').split(',');
            return { ok: true, json: async () => ({ maps: Object.fromEntries(ids.map(id => [id, maps[id]])) }) };
        }
        return { ok: false, status: 404 };
    };
    return { fetchFn, calls };
}

let passed = 0;
async function test(name, fn) {
    try { await fn(); passed++; console.log(`✅ ${name}`); }
    catch (e) { console.error(`❌ ${name}\n   ${e.stack}`); process.exitCode = 1; }
}

await test('diffManifest detecta nuevos, cambiados y eliminados', () => {
    const r = diffManifest(
        { maps: [{ id: 'a', hash: '1' }, { id: 'b', hash: '2' }, { id: 'c', hash: '3' }] },
        { maps: { a: { hash: '1' }, b: { hash: 'old' }, z: { hash: '9' } } }
    );
    assert.deepEqual(r.toDownload, ['b', 'c']);
    assert.deepEqual(r.toRemove, ['z']);
});

await test('primera carga descarga todo y lo cachea', async () => {
    const srv = fakeServer({ a: { hash: 'h1', data: { name: 'A' } }, b: { hash: 'h2', data: { name: 'B' } } }, 'v1');
    const storage = memStorage();
    const target = {};
    const r = await syncMapsFromServer({ fetchFn: srv.fetchFn, storage, target });
    assert.deepEqual(r.downloaded.sort(), ['a', 'b']);
    assert.equal(target.a.name, 'A');
    assert.equal(JSON.parse(storage._d[MAP_CACHE_KEY]).version, 'v1');
    assert.ok(srv.calls[0].startsWith('http://srv/api/maps/manifest'));
});

await test('solo descarga los mapas modificados y borra los eliminados', async () => {
    const storage = memStorage({ [MAP_CACHE_KEY]: JSON.stringify({ version: 'v1', maps: {
        a: { hash: 'h1', data: { name: 'A' } }, b: { hash: 'h2', data: { name: 'B' } }, old: { hash: 'x', data: {} } } }) });
    const srv = fakeServer({ a: { hash: 'h1', data: { name: 'A' } }, b: { hash: 'h3', data: { name: 'B2' } } }, 'v2');
    const target = {};
    const r = await syncMapsFromServer({ fetchFn: srv.fetchFn, storage, target });
    assert.deepEqual(r.downloaded, ['b']);
    assert.deepEqual(r.removed, ['old']);
    assert.equal(target.b.name, 'B2');
    assert.ok(srv.calls[1].includes('ids=b'));
    assert.ok(!('old' in JSON.parse(storage._d[MAP_CACHE_KEY]).maps));
});

await test('si la versión coincide con game_joined no hace peticiones', async () => {
    const storage = memStorage({ [MAP_CACHE_KEY]: JSON.stringify({ version: 'v2', maps: { a: { hash: 'h1', data: { name: 'A' } } } }) });
    const srv = fakeServer({}, 'v2');
    const target = {};
    const r = await syncMapsFromServer({ fetchFn: srv.fetchFn, storage, target, expectedVersion: 'v2' });
    assert.equal(r.fromCache, true);
    assert.equal(srv.calls.length, 0);
    assert.equal(target.a.name, 'A');
});

await test('si el servidor falla usa la caché', async () => {
    const storage = memStorage({ [MAP_CACHE_KEY]: JSON.stringify({ version: 'v1', maps: { a: { hash: 'h1', data: { name: 'A' } } } }) });
    const target = {};
    const r = await syncMapsFromServer({ fetchFn: async () => { throw new Error('offline'); }, storage, target });
    assert.equal(r.error, 'offline');
    assert.equal(target.a.name, 'A');
});

await test('si el servidor no responde, vence el tiempo límite y usa la caché (no bloquea el arranque)', async () => {
    const storage = memStorage({ [MAP_CACHE_KEY]: JSON.stringify({ version: 'v1', maps: { a: { hash: 'h1', data: { name: 'A' } } } }) });
    const target = {};
    const t0 = Date.now();
    const r = await syncMapsFromServer({ fetchFn: () => new Promise(() => {}), storage, target, timeoutMs: 50 });
    assert.ok(Date.now() - t0 < 1000);
    assert.match(r.error, /tiempo de espera/);
    assert.equal(r.fromCache, true);
    assert.equal(target.a.name, 'A');
});

console.log(`\n${passed} tests OK`);
