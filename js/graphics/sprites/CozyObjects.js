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
import { FAIRY_VILLAGE_MAP, fairyHouseAt } from '../../world/FairyVillage.js';

export const HOUSE_PALETTE = {
    roof: '#b85e48', roofLight: '#d6825c', roofDark: '#8e4838', roofOutline: '#5c3028', ridge: '#823e32',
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

/**
 * Casas del Claro de las Hadas: misma estructura y sprites que las de Brezalia, con otra paleta
 * por tipo de casa y algún detalle (motas en el tejado, enredaderas, ventanas que brillan,
 * puerta redonda de una sola hoja). La clave es `kind` de FAIRY_HOUSES (FairyVillage.js).
 */
const FAIRY_BASE = {
    ...HOUSE_PALETTE, fairy: true,
    timber: '#5f8f3e', timberLight: '#7fb153', timberDark: '#3d6129',
    stone: '#b8b0d8', stoneLight: '#d6d0f0', stoneDark: '#8e86b4', mortar: '#736b99',
    glass: '#ffd97a', glassDark: '#f0a94a', glassLight: '#fff6c8',
    box: '#6b4a2a', leaf: '#4f9a48', flowerRed: '#ff7fb8', flowerYellow: '#ffe066', flowerPink: '#c9a6ff',
    door: '#6aa04a', doorDark: '#40702f', doorLight: '#8cc466', iron: '#3d6129', knob: '#ffd34d',
    inside: '#3a2440', insideFloor: '#5b3d55',
    floor: '#c99a78', floorDark: '#a77a5c', floorLight: '#e0b896', rug: '#8fc46a', rugDark: '#6aa04a',
    lamp: '#c8f7ff', vine: '#4f9a48', vineLight: '#7fc45e', spot: null,
};
export const FAIRY_THEMES = {
    mushroom: { ...FAIRY_BASE,
        roof: '#d0443e', roofLight: '#ea6a5a', roofDark: '#a32f30', roofOutline: '#5a1820', ridge: '#b83a36', spot: '#fff4e8',
        plaster: '#f4ead6', plasterShade: '#e2d4b8', plasterDark: '#c6b392' },
    flower: { ...FAIRY_BASE,
        roof: '#e88ac0', roofLight: '#f7b2da', roofDark: '#c0629c', roofOutline: '#6a2a55', ridge: '#d470ac', spot: '#ffe680',
        plaster: '#f3ecf7', plasterShade: '#e2d6ec', plasterDark: '#c4b2d4',
        door: '#9a6ad0', doorDark: '#6a44a0', doorLight: '#b994e6', rug: '#ffb3d9', rugDark: '#e88ac0' },
    acorn: { ...FAIRY_BASE,
        roof: '#8a5a34', roofLight: '#a8744a', roofDark: '#6a4024', roofOutline: '#3a2414', ridge: '#5a3a20', spot: '#b8875a',
        plaster: '#e8c28a', plasterShade: '#d4a86c', plasterDark: '#b88a4e',
        door: '#9c6a3c', doorDark: '#6e4526', doorLight: '#c08a52', rug: '#d9a25a', rugDark: '#b88a4e' },
    great_tree: { ...FAIRY_BASE,
        roof: '#4f9a48', roofLight: '#74bf5e', roofDark: '#357036', roofOutline: '#1c3d22', ridge: '#3f8040', spot: '#ffb3d9',
        plaster: '#9a6e48', plasterShade: '#86603e', plasterDark: '#6e4c30',
        timber: '#5e3b22', timberLight: '#7f5232', timberDark: '#3e2716', vine: '#74bf5e', vineLight: '#a6e07a',
        door: '#d9a441', doorDark: '#a8742a', doorLight: '#f2c766', rug: '#c9a6ff', rugDark: '#9a6ad0' },
};

/** Tema de la casa que ocupa (x, y): una clave de FAIRY_THEMES en el Claro de las Hadas, o null */
export function houseTheme(state, x, y) {
    if (state?.currentMap !== FAIRY_VILLAGE_MAP) return null;
    const h = fairyHouseAt(x, y);
    return h && FAIRY_THEMES[h.kind] ? h.kind : null;
}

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
function cached(key, TILE_SIZE, paint, theme = null) {
    key = `${theme || 'town'}:${key}:${TILE_SIZE}`;
    let s = houseCache.get(key);
    if (!s) {
        s = createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            const n = 16;
            const g = makeGrid(n, n);
            // La paleta activa (P) es la del tema mientras se pinta (pintado síncrono)
            P = (theme && FAIRY_THEMES[theme]) || HOUSE_PALETTE;
            try { paint(g, n); } finally { P = HOUSE_PALETTE; }
            ctx.save();
            ctx.scale(w / (n * PX), h / (n * PX));
            paintGrid(ctx, g);
            ctx.restore();
        });
        houseCache.set(key, s);
    }
    return s;
}

let P = HOUSE_PALETTE;
const fill = (g, x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (g[y] && x >= 0 && x < g[y].length) g[y][x] = c; };

/**
 * Tejado de tejas. `mask` = vecinos (N/E/S/W) que también son tejado:
 * sin vecino al norte → cumbrera; sin vecino al sur → alero; laterales → contorno.
 */
export function getRoofSprite(mask, x, y, TILE_SIZE, theme = null) {
    const v = hash2(x, y, 31) < 0.5 ? 0 : 1;
    const spots = theme ? Math.floor(hash2(x, y, 34) * 3) : 0;
    return cached(`roof:${mask}:${v}:${spots}`, TILE_SIZE, (g, n) => {
        for (let cy = 0; cy < n; cy++) {
            const row = Math.floor(cy / 4), r = cy % 4;
            for (let cx = 0; cx < n; cx++) {
                const offset = cx + (row % 2) * 2;
                const tileCol = offset % 4;
                const worn = hash2(Math.floor(offset / 4), row, 40 + v) < 0.22;
                // Tejas curvas con luz en una cara y sombra en el solape.
                let c = P.roof;
                if (r === 3 || (tileCol === 0 && r > 0)) c = P.roofDark;
                else if (!worn && ((r === 0 && tileCol !== 0) || (r === 1 && tileCol === 1))) c = P.roofLight;
                g[cy][cx] = c;
            }
        }
        if (!(mask & N)) { fill(g, 0, 0, n, 1, P.roofOutline); fill(g, 0, 1, n, 3, P.ridge); fill(g, 0, 3, n, 4, P.roofLight); }
        if (!(mask & S)) { fill(g, 0, n - 3, n, n - 1, P.roofDark); fill(g, 0, n - 1, n, n, P.roofOutline); }
        if (!(mask & W)) { fill(g, 0, 0, 1, n, P.roofOutline); fill(g, 1, 0, 2, n, P.roofLight); }
        if (!(mask & E)) { fill(g, n - 2, 0, n - 1, n, P.roofDark); fill(g, n - 1, 0, n, n, P.roofOutline); }
        if (P.fairy) fairyRoof(g, n, mask, spots);
    }, theme);
}

/** Detalles de hada en el tejado: esquinas redondeadas y motas (seta), polen (flor) o flores (árbol) */
function fairyRoof(g, n, mask, spots) {
    // Esquinas redondeadas del sombrero
    const round = (cx, cy, ox, oy) => { g[cy][cx] = null; g[cy + oy][cx] = P.roofOutline; g[cy][cx + ox] = P.roofOutline; };
    if (!(mask & N) && !(mask & W)) round(0, 0, 1, 1);
    if (!(mask & N) && !(mask & E)) round(n - 1, 0, -1, 1);
    if (!(mask & S) && !(mask & W)) round(0, n - 1, 1, -1);
    if (!(mask & S) && !(mask & E)) round(n - 1, n - 1, -1, -1);
    if (!P.spot) return;
    const SPOTS = [[[4, 6, 3], [11, 10, 2]], [[9, 5, 2], [3, 11, 2], [12, 13, 1]], [[6, 9, 3]]][spots];
    for (const [sx, sy, r] of SPOTS) {
        for (let cy = sy - r; cy <= sy + r; cy++) for (let cx = sx - r; cx <= sx + r; cx++) {
            if (cy < 4 || cy > n - 3 || cx < 2 || cx > n - 3) continue;
            if ((cx - sx) ** 2 + (cy - sy) ** 2 <= r * r) g[cy][cx] = P.spot;
        }
        if (g[sy - r + 1]?.[sx - 1] === P.spot) g[sy - r + 1][sx - 1] = '#ffffff';
    }
}

/** Enredadera que cae por el lado de la pared de las casas de hada */
function fairyVine(g, n, seed) {
    if (!P.fairy) return;
    const x0 = 2 + Math.floor(hash2(seed, 1, 35) * (n - 4));
    const len = 4 + Math.floor(hash2(seed, 2, 35) * 6);
    for (let cy = 0; cy < len; cy++) {
        const cx = x0 + (cy % 4 === 1 ? 1 : cy % 4 === 3 ? -1 : 0);
        g[cy][cx] = P.vine;
        if (cy % 3 === 2) { g[cy][cx + 1] = P.vineLight; if (cy === len - 1) g[cy][cx] = P.flowerRed; }
    }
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
export function getWindowSprite(mask, x, y, TILE_SIZE, theme = null) {
    const flowers = hash2(x, y, 32) < 0.65;
    const vine = theme && hash2(x, y, 36) < 0.5 ? x % 4 : -1;
    return cached(`win:${mask}:${flowers}:${vine}`, TILE_SIZE, (g, n) => {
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
        if (P.fairy) {
            // Ventana redonda: esquinas del marco con la pared
            for (const [cx, cy] of [[3, 4], [12, 4], [3, 12], [12, 12]]) g[cy][cx] = P.plaster;
            for (const [cx, cy] of [[4, 5], [11, 5]]) g[cy][cx] = P.timberDark;
            if (vine >= 0) fairyVine(g, n, vine);
        }
        wallSides(g, n, mask);
    }, theme);
}

/**
 * Pared sobre la puerta (WINDOW_WALKABLE): dintel de madera y farolillo.
 * `side` = 'L' si es la mitad izquierda del portal, 'R' si es la derecha.
 */
export function getLintelSprite(mask, side, TILE_SIZE, theme = null, open = true) {
    return cached(`lintel:${mask}:${side}:${side === 'C' && open}`, TILE_SIZE, (g, n) => {
        plaster(g, n, 51);
        eaveShadow(g, n);
        if (side === 'C') {
            // Portal de una sola hoja: arco redondo que corona la puerta de abajo y farolillo encima
            for (let cy = 6; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
                const d = Math.hypot(cx + 0.5 - n / 2, (cy + 0.5 - n) * 1.25);
                if (d <= 8 && d > 6) g[cy][cx] = d > 7 ? P.timberDark : P.timber;
                else if (d <= 6) g[cy][cx] = open ? P.inside : (cx - 2) % 3 === 2 ? P.doorDark : P.door;
            }
            fill(g, 7, 1, 9, 3, P.iron);
            fill(g, 6, 3, 10, 6, P.iron);
            fill(g, 7, 4, 9, 6, P.lamp);
            wallSides(g, n, mask);
            return;
        }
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
    }, theme);
}

/** Fachada baja (FACADE): yeso, viga y zócalo de piedra */
export function getFacadeSprite(mask, x, y, TILE_SIZE, theme = null) {
    const deco = theme ? Math.floor(hash2(x, y, 37) * 3) : 0;
    return cached(`facade:${mask}:${deco}`, TILE_SIZE, (g, n) => {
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
        if (P.fairy && deco === 1) {
            // Setitas al pie de la pared
            for (const [cx, h] of [[4, 3], [10, 2]]) {
                fill(g, cx, n - h, cx + 1, n, P.plasterShade);
                fill(g, cx - 1, n - h - 2, cx + 2, n - h, P.flowerRed);
                g[n - h - 2][cx] = P.glassLight;
            }
        } else if (P.fairy && deco === 2) {
            for (const cx of [3, 6, 11]) { g[n - 2][cx] = P.leaf; g[n - 3][cx] = cx === 6 ? P.flowerYellow : P.flowerPink; }
        }
        wallSides(g, n, mask);
    }, theme);
}

/**
 * Puerta de tablones. `side` 'L'/'R' = mitad izquierda/derecha del portal
 * (el marco va en el lado exterior), `open` = abierta.
 */
export function getDoorSprite(side, open, TILE_SIZE, theme = null) {
    if (side === 'C') return getSingleDoorSprite(open, TILE_SIZE, theme);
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
    }, theme);
}

/**
 * Puerta de una sola hoja (una celda): marco a los dos lados; la parte de arriba del arco la
 * pone el dintel (getLintelSprite 'C'). Abierta se ve la hoja de canto y el interior.
 */
function getSingleDoorSprite(open, TILE_SIZE, theme) {
    return cached(`door:C:${open}`, TILE_SIZE, (g, n) => {
        for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
            let c;
            if (cx === 0 || cx === n - 1) c = P.timberDark;
            else if (cx === 1 || cx === n - 2) c = P.timber;
            else if (open) {
                if (cx <= 4) c = cx === 4 ? P.doorDark : P.doorLight;
                else c = cy >= 10 ? P.insideFloor : P.inside;
            } else {
                c = (cx - 2) % 3 === 2 ? P.doorDark : P.door;
                if (cy === 4 || cy === 11) c = P.iron;
            }
            g[cy][cx] = c;
        }
        fill(g, 0, n - 1, n, n, P.timberDark);
        if (!open) { g[8][11] = P.knob; g[9][11] = P.doorDark; }
        else for (let cx = 5; cx < n - 2; cx++) g[0][cx] = 'rgba(0,0,0,0.5)';
    }, theme);
}

/** Suelo interior de las casas de hada: tablones claros con una alfombra de hojas en el centro */
export function getFairyFloorSprite(x, y, TILE_SIZE, theme) {
    const rug = hash2(x, y, 38) < 0.35;
    return cached(`floor:${rug}`, TILE_SIZE, (g, n) => {
        for (let cy = 0; cy < n; cy++) {
            const plank = Math.floor(cy / 4);
            for (let cx = 0; cx < n; cx++) {
                let c = cy % 4 === 3 ? P.floorDark : cy % 4 === 0 ? P.floorLight : P.floor;
                if ((cx + plank * 5) % 11 === 0 && cy % 4 !== 3) c = P.floorDark;
                g[cy][cx] = c;
            }
        }
        if (rug) for (let cy = 3; cy < 13; cy++) for (let cx = 3; cx < 13; cx++) {
            const d = Math.hypot(cx - 7.5, cy - 7.5);
            if (d <= 5) g[cy][cx] = d > 4 ? P.rugDark : (cx + cy) % 4 === 0 ? P.rugDark : P.rug;
        }
    }, theme);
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
    const theme = houseTheme(state, x, y);
    const single = (layer, v) => at(layer, x - 1, y) !== v && at(layer, x + 1, y) !== v;
    const doorSide = (L) => (single(state.doorLayer, at(state.doorLayer, x, y)) ? 'C' : L);
    switch (tile) {
        case TILES.ROOF:
            return getRoofSprite(mask4(x, y, (a, b) => at(state.roofLayer, a, b) === TILES.ROOF), x, y, TILE_SIZE, theme);
        case TILES.WINDOW:
            return getWindowSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), x, y, TILE_SIZE, theme);
        case TILES.WINDOW_WALKABLE: {
            const side = single(state.windowLayer, TILES.WINDOW_WALKABLE) ? 'C'
                : at(state.windowLayer, x + 1, y) === TILES.WINDOW_WALKABLE ? 'L' : 'R';
            const below = at(state.doorLayer, x, y + 1);
            const open = below !== TILES.DOOR_CLOSED_LEFT && below !== TILES.DOOR_CLOSED_RIGHT;
            return getLintelSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), side, TILE_SIZE, theme, open);
        }
        case TILES.FACADE:
            return getFacadeSprite(mask4(x, y, (a, b) => isHouseFront(state, a, b)) & (E | W), x, y, TILE_SIZE, theme);
        case TILES.FLOOR_INTERIOR: return theme ? getFairyFloorSprite(x, y, TILE_SIZE, theme) : null;
        case TILES.DOOR_OPEN_LEFT: return getDoorSprite(doorSide('L'), true, TILE_SIZE, theme);
        case TILES.DOOR_CLOSED_LEFT: return getDoorSprite(doorSide('L'), false, TILE_SIZE, theme);
        case TILES.DOOR_OPEN_RIGHT: return getDoorSprite(doorSide('R'), true, TILE_SIZE, theme);
        case TILES.DOOR_CLOSED_RIGHT: return getDoorSprite(doorSide('R'), false, TILE_SIZE, theme);
        default: return null;
    }
}
