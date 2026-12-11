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

