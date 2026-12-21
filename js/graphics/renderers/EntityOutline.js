/**
 * EntityOutline.js
 * Ayudas para que personajes y nombres destaquen sobre el terreno:
 * contorno oscuro alrededor de los sprites, sombra en el suelo y texto con borde.
 */

import { addSpriteLight } from './NightLight.js';

const OUTLINE_COLOR = 'rgba(15, 12, 10, 0.85)';
const silhouetteCache = new WeakMap();

// Desplazamientos (en píxeles) para dibujar el contorno de 1px en 8 direcciones
export const OUTLINE_OFFSETS = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [1, -1], [-1, 1], [1, 1]
];

/**
 * Devuelve una silueta del sprite rellena de color oscuro (cacheada por imagen).
 */
export function getSilhouette(sprite, color = OUTLINE_COLOR) {
    if (!sprite || typeof document === 'undefined') return null;
    const cached = silhouetteCache.get(sprite);
    if (cached && cached.color === color) return cached.canvas;
    const w = sprite.width, h = sprite.height;
    if (!w || !h) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.drawImage(sprite, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    silhouetteCache.set(sprite, { canvas, color });
    return canvas;
}

/**
 * Sombra elíptica bajo los pies del personaje.
 */
export function drawGroundShadow(ctx, x, y, size) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size - 3, size * 0.34, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/**
 * Dibuja el contorno oscuro de un sprite (sin el sprite).
 */
export function drawSpriteOutline(ctx, sprite, x, y) {
    const silhouette = getSilhouette(sprite);
    if (!silhouette) return;
    for (const [dx, dy] of OUTLINE_OFFSETS) {
        ctx.drawImage(silhouette, x + dx, y + dy);
    }
}

/**
 * Dibuja un personaje con sombra en el suelo y contorno oscuro.
 */
export function drawOutlinedSprite(ctx, sprite, x, y, size) {
    if (!sprite) return;
    // Propuesta 5: el dibujo ya trae su contorno de color y puede desbordar la casilla (ax/ay)
    if (sprite.round) {
        drawGroundShadow(ctx, x, y, size || 32);
        ctx.drawImage(sprite, x - sprite.ax, y - sprite.ay);
        addSpriteLight(sprite, x - sprite.ax, y - sprite.ay); // luz de noche de lo que brilla
        return;
    }
    drawGroundShadow(ctx, x, y, size || sprite.width || 32);
    drawSpriteOutline(ctx, sprite, x, y);
    ctx.drawImage(sprite, x, y);
}

/**
 * Texto con borde oscuro para que sea legible sobre cualquier fondo.
 * Usa el fillStyle/font/textAlign actuales del contexto.
 */
export function drawOutlinedText(ctx, text, x, y) {
    if (text === undefined || text === null || text === '') return;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.strokeText(String(text), x, y);
    ctx.restore();
    ctx.fillText(String(text), x, y);
}
