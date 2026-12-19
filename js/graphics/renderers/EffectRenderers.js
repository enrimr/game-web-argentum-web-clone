/**
 * EffectRenderers.js
 * Renderiza efectos visuales como los efectos de meditación, hechizos, etc.
 */

import { TILE_SIZE } from './RendererCore.js';
import { getMeditationTier } from './MeditationTiers.js';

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
 * Draw Dragon Ball Z style meditation effects (espirales de energía).
 * El efecto crece y se vuelve más espectacular con el nivel de la skill meditar.
 * @param {Object} playerScreenPos - Position on screen {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} [level=0] - Nivel de la skill MEDITATE (0-100)
 */
export function drawDBZMeditationEffects(playerScreenPos, ctx, level = 0) {
    const tier = getMeditationTier(level);
    const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.max(0, Math.min(1, a)).toFixed(2)})`;
    ctx.save();
    if (tier.additive) ctx.globalCompositeOperation = 'lighter';

    // Centro del jugador
    const centerX = playerScreenPos.x + TILE_SIZE/2;
    const centerY = playerScreenPos.y + TILE_SIZE/2;
    const feetY = playerScreenPos.y + TILE_SIZE - 3;

    const currentTime = Date.now();
    const pulseRate = 500;
    const pulse = Math.sin((currentTime % (pulseRate * 2)) / pulseRate * Math.PI);
    const pulseIntensity = 0.75 + Math.abs(pulse) * 0.25;

    // Círculo de energía a los pies (nivel 20+)
    if (tier.groundRing) {
        const rx = tier.auraRadius * 0.9;
        const ry = rx * 0.35;
        ctx.lineWidth = 1.5 + tier.t * 2;
        ctx.strokeStyle = rgba(tier.palette[0], 0.5 + Math.abs(pulse) * 0.3);
        ctx.beginPath();
        ctx.ellipse(centerX, feetY, rx * pulseIntensity, ry * pulseIntensity, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Runas giratorias sobre el círculo
        const runes = 4 + Math.floor(tier.t * 8);
        ctx.fillStyle = rgba(tier.palette[2], 0.8);
        for (let i = 0; i < runes; i++) {
            const a = currentTime * 0.0015 + i * (Math.PI * 2 / runes);
            ctx.fillRect(centerX + Math.cos(a) * rx - 1, feetY + Math.sin(a) * ry - 1, 2, 2);
        }
    }

    // Ondas expansivas (nivel 90+)
    if (tier.shockwave) {
        for (let i = 0; i < 2; i++) {
            const phase = ((currentTime / 1400) + i * 0.5) % 1;
            ctx.strokeStyle = rgba(tier.palette[2], 0.6 * (1 - phase));
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(centerX, feetY, tier.auraRadius * (0.6 + phase * 1.2), tier.auraRadius * (0.6 + phase * 1.2) * 0.35, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    // Aura resplandeciente alrededor del personaje
    const auraR = tier.auraRadius * pulseIntensity;
    const gradient = ctx.createRadialGradient(centerX, centerY, 4, centerX, centerY, auraR);
    gradient.addColorStop(0, rgba(tier.palette[0], tier.auraAlpha));
    gradient.addColorStop(0.7, rgba(tier.palette[1], tier.auraAlpha * 0.5));
    gradient.addColorStop(1, rgba(tier.palette[1], 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Espirales ascendentes: más numerosas, altas y anchas con el nivel
    const maxHeight = tier.spiralHeight + Math.sin(currentTime * 0.003) * 5;
    for (let i = 0; i < tier.spirals; i++) {
        const offset = i * (Math.PI * 2 / tier.spirals);
        const color = tier.palette[i % tier.palette.length];
        for (let y = 0; y < maxHeight; y += 1) {
            const progress = y / maxHeight;
            const radius = tier.spiralRadius * Math.pow(progress, 0.7) * (1 + Math.sin(progress * 5 + currentTime * 0.01) * 0.1);
            const angle = currentTime * 0.01 + y * 0.2 + offset;
            const x = centerX + Math.cos(angle) * radius;
            const yPos = centerY - y - 5;
            const size = tier.particleSize + Math.sin(currentTime * 0.005 + y * 0.2) * 1.2;
            ctx.fillStyle = rgba(color, (tier.additive ? 0.45 : 0.8) * (1 - Math.pow(progress, 2)));
            ctx.fillRect(x - size/2, yPos - size/2, size, size);
        }
    }

    // Chispas que suben (nivel 40+)
    for (let i = 0; i < tier.sparkles; i++) {
        const seed = i * 97.13;
        const phase = ((currentTime / (900 + (i % 5) * 180)) + (seed % 1)) % 1;
        const sx = centerX + Math.sin(seed) * tier.auraRadius * 0.9;
        const sy = feetY - phase * (tier.spiralHeight + 10);
        const s = 1 + (i % 3);
        ctx.fillStyle = rgba(tier.palette[2], 0.9 * (1 - phase));
        ctx.fillRect(sx - s/2, sy - s/2, s, s);
    }

    // Rayos de energía alrededor del aura (nivel 70+)
    if (tier.lightning) {
        const bolts = 2 + Math.floor((tier.level - 70) / 10);
        const tick = Math.floor(currentTime / 90);
        ctx.strokeStyle = rgba(tier.palette[2], 0.85);
        ctx.lineWidth = 1.5;
        for (let b = 0; b < bolts; b++) {
            const rnd = (k) => { const v = Math.sin((tick + 1) * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
            if (rnd(0) < 0.35) continue; // parpadeo
            const a = rnd(1) * Math.PI * 2;
            const r0 = tier.auraRadius * 0.45, r1 = tier.auraRadius * 1.05;
            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(a) * r0, centerY + Math.sin(a) * r0);
            for (let k = 1; k <= 3; k++) {
                const r = r0 + (r1 - r0) * (k / 3);
                const aa = a + (rnd(k + 1) - 0.5) * 0.5;
                ctx.lineTo(centerX + Math.cos(aa) * r, centerY + Math.sin(aa) * r);
            }
            ctx.stroke();
        }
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
