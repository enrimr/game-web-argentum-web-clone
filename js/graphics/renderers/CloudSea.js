/**
 * Mar de nubes: en los mapas altos (cumbres, pasos de montaña, cráter) un banco de nubes
 * blancas se desliza despacio por debajo, como el que se ve desde el Teide o el Roque Nublo.
 * Capa de pantalla con paralaje (se mueve a la mitad que la cámara), muy translúcida para no
 * tapar el juego. Misma lista de mapas que Godot (scripts/world/CloudSea.gd).
 */

export const HIGH_MAPS = new Set([
    'roque_nublo', 'mountain_city', 'mountain_pass_lower', 'mountain_pass_middle',
    'mountain_pass_upper', 'mountain_peak', 'volcano_crater'
]);

export const isHighMap = (mapId) => HIGH_MAPS.has(mapId);

const CLOUDS = 16;
let sprite = null;

/** Nube suave pre-dibujada (varias bolas con degradado) */
function cloudSprite() {
    if (sprite || typeof document === 'undefined') return sprite;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    for (const [x, y, r] of [[60, 60, 40], [110, 46, 50], [165, 56, 44], [205, 64, 32], [130, 70, 46]]) {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.6, 'rgba(245,248,252,0.6)');
        grad.addColorStop(1, 'rgba(240,244,250,0)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    sprite = c;
    return sprite;
}

/** Posiciones de las nubes en pantalla (puro, para tests) */
export function cloudLayout(width, height, camX = 0, camY = 0, tile = 32, now = Date.now()) {
    const span = width + 320;
    const out = [];
    for (let i = 0; i < CLOUDS; i++) {
        const k = (i * 0.618034) % 1, j = (i * 0.414214) % 1;
        const speed = 6 + 10 * j; // px/s
        const x = ((k * span + now / 1000 * speed - camX * tile * 0.5) % span + span) % span - 260;
        // La mayoría de las nubes van por la franja baja (el «mar»); unas pocas cruzan arriba
        const band = i % 4 === 0 ? 0.02 + 0.12 * j : 0.62 + 0.36 * j;
        const y = band * height - 48 - (camY * tile * 0.15) % 24;
        const scale = 0.9 + 0.9 * k;
        out.push({ x, y, scale, alpha: i % 4 === 0 ? 0.22 : 0.3 + 0.18 * j });
    }
    return out;
}

/** Dibuja el mar de nubes si el mapa es alto */
export function renderCloudSea(ctx, mapId, camera, tile, now = Date.now()) {
    if (!isHighMap(mapId)) return;
    const img = cloudSprite();
    if (!img) return;
    const { width, height } = ctx.canvas;
    ctx.save();
    // Bruma blanca en el borde inferior: el horizonte de nubes
    const haze = ctx.createLinearGradient(0, height * 0.7, 0, height);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(1, 'rgba(250,252,255,0.35)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, height * 0.7, width, height * 0.3);
    for (const c of cloudLayout(width, height, camera?.x || 0, camera?.y || 0, tile, now)) {
        ctx.globalAlpha = c.alpha;
        ctx.drawImage(img, c.x, c.y, 256 * c.scale, 96 * c.scale);
    }
    ctx.restore();
}
