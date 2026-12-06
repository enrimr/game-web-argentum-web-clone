/**
 * CozyNature.js
 * Resto de elementos del mapa en estilo "cozy pixel art": piedras y rocas,
 * montañas (con acantilado), grava/ceniza, mazmorras (muros de bloque, losas,
 * columnas), puentes de madera y paredes interiores de casa.
 *
 * Igual que el terreno, todo es determinista por coordenadas y se cachea:
 * los elementos con transparencia se componen sobre el suelo que los rodea.
 */

import { createSprite } from './SpriteCore.js';
import { TILES } from '../../world/TileTypes.js';
import { PX, PALETTE, hash2, pickVariant, N, E, S, W } from './CozyTerrain.js';
import { HOUSE_PALETTE } from './CozyObjects.js';

const ART = 16; // píxeles artísticos por casilla

export const NATURE_PALETTE = {
    // Piedra gris (piedras sueltas, mazmorras)
    stone: ['#4a4d52', '#7c7f7a', '#a3a6a0', '#c9cbc4', '#e2e3dc'],
    // Roca de montaña, cálida
    rock: ['#4b4038', '#7d6e60', '#a08f7c', '#c2b29c', '#dacdb8'],
    cliff: '#6a5c50', cliffDark: '#564a41',
    moss: '#6fb04f', mossDark: '#4c8f3c',
    pumice: '#b9ad97', pumiceDark: '#a39780', pumiceLight: '#cfc4ae',
    ash: '#6d665e', ashDark: '#5c554e', ashLight: '#80786f',
    flag: '#a39a88', flagLight: '#b5ad9b', flagDark: '#958c7a', mortar: '#7d7464',
    wallTop: '#2e2d33', wallTopLight: '#3a3940', brick: '#6b6775', brickLight: '#827d8c', brickDark: '#57535f', brickMortar: '#3f3c46',
    plank: '#a9763f', plankLight: '#c99a5e', plankDark: '#7a5129', rail: '#6e4526',
};
const NP = NATURE_PALETTE;

// ── Utilidades de rejilla ───────────────────────────────────────────────────

const makeGrid = () => Array.from({ length: ART }, () => Array(ART).fill(null));

function gridSprite(TILE_SIZE, paint) {
    return createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
        const g = makeGrid();
        paint(g);
        ctx.save();
        ctx.scale(w / (ART * PX), h / (ART * PX));
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (!g[y][x]) continue;
            ctx.fillStyle = g[y][x];
            ctx.fillRect(x * PX, y * PX, PX, PX);
        }
        ctx.restore();
    });
}

const cache = new Map();
function cached(key, make) {
    let s = cache.get(key);
    if (!s) { s = make(); cache.set(key, s); }
    return s;
}

/** Superpone varias capas (cacheado por clave) */
function stack(key, layers) {
    const parts = layers.filter(Boolean);
    if (parts.length === 0) return null;
    if (parts.length === 1) return parts[0];
    return cached(key, () => createSprite(parts[0].width, parts[0].height, ctx => {
        for (const p of parts) ctx.drawImage(p, 0, 0);
    }));
}

function speckled(g, seed, base, dark, light, pebbles) {
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        const r = hash2(x, y, seed);
        g[y][x] = r < 0.14 ? dark : r > 0.93 ? light : base;
    }
    // Guijarros: 2×1 con luz arriba y sombra debajo
    for (let i = 0; i < pebbles; i++) {
        const x = 1 + Math.floor(hash2(i, 1, seed) * (ART - 3));
        const y = 1 + Math.floor(hash2(i, 2, seed) * (ART - 3));
        g[y][x] = g[y][x + 1] = light;
        g[y + 1][x] = g[y + 1][x + 1] = dark;
    }
}

// ── Piedras y rocas ─────────────────────────────────────────────────────────

/**
 * Piedra redondeada con contorno, luz arriba-izquierda, grieta y (opcional) musgo.
 * blobs: [[cx, cy, rx, ry], ...] en art px.
 */
function paintBoulder(g, pal, blobs, seed, moss) {
    const [outline, dark, mid, light, shine] = pal;
    const inside = makeGrid();
    // Sombra en el suelo bajo cada bloque
    for (const [cx, cy, rx, ry] of blobs) {
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (((x + 0.5 - cx - 1) / (rx + 0.5)) ** 2 + ((y + 0.5 - cy - ry + 0.5) / 1.8) ** 2 <= 1) g[y][x] = 'rgba(0,0,0,0.22)';
        }
    }
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        let best = null;
        for (const [cx, cy, rx, ry] of blobs) {
            const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
            const e = dx * dx + dy * dy + (hash2(x, y, seed) - 0.5) * 0.18;
            if (e <= 1 && (!best || e < best.e)) best = { e, dx, dy };
        }
        if (!best) continue;
        inside[y][x] = true;
        const t = best.dx * 0.6 + best.dy;
        let c = mid;
        if (t > 0.55) c = dark;
        else if (t < -0.75 && best.e < 0.55) c = shine;
        else if (t < -0.25) c = light;
        else if (hash2(x, y, seed + 1) < 0.06) c = dark;
        if (moss && best.dy < -0.35 && hash2(x, y, seed + 2) < 0.75) c = best.dx < 0 ? NP.moss : NP.mossDark;
        g[y][x] = c;
    }
    // Grieta diagonal corta en el bloque principal
    const [cx, cy] = blobs[0];
    const gx = Math.round(cx + (hash2(1, 1, seed) - 0.5) * 2), gy = Math.round(cy);
    for (let k = 0; k < 3; k++) if (inside[gy + k] && inside[gy + k][gx + (k >> 1)]) g[gy + k][gx + (k >> 1)] = dark;
    // Contorno
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!inside[y][x]) continue;
        if ([[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => !(inside[y + dy] && inside[y + dy][x + dx]))) g[y][x] = outline;
    }
}

const BOULDER_SHAPES = [
    [[8, 9, 5.6, 4.4]],                         // piedra grande
    [[7, 9.5, 5, 4], [12, 11.5, 2.6, 2.2]],     // piedra con guijarro
    [[6.5, 10, 4, 3.4], [10.5, 8.5, 4, 3.8]],   // dos piedras
];

// Peñascos: una casilla de montaña aislada llena casi toda la casilla
const CRAG_SHAPES = [
    [[8, 8.5, 7.2, 6.6], [12.5, 12.5, 3, 2.6]],
    [[7.5, 8, 6.8, 6.6], [3.5, 12.5, 3, 2.6]],
    [[6, 9, 5.6, 5.8], [11, 7.5, 4.6, 5.6]],
];

// ── Sprites fijos ───────────────────────────────────────────────────────────

export function generateCozyNatureSprites(TILE_SIZE) {
    const v3 = (fn) => [0, 1, 2].map(i => gridSprite(TILE_SIZE, g => fn(g, i)));
    return {
        cozyStones: v3((g, i) => paintBoulder(g, NP.stone, BOULDER_SHAPES[i], 700 + i, i === 0)),
        cozyRocks: v3((g, i) => paintBoulder(g, NP.rock, BOULDER_SHAPES[i], 710 + i, false)),
        cozyCrags: v3((g, i) => paintBoulder(g, NP.rock, CRAG_SHAPES[i], 715 + i, i === 1)),
        pumiceVariants: v3((g, i) => speckled(g, 720 + i, NP.pumice, NP.pumiceDark, NP.pumiceLight, 2)),
        ashVariants: v3((g, i) => speckled(g, 730 + i, NP.ash, NP.ashDark, NP.ashLight, 1)),
        flagVariants: v3((g, i) => paintFlagstones(g, 740 + i)),
        cozyColumn: gridSprite(TILE_SIZE, paintColumn),
    };
}

/** Losas de piedra irregulares con juntas oscuras */
function paintFlagstones(g, seed) {
    for (let y = 0; y < ART; y++) {
        const row = Math.floor(y / 8);
        const off = (row % 2) * 4 + Math.floor(hash2(row, 0, seed) * 2);
        for (let x = 0; x < ART; x++) {
            const col = Math.floor((x + off) / 8);
            const shade = hash2(col, row, seed);
            let c = shade < 0.3 ? NP.flagDark : shade > 0.75 ? NP.flagLight : NP.flag;
            if (y % 8 === 7 || (x + off) % 8 === 7) c = NP.mortar;
            else if ((y % 8 === 0 || (x + off) % 8 === 0) && hash2(x, y, seed) < 0.7) c = NP.flagLight;
            else if (hash2(x, y, seed + 1) < 0.04) c = NP.flagDark;
            g[y][x] = c;
        }
    }
    // Una mancha de musgo ocasional entre las juntas
    if (hash2(3, 3, seed) < 0.6) {
        const x = 2 + Math.floor(hash2(4, 4, seed) * 11), y = 7;
        g[y][x] = NP.mossDark; g[y][x + 1] = NP.moss;
    }
}

/** Columna de piedra con capitel y basa, con sombra */
function paintColumn(g) {
    const [outline, dark, mid, light, shine] = NP.rock;
    for (let x = 4; x < 14; x++) g[15][x] = 'rgba(0,0,0,0.25)';
    const band = (y0, y1, x0, x1) => {
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            g[y][x] = x === x0 || x === x1 - 1 || y === y0 || y === y1 - 1 ? outline : y === y0 + 1 ? shine : x > x1 - 3 ? dark : light;
        }
    };
    // Fuste con estrías
    for (let y = 2; y < 13; y++) for (let x = 4; x < 12; x++) {
        let c = x === 4 || x === 11 ? outline : x <= 6 ? light : x >= 9 ? dark : mid;
        if (x === 7 && y % 3 === 0) c = light;
        g[y][x] = c;
    }
    band(0, 3, 2, 14);   // capitel
    band(12, 15, 2, 14); // basa
    g[7][9] = g[8][9] = outline; // desconchón
}

// ── Elección del suelo bajo un elemento ─────────────────────────────────────

const GROUND_OF = {
    [TILES.GRASS]: 'grass', [TILES.TREE]: 'grass', [TILES.DEAD_TREE]: 'grass', [TILES.DOOR_SHADOW]: 'grass',
    [TILES.PATH]: 'path', [TILES.BRIDGE]: 'path',
    [TILES.SAND]: 'sand', [TILES.DUNE]: 'sand', [TILES.SEASHELL]: 'sand',
    [TILES.PUMICE]: 'pumice', [TILES.ASH]: 'ash',
    [TILES.FLOOR]: 'flag', [TILES.FLOOR_INTERIOR]: 'flag',
};

/**
 * Suelo más común entre los 8 vecinos (así una piedra en mitad de un camino
 * va sobre tierra, y una roca de montaña sobre grava). `fallback` si no hay.
 */
export function groundKind(map, x, y, fallback) {
    const count = {};
    let best = fallback, bestN = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const t = map && map[y + dy] ? map[y + dy][x + dx] : undefined;
        const k = GROUND_OF[t];
        if (!k) continue;
        count[k] = (count[k] || 0) + (dx && dy ? 1 : 2); // los lados pesan más que las esquinas
        if (count[k] > bestN) { bestN = count[k]; best = k; }
    }
    return best;
}

function groundSprite(sprites, kind, x, y) {
    const variants = sprites[`${kind}Variants`];
    const s = pickVariant(variants, x, y);
    return { sprite: s, key: `${kind}${variants ? variants.indexOf(s) : ''}` };
}

// ── Montaña / muro de mazmorra (autotile por vecinos) ───────────────────────

/** Máscara N/E/S/W de vecinos que cumplen pred; fuera del mapa cuenta como sí */
export function solidMask(map, x, y, pred) {
    const is = (a, b) => { const row = map[b]; if (!row || row[a] === undefined) return true; return pred(row[a]); };
    return (is(x, y - 1) ? N : 0) | (is(x + 1, y) ? E : 0) | (is(x, y + 1) ? S : 0) | (is(x - 1, y) ? W : 0);
}

/** Forma de un bloque sólido con bordes irregulares hacia los lados abiertos */
function blockShape(mask, v, ragged) {
    const inside = makeGrid();
    const j = (i, s) => (ragged && hash2(i, s, v) < 0.45 ? 1 : 0);
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        let ok = true;
        if (!(mask & N) && y < 1 + j(x, 1)) ok = false;
        if (!(mask & S) && y > ART - 1 - j(x, 2)) ok = false;
        if (!(mask & W) && x < j(y, 3)) ok = false;
        if (!(mask & E) && x > ART - 1 - j(y, 4)) ok = false;
        // Esquinas redondeadas entre dos lados abiertos
        // (sx, sy): hacia dónde queda la esquina (-1 izquierda/arriba, +1 derecha/abajo)
        const r = 5;
        const cut = (open, sx, sy) => {
            if (!open) return false;
            const ox = sx < 0 ? r : ART - r, oy = sy < 0 ? 1 + r : ART - r;
            const dx = x + 0.5 - ox, dy = y + 0.5 - oy;
            return dx * sx > 0 && dy * sy > 0 && Math.hypot(dx, dy) > r;
        };
        if (cut(!(mask & N) && !(mask & W), -1, -1) || cut(!(mask & N) && !(mask & E), 1, -1) ||
            cut(!(mask & S) && !(mask & W), -1, 1) || cut(!(mask & S) && !(mask & E), 1, 1)) ok = false;
        inside[y][x] = ok;
    }
    const isIn = (a, b) => {
        if (b < 0) return !!(mask & N); if (b >= ART) return !!(mask & S);
        if (a < 0) return !!(mask & W); if (a >= ART) return !!(mask & E);
        return inside[b][a];
    };
    return { inside, isIn };
}

/** Distancia hacia el borde sur abierto (para la cara del acantilado/muro) */
function southDepth(shape, x, y) {
    let d = 0;
    while (y + d + 1 < ART && shape.inside[y + d + 1][x]) d++;
    return y + d + 1 >= ART && shape.isIn(x, ART) ? Infinity : d;
}

export function getMountainSprite(mask, v, TILE_SIZE) {
    return cached(`mtn:${mask}:${v}`, () => gridSprite(TILE_SIZE, g => {
        const [outline, dark, mid, light, shine] = NP.rock;
        const shape = blockShape(mask, 50 + v, true);
        const FACE = 5;
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (!shape.inside[y][x]) {
                // Sombra del acantilado sobre el suelo al sur
                if (!(mask & S) && y >= ART - 2 && y > 0 && shape.inside[y - 1] && shape.inside[y - 1][x]) g[y][x] = 'rgba(0,0,0,0.25)';
                continue;
            }
            const d = southDepth(shape, x, y);
            let c;
            if (d < FACE) {
                // Cara del acantilado: facetas irregulares, alguna grieta vertical, más oscura abajo
                const crack = hash2(x, 0, 60 + v) < 0.18 && d < FACE - 2;
                const r = hash2(x >> 1, y, 61 + v);
                c = d === FACE - 1 ? light : crack ? outline : d < 2 ? NP.cliffDark : r < 0.45 ? dark : NP.cliff;
            } else {
                // Cima: roca con motas, luz hacia arriba-izquierda
                const r = hash2(x, y, 62 + v);
                c = r < 0.12 ? dark : r > 0.9 ? light : mid;
                if ((!shape.isIn(x, y - 1) || !shape.isIn(x - 1, y)) && r > 0.2) c = shine;
            }
            const edge = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => !shape.isIn(x + dx, y + dy));
            g[y][x] = edge ? outline : c;
        }
        // Grietas y matojos en la cima
        const top = (x, y) => shape.inside[y] && shape.inside[y][x] && southDepth(shape, x, y) >= FACE + 1 &&
            [[0, -1], [1, 0], [0, 1], [-1, 0]].every(([dx, dy]) => shape.isIn(x + dx, y + dy));
        const cx = 3 + Math.floor(hash2(1, 2, 63 + v) * 9), cy = 3 + Math.floor(hash2(2, 1, 63 + v) * 5);
        for (let k = 0; k < 3; k++) if (top(cx + k, cy + (k & 1))) g[cy + (k & 1)][cx + k] = dark;
        if (v === 1) {
            const tx = 2 + Math.floor(hash2(3, 3, 64) * 10), ty = 2 + Math.floor(hash2(4, 4, 64) * 4);
            if (top(tx, ty) && top(tx + 1, ty) && top(tx, ty + 1)) {
                g[ty][tx] = NP.moss; g[ty + 1][tx] = NP.mossDark; g[ty + 1][tx + 1] = NP.mossDark; g[ty][tx + 1] = NP.moss;
            }
        }
    }));
}

export function getDungeonWallSprite(mask, v, TILE_SIZE) {
    return cached(`dwall:${mask}:${v}`, () => gridSprite(TILE_SIZE, g => {
        const shape = blockShape(mask, 0, false);
        const FACE = 10;
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            const d = southDepth(shape, x, y);
            let c;
            if (d < FACE) {
                // Cara de sillares: hiladas de 3 px, juntas desplazadas
                const course = Math.floor((FACE - 1 - d) / 3);
                const yy = (FACE - 1 - d) % 3;
                const off = (course % 2) * 3;
                const shade = hash2(Math.floor((x + off) / 6), course, 80 + v);
                c = shade < 0.3 ? NP.brickDark : shade > 0.8 ? NP.brickLight : NP.brick;
                if (yy === 2 || (x + off) % 6 === 5) c = NP.brickMortar;
                else if (yy === 0) c = NP.brickLight;
                if (d === 0) c = NP.stone[0];
            } else {
                c = hash2(x, y, 82 + v) < 0.1 ? NP.wallTopLight : NP.wallTop;
                // Borde superior iluminado hacia los lados abiertos
                if (!shape.isIn(x, y - 1) || !shape.isIn(x - 1, y) || !shape.isIn(x + 1, y)) c = NP.brickDark;
            }
            g[y][x] = c;
        }
    }));
}

// ── Puente ──────────────────────────────────────────────────────────────────

/** ¿El puente en (x, y) se cruza en horizontal? (tramo más largo en X que en Y) */
export function bridgeIsHorizontal(map, x, y) {
    const run = (dx, dy) => {
        let n = 0;
        for (let k = 1; k < 20; k++) {
            const row = map[y + dy * k];
            if (!row || row[x + dx * k] !== TILES.BRIDGE) break;
            n++;
        }
        return n;
    };
    return run(1, 0) + run(-1, 0) >= run(0, 1) + run(0, -1);
}

/**
 * Tablones de madera. horizontal = se cruza de izquierda a derecha (tablones verticales).
 * `rails` = lados (N/E/S/W) con barandilla (borde que da al agua).
 */
export function getBridgeSprite(horizontal, rails, TILE_SIZE) {
    return cached(`bridge:${horizontal ? 'h' : 'v'}:${rails}`, () => gridSprite(TILE_SIZE, g => {
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            const along = horizontal ? x : y;
            const across = horizontal ? y : x;
            let c = along % 4 === 3 ? NP.plankDark : along % 4 === 0 ? NP.plankLight : NP.plank;
            if (along % 4 !== 3 && hash2(Math.floor(along / 4), across, 90) < 0.05) c = NP.plankDark;
            // Clavos
            if (along % 4 === 1 && (across === 2 || across === ART - 3)) c = NP.rail;
            g[y][x] = c;
        }
        const rail = (side) => {
            for (let i = 0; i < ART; i++) {
                const post = i % 8 === 2;
                const put = (k, col) => {
                    if (side === N) g[k][i] = col; else if (side === S) g[ART - 1 - k][i] = col;
                    else if (side === W) g[i][k] = col; else g[i][ART - 1 - k] = col;
                };
                put(0, NP.rail); put(1, NP.plankDark); put(2, post ? NP.rail : NP.plankLight);
                if (post) put(3, NP.rail);
            }
        };
        for (const side of [N, E, S, W]) if (rails & side) rail(side);
    }));
}

// ── Pared interior de casa ──────────────────────────────────────────────────

/** Pared de entramado: viga superior y, si debajo hay suelo, cara de yeso con zócalo */
export function getHouseWallSprite(faceSouth, TILE_SIZE) {
    const P = HOUSE_PALETTE;
    return cached(`hwall:${faceSouth ? 1 : 0}`, () => gridSprite(TILE_SIZE, g => {
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            let c = (x + y * 3) % 9 === 0 ? P.timber : P.timberDark;
            if (y === 0 || x === 0) c = P.timberLight;
            if (faceSouth && y >= 6) {
                c = hash2(x, y, 95) < 0.1 ? P.plasterShade : P.plaster;
                if (y === 6) c = P.timberDark;
                else if (y === 7) c = P.plasterDark;
                else if (y >= 13) c = y === 13 ? P.timberLight : P.timber; // zócalo
                if ((x === 0 || x === 15) && y < 13) c = P.timber;
            }
            g[y][x] = c;
        }
    }));
}

// ── Selección ───────────────────────────────────────────────────────────────

/**
 * Sprite cozy para las casillas de este módulo, o null si no aplica.
 * @param {object} sprites  sprites generados (con variantes de suelo)
 * @param {number[][]} map  mapa base (para vecinos)
 */
export function getCozyNatureSprite(sprites, map, tile, x, y, TILE_SIZE) {
    if (!sprites.cozyStones) return null;
    const v3 = (seed) => Math.floor(hash2(x, y, seed) * 3);
    switch (tile) {
        case TILES.PUMICE: return pickVariant(sprites.pumiceVariants, x, y);
        case TILES.ASH: return pickVariant(sprites.ashVariants, x, y);
        case TILES.FLOOR: return pickVariant(sprites.flagVariants, x, y);
        case TILES.STONE:
        case TILES.ROCK:
        case TILES.COLUMN: {
            const fallback = tile === TILES.STONE ? 'grass' : tile === TILES.ROCK ? 'pumice' : 'flag';
            const gk = groundKind(map, x, y, fallback);
            const ground = groundSprite(sprites, gk, x, y);
            const i = v3(41);
            const top = tile === TILES.STONE ? sprites.cozyStones[i] : tile === TILES.ROCK ? sprites.cozyRocks[i] : sprites.cozyColumn;
            return stack(`${tile}:${ground.key}:${tile === TILES.COLUMN ? 0 : i}`, [ground.sprite, top]);
        }
        case TILES.MOUNTAIN: {
            const mask = solidMask(map, x, y, t => t === TILES.MOUNTAIN);
            const v = hash2(x, y, 42) < 0.3 ? 1 : 0;
            const top = mask === 0 ? sprites.cozyCrags[v3(44)] : getMountainSprite(mask, v, TILE_SIZE);
            if (mask === (N | E | S | W)) return top;
            const ground = groundSprite(sprites, groundKind(map, x, y, 'pumice'), x, y);
            return stack(`mtn:${mask}:${mask === 0 ? v3(44) : v}:${ground.key}`, [ground.sprite, top]);
        }
        case TILES.DUNGEON_WALL: {
            const mask = solidMask(map, x, y, t => t === TILES.DUNGEON_WALL);
            return getDungeonWallSprite(mask, hash2(x, y, 43) < 0.5 ? 0 : 1, TILE_SIZE);
        }
        case TILES.BRIDGE: {
            const h = bridgeIsHorizontal(map, x, y);
            const open = ~solidMask(map, x, y, t => t === TILES.BRIDGE) & (N | E | S | W);
            return getBridgeSprite(h, open & (h ? (N | S) : (E | W)), TILE_SIZE);
        }
        case TILES.BUILDING: {
            const below = map[y + 1] ? map[y + 1][x] : undefined;
            return getHouseWallSprite(below === TILES.FLOOR_INTERIOR, TILE_SIZE);
        }
        default: return null;
    }
}
