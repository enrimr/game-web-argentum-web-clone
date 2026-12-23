/**
 * EquippedItemSprites.js
 * Capas de equipo que se dibujan sobre el personaje, generadas a partir del
 * mismo icono cozy del objeto (CozyItems): misma paleta, mismas formas y el
 * mismo contorno oscuro. Así lo que ves en el inventario es lo que llevas puesto.
 *
 * - Armas y escudos: el propio dibujo del icono, en la mano (el arma, espejada).
 * - Armaduras, túnicas y cascos: pieza ajustada al cuerpo/cabeza del personaje,
 *   pintada con la paleta del icono (claro a la izquierda, oscuro a la derecha,
 *   cinturón, emblema, visera...).
 *
 * Todo se diseña sobre una rejilla de 32×32 (un píxel por casilla con
 * TILE_SIZE 32) y se escala al tamaño de casilla real.
 */

import { createSprite } from './SpriteCore.js';
import { ITEM_SHAPES, resolveItemIcon } from './CozyItems.js';
import { getRaceBodyProportions } from './CustomCharacterSprites.js';

const GRID = 32;
/** Margen alrededor de la casilla: el arma puede sobresalir del personaje */
export const EQUIP_PAD = 8;
const SIZE = GRID + EQUIP_PAD * 2;
const OUTLINE = '#2b211d';

/** Formas de icono que se ven puestas, por hueco de equipo */
const WORN_SHAPES = {
    weapon: ['sword', 'bow', 'axe', 'pickaxe', 'fishingRod', 'club', 'spear', 'trident'],
    shield: ['shield', 'torch'],
    body: ['armor', 'robe'],
    head: ['helmet', 'cap', 'hood', 'featherCap', 'santaHat', 'elfHat'],
};

/**
 * Geometría del cuerpo (rejilla 32) para una raza, con las mismas proporciones
 * que CustomCharacterSprites: humano → cabeza r 8, cuerpo x 8..23, y 11..26.
 */
export function getBodyGeometry(race) {
    const p = getRaceBodyProportions(race);
    const bw = GRID * p.bodyWidth, by = GRID * p.bodyY;
    const x0 = Math.round((GRID - bw) / 2);
    return {
        head: { cx: 16, cy: GRID / 4, r: GRID * p.headSize },
        body: { x0, x1: Math.round(x0 + bw) - 1, y0: Math.round(by), y1: Math.floor(by + GRID * p.bodyHeight) },
    };
}
const HUMAN = getBodyGeometry('human');

function emptyGrid() {
    return Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
}

/** Coloca una letra de paleta en coordenadas de casilla (0..31, puede salirse al margen) */
function put(g, x, y, ch) {
    const gx = x + EQUIP_PAD, gy = y + EQUIP_PAD;
    if (gy >= 0 && gy < SIZE && gx >= 0 && gx < SIZE) g[gy][gx] = ch;
}

const inHead = (geo, x, y, extra = 0) => (x + 0.5 - geo.head.cx) ** 2 + (y + 0.5 - geo.head.cy) ** 2 <= (geo.head.r + extra) ** 2;

/** Sombreado del icono: claro a la izquierda, medio, oscuro en el borde derecho */
function shade(x, left, right) {
    if (x <= left + 2) return 'l';
    if (x >= right - 1) return 'd';
    return 'm';
}

/** Copia la forma ASCII 16×16 de un icono (opcionalmente espejada) */
function stampIcon(g, shape, ox, oy, mirror = false) {
    shape.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch !== '.') put(g, ox + (mirror ? 15 - x : x), oy + y, ch);
    }));
}

/** Torso de armadura o túnica (sin tapar la cara) */
function paintTorso(g, robe, geo, back) {
    const { x0, x1, y0, y1 } = geo.body;
    const belt = robe ? y1 - 7 : y1 - 4;
    // Hombreras
    for (let y = y0 + 1; y <= y0 + 3; y++) {
        for (let x = x0 - 2; x <= x0 + 1; x++) put(g, x, y, x <= x0 - 1 ? 'l' : 'm');
        for (let x = x1 - 1; x <= x1 + 2; x++) put(g, x, y, x === x1 + 2 ? 'd' : 'm');
    }
    for (let y = y0 + 1; y <= y1; y++) {
        // La túnica se abre hacia los pies
        const flare = robe && y > belt + 1 ? Math.min(3, Math.ceil((y - belt - 1) / 2)) : 0;
        const left = x0 - flare, right = x1 + flare;
        const last = robe ? y1 + 3 : y1;
        if (y > last) break;
        for (let x = left; x <= right; x++) {
            if (inHead(geo, x, y)) continue;
            put(g, x, y, y === belt ? 'b' : shade(x, left, right));
        }
    }
    if (robe) {
        for (let y = y1 + 1; y <= y1 + 3; y++) {
            const flare = Math.min(3, Math.ceil((y - belt - 1) / 2));
            for (let x = x0 - flare; x <= x1 + flare; x++) put(g, x, y, y === y1 + 3 ? 'd' : shade(x, x0 - flare, x1 + flare));
        }
    } else {
        for (let x = x0; x <= x1; x++) put(g, x, y1, 'd');
    }
    // Emblema (la 'e' del icono), solo por delante
    if (back) return;
    const ey = robe ? belt - 3 : belt - 5;
    for (let y = ey; y < ey + 3; y++) for (let x = 13; x < 16; x++) put(g, x, y, 'e');
}

/** Casco completo: cúpula, visera oscura, carrilleras y cimera */
function paintHelmet(g, geo, back) {
    const { cx, cy, r } = geo.head;
    const L = Math.floor(cx - r - 2), R = Math.ceil(cx + r + 1);
    const top = Math.floor(cy - r - 1), visor = Math.round(cy - 1);
    // De espaldas no hay visera: la cúpula baja hasta la nuca
    for (let y = top; y <= (back ? visor + 2 : visor - 1); y++) for (let x = L; x <= R; x++) {
        if (inHead(geo, x, y, 1.5)) put(g, x, y, shade(x, L + 1, R - 1));
    }
    const cl = Math.round(cx - r) - 1, cr = Math.round(cx + r);
    if (!back) for (let x = cl + 1; x <= cr - 1; x++) put(g, x, visor, 'v');
    for (let y = visor; y <= visor + 5; y++) {
        for (const x of [cl, cl + 1]) if (y > visor || x === cl) put(g, x, y, 'm');
        for (const x of [cr - 1, cr]) if (y > visor || x === cr) put(g, x, y, 'd');
    }
    for (let y = top - 2; y <= top; y++) { put(g, 15, y, 'e'); put(g, 16, y, 'e'); }
}

/** Gorro/diadema: cúpula y cinta ('b') por encima de los ojos */
function paintCap(g, geo) {
    const { cx, cy, r } = geo.head;
    const L = Math.floor(cx - r - 2), R = Math.ceil(cx + r + 1);
    const band = Math.round(cy - r * 0.5);
    for (let y = Math.floor(cy - r - 1); y < band; y++) for (let x = L; x <= R; x++) {
        if (inHead(geo, x, y, 1.5)) put(g, x, y, shade(x, L + 1, R - 1));
    }
    for (let x = L + 1; x <= R - 1; x++) if (inHead(geo, x, band, 2)) put(g, x, band, 'b');
}

/** Tres plumas ('f' con la punta 'F') clavadas en lo alto del gorro */
function paintPlumes(g, geo) {
    const { cx, cy, r } = geo.head;
    const top = Math.floor(cy - r - 1);
    for (const dx of [-3, 0, 3]) {
        const x = Math.round(cx + dx) - 1;
        for (let i = 1; i <= 3; i++) put(g, x + Math.sign(dx) * (i > 2 ? 1 : 0), top - i, i === 3 ? 'F' : 'f');
    }
}

/**
 * Punta de gorro navideño sobre el gorro: la de Papá Noel cae hacia un lado con
 * la borla blanca ('w'); la de elfo es alta y acaba en un cascabel ('e').
 */
function paintStockingTip(g, geo, elf) {
    const { cx, cy, r } = geo.head;
    const top = Math.floor(cy - r - 1), c = Math.round(cx);
    const rows = elf
        ? [[-3, 2], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2]]
        : [[-3, 3], [-1, 3], [1, 4], [3, 5]];
    rows.forEach(([a, b], i) => { for (let x = c + a; x <= c + b; x++) put(g, x, top - 1 - i, x === c + b ? 'd' : 'm'); });
    if (elf) { put(g, c + 3, top - 7, 'e'); put(g, c + 3, top - 6, 'e'); }
    else for (const [dx, dy] of [[5, -3], [6, -3], [5, -2], [6, -2], [6, -1]]) put(g, c + dx, top + dy, 'w');
}

/** Capucha/turbante: rodea la cabeza dejando la cara al aire, con sombra interior ('s') */
function paintHood(g, geo, back) {
    const { cx, cy, r } = geo.head;
    const fr = r * 0.69, fy = cy + r * 0.19;
    // De espaldas la capucha tapa toda la cabeza
    const face = (x, y, extra = 0) => !back && ((x + 0.5 - cx) / (fr + extra)) ** 2 + ((y + 0.5 - fy) / (fr + extra)) ** 2 <= 1;
    const L = Math.floor(cx - r - 3), R = Math.ceil(cx + r + 2);
    const drop = Math.round(cy + r * 0.62);
    for (let y = Math.floor(cy - r - 2); y <= drop + 2; y++) for (let x = L; x <= R; x++) {
        if (!inHead(geo, x, y, 2.5) || face(x, y)) continue;
        put(g, x, y, face(x, y, 1) ? 's' : shade(x, L + 1, R - 1));
    }
    // Caída sobre los hombros
    for (let y = drop; y <= drop + 2; y++) for (let x = L + 1; x <= R - 1; x++) {
        if (!face(x, y)) put(g, x, y, y === drop + 2 ? 'd' : shade(x, L + 1, R - 1));
    }
}

/** Espejo horizontal de la rejilla (simétrica respecto al centro del cuerpo) */
function mirrorGrid(g) {
    return g.map(row => row.slice().reverse());
}

/**
 * Rejilla de letras de paleta (SIZE×SIZE) de la pieza puesta, o null.
 * @param {string} race - raza del personaje (ajusta la pieza a su cuerpo)
 * @param {string} facing - 'down' | 'up' | 'left' | 'right'
 */
export function buildWornShape(shapeName, race = 'human', facing = 'down') {
    const geo = getBodyGeometry(race);
    const back = facing === 'up';
    // Las piezas de mano se desplazan con el borde del cuerpo de cada raza
    const lx = geo.body.x0 - HUMAN.body.x0, rx = geo.body.x1 - HUMAN.body.x1;
    const dy = geo.body.y0 - HUMAN.body.y0;
    let g = emptyGrid();
    switch (shapeName) {
        // Arma en la mano izquierda de pantalla, espejada para que apunte hacia fuera
        case 'sword': case 'axe': case 'pickaxe': case 'club': case 'spear':
            stampIcon(g, ITEM_SHAPES[shapeName], -6 + lx, 9 + dy, true); break;
        case 'bow': case 'fishingRod': case 'trident':
            stampIcon(g, ITEM_SHAPES[shapeName], -5 + lx, 6 + dy, true); break;
        // Escudo por delante, en el lado derecho
        case 'shield': stampIcon(g, ITEM_SHAPES.shield, 16 + rx, 11 + dy); break;
        // Antorcha en la mano del escudo, con la llama por encima del hombro
        case 'torch': stampIcon(g, ITEM_SHAPES.torch, 14 + rx, 4 + dy); break;
        case 'armor': paintTorso(g, false, geo, back); break;
        case 'robe': paintTorso(g, true, geo, back); break;
        case 'helmet': paintHelmet(g, geo, back); break;
        case 'cap': paintCap(g, geo); break;
        case 'featherCap': paintCap(g, geo); paintPlumes(g, geo); break;
        case 'hood': paintHood(g, geo, back); break;
        case 'santaHat': paintCap(g, geo); paintStockingTip(g, geo, false); break;
        case 'elfHat': paintCap(g, geo); paintStockingTip(g, geo, true); break;
        default: return null;
    }
    // De espaldas o mirando a la derecha, mano del arma y del escudo cambian de lado
    const handheld = !['armor', 'robe', 'helmet', 'cap', 'hood', 'featherCap', 'santaHat', 'elfHat'].includes(shapeName);
    if (handheld && (facing === 'up' || facing === 'right')) g = mirrorGrid(g);
    return g;
}

/** Rejilla de colores con contorno oscuro, igual que buildPixelGrid de los iconos */
export function buildWornGrid(shapeName, palette, race, facing) {
    const shape = buildWornShape(shapeName, race, facing);
    if (!shape) return null;
    const g = shape.map(row => row.map(ch => (ch ? palette[ch] || null : null)));
    const out = g.map(row => row.slice());
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (g[y][x]) continue;
        if ([[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => g[y + dy]?.[x + dx])) out[y][x] = OUTLINE;
    }
    return out;
}

/** [forma, paleta] del objeto si se ve puesto en ese hueco, o null */
export function resolveWornItem(itemType, slot) {
    const def = resolveItemIcon(itemType);
    if (!def || !WORN_SHAPES[slot]?.includes(def[0])) return null;
    return def;
}

const cache = new Map();

/**
 * Capa (canvas) de un objeto equipado, de (TILE + 2·pad)² píxeles: se dibuja en
 * (x - pad, y - pad) respecto a la casilla del personaje. null si no se ve.
 */
export function getEquippedItemSprite(itemType, slot, TILE_SIZE = 32, race = 'human', facing = 'down') {
    race = String(race || 'human').toLowerCase();
    facing = ['up', 'left', 'right'].includes(facing) ? facing : 'down';
    const key = `${itemType}|${slot}|${TILE_SIZE}|${race}|${facing}`;
    if (cache.has(key)) return cache.get(key);
    const def = resolveWornItem(itemType, slot);
    let sprite = null;
    if (def) {
        const grid = buildWornGrid(def[0], def[1], race, facing);
        const px = TILE_SIZE / GRID;
        sprite = createSprite(Math.round(SIZE * px), Math.round(SIZE * px), ctx => {
            for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
                if (!grid[y][x]) continue;
                ctx.fillStyle = grid[y][x];
                ctx.fillRect(x * px, y * px, px, px);
            }
        });
        sprite.equipPad = EQUIP_PAD * px;
    }
    cache.set(key, sprite);
    return sprite;
}
