// Resto de elementos del mapa en estilo cozy: suelo bajo piedras, autotile y puentes
// Ejecutar: node tests/cozyNature.test.mjs
import assert from 'assert';
import { groundKind, solidMask, bridgeIsHorizontal, getCozyNatureSprite } from '../js/graphics/sprites/CozyNature.js';
import { N, E, S, W } from '../js/graphics/sprites/CozyTerrain.js';
import { TILES } from '../js/world/TileTypes.js';

const { GRASS: G, PATH: P, STONE: O, MOUNTAIN: M, PUMICE: U, BRIDGE: B, WATER: A } = TILES;

// Una piedra en mitad del camino va sobre tierra; en el prado, sobre hierba
assert.strictEqual(groundKind([[G, P, G], [P, O, P], [G, P, G]], 1, 1, 'grass'), 'path');
assert.strictEqual(groundKind([[G, G, G], [G, O, G], [G, G, G]], 1, 1, 'pumice'), 'grass');
assert.strictEqual(groundKind([[M, M, M], [M, M, M], [M, M, M]], 1, 1, 'pumice'), 'pumice');
assert.strictEqual(groundKind([[U, U, M], [U, M, M], [U, U, M]], 1, 1, 'grass'), 'pumice');

// Montaña: fuera del mapa cuenta como roca (sin acantilado en los bordes del mapa)
const mtn = [[M, M, M], [U, M, M], [U, U, M]];
const isM = t => t === M;
assert.strictEqual(solidMask(mtn, 1, 1, isM), N | E);
assert.strictEqual(solidMask(mtn, 0, 0, isM), N | E | W);
assert.strictEqual(solidMask(mtn, 2, 2, isM), N | E | S);

// Puentes: un tramo ancho se cruza en horizontal, uno largo en vertical
const hb = [[A, A, A, A], [P, B, B, P], [A, A, A, A]];
assert(bridgeIsHorizontal(hb, 1, 1));
const vb = [[P, P], [B, A], [B, A], [B, A], [P, P]];
assert(!bridgeIsHorizontal(vb, 0, 2));

// Sin sprites generados (p. ej. editor antiguo) no se toca nada
assert.strictEqual(getCozyNatureSprite({}, mtn, M, 1, 1, 32), null);
// Tiles que no son de este módulo → null aunque haya sprites
assert.strictEqual(getCozyNatureSprite({ cozyStones: [] }, mtn, G, 1, 1, 32), null);

console.log('✅ cozyNature tests OK');

// Altura de la montaña: borde 0, rodeada 1, interior profundo 2; en cuevas -1 (sin nieve)
import { mountainElevation } from '../js/graphics/sprites/CozyNature.js';
const big = Array.from({ length: 12 }, (_, y) => Array.from({ length: 30 }, (_, x) => (x >= 2 && x <= 10 && y >= 2 && y <= 10 ? M : G)));
assert.strictEqual(mountainElevation(big, 2, 5), 0);
assert.strictEqual(mountainElevation(big, 3, 5), 1);
assert.strictEqual(mountainElevation(big, 6, 6), 2);
const cave = Array.from({ length: 10 }, (_, y) => Array.from({ length: 10 }, (_, x) => (y === 5 ? U : M)));
assert.strictEqual(mountainElevation(cave, 1, 1), -1);
console.log('✅ mountainElevation OK');
