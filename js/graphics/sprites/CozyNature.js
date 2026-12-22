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
    snow: '#eef3f6', snowShade: '#c8d4de', snowEdge: '#9fb0bf',
    alpine: '#8fae5a', alpineDark: '#6c8c45',
    // Costa
    sand: '#e8d49a', sandDark: '#d4bc7e', sandLight: '#f4e6b8',
    shell: ['#8a5a4a', '#e9a98f', '#f6cdb8', '#fff0e4'],
    coral: ['#7a2e3e', '#d9566b', '#f08a8f', '#ffc2b8'], coralB: ['#7a4a1e', '#e0893a', '#f5b25a', '#ffe0a0'],
    palmTrunk: ['#5a3c22', '#8a6038', '#b08452'], palmLeaf: ['#2f6b34', '#4f9a3e', '#7cc25a', '#a8dc7a'],
    cactus: ['#2e5a2e', '#4f8c3f', '#74b356', '#a6d67e'],
    // Volcán
    basalt: ['#17141a', '#2c2830', '#433d47', '#5e5662', '#7a7280'],
    obsidian: ['#0b0a12', '#1b1828', '#2e2a44', '#5d5888', '#b8b4f0'],
    lava: ['#7a1a0c', '#c2350f', '#ec6a17', '#ffa531', '#ffe27a'],
    crust: '#3a2420', crustLight: '#55352c',
    steam: 'rgba(240,244,248,0.55)', steamLight: 'rgba(255,255,255,0.75)',
    pool: '#5fb8c9', poolLight: '#a9e4ec',
    // Minerales de los filones: [sombra, base, brillo, destello]
    oreIron: ['#5a3a2c', '#b0643e', '#d98a5a', '#f4c39a'],
    oreSilver: ['#5d6878', '#aab6c4', '#dbe4ee', '#ffffff'],
    oreGold: ['#8a5a12', '#e0a526', '#f8d34a', '#fff6b0'],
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

/**
 * Filón: roca gris como las piedras del mapa con incrustaciones de mineral
 * (pepitas con sombra, brillo y algún destello).
 */
function paintOreVein(g, ore, seed) {
    const shape = [[8, 9, 6.2, 5.2], [12.5, 12, 2.6, 2.2]];
    paintBoulder(g, NP.stone, shape, seed, false);
    const [shadow, base, light, sparkle] = ore;
    const outline = NP.stone[0];
    const nuggets = [[5, 7], [9, 6], [7, 10], [11, 9], [4, 11], [12, 12]];
    nuggets.forEach(([nx, ny], k) => {
        const x = nx + Math.round((hash2(k, 0, seed) - 0.5) * 2);
        const y = ny + Math.round((hash2(k, 1, seed) - 0.5) * 2);
        const cells = [[x, y, light], [x + 1, y, base], [x, y + 1, base], [x + 1, y + 1, shadow]];
        if (cells.some(([cx, cy]) => !inGrid(cx, cy) || !g[cy][cx] || g[cy][cx] === outline || g[cy][cx].startsWith('rgba'))) return;
        for (const [cx, cy, c] of cells) g[cy][cx] = c;
        if (k % 2 === 0) g[y][x] = sparkle;
    });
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
        // Costa, desierto y volcán
        // Interior de duna (también suelo bajo cactus/palmeras rodeados de duna)
        duneVariants: [0, 1, 2].map(i => getDuneSprite(N | E | S | W, i, i * 7, TILE_SIZE)),
        lavaVariants: v3((g, i) => paintLava(g, 770 + i)),
        cozyShells: v3((g, i) => paintShell(g, 780 + i)),
        cozyCorals: v3((g, i) => paintCoral(g, 790 + i)),
        cozyPalms: [0, 1].map(i => gridSprite(TILE_SIZE, g => paintPalm(g, i))),
        cozyCacti: [0, 1].map(i => gridSprite(TILE_SIZE, g => paintCactus(g, i))),
        cozyBasalt: v3((g, i) => paintBoulder(g, NP.basalt, BOULDER_SHAPES[i], 800 + i, false)),
        cozyObsidian: v3((g, i) => paintObsidian(g, 810 + i)),
        cozyGeyser: gridSprite(TILE_SIZE, paintGeyser),
        cozyVolcano: gridSprite(TILE_SIZE, paintVolcano),
        cozyRuins: [0, 1].map(i => gridSprite(TILE_SIZE, g => paintRuins(g, 820 + i))),
        // Filones de mineral (recursos recolectables)
        cozyIronVein: gridSprite(TILE_SIZE, g => paintOreVein(g, NP.oreIron, 830)),
        cozySilverVein: gridSprite(TILE_SIZE, g => paintOreVein(g, NP.oreSilver, 840)),
        cozyGoldVein: gridSprite(TILE_SIZE, g => paintOreVein(g, NP.oreGold, 850)),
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

// ── Costa, desierto y volcán ────────────────────────────────────────────────

const inGrid = (x, y) => x >= 0 && y >= 0 && x < ART && y < ART;
const put = (g, x, y, c) => { if (inGrid(x, y)) g[y][x] = c; };

/** Contorno de 1 px alrededor de lo pintado con `pred` */
function outlineWhere(g, pred, color) {
    const add = [];
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (pred(x, y)) continue;
        if ([[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => inGrid(x + dx, y + dy) && pred(x + dx, y + dy))) add.push([x, y]);
    }
    for (const [x, y] of add) g[y][x] = color;
}

/** Lava: placas de costra oscura flotando sobre roca fundida con brillos */
function paintLava(g, seed) {
    const [deep, red, orange, yellow, white] = NP.lava;
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        const n = (hash2(x >> 1, y >> 1, seed) + hash2((x + 1) >> 2, (y + 3) >> 2, seed + 1)) / 2;
        g[y][x] = n < 0.18 ? NP.crust : n < 0.26 ? NP.crustLight : n < 0.42 ? red : n < 0.7 ? orange : n < 0.86 ? yellow : white;
        if (n >= 0.26 && n < 0.3) g[y][x] = deep;
    }
    // Burbujas
    for (let k = 0; k < 2; k++) {
        const x = 2 + Math.floor(hash2(k, 5, seed) * 11), y = 2 + Math.floor(hash2(5, k, seed) * 11);
        put(g, x, y, white); put(g, x + 1, y, yellow); put(g, x, y + 1, orange);
    }
}

function paintShell(g, seed) {
    const [outline, dark, mid, light] = NP.shell;
    const cx = 5 + Math.floor(hash2(1, 0, seed) * 6), cy = 6 + Math.floor(hash2(0, 1, seed) * 5);
    // Concha en abanico (semicírculo con nervios) y una estrella o caracola pequeña
    const inShell = (x, y) => y <= cy + 2 && y >= cy - 2 && Math.hypot((x - cx) / 3.4, (y - cy - 2) / 4.2) <= 1;
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!inShell(x, y)) continue;
        g[y][x] = (x - cx) % 2 === 0 ? dark : y < cy ? light : mid;
    }
    put(g, cx, cy + 3, mid); put(g, cx - 1, cy + 3, dark); put(g, cx + 1, cy + 3, dark);
    outlineWhere(g, (x, y) => inShell(x, y) || (y === cy + 3 && Math.abs(x - cx) <= 1), outline);
    for (let x = cx - 2; x <= cx + 2; x++) put(g, x, cy + 4, 'rgba(0,0,0,0.18)');
    const sx = (cx + 7) % 13 + 1, sy = (cy + 6) % 12 + 2;
    if (Math.abs(sx - cx) > 4 || Math.abs(sy - cy) > 4) {
        put(g, sx, sy, light); put(g, sx + 1, sy, mid); put(g, sx, sy + 1, dark);
    }
}

function paintCoral(g, seed) {
    const pal = hash2(0, 0, seed) < 0.5 ? NP.coral : NP.coralB;
    const [outline, dark, mid, light] = pal;
    const mark = makeGrid();
    // Ramas que suben desde la base y se bifurcan
    const branch = (x, y, len, dir) => {
        for (let i = 0; i < len; i++) {
            if (!inGrid(x, y)) return;
            mark[y][x] = true;
            if (inGrid(x + 1, y)) mark[y][x + 1] = true;
            y--; if (hash2(x, y, seed) < 0.45) x += dir;
            if (i === Math.floor(len / 2) && len > 4) branch(x - dir, y, len - i - 1, -dir);
        }
    };
    branch(5, 13, 9, -1); branch(9, 13, 10, 1);
    if (hash2(1, 1, seed) < 0.6) branch(12, 13, 6, 1);
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!mark[y][x]) continue;
        const tip = !(mark[y - 1] && mark[y - 1][x]);
        g[y][x] = tip ? light : (mark[y][x - 1] ? mid : dark);
    }
    outlineWhere(g, (x, y) => mark[y][x], outline);
}

function paintPalm(g, v) {
    const [tOut, tDark, tLight] = NP.palmTrunk;
    const [lOut, lDark, lMid, lLight] = NP.palmLeaf;
    // Sombra en la arena
    for (let x = 4; x <= 11; x++) put(g, x + (v ? 1 : 0), 15, 'rgba(0,0,0,0.2)');
    // Tronco curvo y anillado
    const lean = v ? 1 : -1;
    let tx = 8, top = 4;
    for (let y = 14; y >= top; y--) {
        if (y < 11 && y % 3 === 0) tx += lean;
        put(g, tx - 1, y, tOut); put(g, tx, y, y % 2 ? tDark : tLight); put(g, tx + 1, y, y % 2 ? tLight : tDark); put(g, tx + 2, y, tOut);
    }
    // Frondas: cinco hojas que caen desde la copa
    const cx = tx + 0.5, cy = top;
    const leaves = [[-1, -0.35], [1, -0.35], [-1, 0.2], [1, 0.2], [-0.35, -1], [0.4, -1]];
    const leaf = makeGrid();
    for (const [dx, dy] of leaves) {
        for (let i = 0; i <= 5; i++) {
            const x = Math.round(cx + dx * i), y = Math.round(cy + dy * i + (i * i) / 12);
            for (const [ox, oy] of [[0, 0], [0, 1], [1, 0]]) if (inGrid(x + ox, y + oy)) leaf[y + oy][x + ox] = i < 3 ? 2 : i < 5 ? 1 : 3;
        }
    }
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (leaf[y][x]) g[y][x] = leaf[y][x] === 2 ? lLight : leaf[y][x] === 1 ? lMid : lDark;
    }
    outlineWhere(g, (x, y) => !!leaf[y][x], lOut);
    // Cocos
    put(g, Math.round(cx) - 1, cy + 1, tOut); put(g, Math.round(cx) + 1, cy + 1, tDark);
}

function paintCactus(g, v) {
    const [outline, dark, mid, light] = NP.cactus;
    const mark = makeGrid();
    const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inGrid(x, y)) mark[y][x] = true; };
    rect(6, 3, 9, 14);                       // tallo
    if (v === 0) { rect(2, 6, 3, 10); rect(3, 10, 6, 11); rect(12, 4, 13, 8); rect(9, 8, 12, 9); }
    else { rect(11, 5, 12, 9); rect(9, 9, 11, 10); }
    for (let x = 4; x <= 11; x++) put(g, x + 1, 15, 'rgba(0,0,0,0.2)');
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!mark[y][x]) continue;
        const leftEdge = !(mark[y][x - 1]), rightEdge = !(mark[y][x + 1]);
        g[y][x] = leftEdge ? light : rightEdge ? dark : (x + y) % 3 === 0 ? dark : mid;
    }
    outlineWhere(g, (x, y) => mark[y][x], outline);
    // Espinas y una flor
    for (let y = 5; y < 14; y += 3) { put(g, 5, y, '#f4e6b8'); put(g, 10, y + 1, '#f4e6b8'); }
    put(g, 7, 2, '#f07aa0'); put(g, 8, 2, '#ffb0c8');
}

function paintObsidian(g, seed) {
    // Esquirlas afiladas: triángulos negros con reflejos violetas
    const [outline, dark, mid, light, shine] = NP.obsidian;
    const mark = makeGrid();
    const shard = (bx, w, h) => {
        for (let y = 0; y < h; y++) {
            const half = Math.max(0, Math.round((w / 2) * (y / h)));
            for (let x = bx - half; x <= bx + half; x++) if (inGrid(x, 14 - h + y)) mark[14 - h + y][x] = x < bx ? 1 : 2;
        }
    };
    shard(5 + Math.floor(hash2(0, 1, seed) * 2), 6, 9 + Math.floor(hash2(1, 0, seed) * 3));
    shard(10, 6, 7 + Math.floor(hash2(2, 0, seed) * 3));
    if (hash2(3, 3, seed) < 0.6) shard(13, 3, 4);
    for (let x = 2; x <= 14; x++) put(g, x, 15, 'rgba(0,0,0,0.25)');
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!mark[y][x]) continue;
        g[y][x] = mark[y][x] === 1 ? (hash2(x, y, seed) < 0.15 ? light : mid) : dark;
    }
    outlineWhere(g, (x, y) => !!mark[y][x], outline);
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (mark[y][x] === 1 && mark[y - 1] && !mark[y - 1][x]) g[y][x] = shine;
    }
}

function paintGeyser(g) {
    const [outline, dark, mid, light] = NP.stone;
    // Brocal de piedra con agua caliente y una columna de vapor
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        const d = Math.hypot((x + 0.5 - 8) / 6, (y + 0.5 - 11) / 3.6);
        if (d <= 1) g[y][x] = d > 0.98 ? outline : d > 0.7 ? (y < 11 ? light : mid) : d > 0.55 ? dark : (hash2(x, y, 5) < 0.2 ? NP.poolLight : NP.pool);
    }
    for (let x = 3; x <= 13; x++) put(g, x, 15, 'rgba(0,0,0,0.2)');
    const puff = (cx, cy, r, c) => {
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) g[y][x] = c;
    };
    puff(8, 8, 2.2, NP.steam); puff(7, 5, 2.6, NP.steam); puff(9, 2, 2.4, NP.steam);
    puff(7.4, 4.4, 1.2, NP.steamLight); puff(8.6, 1.6, 1, NP.steamLight);
}

function paintVolcano(g) {
    // Cono de basalto con cráter de lava y humo
    const [outline, dark, mid, light] = NP.basalt;
    const [, red, orange, yellow] = NP.lava;
    for (let y = 3; y < ART; y++) {
        const half = 2 + (y - 3) * 0.55;
        for (let x = 0; x < ART; x++) {
            const dx = x + 0.5 - 8;
            if (Math.abs(dx) > half) continue;
            let c = dx < -half * 0.3 ? light : dx > half * 0.4 ? dark : mid;
            if (Math.abs(dx) > half - 1) c = outline;
            // Coladas de lava por la ladera
            if ((Math.abs(dx - 1.5 - (y - 4) * 0.2) < 0.6 && y < 12) || (Math.abs(dx + 2 + (y - 6) * 0.25) < 0.6 && y > 6 && y < 11)) c = y < 8 ? yellow : orange;
            g[y][x] = c;
        }
    }
    for (let x = 6; x <= 10; x++) { put(g, x, 3, x === 6 || x === 10 ? outline : red); put(g, x, 4, x === 6 || x === 10 ? mid : orange); }
    put(g, 8, 3, yellow);
    for (let x = 0; x < ART; x++) if (g[15][x]) g[15][x] = outline;
    put(g, 7, 1, NP.steam); put(g, 8, 1, NP.steam); put(g, 9, 0, NP.steam); put(g, 8, 2, 'rgba(60,50,50,0.5)');
}

function paintRuins(g, seed) {
    const [outline, dark, mid, light, shine] = NP.stone;
    // Lienzo de muro derruido: sillares con perfil superior roto y musgo
    const topAt = x => 4 + Math.floor(hash2(x >> 1, 0, seed) * 6);
    for (let x = 0; x < ART; x++) {
        const t = topAt(x);
        for (let y = t; y < 14; y++) {
            const row = Math.floor((y - 2) / 3), off = row % 2 ? 2 : 0;
            const joint = (y - 2) % 3 === 2 || (x + off) % 5 === 4;
            let c = joint ? dark : hash2(x, y, seed) < 0.12 ? light : mid;
            if (y === t) c = shine; else if (y === t + 1) c = light;
            if (y === 13) c = dark;
            g[y][x] = c;
        }
        put(g, x, 14, 'rgba(0,0,0,0.22)');
        // Musgo en lo alto
        if (hash2(x, 3, seed) < 0.35) put(g, x, t, NP.moss);
    }
    outlineWhere(g, (x, y) => y < 14 && y >= topAt(x), outline);
    // Cascotes caídos al pie
    const rx = 2 + Math.floor(hash2(9, 9, seed) * 11);
    put(g, rx, 14, light); put(g, rx + 1, 14, mid); put(g, rx, 15, outline); put(g, rx + 1, 15, outline);
}

// ── Elección del suelo bajo un elemento ─────────────────────────────────────

const GROUND_OF = {
    [TILES.GRASS]: 'grass', [TILES.DOOR_SHADOW]: 'grass',
    [TILES.PATH]: 'path', [TILES.BRIDGE]: 'path',
    [TILES.SAND]: 'sand', [TILES.DUNE]: 'dune', [TILES.SEASHELL]: 'sand',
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

/**
 * Altura relativa de una casilla de montaña dentro del macizo:
 * 0 = borde, 1 = rodeada de montaña, 2 = interior profundo (cumbre nevada).
 */
const caveMaps = new WeakMap();
/** Mapa subterráneo: la montaña es la roca que rodea las galerías (más del 40 % del mapa) */
function isCaveMap(map) {
    if (!map || typeof map !== 'object') return false;
    let r = caveMaps.get(map);
    if (r === undefined) {
        let m = 0, n = 0;
        for (const row of map) for (const t of row || []) { n++; if (t === TILES.MOUNTAIN) m++; }
        r = n > 0 && m / n > 0.4;
        caveMaps.set(map, r);
    }
    return r;
}

export function mountainElevation(map, x, y) {
    if (isCaveMap(map)) return -1;
    const isM = (a, b) => { const row = map[b]; return !row || row[a] === undefined || row[a] === TILES.MOUNTAIN; };
    let elev = 0;
    for (let r = 1; r <= 3; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !isM(x + dx, y + dy)) return elev;
        }
        if (r === 1) elev = 1; else if (r === 3) elev = 2;
    }
    return elev;
}

/**
 * Detalle de la parte alta de la montaña: estratos, crestas con luz y sombra,
 * piedrecillas, matas alpinas y, en las zonas altas, neveros y nieve.
 */
function paintSummit(g, inTop, v, elev) {
    const [outline, dark, mid, light, shine] = NP.rock;
    const seed = 400 + v * 7 + elev * 31;
    const set = (x, y, c) => { if (inTop(x, y)) g[y][x] = c; };
    // Estratos: vetas horizontales ligeramente onduladas
    for (let k = 0; k < 2; k++) {
        const y0 = 3 + k * 6 + Math.floor(hash2(k, 1, seed) * 3);
        for (let x = 0; x < ART; x++) {
            const y = y0 + (hash2(x >> 2, k, seed + 1) < 0.5 ? 0 : 1);
            if (hash2(x, y, seed + 2) < 0.8) set(x, y, dark);
            if (hash2(x, y, seed + 3) < 0.6) set(x, y - 1, light);
        }
    }
    // Cresta diagonal: lado iluminado al noroeste, sombra al sureste
    if (hash2(2, 2, seed) < 0.75) {
        const sx = 2 + Math.floor(hash2(3, 2, seed) * 6), sy = 10 + Math.floor(hash2(2, 3, seed) * 3);
        for (let i = 0; i < 8; i++) {
            const x = sx + i, y = sy - i;
            set(x, y, shine); set(x - 1, y, light); set(x + 1, y + 1, dark); set(x + 1, y, dark);
        }
    }
    // Piedrecillas con luz arriba-izquierda y sombra abajo-derecha
    for (let k = 0; k < 3; k++) {
        const x = 1 + Math.floor(hash2(k, 7, seed) * 13), y = 1 + Math.floor(hash2(7, k, seed) * 13);
        if (!(inTop(x, y) && inTop(x + 1, y + 1))) continue;
        set(x, y, shine); set(x + 1, y, light); set(x, y + 1, mid); set(x + 1, y + 1, outline);
        set(x + 1, y + 2, 'rgba(0,0,0,0.2)'); set(x + 2, y + 1, 'rgba(0,0,0,0.2)');
    }
    if (elev < 0) return; // roca de cueva: sin vegetación ni nieve
    if (elev === 0) {
        // Matas alpinas en las laderas
        for (let k = 0; k < 2; k++) {
            const x = 2 + Math.floor(hash2(k, 9, seed) * 11), y = 2 + Math.floor(hash2(9, k, seed) * 10);
            set(x, y, NP.alpine); set(x + 1, y, NP.alpine); set(x, y - 1, NP.alpineDark); set(x + 1, y + 1, NP.alpineDark);
        }
        return;
    }
    // Nieve: manchas en zona alta (elev 1), casi todo nevado en la cumbre (elev 2)
    const amount = elev === 1 ? 0.22 : 0.78;
    const snowAt = (x, y) => {
        const n = (hash2(x >> 2, y >> 2, seed + 5) + hash2((x + 2) >> 2, (y + 1) >> 2, seed + 6)) / 2;
        return n < amount;
    };
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!inTop(x, y) || !snowAt(x, y)) continue;
        const southOpen = y + 1 < ART && !snowAt(x, y + 1);
        const westOpen = x > 0 && !snowAt(x - 1, y);
        g[y][x] = southOpen ? NP.snowEdge : westOpen || hash2(x, y, seed + 7) < 0.12 ? NP.snowShade : NP.snow;
    }
    // Brillo y alguna roca asomando entre la nieve
    for (let k = 0; k < 3; k++) {
        const x = Math.floor(hash2(k, 11, seed) * 15), y = Math.floor(hash2(11, k, seed) * 15);
        if (inTop(x, y) && snowAt(x, y)) g[y][x] = hash2(k, k, seed) < 0.5 ? '#ffffff' : dark;
    }
}

export function getMountainSprite(mask, v, TILE_SIZE, elev = 0) {
    return cached(`mtn:${mask}:${v}:${elev}`, () => gridSprite(TILE_SIZE, g => {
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
        paintSummit(g, (x, y) => x >= 0 && y >= 0 && x < ART && y < ART && top(x, y), v, mask === (N | E | S | W) || elev < 0 ? elev : 0);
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

// ── Muro de piedra (autotile) ───────────────────────────────────────────────

/**
 * Grado de ruina de los muros del mapa: 0 = muralla entera (ciudad), 1 = muro derruido
 * (ruinas). Una muralla cerrada que rodea el mapa casi entero se considera intacta.
 */
const ruinCache = new WeakMap();
export function ruinedness(map) {
    if (!map || typeof map !== 'object') return 1;
    let r = ruinCache.get(map);
    if (r === undefined) {
        const h = map.length, w = (map[0] || []).length;
        let border = 0, walls = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (map[y][x] !== TILES.RUINS_WALL) continue;
            if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border++;
            walls++;
        }
        r = walls > 0 && border / Math.max(1, 2 * (w + h) - 4) > 0.6 ? 0 : 1;
        ruinCache.set(map, r);
    }
    return r;
}

/**
 * Muro de piedra visto en 3/4: albardilla de losas encima y cara de sillares hacia el
 * sur, conectando con los muros vecinos (tramos rectos, esquinas, cruces y remates).
 * border: lados que dan al borde del mapa. Con ruined = 1 la albardilla está mellada, faltan sillares y hay cascotes al pie.
 */
export function getRuinsWallSprite(mask, v, ruined, TILE_SIZE, border = 0) {
    return cached(`rwallTop:${mask}:${v}:${ruined}:${border}`, () => gridSprite(TILE_SIZE, g => {
        const [outline, dark, mid, light, shine] = NP.stone;
        const seed = 830 + v * 13 + ruined * 7;
        const FACE = 5;
        // Junto al borde del mapa la albardilla llega hasta el borde
        const X0 = border & W ? 0 : 3, X1 = border & E ? ART - 1 : 12;
        const Y0 = border & N ? 0 : 2, Y1 = border & S ? ART - 1 : 8;
        // Albardilla: bloque central más brazos hacia los vecinos
        const cap = (x, y) => {
            const inX = x >= X0 && x <= X1, inY = y >= Y0 && y <= Y1;
            if (inX && inY) return true;
            if (inX && (mask & N) && y < Y0) return true;
            if (inX && (mask & S) && y > Y1) return true;
            if (inY && (mask & W) && x < X0) return true;
            if (inY && (mask & E) && x > X1) return true;
            return false;
        };
        // Melladuras del borde superior (solo en ruinas; continúan entre casillas por x)
        const bite = (x, y) => ruined && !cap(x, y - 1) && hash2(x >> 1, v, seed) < 0.3;
        const inCap = (x, y) => x >= 0 && y >= 0 && x < ART && y < ART && cap(x, y) && !bite(x, y);
        // Fondo de cada columna de albardilla → la cara del muro va debajo
        for (let x = 0; x < ART; x++) {
            let bottom = -1;
            for (let y = 0; y < ART; y++) if (inCap(x, y)) bottom = y;
            if (bottom < 0 || bottom >= ART - 1) continue;
            for (let d = 1; d <= FACE && bottom + d < ART; d++) {
                const y = bottom + d;
                const course = Math.floor((d - 1) / 2.5), off = (course % 2) * 3;
                const block = Math.floor((x + off + (mask & W ? 0 : 1)) / 5);
                const shade = hash2(block, course, seed + 1);
                let c = shade < 0.25 ? dark : shade > 0.8 ? light : mid;
                if ((x + off + (mask & W ? 0 : 1)) % 5 === 4 || d === 3) c = dark; // juntas
                if (d === 1) c = light; // arista iluminada bajo la albardilla
                if (d === FACE) c = outline; // pie del muro
                // Sillares caídos en las ruinas
                if (ruined && d >= 2 && d <= 3 && hash2(block, 9, seed) < 0.18) c = outline;
                g[y][x] = c;
            }
            if (bottom + FACE + 1 < ART) g[bottom + FACE + 1][x] = 'rgba(0,0,0,0.22)';
        }
        // Losas de la albardilla: juntas cada 4 px (alineadas en coordenadas absolutas)
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (!inCap(x, y)) continue;
            const r = hash2(x, y, seed + 2);
            let c = r < 0.1 ? mid : r > 0.92 ? shine : light;
            const vertical = (mask & (N | S)) && !(mask & (E | W));
            if (vertical ? y % 4 === 3 : x % 4 === 3) c = mid;
            g[y][x] = c;
        }
        // Brillo en el borde norte y oeste de la albardilla, contorno alrededor de todo
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (inCap(x, y) && (!inCap(x, y - 1) && y > 0 || !inCap(x - 1, y) && x > 0)) g[y][x] = shine;
        }
        const solid = (x, y) => x >= 0 && y >= 0 && x < ART && y < ART && g[y][x] && !String(g[y][x]).startsWith('rgba');
        const edge = [];
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            if (solid(x, y)) continue;
            const n = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => solid(x + dx, y + dy));
            if (n && !(g[y][x] && String(g[y][x]).startsWith('rgba'))) edge.push([x, y]);
        }
        // El contorno solo hacia los lados abiertos (los brazos siguen en la casilla vecina)
        for (const [x, y] of edge) {
            if (x < 0 || x >= ART) continue;
            g[y][x] = outline;
        }
        // Musgo y arena acumulada
        for (let k = 0; k < 3; k++) {
            const x = Math.floor(hash2(k, 3, seed) * ART), y = Math.floor(hash2(3, k, seed) * ART);
            if (inCap(x, y) && inCap(x + 1, y)) { g[y][x] = NP.moss; g[y][x + 1] = NP.mossDark; }
        }
        if (ruined) {
            // Cascotes al pie del muro
            for (let k = 0; k < 2; k++) {
                const x = 1 + Math.floor(hash2(k, 7, seed) * 13);
                let y = -1;
                for (let yy = ART - 1; yy >= 0; yy--) if (solid(x, yy)) { y = yy; break; }
                if (y < 0 || y + 2 >= ART) continue;
                put(g, x, y + 1, light); put(g, x + 1, y + 1, mid); put(g, x, y + 2, outline); put(g, x + 1, y + 2, outline);
            }
        }
    }));
}

// ── Dunas (autotile con cresta, ladera iluminada y sombra a sotavento) ─────

const ON_DUNE = new Set([TILES.CACTUS, TILES.PALM_TREE, TILES.STONE, TILES.ROCK]);
/** Vecinas duna: también los cactus/palmeras/piedras plantados en mitad de una duna */
export function duneMask(map, x, y) {
    return solidMask(map, x, y, t => t === TILES.DUNE) |
        solidMask(map, x, y, () => false) | // fuera del mapa cuenta como duna
        [[0, -1, N], [1, 0, E], [0, 1, S], [-1, 0, W]].reduce((m, [dx, dy, bit]) => {
            const row = map[y + dy], t = row ? row[x + dx] : undefined;
            return ON_DUNE.has(t) && groundKind(map, x + dx, y + dy, 'sand') === 'dune' ? m | bit : m;
        }, 0);
}

const DUNE = { body: '#efdaa6', lit: '#f7eac4', crest: '#fff4d4', shade: '#d8bb7e', lee: '#c9a76a', ripple: '#dcc28a' };

/**
 * Casilla de duna según sus vecinas duna (mask N/E/S/W). Las ondas de viento usan
 * coordenadas absolutas para continuar sin cortes de una casilla a la siguiente.
 */
export function getDuneSprite(mask, wx, wy, TILE_SIZE) {
    const px = ((wx % 2) + 2) % 2;
    const v = Math.floor(hash2(wx, wy, 761) * 3);
    return cached(`dune2:${mask}:${px}:${v}`, () => gridSprite(TILE_SIZE, g => {
        speckled(g, 760 + v, PALETTE.sand, PALETTE.sandDark, PALETTE.sandLight, 0);
        const ax = x => px * ART + x; // x absoluta dentro del periodo de 2 casillas
        const wave = x => Math.round(Math.sin(ax(x) * Math.PI / 16) * 1.5);
        for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
            // Distancias a los lados abiertos (bordes ondulados en sintonía con la cresta)
            const dn = mask & N ? 99 : y + 0.5 - wave(x) * 0.5;
            const ds = mask & S ? 99 : ART - 0.5 - y + wave(x);
            const dw = mask & W ? 99 : x + 0.5;
            const de = mask & E ? 99 : ART - 0.5 - x;
            let d = Math.min(dn, dw, de);
            // Esquinas redondeadas entre dos lados abiertos
            const cr = 7;
            if (!(mask & N) && !(mask & W) && dn < cr && dw < cr) d = Math.min(d, cr - Math.hypot(cr - dn, cr - dw));
            if (!(mask & N) && !(mask & E) && dn < cr && de < cr) d = Math.min(d, cr - Math.hypot(cr - dn, cr - de));
            let dS = ds;
            if (!(mask & S) && !(mask & W) && ds < cr + 2 && dw < cr) dS = Math.min(dS, cr + 2 - Math.hypot(cr + 2 - ds, cr - dw));
            if (!(mask & S) && !(mask & E) && ds < cr + 2 && de < cr) dS = Math.min(dS, cr + 2 - Math.hypot(cr + 2 - ds, cr - de));
            if (d < 1.2 || dS < 1.2) continue; // pie de la duna: arena normal
            let c;
            if (dS < 6) {
                // Ladera de sotavento (sur): cresta brillante, sombra y pie suave
                c = dS < 2.2 ? PALETTE.sandDark : dS < 5 ? DUNE.lee : DUNE.crest;
                if (dS >= 2.2 && dS < 3.2) c = DUNE.shade;
            } else if (d < 3) {
                c = (dw < 3 || dn < 3) ? DUNE.lit : DUNE.shade; // ladera al sol (NO) o a la sombra (E)
            } else {
                c = DUNE.body;
                // Ondas de viento continuas entre casillas
                const ry = (y + wave(x) + 64) % 5;
                if (ry === 0 && hash2(ax(x) >> 2, y, 770) > 0.25) c = DUNE.ripple;
                else if (ry === 1 && hash2(ax(x) >> 2, y - 1, 770) > 0.25) c = DUNE.lit;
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
            const v = v3(42);
            const elev = mountainElevation(map, x, y);
            const top = mask === 0 ? sprites.cozyCrags[v3(44)] : getMountainSprite(mask, v, TILE_SIZE, elev);
            if (mask === (N | E | S | W)) return top;
            const ground = groundSprite(sprites, groundKind(map, x, y, 'pumice'), x, y);
            return stack(`mtn:${mask}:${mask === 0 ? v3(44) : v}:${ground.key}`, [ground.sprite, top]);
        }
        case TILES.RUINS_WALL: {
            if (!sprites.cozyRuins) return null;
            const ground = groundSprite(sprites, groundKind(map, x, y, 'sand'), x, y);
            // Fuera del mapa no hay muro con el que enlazar, pero el muro se pega al borde
            const border = solidMask(map, x, y, () => false);
            const mask = solidMask(map, x, y, t => t === TILES.RUINS_WALL) & ~border;
            const v = hash2(x, y, 46) < 0.5 ? 0 : 1;
            const ruined = ruinedness(map);
            return stack(`rwall:${mask}:${border}:${v}:${ruined}:${ground.key}`,
                [ground.sprite, getRuinsWallSprite(mask, v, ruined, TILE_SIZE, border)]);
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
        case TILES.DUNE: {
            if (!sprites.duneVariants) return null;
            return getDuneSprite(duneMask(map, x, y), x, y, TILE_SIZE);
        }
        case TILES.LAVA: return pickVariant(sprites.lavaVariants, x, y);
        case TILES.SEASHELL:
        case TILES.PALM_TREE:
        case TILES.CACTUS:
        case TILES.VOLCANIC_ROCK:
        case TILES.OBSIDIAN:
        case TILES.GEYSER:
        case TILES.VOLCANO:
        case TILES.CORAL: {
            if (!sprites.cozyShells) return null;
            const FALLBACK = {
                [TILES.SEASHELL]: 'sand', [TILES.PALM_TREE]: 'sand', [TILES.CACTUS]: 'sand', [TILES.CORAL]: 'water',
                [TILES.VOLCANIC_ROCK]: 'ash', [TILES.OBSIDIAN]: 'ash', [TILES.GEYSER]: 'ash', [TILES.VOLCANO]: 'ash',
            };
            // El coral y las conchas van siempre sobre su medio; el resto, sobre el suelo vecino
            const gk = tile === TILES.CORAL ? 'water' : tile === TILES.SEASHELL ? 'sand' : groundKind(map, x, y, FALLBACK[tile]);
            const ground = groundSprite(sprites, gk, x, y);
            const i3 = v3(45), i2 = hash2(x, y, 46) < 0.5 ? 0 : 1;
            const TOP = {
                [TILES.SEASHELL]: [sprites.cozyShells[i3], i3], [TILES.CORAL]: [sprites.cozyCorals[i3], i3],
                [TILES.PALM_TREE]: [sprites.cozyPalms[i2], i2], [TILES.CACTUS]: [sprites.cozyCacti[i2], i2],
                [TILES.VOLCANIC_ROCK]: [sprites.cozyBasalt[i3], i3], [TILES.OBSIDIAN]: [sprites.cozyObsidian[i3], i3],
                [TILES.GEYSER]: [sprites.cozyGeyser, 0], [TILES.VOLCANO]: [sprites.cozyVolcano, 0],
            };
            const [top, k] = TOP[tile];
            return stack(`${tile}:${ground.key}:${k}`, [ground.sprite, top]);
        }
        // Árboles grandes (se pintan en la capa de árboles) y flora canaria: sobre el suelo
        // que los rodea, no sobre un cuadro de hierba que destaca en ceniza, pómez o camino
        case TILES.TREE:
        case TILES.DEAD_TREE:
            if (!sprites.bigTrees) return null;
            return groundSprite(sprites, groundKind(map, x, y, 'grass'), x, y).sprite || null;
        case TILES.DRAGO:
        case TILES.CANARY_PINE:
        case TILES.CARDON:
        case TILES.TABAIBA: {
            const top = { [TILES.DRAGO]: sprites.drago, [TILES.CANARY_PINE]: sprites.canaryPine, [TILES.CARDON]: sprites.cardon, [TILES.TABAIBA]: sprites.tabaiba }[tile];
            if (!top) return null;
            const fallback = tile === TILES.DRAGO || tile === TILES.CANARY_PINE ? 'grass' : 'sand';
            const ground = groundSprite(sprites, groundKind(map, x, y, fallback), x, y);
            if (!ground.sprite) return null;
            return stack(`${tile}:${ground.key}`, [ground.sprite, top]);
        }
        case TILES.BUILDING: {
            const below = map[y + 1] ? map[y + 1][x] : undefined;
            return getHouseWallSprite(below === TILES.FLOOR_INTERIOR, TILE_SIZE);
        }
        default: return null;
    }
}
