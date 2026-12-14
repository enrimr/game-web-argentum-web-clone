/**
 * WaterAnimation.js
 * Agua animada: un oleaje suave que se desplaza por todo el mar/río y destellos
 * de luz que aparecen y se apagan en casillas sueltas.
 *
 * - El oleaje usa coordenadas globales con periodo de 2×2 casillas, así las
 *   casillas encajan sin costuras y las olas cruzan el mapa en diagonal.
 * - Los destellos están dentro de una sola casilla (lejos de los bordes) y cada
 *   casilla tiene su propio desfase, para que no parpadeen todas a la vez.
 * - Los fotogramas se pintan una sola vez y se cachean: por casilla de agua solo
 *   se añade uno o dos drawImage por frame.
 */

import { createSprite } from './SpriteCore.js';
import { PX, PALETTE, hash2 } from './CozyTerrain.js';

export const WAVE_FRAMES = 16;     // fotogramas del ciclo de oleaje
export const WAVE_FRAME_MS = 180;  // ~2,9 s por ciclo
export const SPARKLE_FRAMES = 12;  // fotogramas del ciclo de un destello
export const SPARKLE_FRAME_MS = 140;
const PERIOD = 32;                 // periodo del oleaje en píxeles artísticos (2 casillas)

/**
 * Intensidad del oleaje en el píxel artístico global (gx, gy) del fotograma f.
 * Periódica en PERIOD (espacio) y en WAVE_FRAMES (tiempo). Rango [-1.6, 1.6].
 */
export function waveValue(gx, gy, f) {
    const t = (2 * Math.PI * f) / WAVE_FRAMES;
    const a = Math.sin((2 * Math.PI * (gx + 2 * gy)) / PERIOD - t);
    const b = Math.sin((2 * Math.PI * (3 * gx - gy)) / PERIOD + t);
    return a + 0.6 * b;
}

/** Tono del oleaje: 'crest' (cresta clara), 'trough' (valle oscuro) o null */
export function waveShade(v) {
    if (v > 1.15) return 'crest';
    if (v < -1.3) return 'trough';
    return null;
}

/** Fotograma de oleaje de una casilla para un instante dado (ms) */
export function waveFrameAt(timeMs) {
    return Math.floor(timeMs / WAVE_FRAME_MS) % WAVE_FRAMES;
}

/**
 * Destello de la casilla (x, y): posición, fase y si tiene; determinista.
 * @returns {{cx:number, cy:number, phase:number}|null}
 */
export function sparkleFor(x, y, n = 16) {
    if (hash2(x, y, 71) > 0.35) return null; // ~35% de las casillas
    return {
        cx: 3 + Math.floor(hash2(x, y, 72) * (n - 8)),
        cy: 3 + Math.floor(hash2(x, y, 73) * (n - 6)),
        phase: Math.floor(hash2(x, y, 74) * SPARKLE_FRAMES * 2) // la mitad del tiempo apagado
    };
}

/** Etapa (0 = apagado, 1-4 = creciendo/menguando) del destello en un instante */
export function sparkleStage(phase, timeMs) {
    const f = (Math.floor(timeMs / SPARKLE_FRAME_MS) + phase) % (SPARKLE_FRAMES * 2);
    if (f >= SPARKLE_FRAMES) return 0;
    // 0..11 → 1,2,3,4,4,4,3,2,1,0... (sube y baja)
    const tri = [1, 2, 3, 4, 4, 4, 3, 3, 2, 2, 1, 0];
    return tri[f];
}

const waveCache = new Map();
const sparkleCache = new Map();

function getWaveSprite(px2, py2, f, TILE_SIZE) {
    const key = `${TILE_SIZE}:${px2}:${py2}:${f}`;
    let s = waveCache.get(key);
    if (!s) {
        s = createSprite(TILE_SIZE, TILE_SIZE, (ctx, w) => {
            const n = w / PX;
            for (let cy = 0; cy < n; cy++) {
                for (let cx = 0; cx < n; cx++) {
                    const shade = waveShade(waveValue(px2 * n + cx, py2 * n + cy, f));
                    if (!shade) continue;
                    ctx.globalAlpha = shade === 'crest' ? 0.45 : 0.3;
                    ctx.fillStyle = shade === 'crest' ? PALETTE.waterLight : PALETTE.waterDark;
                    ctx.fillRect(cx * PX, cy * PX, PX, PX);
                }
            }
            ctx.globalAlpha = 1;
        });
        waveCache.set(key, s);
    }
    return s;
}

/** Sprite de destello (cruz/raya de luz) de 7×3 píxeles artísticos por etapa */
function getSparkleSprite(stage) {
    let s = sparkleCache.get(stage);
    if (!s) {
        s = createSprite(7 * PX, 3 * PX, ctx => {
            const len = [0, 1, 3, 5, 7][stage];
            const x0 = Math.floor((7 - len) / 2);
            ctx.fillStyle = PALETTE.foam;
            ctx.globalAlpha = stage >= 3 ? 0.95 : 0.7;
            ctx.fillRect(x0 * PX, PX, len * PX, PX);
            if (stage === 4) ctx.fillRect(3 * PX, 0, PX, 3 * PX); // brillo en cruz
            ctx.globalAlpha = 1;
        });
        sparkleCache.set(stage, s);
    }
    return s;
}

/**
 * Dibuja la animación del agua sobre la casilla (x, y) ya pintada en (sx, sy).
 * Va antes de la orilla, para que la arena y la espuma queden encima.
 */
export function drawWaterAnimation(ctx, x, y, sx, sy, TILE_SIZE, timeMs = performance.now()) {
    const px2 = ((x % 2) + 2) % 2, py2 = ((y % 2) + 2) % 2;
    ctx.drawImage(getWaveSprite(px2, py2, waveFrameAt(timeMs), TILE_SIZE), sx, sy);
    const sp = sparkleFor(x, y, TILE_SIZE / PX);
    if (sp) {
        const stage = sparkleStage(sp.phase, timeMs);
        if (stage) ctx.drawImage(getSparkleSprite(stage), sx + (sp.cx - 3) * PX, sy + (sp.cy - 1) * PX);
    }
}
