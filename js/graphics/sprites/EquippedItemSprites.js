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

const GRID = 32;
/** Margen alrededor de la casilla: el arma puede sobresalir del personaje */
export const EQUIP_PAD = 8;
const SIZE = GRID + EQUIP_PAD * 2;
const OUTLINE = '#2b211d';

/** Formas de icono que se ven puestas, por hueco de equipo */
const WORN_SHAPES = {
    weapon: ['sword', 'bow'],
    shield: ['shield'],
    body: ['armor', 'robe'],
    head: ['helmet', 'cap', 'hood'],
};

// Geometría del personaje base (CustomCharacterSprites, humano, casilla 32)
const HEAD = { cx: 16, cy: 8, r: 8 };
const BODY = { x0: 8, x1: 23, y0: 11, y1: 26 };

function emptyGrid() {
    return Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
}

/** Coloca una letra de paleta en coordenadas de casilla (0..31, puede salirse al margen) */
function put(g, x, y, ch) {
    const gx = x + EQUIP_PAD, gy = y + EQUIP_PAD;
    if (gy >= 0 && gy < SIZE && gx >= 0 && gx < SIZE) g[gy][gx] = ch;
}

const inHead = (x, y, extra = 0) => (x + 0.5 - HEAD.cx) ** 2 + (y + 0.5 - HEAD.cy) ** 2 <= (HEAD.r + extra) ** 2;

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
function paintTorso(g, robe) {
    const { x0, x1, y0, y1 } = BODY;
    const belt = robe ? 19 : 22;
    // Hombreras
    for (let y = 12; y <= 14; y++) {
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
            if (inHead(x, y)) continue;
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
    // Emblema (la 'e' del icono)
    const ey = robe ? 16 : 17;
    for (let y = ey; y < ey + 3; y++) for (let x = 13; x < 16; x++) put(g, x, y, 'e');
}

/** Casco completo: cúpula, visera oscura, carrilleras y cimera */
function paintHelmet(g) {
    for (let y = -1; y <= 6; y++) for (let x = 6; x <= 25; x++) {
        if (inHead(x, y, 1.5)) put(g, x, y, shade(x, 7, 24));
    }
    for (let x = 8; x <= 23; x++) put(g, x, 7, 'v');
    for (let y = 7; y <= 12; y++) {
        for (const x of [7, 8]) if (y > 7 || x === 7) put(g, x, y, 'm');
        for (const x of [23, 24]) if (y > 7 || x === 24) put(g, x, y, 'd');
    }
    for (let y = -3; y <= -1; y++) { put(g, 15, y, 'e'); put(g, 16, y, 'e'); }
}

/** Gorro/diadema: cúpula y cinta ('b') por encima de los ojos */
function paintCap(g) {
    for (let y = -1; y <= 3; y++) for (let x = 6; x <= 25; x++) {
        if (inHead(x, y, 1.5)) put(g, x, y, shade(x, 7, 24));
    }
    for (let x = 7; x <= 24; x++) put(g, x, 4, 'b');
}

/** Capucha/turbante: rodea la cabeza dejando la cara al aire, con sombra interior ('s') */
function paintHood(g) {
    const face = (x, y, extra = 0) => ((x + 0.5 - 16) / (5.5 + extra)) ** 2 + ((y + 0.5 - 9.5) / (5.5 + extra)) ** 2 <= 1;
    for (let y = -2; y <= 15; y++) for (let x = 5; x <= 26; x++) {
        if (!inHead(x, y, 2.5) || face(x, y)) continue;
        put(g, x, y, face(x, y, 1) ? 's' : shade(x, 6, 25));
    }
    // Caída sobre los hombros
    for (let y = 13; y <= 15; y++) for (let x = 6; x <= 25; x++) {
        if (!face(x, y)) put(g, x, y, y === 15 ? 'd' : shade(x, 6, 25));
    }
}

/** Rejilla de letras de paleta (SIZE×SIZE) de la pieza puesta, o null */
export function buildWornShape(shapeName) {
    const g = emptyGrid();
    switch (shapeName) {
        // Arma en la mano izquierda de pantalla, espejada para que apunte hacia fuera
        case 'sword': stampIcon(g, ITEM_SHAPES.sword, -6, 9, true); break;
        case 'bow': stampIcon(g, ITEM_SHAPES.bow, -5, 6, true); break;
        // Escudo por delante, en el lado derecho
        case 'shield': stampIcon(g, ITEM_SHAPES.shield, 16, 11); break;
        case 'armor': paintTorso(g, false); break;
        case 'robe': paintTorso(g, true); break;
        case 'helmet': paintHelmet(g); break;
        case 'cap': paintCap(g); break;
        case 'hood': paintHood(g); break;
        default: return null;
    }
    return g;
}

/** Rejilla de colores con contorno oscuro, igual que buildPixelGrid de los iconos */
export function buildWornGrid(shapeName, palette) {
    const shape = buildWornShape(shapeName);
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
export function getEquippedItemSprite(itemType, slot, TILE_SIZE = 32) {
    const key = `${itemType}|${slot}|${TILE_SIZE}`;
    if (cache.has(key)) return cache.get(key);
    const def = resolveWornItem(itemType, slot);
    let sprite = null;
    if (def) {
        const grid = buildWornGrid(def[0], def[1]);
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
