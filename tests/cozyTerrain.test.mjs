// Estilo de terreno: hash determinista, máscaras de vecinos y transiciones
// Ejecutar: node tests/cozyTerrain.test.mjs
import assert from 'assert';
import { hash2, neighborMask, edgeDistance, fringeProbability, shoreLayer, pickVariant, N, E, S, W, NE } from '../js/graphics/sprites/CozyTerrain.js';
import { TILES } from '../js/world/TileTypes.js';

// Determinista y en [0,1)
assert.strictEqual(hash2(3, 4, 1), hash2(3, 4, 1));
for (let i = 0; i < 200; i++) { const h = hash2(i, i * 7, 2); assert(h >= 0 && h < 1); }

// Máscara de vecinos: agua rodeada de hierba al norte y este
const G = TILES.GRASS, Wt = TILES.WATER;
const map = [
    [G, G, G],
    [Wt, Wt, G],
    [Wt, Wt, Wt],
];
const land = t => t !== Wt;
const m = neighborMask(map, 1, 1, land);
assert(m & N && m & E && m & NE && !(m & S) && !(m & W));
// Fuera del mapa no genera borde
assert.strictEqual(neighborMask(map, 0, 2, land), 0);

// Distancia al borde
assert.strictEqual(edgeDistance(N, 5, 0), 0);
assert.strictEqual(edgeDistance(S, 5, 15), 0);
assert.strictEqual(edgeDistance(W | E, 3, 8), 3);
assert.strictEqual(edgeDistance(0, 3, 8), Infinity);
// Esquina interior solo si no hay lados adyacentes
assert.strictEqual(edgeDistance(NE, 15, 0), 0);
assert(edgeDistance(NE, 0, 15) > 10);
assert.strictEqual(edgeDistance(NE | N, 15, 5), 5);

// Esquina convexa redondeada: el píxel de la esquina queda en el borde, el centro lejos
assert.strictEqual(edgeDistance(N | E, 15, 0), 0);
assert(edgeDistance(N | E, 12, 3) > 0);

// Gradiente de derrame: decreciente y nulo lejos del borde
assert(fringeProbability(0) > fringeProbability(2));
assert(fringeProbability(2) > fringeProbability(4));
assert.strictEqual(fringeProbability(6), 0);

// Orilla: arena junto al borde, agua limpia lejos
assert.strictEqual(shoreLayer(0, 0.5), 'bank');
assert.strictEqual(shoreLayer(8, 0.9), null);

// Variantes: estables por posición, mayoría de hierba lisa
const vs = Array.from({ length: 10 }, (_, i) => i);
assert.strictEqual(pickVariant(vs, 10, 20), pickVariant(vs, 10, 20));
let plain = 0;
for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) if (pickVariant(vs, x, y) < 6) plain++;
assert(plain / 2500 > 0.8, 'la mayoría de la hierba debe ser lisa');
assert.strictEqual(pickVariant([], 0, 0), null);

console.log('cozyTerrain OK');

// Bordes ondulados entre suelos: el contorno de una arista es el mismo visto desde
// las dos casillas (sin cortes) y se queda dentro de la casilla
{
    const { edgeOffset, edgeReach, EDGE_PROFILE_COUNT, getTransitionOverlay } = await import('../js/graphics/sprites/CozyTerrain.js');
    for (let p = 0; p < EDGE_PROFILE_COUNT; p++) {
        let min = Infinity, max = -Infinity;
        for (let t = 0; t < 16; t++) {
            const o = edgeOffset(p, t);
            assert.strictEqual(o, edgeOffset(p, t)); // determinista
            const r = edgeReach(p, t, true);
            min = Math.min(min, r); max = Math.max(max, r);
            assert(Math.abs(r) < 6, 'el contorno no cruza media casilla');
            assert(edgeReach(p, t, false) > 1, 'sin contorno doble el origen siempre avanza');
        }
        assert(max - min >= 1.5, `perfil ${p} ondulado`);
    }
    // Canvas mínimo: cuenta los píxeles pintados de cada overlay
    globalThis.document = { createElement: () => { const c = { painted: 0, getContext: () => ({ fillStyle: '', fillRect() { c.painted++; } }) }; return c; } };
    const P = TILES.PATH, Sd = TILES.SAND, Pm = TILES.PUMICE, A = TILES.ASH, G = TILES.GRASS;
    // Desierto y montaña: el camino se funde con la arena y la piedra pómez por ambos lados
    const m2 = [[Sd, Sd, Sd], [P, P, P], [Pm, Pm, Pm]];
    assert(getTransitionOverlay(m2, Sd, 1, 0, 32).painted > 0, 'tierra sobre la arena');
    assert(getTransitionOverlay(m2, Pm, 1, 2, 32).painted > 0, 'tierra sobre la piedra pómez');
    assert(getTransitionOverlay(m2, P, 1, 1, 32).painted > 0, 'arena/pómez comiéndose el camino');
    // Ceniza volcánica ↔ piedra pómez, y matas de hierba en mitad de la piedra
    const m3 = [[Pm, Pm, Pm], [Pm, G, A], [Pm, Pm, A]];
    assert(getTransitionOverlay(m3, G, 1, 1, 32).painted > 0, 'pómez sobre la hierba');
    assert(getTransitionOverlay(m3, Pm, 1, 2, 32).painted > 0, 'ceniza sobre la pómez');
    assert(getTransitionOverlay(m3, A, 2, 1, 32).painted > 0, 'pómez comiéndose la ceniza');
    // Suelo uniforme: sin overlay
    assert.strictEqual(getTransitionOverlay([[Sd, Sd], [Sd, Sd]], Sd, 0, 0, 32), null);
    delete globalThis.document;
}
console.log('edge contour ok');
