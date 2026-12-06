/**
 * CozyTerrain.js
 * Estilo "cozy pixel art" para el terreno: hierba con briznas y flores,
 * agua con orilla de arena y espuma, y caminos/arena que se funden con la
 * hierba con bordes difuminados (dithering según la distancia al borde).
 *
 * Todo es determinista (hash de coordenadas), así el mapa no "parpadea"
 * entre frames y cada casilla se ve siempre igual.
 */

import { createSprite } from './SpriteCore.js';
import { TILES } from '../../world/TileTypes.js';

// Tamaño del "píxel" artístico: 2px reales → 16×16 píxeles por casilla de 32px
export const PX = 2;

export const PALETTE = {
    grass: '#6aa84f', grassDark: '#5a9442', grassLight: '#82bf5e', grassBlade: '#4f8638',
    flowerWhite: '#f4f1de', flowerYellow: '#f2d36b', flowerLilac: '#c3a6d8', pebble: '#9a9a8e',
    water: '#4a7fc8', waterDark: '#3f6fb5', waterLight: '#8db8ec', foam: '#d8ecf7',
    bank: '#d9bf86', bankDark: '#c2a56c',
    dirt: '#c19a6b', dirtDark: '#a98258', dirtLight: '#d4b085',
    leaf: '#4c8f3c', leafDark: '#2f6430', leafLight: '#6fb04f', leafOutline: '#244a26',
    rock: '#a3a6a0', rockDark: '#7c7f7a', rockLight: '#c9cbc4',
    wood: '#9c6a3c', woodDark: '#6e4526', woodLight: '#c08a52',
    sand: '#e6d29c', sandDark: '#d4bd84', sandLight: '#f3e6bd',
};

/** Hash entero determinista de 2 (o 3) enteros → [0, 1) */
export function hash2(x, y, seed = 0) {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

// Bits de vecinos (sentido horario empezando por el norte)
export const N = 1, NE = 2, E = 4, SE = 8, S = 16, SW = 32, W = 64, NW = 128;
const DIRS = [[0, -1, N], [1, -1, NE], [1, 0, E], [1, 1, SE], [0, 1, S], [-1, 1, SW], [-1, 0, W], [-1, -1, NW]];

/**
 * Máscara de vecinos que cumplen `pred`. Fuera del mapa no cuenta.
 * @param {number[][]} map
 */
export function neighborMask(map, x, y, pred) {
    let mask = 0;
    for (const [dx, dy, bit] of DIRS) {
        const row = map[y + dy];
        if (!row) continue;
        const t = row[x + dx];
        if (t !== undefined && pred(t)) mask |= bit;
    }
    return mask;
}

/**
 * Distancia (en píxeles artísticos, celda 0..n-1) desde la celda (cx, cy)
 * hasta el borde más cercano marcado en `mask`. Las diagonales solo cuentan
 * como esquina cuando ninguno de sus lados adyacentes está marcado.
 * Devuelve Infinity si no hay borde.
 */
export function edgeDistance(mask, cx, cy, n = 16) {
    const far = n - 1;
    let d = Infinity;
    if (mask & N) d = Math.min(d, cy);
    if (mask & S) d = Math.min(d, far - cy);
    if (mask & W) d = Math.min(d, cx);
    if (mask & E) d = Math.min(d, far - cx);
    const corner = (bit, a, b, px, py) => {
        if ((mask & bit) && !(mask & a) && !(mask & b)) d = Math.min(d, Math.hypot(cx - px, cy - py));
    };
    corner(NE, N, E, far, 0);
    corner(SE, S, E, far, far);
    corner(SW, S, W, 0, far);
    corner(NW, N, W, 0, 0);
    // Esquinas convexas redondeadas: dos lados contiguos marcados
    const R = 5;
    // (sx, sy): hacia qué lado está la esquina (+1 derecha/abajo, -1 izquierda/arriba)
    const round = (a, b, sx, sy) => {
        if (!((mask & a) && (mask & b))) return;
        const ox = sx > 0 ? far - R : R;
        const oy = sy > 0 ? far - R : R;
        if ((cx - ox) * sx > 0 && (cy - oy) * sy > 0) {
            d = Math.min(d, Math.max(0, R - Math.hypot(cx - ox, cy - oy)));
        }
    };
    round(N, E, 1, -1);
    round(S, E, 1, 1);
    round(S, W, -1, 1);
    round(N, W, -1, -1);
    return d;
}

const isWaterLike = t => t === TILES.WATER || t === TILES.BRIDGE || t === TILES.CORAL;
const isDirt = t => t === TILES.PATH;
const isSandy = t => t === TILES.SAND || t === TILES.DUNE || t === TILES.SEASHELL;

function px(ctx, cx, cy, color) {
    ctx.fillStyle = color;
    ctx.fillRect(cx * PX, cy * PX, PX, PX);
}

// ── Casillas base ────────────────────────────────────────────────────────────

function paintGrass(ctx, w, h, seed, decor) {
    const n = w / PX;
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, w, h);
    for (let cy = 0; cy < n; cy++) {
        for (let cx = 0; cx < n; cx++) {
            const r = hash2(cx, cy, seed);
            if (r < 0.06) px(ctx, cx, cy, PALETTE.grassDark);
            else if (r > 0.97) px(ctx, cx, cy, PALETTE.grassLight);
        }
    }
    // Briznas: trazos verticales de 2 píxeles, claras con sombra debajo
    for (let i = 0; i < 9; i++) {
        const cx = Math.floor(hash2(i, 1, seed) * n);
        const cy = Math.floor(hash2(i, 2, seed) * (n - 2));
        const light = hash2(i, 3, seed) > 0.4;
        px(ctx, cx, cy, light ? PALETTE.grassLight : PALETTE.grassBlade);
        px(ctx, cx, cy + 1, light ? PALETTE.grassLight : PALETTE.grassBlade);
        if (light) px(ctx, cx, cy + 2, PALETTE.grassBlade);
    }
    if (decor === 'flowers') {
        const colors = [PALETTE.flowerWhite, PALETTE.flowerYellow, PALETTE.flowerLilac];
        const color = colors[Math.floor(hash2(7, 7, seed) * colors.length)];
        for (let i = 0; i < 3; i++) {
            const cx = 3 + Math.floor(hash2(i, 11, seed) * (n - 6));
            const cy = 3 + Math.floor(hash2(i, 12, seed) * (n - 6));
            px(ctx, cx, cy, color);
            px(ctx, cx, cy + 1, PALETTE.grassBlade);
        }
    } else if (decor === 'pebbles') {
        for (let i = 0; i < 2; i++) {
            const cx = 2 + Math.floor(hash2(i, 21, seed) * (n - 4));
            const cy = 2 + Math.floor(hash2(i, 22, seed) * (n - 4));
            px(ctx, cx, cy, PALETTE.pebble);
        }
    }
}

function paintSpeckled(ctx, w, h, seed, base, dark, light) {
    const n = w / PX;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let cy = 0; cy < n; cy++) {
        for (let cx = 0; cx < n; cx++) {
            const r = hash2(cx, cy, seed);
            if (r < 0.14) px(ctx, cx, cy, dark);
            else if (r > 0.93) px(ctx, cx, cy, light);
        }
    }
}

function paintWater(ctx, w, h, seed) {
    const n = w / PX;
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(0, 0, w, h);
    for (let cy = 0; cy < n; cy++) {
        for (let cx = 0; cx < n; cx++) {
            if (hash2(cx, cy, seed) < 0.05) px(ctx, cx, cy, PALETTE.waterDark);
        }
    }
    // Reflejos: pequeños trazos horizontales/diagonales claros
    for (let i = 0; i < 2; i++) {
        if (hash2(i, 31, seed) < 0.35) continue;
        const cx = 2 + Math.floor(hash2(i, 32, seed) * (n - 6));
        const cy = 2 + Math.floor(hash2(i, 33, seed) * (n - 4));
        const diag = hash2(i, 34, seed) > 0.5;
        for (let k = 0; k < 3; k++) px(ctx, cx + k, cy + (diag ? k : 0), PALETTE.waterLight);
    }
}

/**
 * Genera los sprites base del estilo y los sobreescribe en el objeto de sprites:
 * grass/water/path/sand + arrays de variantes.
 */
export function generateCozyTerrainSprites(TILE_SIZE) {
    const grassVariants = [];
    for (let i = 0; i < 6; i++) grassVariants.push(createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) => paintGrass(c, w, h, 100 + i, null)));
    for (let i = 0; i < 3; i++) grassVariants.push(createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) => paintGrass(c, w, h, 200 + i, 'flowers')));
    grassVariants.push(createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) => paintGrass(c, w, h, 300, 'pebbles')));

    const waterVariants = [0, 1, 2, 3].map(i => createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) => paintWater(c, w, h, 400 + i)));
    const pathVariants = [0, 1, 2].map(i => createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) =>
        paintSpeckled(c, w, h, 500 + i, PALETTE.dirt, PALETTE.dirtDark, PALETTE.dirtLight)));
    const sandVariants = [0, 1, 2].map(i => createSprite(TILE_SIZE, TILE_SIZE, (c, w, h) =>
        paintSpeckled(c, w, h, 600 + i, PALETTE.sand, PALETTE.sandDark, PALETTE.sandLight)));

    return {
        grass: grassVariants[0], water: waterVariants[0], path: pathVariants[0], sand: sandVariants[0],
        grassVariants, waterVariants, pathVariants, sandVariants,
        cozyTree: createSprite(TILE_SIZE, TILE_SIZE, paintTree),
        cozyBoulder: createSprite(TILE_SIZE, TILE_SIZE, paintBoulder),
    };
}

function paintTree(ctx, w) {
    const n = w / PX;
    const s = n / 16;
    const cxC = 7.5 * s, cyC = 6.5 * s, r = 6.6 * s;
    // Sombra en el suelo
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
        if (((cx - 8.5 * s) / (5.5 * s)) ** 2 + ((cy - 13.5 * s) / (2 * s)) ** 2 <= 1) ctx.fillRect(cx * PX, cy * PX, PX, PX);
    }
    // Tronco
    for (let cy = Math.floor(11 * s); cy < Math.floor(14.5 * s); cy++) {
        for (let cx = Math.floor(6.5 * s); cx < Math.ceil(9 * s); cx++) {
            px(ctx, cx, cy, cx === Math.floor(6.5 * s) ? PALETTE.woodLight : PALETTE.woodDark);
        }
    }
    // Copa: contorno oscuro, sombra abajo-derecha, luz arriba-izquierda
    for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
        const dx = cx + 0.5 - cxC, dy = cy + 0.5 - cyC;
        const dist = Math.hypot(dx, dy) + (hash2(cx, cy, 77) - 0.5) * 0.9;
        if (dist > r) continue;
        let c = PALETTE.leaf;
        if (dist > r - 1) c = PALETTE.leafOutline;
        else if (dx + dy > r * 0.55) c = PALETTE.leafDark;
        else if (dx + dy < -r * 0.45 && hash2(cx, cy, 78) > 0.25) c = PALETTE.leafLight;
        else if (hash2(cx, cy, 79) < 0.08) c = PALETTE.leafDark;
        px(ctx, cx, cy, c);
    }
}

function paintBoulder(ctx, w) {
    const n = w / PX, s = n / 16;
    for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
        const dx = (cx + 0.5 - 8 * s) / (5.5 * s), dy = (cy + 0.5 - 9 * s) / (4.2 * s);
        const e = dx * dx + dy * dy + (hash2(cx, cy, 88) - 0.5) * 0.15;
        if (((cx + 0.5 - 8.8 * s) / (5.8 * s)) ** 2 + ((cy + 0.5 - 12.5 * s) / (2 * s)) ** 2 <= 1 && e > 1) {
            ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(cx * PX, cy * PX, PX, PX);
        }
        if (e > 1) continue;
        let c = PALETTE.rock;
        if (e > 0.78) c = PALETTE.rockDark;
        else if (dy < -0.3 && dx < 0.2) c = PALETTE.rockLight;
        else if (dy > 0.45) c = PALETTE.rockDark;
        px(ctx, cx, cy, c);
    }
}

const compositeCache = new Map();
/** Superpone `top` sobre `base` (cacheado por clave) para que no quede fondo negro */
function composite(key, base, top) {
    if (!base || !top) return top || base || null;
    let c = compositeCache.get(key);
    if (!c) {
        c = createSprite(base.width, base.height, ctx => { ctx.drawImage(base, 0, 0); ctx.drawImage(top, 0, 0); });
        compositeCache.set(key, c);
    }
    return c;
}

/** Elige variante: la mayoría lisas, flores/piedras como detalle ocasional */
export function pickVariant(variants, x, y) {
    if (!variants || variants.length === 0) return null;
    if (variants.length >= 10) {
        // hierba: 0-5 lisas (88%), 6-8 flores (9%), 9 piedras (3%)
        const r = hash2(x, y, 9);
        if (r < 0.88) return variants[Math.floor(hash2(x, y, 1) * 6)];
        if (r < 0.97) return variants[6 + Math.floor(hash2(x, y, 2) * 3)];
        return variants[9];
    }
    return variants[Math.floor(hash2(x, y, 3) * variants.length)];
}

// ── Transiciones (overlays cacheados por máscara) ───────────────────────────

const overlayCache = new Map();

function cachedOverlay(key, TILE_SIZE, paint) {
    let s = overlayCache.get(key);
    if (!s) {
        s = createSprite(TILE_SIZE, TILE_SIZE, paint);
        overlayCache.set(key, s);
    }
    return s;
}

/**
 * Orilla dentro de una casilla de agua: banda de arena, espuma y agua clara,
 * con borde irregular (ruido según distancia).
 */
export function shoreLayer(d, noise) {
    const v = d + (noise - 0.5) * 1.8;
    if (v < 2.2) return 'bank';
    if (v < 3) return 'bankDark';
    if (v < 3.9) return 'foam';
    if (v < 5.5) return noise > 0.6 ? 'waterLight' : null;
    return null;
}

/**
 * Probabilidad de "derrame" de tierra/arena sobre la hierba vecina
 * según la distancia al borde (gradiente tipo campo de distancias).
 */
export function fringeProbability(d, width = 6) {
    if (d >= width) return 0;
    const t = 1 - d / width;
    return Math.min(1, t * t * 1.1);
}

function getShoreOverlay(mask, TILE_SIZE) {
    return cachedOverlay(`shore:${mask}`, TILE_SIZE, (ctx, w) => {
        const n = w / PX;
        for (let cy = 0; cy < n; cy++) {
            for (let cx = 0; cx < n; cx++) {
                const d = edgeDistance(mask, cx, cy, n);
                if (!isFinite(d)) continue;
                const layer = shoreLayer(d, hash2(cx, cy, mask + 7));
                if (layer) px(ctx, cx, cy, PALETTE[layer]);
            }
        }
    });
}

function getFringeOverlay(kind, mask, TILE_SIZE) {
    const colors = kind === 'dirt'
        ? [PALETTE.dirt, PALETTE.dirtDark, PALETTE.dirtLight]
        : [PALETTE.sand, PALETTE.sandDark, PALETTE.sandLight];
    return cachedOverlay(`fringe:${kind}:${mask}`, TILE_SIZE, (ctx, w) => {
        const n = w / PX;
        for (let cy = 0; cy < n; cy++) {
            for (let cx = 0; cx < n; cx++) {
                const d = edgeDistance(mask, cx, cy, n);
                if (!isFinite(d)) continue;
                if (hash2(cx, cy, mask * 3 + 1) < fringeProbability(d)) {
                    const r = hash2(cx, cy, mask * 5 + 2);
                    px(ctx, cx, cy, r < 0.75 ? colors[0] : r < 0.9 ? colors[1] : colors[2]);
                }
            }
        }
    });
}

/**
 * Valla de madera: poste central y travesaños hacia los vecinos que también son valla.
 * Sin vecinos (o solo verticales) se dibuja el tramo vertical; solo horizontales, horizontal.
 */
export function getFenceOverlay(mask, TILE_SIZE) {
    return cachedOverlay(`fence:${mask}`, TILE_SIZE, (ctx, w) => {
        const n = w / PX, mid = n / 2;
        const rect = (x0, y0, x1, y1, color) => { ctx.fillStyle = color; ctx.fillRect(x0 * PX, y0 * PX, (x1 - x0) * PX, (y1 - y0) * PX); };
        const horiz = (mask & (E | W)) !== 0;
        const vert = (mask & (N | S)) !== 0 || !horiz;
        // Travesaños horizontales (dos barras con sombra)
        if (horiz) {
            const x0 = (mask & W) ? 0 : mid - 1, x1 = (mask & E) ? n : mid + 1;
            for (const y of [mid - 4, mid]) {
                rect(x0, y, x1, y + 2, PALETTE.wood);
                rect(x0, y, x1, y + 1, PALETTE.woodLight);
                rect(x0, y + 2, x1, y + 3, PALETTE.woodDark);
            }
        }
        // Travesaños verticales
        if (vert) {
            const y0 = (mask & N) ? 0 : mid - 3, y1 = (mask & S) ? n : mid + 3;
            for (const x of [mid - 3, mid + 1]) {
                rect(x, y0, x + 2, y1, PALETTE.wood);
                rect(x, y0, x + 1, y1, PALETTE.woodLight);
            }
        }
        // Poste central con sombra en el suelo
        rect(mid - 2, mid + 4, mid + 3, mid + 5, 'rgba(0,0,0,0.25)');
        rect(mid - 2, mid - 6, mid + 2, mid + 4, PALETTE.woodDark);
        rect(mid - 1, mid - 6, mid + 1, mid + 3, PALETTE.wood);
        rect(mid - 1, mid - 6, mid, mid + 3, PALETTE.woodLight);
    });
}

/**
 * Sprite base de la casilla con variante según su posición.
 * @returns {HTMLCanvasElement|null} null si el estilo no aplica a esa casilla
 */
export function getCozyBaseSprite(sprites, tile, x, y) {
    switch (tile) {
        case TILES.GRASS: return pickVariant(sprites.grassVariants, x, y);
        case TILES.WATER: return pickVariant(sprites.waterVariants, x, y);
        case TILES.PATH: return pickVariant(sprites.pathVariants, x, y);
        case TILES.SAND: return pickVariant(sprites.sandVariants, x, y);
        // Las murallas de ciudad se dibujan como valla de madera sobre hierba
        case TILES.WALL: return pickVariant(sprites.grassVariants, x, y);
        // Elementos con transparencia: se dibujan sobre su suelo, nunca sobre negro
        // Los árboles se dibujan grandes en la capa de árboles: aquí solo su suelo
        case TILES.TREE:
        case TILES.DEAD_TREE:
            if (sprites.bigTrees) return pickVariant(sprites.grassVariants, x, y);
            // fallthrough
        case TILES.STONE: {
            const top = tile === TILES.TREE ? sprites.cozyTree : tile === TILES.STONE ? sprites.cozyBoulder : sprites.deadTree;
            const i = sprites.grassVariants ? sprites.grassVariants.indexOf(pickVariant(sprites.grassVariants, x, y)) : 0;
            return composite(`${tile}:g${i}`, pickVariant(sprites.grassVariants, x, y), top);
        }
        case TILES.DOOR_SHADOW: {
            const base = pickVariant(sprites.grassVariants, x, y);
            return composite(`step:g${sprites.grassVariants.indexOf(base)}`, base, sprites.cozyDoorStep);
        }
        case TILES.PALM_TREE:
        case TILES.CACTUS: {
            const base = pickVariant(sprites.sandVariants, x, y);
            const i = sprites.sandVariants ? sprites.sandVariants.indexOf(base) : 0;
            return composite(`${tile}:s${i}`, base, tile === TILES.PALM_TREE ? sprites.palmTree : sprites.cactus);
        }
        default: return null;
    }
}

/**
 * Overlay de transición para la casilla (x, y), o null si no hay.
 * - Agua junto a tierra → orilla de arena con espuma.
 * - Hierba junto a camino/arena → bordes difuminados.
 */
export function getTransitionOverlay(map, tile, x, y, TILE_SIZE) {
    if (tile === TILES.WATER) {
        const mask = neighborMask(map, x, y, t => !isWaterLike(t));
        return mask ? getShoreOverlay(mask, TILE_SIZE) : null;
    }
    if (tile === TILES.WALL) {
        const mask = neighborMask(map, x, y, t => t === TILES.WALL) & (N | E | S | W);
        return getFenceOverlay(mask, TILE_SIZE);
    }
    if (tile === TILES.PUMICE) {
        const dirt = neighborMask(map, x, y, isDirt);
        return dirt ? getFringeOverlay('dirt', dirt, TILE_SIZE) : null;
    }
    if (tile === TILES.GRASS) {
        const dirt = neighborMask(map, x, y, isDirt);
        if (dirt) return getFringeOverlay('dirt', dirt, TILE_SIZE);
        const sand = neighborMask(map, x, y, isSandy);
        if (sand) return getFringeOverlay('sand', sand, TILE_SIZE);
    }
    return null;
}
