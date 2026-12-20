/**
 * CanaryFlora.js
 * 🌵 Flora canaria (casillas 39-42): drago, pino canario, cardón y tabaiba.
 * Sprites con transparencia: se dibujan sobre su suelo (ver getCozyBaseSprite) y el
 * Trampantojo los copia como forma de árbol (DisguiseSprite.js).
 */
import { createSprite } from './SpriteCore.js';

/** Dibujo en espacio 32×32 escalado a la casilla */
function flora(TILE_SIZE, draw) {
    return createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
        ctx.save();
        ctx.scale(w / 32, h / 32);
        const r = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, ww, hh); };
        const circle = (x, y, rad, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); };
        draw(r, circle, ctx);
        ctx.restore();
    });
}

export function generateCanaryFloraSprites(TILE_SIZE) {
    return {
        // Drago: tronco grueso que se ramifica en una copa en paraguas de hojas en penacho
        drago: flora(TILE_SIZE, (r, circle) => {
            r(13, 18, 6, 13, '#8a8478'); r(13, 18, 2, 13, '#a8a294');
            r(9, 14, 3, 6, '#8a8478'); r(20, 14, 3, 6, '#8a8478'); r(12, 15, 8, 4, '#8a8478');
            for (const [x, y] of [[6, 10], [11, 7], [16, 6], [21, 7], [26, 10], [16, 11]]) {
                circle(x, y + 1, 4.5, '#2f5a2a'); circle(x, y, 3.5, '#4f8a3a');
            }
        }),
        // Pino canario: tronco alto rojizo y copa estrecha con agujas largas
        canaryPine: flora(TILE_SIZE, (r, circle) => {
            r(15, 14, 3, 17, '#7a4a2a');
            for (const [y, half] of [[4, 4], [9, 7], [14, 8], [19, 6]]) {
                r(16 - half, y, half * 2 + 1, 5, '#2e5a32'); r(16 - half + 1, y, half, 3, '#4a8048');
            }
            circle(16, 3, 2.5, '#3a6a3a');
        }),
        // Cardón: euforbia columnar con muchos brazos verticales
        cardon: flora(TILE_SIZE, (r) => {
            for (const [x, top] of [[5, 14], [9, 9], [13, 5], [17, 4], [21, 8], [25, 13]]) {
                r(x, top, 4, 31 - top, '#3f7a3a'); r(x, top, 1, 31 - top, '#6aa858'); r(x + 3, top, 1, 31 - top, '#2a5228');
                r(x, top, 4, 1, '#8ac070');
            }
            r(4, 28, 26, 3, '#2a5228');
        }),
        // Tabaiba: arbusto bajo y redondo de ramas grises con rosetas verde claro
        tabaiba: flora(TILE_SIZE, (r, circle) => {
            r(11, 22, 2, 8, '#8a8478'); r(19, 22, 2, 8, '#8a8478'); r(15, 20, 2, 10, '#8a8478');
            for (const [x, y] of [[9, 20], [16, 16], [23, 20], [12, 15], [20, 15], [16, 22]]) {
                circle(x, y, 4, '#6a9a3a'); circle(x - 1, y - 1, 2, '#a6d06a');
            }
        }),
    };
}
