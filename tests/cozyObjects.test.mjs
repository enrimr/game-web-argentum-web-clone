// Árboles grandes y casas en estilo cozy: selección de variantes y vecindad
// Ejecutar: node tests/cozyObjects.test.mjs
import assert from 'assert';
import { pickTreeSprite, treeDrawOffset, mask4, isHouseFront } from '../js/graphics/sprites/CozyObjects.js';
import { N, E, S, W } from '../js/graphics/sprites/CozyTerrain.js';
import { TILES } from '../js/world/TileTypes.js';

const sprites = { bigTrees: ['oak', 'deep', 'yellow', 'oak2', 'pine'], bigDeadTrees: ['d0', 'd1'] };

// Determinista y con variedad (robles, pinos y algún amarillento)
const seen = new Set();
for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
    const s = pickTreeSprite(sprites, TILES.TREE, x, y);
    assert.strictEqual(s, pickTreeSprite(sprites, TILES.TREE, x, y));
    seen.add(s);
}
for (const v of sprites.bigTrees) assert(seen.has(v), `falta variante ${v}`);
assert(sprites.bigDeadTrees.includes(pickTreeSprite(sprites, TILES.DEAD_TREE, 3, 4)));
assert.strictEqual(pickTreeSprite(sprites, TILES.GRASS, 3, 4), null);
assert.strictEqual(pickTreeSprite({}, TILES.TREE, 3, 4), null);

// El árbol sobresale hacia arriba (copa) y queda centrado en su casilla
for (let i = 0; i < 50; i++) {
    const o = treeDrawOffset(i, i * 3, 32);
    assert.strictEqual(o.dy, -32);
    assert(o.dx <= -6 && o.dx >= -10, `dx fuera de rango: ${o.dx}`);
}

// Casa: tejado 3×2 sobre una fachada con ventana, puerta y fachada
const F = TILES.FACADE;
const state = {
    map:         [[0, 0, 0], [0, 0, 0], [F, 11, F]],
    roofLayer:   [[12, 12, 12], [12, 12, 12], [0, 0, 0]],
    windowLayer: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    doorLayer:   [[0, 0, 0], [0, 0, 0], [0, TILES.DOOR_CLOSED_LEFT, 0]],
};
const roof = (x, y) => (state.roofLayer[y] || [])[x] === TILES.ROOF;
assert.strictEqual(mask4(0, 0, roof), E | S);          // esquina superior izquierda: cumbrera + lado
assert.strictEqual(mask4(1, 1, roof), N | E | W);      // alero central
assert(isHouseFront(state, 1, 2));                     // la puerta cuenta como pared frontal
assert(isHouseFront(state, 0, 2));
assert(!isHouseFront(state, 0, 1));
assert(!isHouseFront(state, 5, 5));                    // fuera del mapa
assert.strictEqual(mask4(0, 2, (x, y) => isHouseFront(state, x, y)) & (E | W), E);

console.log('✅ cozyObjects tests OK');
