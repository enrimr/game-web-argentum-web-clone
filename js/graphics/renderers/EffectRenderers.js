/**
 * EffectRenderers.js
 * Renderiza efectos visuales como los efectos de meditación, hechizos, etc.
 */

import { TILE_SIZE } from './RendererCore.js';
import { getMeditationTier } from './MeditationTiers.js';
import { addLight } from './NightLight.js';

/**
 * Draw simple meditation ring around player
 * @param {Object} playerScreenPos - Player screen position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function drawMeditationEffects(playerScreenPos, ctx) {
    ctx.save();

    // Centro del jugador
    const centerX = playerScreenPos.x + TILE_SIZE/2;
    const centerY = playerScreenPos.y + TILE_SIZE/2;

    // Parámetros de la animación usando el tiempo actual
    const currentTime = Date.now();
    const pulseRate = 1000; // Velocidad de pulso en ms (más lento para el aro)
    const pulse = Math.sin((currentTime % (pulseRate * 2)) / pulseRate * Math.PI);
    const pulseIntensity = 0.5 + Math.abs(pulse) * 0.5;
    
    // Dibujar aro alrededor del personaje
    const ringRadius = TILE_SIZE/2 + 5; // Tamaño del aro ligeramente mayor que el sprite
    const ringWidth = 3 + Math.sin(currentTime * 0.002) * 1; // Ancho del aro con ligera variación
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius * pulseIntensity, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(138, 43, 226, 0.8)'; // Violeta brillante
    ctx.lineWidth = ringWidth;
    ctx.stroke();
    
    // Añadir un segundo aro con otro color para efecto visual
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius * pulseIntensity - 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(75, 0, 130, 0.6)'; // Índigo más transparente
    ctx.lineWidth = ringWidth / 2;
    ctx.stroke();

    ctx.restore();
}

/**
 * Efecto de meditar según el nivel de la skill (diseño de la propuesta 5, propuesta-sprites-5.html):
 * anillo a los pies, espirales de energía y partículas que suben, que crecen con el nivel;
 * runas (20+), destellos (40+), halo (50+), rayos (70+) y ondas expansivas (90+).
 * Se dibuja en píxeles a escala 1:1 con el sprite (pies a 3 px del borde inferior de la casilla),
 * con 8 fotogramas de 160 ms como en la propuesta.
 * @param {Object} playerScreenPos - Position on screen {x, y} (esquina de la casilla)
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} [level=0] - Nivel de la skill MEDITATE (0-100)
 * @param {number} [now=Date.now()] - reloj en ms
 */
/**
 * De noche, quien medita ilumina su entorno según su nivel de Meditar (propuesta 5):
 * radio 28 → 68, intensidad 0,6 → 0,9 y color violeta → azul → dorado.
 * Hay que llamarlo antes de renderNightLight en el mismo fotograma.
 */
export function addMeditationLight(playerScreenPos, level = 0) {
    const L = getMeditationTier(level).light;
    addLight(playerScreenPos.x + TILE_SIZE / 2, playerScreenPos.y + TILE_SIZE - 3 + L.y, L.r, L.i, L.c);
}

export function drawDBZMeditationEffects(playerScreenPos, ctx, level = 0, now = Date.now()) {
    const M = getMeditationTier(level), T = M.t, V = M.vis;
    // Niveles bajos: colores aclarados hacia blanco, trazos más gruesos y un resplandor a los pies
    const P = V ? M.pal.map(c => c.map(v => Math.round(v + (255 - v) * 0.6 * V))) : M.pal, col = P[2];
    const dot = V > 0.5 ? 2 : 1;
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const f = Math.floor(now / 160) % 8, a = f / 8 * Math.PI * 2;
    const cx = Math.round(playerScreenPos.x + TILE_SIZE / 2), fy = Math.round(playerScreenPos.y + TILE_SIZE - 3);
    const top = fy - 22, bodyW = 14; // silueta sentada de la propuesta
    ctx.save();
    ctx.lineWidth = 1;
    if (V) {
        const gw = M.ring + 3 * V + 7, gr = ctx.createRadialGradient(cx, fy, 1, cx, fy, gw);
        gr.addColorStop(0, rgba(P[0], (0.6 + 0.12 * Math.sin(a)) * V)); gr.addColorStop(1, rgba(P[0], 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, fy, gw, gw * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    const ring = (x, y, r, c) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke(); };

    // Halo alrededor del cuerpo (desde nivel 50)
    if (M.halo) {
        const hr = bodyW / 2 + 4 + T * 6, hy = (top + fy) / 2;
        const gr = ctx.createRadialGradient(cx, hy, 2, cx, hy, hr + (fy - top) / 2);
        gr.addColorStop(0, rgba(P[0], 0.14 + 0.05 * Math.sin(a))); gr.addColorStop(1, rgba(P[0], 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, hy, hr, (fy - top) / 2 + 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Ondas expansivas (desde nivel 90)
    if (M.shock) for (let k = 0; k < 2; k++) {
        const ph = (f / 8 + k / 2) % 1;
        ring(cx, fy, 8 + ph * M.ring * 1.6, rgba(P[1], (1 - ph) * 0.8));
    }
    // Anillo a los pies (y círculo de runas desde nivel 20)
    const rx = M.ring + 3 * V + Math.sin(a);
    ctx.lineWidth = 1 + V;
    ring(cx, fy, rx, rgba(col, Math.max(0.55 + 0.3 * Math.sin(a), 0.95 * V)));
    ctx.lineWidth = 1;
    if (M.runes) {
        const R = rx + 3; ring(cx, fy, R, rgba(P[0], 0.5));
        for (let k = 0; k < M.runes; k++) {
            const an = a / 2 + k / M.runes * Math.PI * 2, x = cx + Math.cos(an) * (R + 1.5), y = fy + Math.sin(an) * (R + 1.5) * 0.36;
            px(x - 1, y, 3, 1, rgba(P[2], 0.95)); px(x, y - 1, 1, 3, rgba(P[2], 0.95));
        }
    }
    // Espirales de energía (la mitad de atrás queda tapada por el cuerpo)
    for (let s = 0; s < M.spirals; s++) for (let j = 0; j < M.sp; j++) {
        const ph = (j / M.sp + f / 8 / 2) % 1, an = ph * 4 * Math.PI + a + s / M.spirals * Math.PI * 2;
        if (Math.cos(an) < 0) continue;
        px(cx + Math.sin(an) * M.sr * (1 - ph * 0.4), fy - 2 - ph * M.h, dot, dot, rgba(P[s % 3], (1 - ph) * 0.95));
    }
    // Partículas que suben
    for (let k = 0; k < M.parts; k++) {
        const ph = (f / 8 + k / M.parts) % 1, x = cx + Math.sin(k * 2.3 + ph * 6) * M.sr * 0.8, y = fy - 1 - ph * M.h;
        px(x, y, dot, k % 3 ? dot : dot + 1, rgba(P[k % 3], Math.max(1 - ph, 0.5 * V)));
    }
    // Destellos (desde nivel 40)
    for (let k = 0; k < M.sparks; k++) {
        const tw = (f + k * 3) % 8; if (tw > 2) continue;
        const an = k * 2.399, d = 0.45 + (k * 0.37 % 0.55);
        const x = cx + Math.cos(an) * M.sr * 1.2 * d, y = fy - 4 - ((k * 0.618) % 1) * M.h * 0.9;
        px(x, y, 1, 1, '#fff');
        if (tw === 1) { px(x - 1, y, 3, 1, rgba(P[2], 0.9)); px(x, y - 1, 1, 3, rgba(P[2], 0.9)); }
    }
    // Rayos (desde nivel 70)
    if (M.bolts) for (let k = 0; k < 2; k++) {
        if ((f + k * 4) % 8 > 1) continue;
        const sd = k ? 1 : -1; let x = cx + sd * (M.sr * 0.6), y = top - 2;
        ctx.strokeStyle = rgba(P[2], 0.95); ctx.beginPath(); ctx.moveTo(x, y);
        for (let q = 0; q < 4; q++) { x += sd * (2 + q % 2); y += 4 + (q % 2) * 2; ctx.lineTo(Math.round(x) + ((q + f) % 2 ? 2 : -2) * sd, Math.round(y)); }
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Draw spell cast effects
 * @param {Object} startPos - Start position {x, y}
 * @param {Object} targetPos - Target position {x, y}
 * @param {string} spellType - Type of spell
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function drawSpellEffect(startPos, targetPos, spellType, ctx) {
    ctx.save();

    // Base para añadir efectos de hechizos en el futuro
    switch (spellType) {
        case 'fireball':
            drawFireballEffect(startPos, targetPos, ctx);
            break;
        case 'heal':
            drawHealEffect(startPos, ctx);
            break;
        case 'lightning':
            drawLightningEffect(startPos, targetPos, ctx);
            break;
        default:
            drawGenericSpellEffect(startPos, targetPos, ctx);
    }

    ctx.restore();
}

/**
 * Draw fireball spell effect
 * @param {Object} startPos - Start position {x, y}
 * @param {Object} targetPos - Target position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
function drawFireballEffect(startPos, targetPos, ctx) {
    // Implementación básica para futuro desarrollo
    ctx.beginPath();
    ctx.arc(startPos.x + TILE_SIZE/2, startPos.y + TILE_SIZE/2, TILE_SIZE/3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 100, 0, 0.7)';
    ctx.fill();
}

/**
 * Draw healing spell effect
 * @param {Object} pos - Position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
function drawHealEffect(pos, ctx) {
    // Implementación básica para futuro desarrollo
    ctx.beginPath();
    ctx.arc(pos.x + TILE_SIZE/2, pos.y + TILE_SIZE/2, TILE_SIZE/2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 255, 100, 0.5)';
    ctx.fill();
}

/**
 * Draw lightning spell effect
 * @param {Object} startPos - Start position {x, y}
 * @param {Object} targetPos - Target position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
function drawLightningEffect(startPos, targetPos, ctx) {
    // Implementación básica para futuro desarrollo
    ctx.beginPath();
    ctx.moveTo(startPos.x + TILE_SIZE/2, startPos.y + TILE_SIZE/2);
    ctx.lineTo(targetPos.x + TILE_SIZE/2, targetPos.y + TILE_SIZE/2);
    ctx.strokeStyle = 'rgba(200, 200, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
}

/**
 * Draw generic spell effect
 * @param {Object} startPos - Start position {x, y}
 * @param {Object} targetPos - Target position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
function drawGenericSpellEffect(startPos, targetPos, ctx) {
    // Implementación básica para futuro desarrollo
    ctx.beginPath();
    ctx.arc(startPos.x + TILE_SIZE/2, startPos.y + TILE_SIZE/2, TILE_SIZE/4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(100, 100, 255, 0.6)';
    ctx.fill();
}
