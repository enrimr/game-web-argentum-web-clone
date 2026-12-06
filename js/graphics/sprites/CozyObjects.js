/**
 * CozyObjects.js
 * Árboles y casas en el mismo estilo "cozy pixel art" que el terreno
 * (CozyTerrain.js): píxel artístico de 2px, contorno oscuro, luz desde
 * arriba-izquierda y sombras suaves.
 *
 * - Árboles grandes (1,5 × 2 casillas) que sobresalen de su casilla y se
 *   solapan con los vecinos, así un bosque se ve como copas apiladas.
 * - Casas: tejado de tejas con cumbrera y alero según los vecinos, fachada
 *   de yeso con viga de madera y zócalo de piedra, ventanas con jardinera,
 *   puertas de tablones y escalón de piedra.
 *
 * Todo es determinista (hash de coordenadas) y se cachea por variante/máscara.
 */

import { createSprite } from './SpriteCore.js';
import { TILES } from '../../world/TileTypes.js';
import { PX, hash2, N, E, S, W } from './CozyTerrain.js';

export const HOUSE_PALETTE = {
    roof: '#c0573e', roofLight: '#d9724f', roofDark: '#97412f', roofOutline: '#5c2620', ridge: '#7d3328',
    plaster: '#efe0bd', plasterShade: '#dccaa2', plasterDark: '#bfa97c',
    timber: '#8a5a36', timberLight: '#a8714a', timberDark: '#5e3b22',
    stone: '#a8a294', stoneLight: '#c4beb0', stoneDark: '#847f72', mortar: '#6f6a5f',
    glass: '#8cc3e6', glassDark: '#5d93c0', glassLight: '#e3f3fb',
    box: '#7a4a2a', flowerRed: '#e0605a', flowerPink: '#f29bb2', flowerYellow: '#f2d36b', leaf: '#4c8f3c',
    door: '#9c6a3c', doorDark: '#6e4526', doorLight: '#c08a52', iron: '#4a4a52', knob: '#e8c25a',
    inside: '#3a2a22', insideFloor: '#5a3e2b',
    floor: '#b8875a', floorDark: '#9a6e46', floorLight: '#cf9f6f',
    lamp: '#ffe08a',
};

// Paletas de copa: [contorno, oscuro, medio, claro, brillo]
const LEAF_PALETTES = [
    ['#244a26', '#2f6430', '#4c8f3c', '#6fb04f', '#97cf6a'],  // roble
    ['#1f3f2a', '#2a5a37', '#3f7d45', '#5d9e55', '#82bd6a'],  // verde profundo
    ['#3a4a1e', '#56702a', '#7d9a36', '#a3bd4c', '#c9db74'],  // verde amarillento
];
const PINE_PALETTE = ['#173a2c', '#1f5039', '#2e6b47', '#46895a', '#6aa877'];
const TRUNK = { outline: '#3e2716', dark: '#5e3b22', mid: '#7f5232', light: '#a0703f' };

/** Pinta una rejilla de colores (art px) en el contexto */
function paintGrid(ctx, grid) {
    for (let y = 0; y < grid.length; y++) {
        for (let x = 0; x < grid[y].length; x++) {
            const c = grid[y][x];
            if (!c) continue;
            ctx.fillStyle = c;
            ctx.fillRect(x * PX, y * PX, PX, PX);
        }
    }
}

const makeGrid = (w, h) => Array.from({ length: h }, () => Array(w).fill(null));

/** Rellena una elipse de sombra semitransparente */
function shadowEllipse(grid, cx, cy, rx, ry, color = 'rgba(0,0,0,0.25)') {
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) grid[y][x] = color;
    }
}

/**
 * Copa formada por "bultos" (círculos). Cada píxel toma el bulto que más lo
 * contiene y se sombrea con su posición local → aspecto de racimos de hojas.
 * Devuelve la máscara de la copa para el contorno.
 */
function paintCanopy(grid, blobs, pal, seed) {
    const [outline, dark, mid, light, shine] = pal;
    const H = grid.length, Wd = grid[0].length;
    const inside = makeGrid(Wd, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
        let best = null, bestScore = -Infinity;
        for (const b of blobs) {
            const dx = x + 0.5 - b[0], dy = y + 0.5 - b[1];
            const score = b[2] - Math.hypot(dx, dy) + (hash2(x, y, seed) - 0.5) * 0.8;
            if (score > bestScore) { bestScore = score; best = { dx: dx / b[2], dy: dy / b[2] }; }
        }
        if (bestScore < 0) continue;
        inside[y][x] = true;
        const t = best.dx * 0.6 + best.dy;          // luz desde arriba-izquierda
        let c = mid;
        if (t > 0.45) c = dark;
        else if (t < -0.55) c = hash2(x, y, seed + 1) > 0.35 ? shine : light;
        else if (t < -0.15) c = light;
        else if (hash2(x, y, seed + 2) < 0.07) c = dark;
        grid[y][x] = c;
    }
    // Contorno: píxeles de la copa que tocan el exterior
    for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
        if (!inside[y][x]) continue;
        const edge = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => !(inside[y + dy] && inside[y + dy][x + dx]));
        if (edge) grid[y][x] = outline;
    }
    return inside;
}

/** Tronco con raíces y contorno (coordenadas en art px) */
function paintTrunk(grid, x0, x1, y0, y1) {
    for (let y = y0; y <= y1; y++) {
        const flare = y >= y1 - 1 ? 1 : 0;
        for (let x = x0 - flare; x <= x1 + flare; x++) {
            let c = TRUNK.mid;
            if (x <= x0 - flare || x >= x1 + flare) c = TRUNK.outline;
            else if (x === x0 - flare + 1) c = TRUNK.light;
            else if (x >= x1 + flare - 1) c = TRUNK.dark;
            grid[y][x] = c;
        }
    }
    for (let x = x0 - 1; x <= x1 + 1; x++) grid[y1][x] = TRUNK.outline;
}

// Tamaño de los árboles grandes en art px (24×32 → 48×64 px con casillas de 32)
export const TREE_ART_W = 24, TREE_ART_H = 32;

function paintOak(ctx, pal, seed) {
    const g = makeGrid(TREE_ART_W, TREE_ART_H);
    shadowEllipse(g, 12.5, 29.5, 8, 2.3);
    paintTrunk(g, 10, 14, 19, 30);
    const j = (i) => (hash2(i, seed, 5) - 0.5) * 1.6;   // pequeña variación de forma
    paintCanopy(g, [
        [12 + j(0), 11 + j(1), 8.2],
        [6.5 + j(2), 15 + j(3), 5.2],
        [17.5 + j(4), 15 + j(5), 5.2],
        [12 + j(6), 5.5 + j(7), 5.2],
        [12, 17.5, 5.5],
    ], pal, seed);
    paintGrid(ctx, g);
}

function paintPine(ctx, seed) {
    const g = makeGrid(TREE_ART_W, TREE_ART_H);
    shadowEllipse(g, 12.5, 29.5, 6.5, 2);
    paintTrunk(g, 11, 13, 24, 30);
    const [outline, dark, mid, light, shine] = PINE_PALETTE;
    const inside = makeGrid(TREE_ART_W, TREE_ART_H);
    // Tres pisos triangulares, de abajo arriba
    const tiers = [[26, 10, 9.5], [19, 9, 7.5], [12, 8, 5.5]]; // [base y, alto, semiancho]
    for (const [by, hgt, hw] of tiers) {
        for (let y = by - hgt; y < by; y++) {
            const k = (y - (by - hgt) + 1) / hgt;
            const half = hw * k + (hash2(y, seed, 3) - 0.5) * 0.8;
            for (let x = 0; x < TREE_ART_W; x++) {
                const dx = x + 0.5 - 12;
                if (Math.abs(dx) > half) continue;
                inside[y][x] = true;
                let c = mid;
                if (dx > half * 0.35 || y >= by - 1) c = dark;
                else if (dx < -half * 0.3) c = hash2(x, y, seed) > 0.4 ? light : shine;
                else if (hash2(x, y, seed + 1) < 0.08) c = dark;
                g[y][x] = c;
            }
        }
    }
    g[0][11] = g[0][12] = null; inside[0][11] = inside[0][12] = false;
    for (let y = 0; y < TREE_ART_H; y++) for (let x = 0; x < TREE_ART_W; x++) {
        if (!inside[y][x]) continue;
        const edge = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => !(inside[y + dy] && inside[y + dy][x + dx]));
        if (edge) g[y][x] = outline;
    }
    paintGrid(ctx, g);
}

/** Árbol seco: tronco retorcido con ramas desnudas */
function paintDeadTree(ctx, seed) {
    const g = makeGrid(TREE_ART_W, TREE_ART_H);
    shadowEllipse(g, 12.5, 29.5, 6, 2);
    paintTrunk(g, 10, 13, 12, 30);
    const branch = (x, y, dx, dy, len) => {
        for (let i = 0; i < len; i++) {
            const bx = Math.round(x + dx * i), by = Math.round(y + dy * i);
            if (!g[by] || bx < 1 || bx >= TREE_ART_W - 1) break;
            g[by][bx] = TRUNK.mid;
            if (g[by + 1] && g[by + 1][bx] !== TRUNK.mid) g[by + 1][bx] = TRUNK.outline;
            if (g[by - 1] && !g[by - 1][bx]) g[by - 1][bx] = TRUNK.outline;
        }
    };
    const v = (i) => (hash2(i, seed, 11) - 0.5);
    branch(11, 13, -0.8, -1, 8 + Math.round(v(0) * 3));
    branch(12, 12, 0.9, -1, 9 + Math.round(v(1) * 3));
    branch(12, 12, 0.1, -1, 10);
    branch(10, 18, -1, -0.5, 6 + Math.round(v(2) * 2));
    branch(13, 16, 1, -0.6, 6 + Math.round(v(3) * 2));
    branch(7, 9, -0.4, -1, 4);
    branch(17, 8, 0.5, -1, 4);
    paintGrid(ctx, g);
}

/**
 * Sprites grandes de árbol. Variantes: 3 robles (paletas distintas), pino y seco.
 */
export function generateCozyObjectSprites(TILE_SIZE) {
    // Con casillas de 32px el sprite mide 48×64 (1,5 × 2 casillas)
    const W = Math.round(TILE_SIZE * 1.5), H = TILE_SIZE * 2;
    const scaled = (paint) => createSprite(W, H, (ctx) => {
        ctx.save();
        ctx.scale(W / (TREE_ART_W * PX), H / (TREE_ART_H * PX));
        paint(ctx);
        ctx.restore();
    });
    const bigTrees = [
        ...LEAF_PALETTES.map((pal, i) => scaled(ctx => paintOak(ctx, pal, 900 + i))),
        scaled(ctx => paintOak(ctx, LEAF_PALETTES[0], 950)),
        scaled(ctx => paintPine(ctx, 960)),
    ];
    return {
        bigTrees,
        bigDeadTrees: [0, 1].map(i => scaled(ctx => paintDeadTree(ctx, 970 + i))),
        cozyDoorStep: createSprite(TILE_SIZE, TILE_SIZE, paintDoorStep),
        floorInterior: createSprite(TILE_SIZE, TILE_SIZE, paintFloor),
    };
}

/**
 * Elige el sprite grande de árbol para (x, y), o null si el tile no es árbol.
 * Los pinos son ~1 de cada 6 para que el bosque tenga variedad.
 */
export function pickTreeSprite(sprites, tile, x, y) {
    if (tile === TILES.TREE && sprites.bigTrees) {
        const r = hash2(x, y, 21);
        if (r < 0.16) return sprites.bigTrees[4];
        // el verde amarillento (índice 2) solo como nota de color ocasional
        if (r > 0.9) return sprites.bigTrees[2];
        return sprites.bigTrees[[0, 1, 3][Math.floor(hash2(x, y, 22) * 3)]];
    }
    if (tile === TILES.DEAD_TREE && sprites.bigDeadTrees) {
        return sprites.bigDeadTrees[hash2(x, y, 23) < 0.5 ? 0 : 1];
    }
    return null;
}

/**
 * Posición de dibujo del árbol grande: el pie del tronco queda en la parte
 * baja de la casilla y la copa sobresale hacia arriba y a los lados.
 * Un pequeño desplazamiento por casilla evita la rejilla perfecta.
 */
export function treeDrawOffset(x, y, TILE_SIZE) {
    const jitter = Math.round((hash2(x, y, 24) - 0.5) * TILE_SIZE * 0.12);
    return { dx: -Math.round(TILE_SIZE * 0.25) + jitter, dy: -TILE_SIZE };
}

// ── Casas ───────────────────────────────────────────────────────────────────

const houseCache = new Map();
function cached(key, TILE_SIZE, paint) {
    let s = houseCache.get(key);
    if (!s) {
        s = createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            const n = 16;
            const g = makeGrid(n, n);
            paint(g, n);
            ctx.save();
            ctx.scale(w / (n * PX), h / (n * PX));
            paintGrid(ctx, g);
            ctx.restore();
        });
        houseCache.set(key, s);
    }
    return s;
}

const P = HOUSE_PALETTE;
const fill = (g, x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (g[y] && x >= 0 && x < g[y].length) g[y][x] = c; };

/**
 * Tejado de tejas. `mask` = vecinos (N/E/S/W) que también son tejado:
 * sin vecino al norte → cumbrera; sin vecino al sur → alero; laterales → contorno.
 */
export function getRoofSprite(mask, x, y, TILE_SIZE) {
    const v = hash2(x, y, 31) < 0.5 ? 0 : 1;
    return cached(`roof:${mask}:${v}`, TILE_SIZE, (g, n) => {
        for (let cy = 0; cy < n; cy++) {
            const row = Math.floor(cy / 4), r = cy % 4;
            for (let cx = 0; cx < n; cx++) {
                let c = r === 0 ? P.roofLight : r === 3 ? P.roofDark : P.roof;
                // juntas verticales escalonadas entre filas de tejas
                if ((r === 1 || r === 2) && (cx + (row % 2) * 2 + v * 4) % 4 === 0) c = P.roofDark;
                // alguna teja algo más oscura
                if (r !== 0 && hash2(Math.floor((cx + (row % 2) * 2) / 4), row, 40 + v) < 0.12) c = c === P.roof ? P.roofDark : c;
                g[cy][cx] = c;
            }
        }
        if (!(mask & N)) { fill(g, 0, 0, n, 1, P.roofOutline); fill(g, 0, 1, n, 3, P.ridge); fill(g, 0, 3, n, 4, P.roofLight); }
        if (!(mask & S)) { fill(g, 0, n - 3, n, n - 1, P.roofDark); fill(g, 0, n - 1, n, n, P.roofOutline); }
        if (!(mask & W)) { fill(g, 0, 0, 1, n, P.roofOutline); fill(g, 1, 0, 2, n, P.roofLight); }
        if (!(mask & E)) { fill(g, n - 2, 0, n - 1, n, P.roofDark); fill(g, n - 1, 0, n, n, P.roofOutline); }
    });
}

/** Yeso con algo de textura */
function plaster(g, n, seed, y0 = 0, y1 = n) {
    for (let cy = y0; cy < y1; cy++) for (let cx = 0; cx < n; cx++) {
        const h = hash2(cx, cy, seed);
        g[cy][cx] = h < 0.06 ? P.plasterShade : h > 0.985 ? P.plasterDark : P.plaster;
    }
}

/** Sombra del alero sobre la parte alta de la pared */
function eaveShadow(g, n) {
    fill(g, 0, 0, n, 1, 'rgba(60,30,20,0.45)');
    for (let cx = 0; cx < n; cx++) { g[1][cx] = P.plasterDark; g[2][cx] = P.plasterShade; }
}

/** Bordes laterales de la pared (postes de madera en las esquinas) */
function wallSides(g, n, mask) {
    if (!(mask & W)) { fill(g, 0, 0, 1, n, P.timberDark); fill(g, 1, 0, 2, n, P.timber); }
    if (!(mask & E)) { fill(g, n - 2, 0, n - 1, n, P.timber); fill(g, n - 1, 0, n, n, P.timberDark); }
}

/** Fila de la fachada con ventana (WINDOW) */
export function getWindowSprite(mask, x, y, TILE_SIZE) {
    const flowers = hash2(x, y, 32) < 0.65;
    return cached(`win:${mask}:${flowers}`, TILE_SIZE, (g, n) => {
        plaster(g, n, 50);
        eaveShadow(g, n);
        // Marco
        fill(g, 3, 4, 13, 13, P.timberDark);
        fill(g, 4, 5, 12, 12, P.glass);
        // Reflejo y sombra del cristal
        for (let i = 0; i < 3; i++) { g[6 + i] && (g[6 + i][5 + (2 - i)] = P.glassLight); }
        g[6][5] = P.glassLight;
        fill(g, 4, 11, 12, 12, P.glassDark);
        fill(g, 11, 5, 12, 12, P.glassDark);
        // Parteluz
        fill(g, 7, 5, 9, 12, P.timber);
        fill(g, 4, 8, 12, 9, P.timber);
        // Alféizar
        fill(g, 2, 12, 14, 13, P.timberLight);
        if (flowers) {
            fill(g, 3, 13, 13, 15, P.box);
            fill(g, 3, 14, 13, 15, P.timberDark);
            const cols = [P.flowerRed, P.flowerPink, P.flowerYellow];
            for (let cx = 3; cx < 13; cx++) {
                g[12][cx] = cx % 2 ? P.leaf : cols[Math.floor(hash2(cx, y, 33) * 3)];
                if (cx % 3 === 0) g[11][cx] = P.leaf;
            }
        } else {
            fill(g, 3, 13, 13, 14, 'rgba(0,0,0,0.15)');
        }
        wallSides(g, n, mask);
    });
}

/**
 * Pared sobre la puerta (WINDOW_WALKABLE): dintel de madera y farolillo.
 * `side` = 'L' si es la mitad izquierda del portal, 'R' si es la derecha.
 */
export function getLintelSprite(mask, side, TILE_SIZE) {
    return cached(`lintel:${mask}:${side}`, TILE_SIZE, (g, n) => {
        plaster(g, n, 51);
        eaveShadow(g, n);
        fill(g, 0, 12, n, 13, P.timberLight);
        fill(g, 0, 13, n, 15, P.timber);
        fill(g, 0, 15, n, 16, P.timberDark);
        // Farolillo en el lado exterior del portal
        const lx = side === 'L' ? 3 : 10;
        fill(g, lx + 1, 4, lx + 2, 6, P.iron);
        fill(g, lx, 6, lx + 3, 10, P.iron);
        fill(g, lx + 1, 7, lx + 2, 9, P.lamp);
        fill(g, lx - 1, 10, lx + 4, 11, 'rgba(255,224,138,0.35)');
        wallSides(g, n, mask);
    });
}

/** Fachada baja (FACADE): yeso, viga y zócalo de piedra */
export function getFacadeSprite(mask, x, y, TILE_SIZE) {
    return cached(`facade:${mask}`, TILE_SIZE, (g, n) => {
        plaster(g, n, 52, 0, 9);
        fill(g, 0, 9, n, 10, P.timberLight);
        fill(g, 0, 10, n, 11, P.timberDark);
        // Zócalo de piedra con juntas
        for (let cy = 11; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
            const row = cy < 13 ? 0 : 1;
            const seam = (cx + row * 3) % 6 === 0;
            g[cy][cx] = cy === 11 ? P.stoneLight : (cy === 13 || seam) ? P.mortar : P.stone;
        }
        fill(g, 0, n - 1, n, n, P.stoneDark);
        wallSides(g, n, mask);
    });
}

/**
 * Puerta de tablones. `side` 'L'/'R' = mitad izquierda/derecha del portal
 * (el marco va en el lado exterior), `open` = abierta.
 */
export function getDoorSprite(side, open, TILE_SIZE) {
    return cached(`door:${side}:${open}`, TILE_SIZE, (g, n) => {
        const mirror = (cx) => (side === 'L' ? cx : n - 1 - cx);
        const set = (cx, cy, c) => { g[cy][mirror(cx)] = c; };
        for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
            let c;
            if (cx === 0) c = P.timberDark;
            else if (cx === 1) c = P.timber;
            else if (cy === 0) c = P.timberDark;
            else if (open) {
                if (cx <= 4) c = cx === 4 ? P.doorDark : P.doorLight;   // hoja abierta, de canto
                else c = cy >= 11 ? P.insideFloor : P.inside;
            } else {
                c = (cx - 2) % 4 === 3 ? P.doorDark : (cx - 2) % 4 === 0 ? P.doorLight : P.door;
                if (cy === 3 || cy === 12) c = P.iron;
                if (cy === n - 1) c = P.doorDark;
            }
            set(cx, cy, c);
        }
        if (!open) { set(13, 8, P.knob); set(13, 9, P.doorDark); }
        else { for (let cx = 5; cx < n; cx++) set(cx, 1, 'rgba(0,0,0,0.5)'); }
    });
}

/** Escalón de piedra delante de la puerta (transparente alrededor, va sobre la hierba) */
function paintDoorStep(ctx, w, h) {
    const n = 16, g = makeGrid(n, n);
    fill(g, 1, 0, 15, 5, P.stone);
    fill(g, 1, 0, 15, 1, P.stoneLight);
    fill(g, 1, 5, 15, 6, P.stoneDark);
    fill(g, 2, 6, 15, 7, 'rgba(0,0,0,0.2)');
    g[2][5] = g[3][11] = P.stoneDark;
    ctx.save();
    ctx.scale(w / (n * PX), h / (n * PX));
    paintGrid(ctx, g);
    ctx.restore();
}

/** Suelo interior de tablones de madera */
function paintFloor(ctx, w, h) {
    const n = 16, g = makeGrid(n, n);
    for (let cy = 0; cy < n; cy++) {
        const plank = Math.floor(cy / 4);
        for (let cx = 0; cx < n; cx++) {
            let c = cy % 4 === 3 ? P.floorDark : cy % 4 === 0 ? P.floorLight : P.floor;
            if ((cx + plank * 5) % 11 === 0 && cy % 4 !== 3) c = P.floorDark;
            else if (hash2(cx, cy, 60) < 0.05) c = P.floorDark;
            g[cy][cx] = c;
        }
    }
    ctx.save();
    ctx.scale(w / (n * PX), h / (n * PX));
    paintGrid(ctx, g);
    ctx.restore();
}

// ── Consultas de vecindad para casas ────────────────────────────────────────

const at = (layer, x, y) => (layer && layer[y] ? layer[y][x] || 0 : 0);

/** ¿La casilla (x, y) forma parte de la pared frontal de una casa? */
export function isHouseFront(state, x, y) {
    return at(state.windowLayer, x, y) !== 0 || at(state.doorLayer, x, y) !== 0 ||
        at(state.map, x, y) === TILES.FACADE;
}

/** Máscara N/E/S/W de vecinos que cumplen `pred(x, y)` */
export function mask4(x, y, pred) {
    return (pred(x, y - 1) ? N : 0) | (pred(x + 1, y) ? E : 0) | (pred(x, y + 1) ? S : 0) | (pred(x - 1, y) ? W : 0);
}

/**
 * Sprite cozy para casillas de casa (tejado, ventanas, fachada, puertas),
 * o null si no aplica y hay que usar el sprite clásico.
 */
export function getCozyHouseSprite(state, tile, x, y, TILE_SIZE) {
    switch (tile) {
        case TILES.ROOF:
            return getRoofSprite(mask4(x, y, (a, b) => at(state.roofLayer, a, b) === TILES.ROOF), x, y, TILE_SIZE);
        case TILES.WINDOW:
            return getWindowSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), x, y, TILE_SIZE);
        case TILES.WINDOW_WALKABLE: {
            const side = at(state.windowLayer, x + 1, y) === TILES.WINDOW_WALKABLE ? 'L' : 'R';
            return getLintelSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), side, TILE_SIZE);
        }
        case TILES.FACADE:
            return getFacadeSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), x, y, TILE_SIZE);
        case TILES.DOOR_OPEN_LEFT: return getDoorSprite('L', true, TILE_SIZE);
        case TILES.DOOR_CLOSED_LEFT: return getDoorSprite('L', false, TILE_SIZE);
        case TILES.DOOR_OPEN_RIGHT: return getDoorSprite('R', true, TILE_SIZE);
        case TILES.DOOR_CLOSED_RIGHT: return getDoorSprite('R', false, TILE_SIZE);
        default: return null;
    }
}
