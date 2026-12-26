import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK, createGroundCache, groundSnapshot, groundSnapshotValid } from '../js/graphics/renderers/GroundCache.js';

const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ setTransform() {}, clearRect() {}, drawImage() {} }) });
const mkState = () => ({
    currentMap: 'm', buildingVisibility: {},
    map: [[1, 2, 3], [4, 5, 6]], doorLayer: [[0, 0, 0], [0, 0, 0]], roofLayer: [[0, 0, 0], [0, 0, 0]], windowLayer: []
});

test('groundSnapshotValid: detecta cambios de contenido, de mapa y de claves extra', () => {
    const s = mkState();
    const snap = groundSnapshot(s, 3, 2, { a: 1 });
    assert.ok(groundSnapshotValid(snap, s, 3, 2, { a: 1 }));
    s.map[1][2] = 9; // mutación en el sitio (misma referencia)
    assert.ok(!groundSnapshotValid(snap, s, 3, 2, { a: 1 }));
    s.map[1][2] = 6;
    s.doorLayer[0][1] = 7;
    assert.ok(!groundSnapshotValid(snap, s, 3, 2, { a: 1 }), 'puertas');
    s.doorLayer[0][1] = 0;
    s.windowLayer = [[0, 1, 0]];
    assert.ok(!groundSnapshotValid(snap, s, 3, 2, { a: 1 }), 'ventanas');
    s.windowLayer = [];
    assert.ok(groundSnapshotValid(snap, s, 3, 2, { a: 1 }));
    assert.ok(!groundSnapshotValid(snap, s, 3, 2, { a: 2 }), 'extra');
    assert.ok(!groundSnapshotValid(snap, { ...s, currentMap: 'n' }, 3, 2, { a: 1 }), 'otro mapa');
    s.buildingVisibility.b1 = false;
    assert.ok(!groundSnapshotValid(snap, s, 3, 2, { a: 1 }), 'edificio oculto');
});

test('createGroundCache: pinta por trozos visibles, reutiliza y marca el agua', () => {
    const W = CHUNK * 3, H = CHUNK * 2;
    const s = { currentMap: 'm', map: Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 1 && y === 1 ? 5 : 1))) };
    let painted = 0;
    const cache = createGroundCache(fakeCanvas);
    const paint = (c, x, y) => { painted++; return s.map[y][x] === 5; };
    const a = cache.get(s, W, H, 32, {}, 0, 0, CHUNK, CHUNK, paint);
    assert.equal(painted, CHUNK * CHUNK, 'solo el trozo visible');
    assert.equal(a.painted, 1);
    assert.equal(a.canvas.width, W * 32);
    assert.equal(a.water[1 * W + 1], true);
    assert.equal(a.water[0], null);
    const b = cache.get(s, W, H, 32, {}, 0, 0, CHUNK, CHUNK, paint);
    assert.equal(painted, CHUNK * CHUNK, 'sin cambios no se repinta');
    assert.equal(b.painted, 0);
    cache.get(s, W, H, 32, {}, CHUNK - 1, 0, CHUNK + 1, 1, paint);
    assert.equal(painted, 2 * CHUNK * CHUNK, 'al asomarse a otro trozo se pinta ese');
    s.map[1][1] = 1;
    const c = cache.get(s, W, H, 32, {}, 0, 0, CHUNK, CHUNK, paint);
    assert.equal(painted, 3 * CHUNK * CHUNK, 'un cambio invalida y repinta lo visible');
    assert.equal(c.water[1 * W + 1], null);
});
