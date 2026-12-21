// Copas de árbol semitransparentes cuando tapan a un monstruo o jugador (sin DOM: testeable en Node)
import { CONFIG } from '../../config.js';

const { TILE_SIZE } = CONFIG;

/** Opacidad de la copa cuando tapa a un monstruo o al jugador */
export const CANOPY_REVEAL_ALPHA = 0.35;

/**
 * ¿La copa del árbol (worldX, worldY), que ocupa `width` px desde `offX` y `h` px
 * por encima de su casilla, tapa alguna casilla ocupada?
 */
export function canopyHidesEntity(occupied, worldX, worldY, offX, width, h) {
    if (!occupied || occupied.size === 0) return false;
    const rows = Math.ceil(h / TILE_SIZE);
    const x0 = worldX + Math.floor(offX / TILE_SIZE);
    const x1 = worldX + Math.ceil((offX + width) / TILE_SIZE) - 1;
    for (let ty = worldY - rows; ty < worldY; ty++) {
        for (let tx = x0; tx <= x1; tx++) if (occupied.has(`${tx},${ty}`)) return true;
    }
    return false;
}


/**
 * Casillas ("x,y") cuya copa se aclara: solo el propio jugador (se ve a trasluz)
 * y los monstruos vivos. Los demás jugadores y bots quedan tapados por la copa
 * para que puedan esconderse detrás de los árboles.
 */
export function buildCanopyRevealTiles({ enemies = [], player = null } = {}) {
    const set = new Set();
    const add = (e) => { if (e && Number.isFinite(e.x) && Number.isFinite(e.y)) set.add(`${Math.round(e.x)},${Math.round(e.y)}`); };
    for (const e of enemies || []) if (!(e.hp <= 0) && !e.isDead) add(e);
    add(player);
    return set;
}

/**
 * ¿Alguna de las copas `canopies` ({ worldX, worldY, offX, width, h }) tapa la casilla (tx, ty)?
 * Sirve para no dibujar el nombre de quien está escondido bajo una copa.
 */
export function tileUnderCanopy(tx, ty, canopies) {
    const occ = new Set([`${Math.round(tx)},${Math.round(ty)}`]);
    for (const c of canopies || []) {
        if (c && canopyHidesEntity(occ, c.worldX, c.worldY, c.offX, c.width, c.h)) return true;
    }
    return false;
}
