// Movimiento por clic/toque: búsqueda de camino que rodea obstáculos en los mapas reales
// Ejecutar: node tests/pathfinding.test.mjs
import assert from 'assert';
import fs from 'fs';
import { findPath, nextStepTowards, closestReachable } from '../js/core/Pathfinding.js';
import { isTileWalkable } from '../js/world/TileTypes.js';

const bounds = { width: 60, height: 40 };

// Pared entre el jugador y el objetivo: hay que rodearla
const grid = [
    '.....',
    '.###.',
    '.#...',
    '.#.#.',
    '.....',
];
const free = (x, y) => grid[y]?.[x] === '.';
const path = findPath({ x: 0, y: 2 }, (x, y) => x === 2 && y === 2, free, { width: 5, height: 5 });
assert.ok(path, 'encuentra camino rodeando la pared');
assert.strictEqual(path.length, 6, 'camino más corto (por abajo)');
assert.deepStrictEqual(path.at(-1), { x: 2, y: 2 });
for (const p of path) assert.ok(free(p.x, p.y), 'el camino solo pisa casillas libres');
assert.deepStrictEqual(findPath({ x: 2, y: 2 }, (x, y) => x === 2 && y === 2, free, { width: 5, height: 5 }), []);

// Objetivo encerrado: sin camino
const walled = (x, y) => !(Math.abs(x - 2) <= 1 && Math.abs(y - 2) <= 1 && !(x === 2 && y === 2)) && x >= 0 && y >= 0;
assert.strictEqual(nextStepTowards({ x: 0, y: 0 }, (x, y) => x === 2 && y === 2, walled, { width: 5, height: 5 }), null);
// ...pero se puede llegar a la casilla accesible más cercana
const near = closestReachable({ x: 0, y: 0 }, 2, 2, walled, { width: 5, height: 5 });
assert.strictEqual(Math.abs(near.x - 2) + Math.abs(near.y - 2), 2);

// Objetivo adyacente (enemigo/árbol): la meta es una casilla al lado, no la del objetivo
const adj = findPath({ x: 0, y: 0 }, (x, y) => Math.abs(x - 4) + Math.abs(y - 0) === 1, free, { width: 5, height: 5 });
assert.deepStrictEqual(adj.at(-1), { x: 3, y: 0 });

// Mapas reales: el movimiento antiguo (línea recta) se atascaba; el nuevo llega siempre que haya camino
function greedyReaches(m, from, to) {
    let { x, y } = from;
    for (let i = 0; i < 300; i++) {
        if (x === to.x && y === to.y) return true;
        const dx = to.x - x, dy = to.y - y;
        const h = dx ? { x: Math.sign(dx), y: 0 } : null, v = dy ? { x: 0, y: Math.sign(dy) } : null;
        const moves = Math.abs(dx) > Math.abs(dy) ? [h, v] : [v, h];
        const mv = moves.find(mv => mv && isTileWalkable(m[y + mv.y]?.[x + mv.x]));
        if (!mv) return false;
        x += mv.x; y += mv.y;
    }
    return false;
}
let greedyFails = 0, total = 0;
for (const id of ['newbie_city', 'training_fields', 'dark_forest_center', 'mountain_pass_lower']) {
    const data = JSON.parse(fs.readFileSync(new URL(`../js/world/maps/${id}.json`, import.meta.url)));
    const m = data.layers.base;
    const walk = (x, y) => isTileWalkable(m[y]?.[x]);
    const spawn = data.playerSpawn;
    // Destinos: las salidas a mapas vecinos (los 4 tramos de camino del borde)
    const exits = [];
    for (let x = 0; x < 60; x++) { if (walk(x, 0)) exits.push({ x, y: 0 }); if (walk(x, 39)) exits.push({ x, y: 39 }); }
    for (let y = 0; y < 40; y++) { if (walk(0, y)) exits.push({ x: 0, y }); if (walk(59, y)) exits.push({ x: 59, y }); }
    for (const to of exits) {
        total++;
        const p = findPath(spawn, (x, y) => x === to.x && y === to.y, walk, bounds);
        assert.ok(p, `${id}: salida (${to.x},${to.y}) alcanzable desde el spawn`);
        if (!greedyReaches(m, spawn, to)) greedyFails++;
    }
}
assert.ok(total > 0);
console.log(`Salidas probadas: ${total}; la línea recta antigua se atascaba en ${greedyFails}, el pathfinding llega a todas`);
console.log('✅ pathfinding OK');
