/**
 * WorkAnimation.js
 * Herramienta visible en la mano y animación periódica mientras un jugador
 * trabaja en una profesión (talar, minar, pescar, esquilar, carpintería).
 * Lo usan el jugador local y los demás jugadores online.
 */
import { getItemIcon } from '../sprites/CozyItems.js';

/** Herramienta equipada -> tipo de animación */
const TOOL_KINDS = {
    AXE: 'axe', AXE_IRON: 'axe', AXE_STEEL: 'axe',
    PICKAXE: 'pickaxe', PICKAXE_IRON: 'pickaxe', PICKAXE_STEEL: 'pickaxe',
    FISHING_ROD: 'rod', FISHING_ROD_GOOD: 'rod',
    SHEARS: 'shears',
    CARPENTER_SAW: 'saw'
};

/** Cada cuánto se repite el golpe/tirón (ms) */
export const WORK_PERIODS = { axe: 900, pickaxe: 1000, rod: 2200, shears: 700, saw: 500 };

/** Color de las partículas que salen al golpear, según el recurso */
const PARTICLE_COLORS = {
    tree: ['#8b5a2b', '#c08a4a', '#4f8a3a'],
    iron_vein: ['#9ca3af', '#fde68a', '#6b7280'],
    gold_vein: ['#facc15', '#fde68a', '#a16207'],
    silver_vein: ['#e5e7eb', '#cbd5e1', '#fde68a'],
    sheep: ['#ffffff', '#f3f4f6', '#e5e7eb'],
    fishing_spot: ['#bfdbfe', '#60a5fa', '#ffffff'],
    wood: ['#d6a86a', '#b07a3e', '#e9c99a']
};

const METAL = { AXE: '#9aa3ad', AXE_IRON: '#c3cad2', AXE_STEEL: '#e6edf5', PICKAXE: '#8f969e', PICKAXE_IRON: '#bcc3cb', PICKAXE_STEEL: '#e6edf5' };

export function getWorkToolKind(item) {
    return TOOL_KINDS[item] || null;
}

const ease = p => p * p * (3 - 2 * p);
const lerp = (a, b, p) => a + (b - a) * p;

/**
 * Postura de la animación en un instante.
 * angle: giro de la herramienta (rad, 0 = hacia arriba, + = hacia delante)
 * impact: 0..1 intensidad del golpe (partículas), 0 si no hay golpe
 */
export function getWorkPose(kind, elapsed) {
    const period = WORK_PERIODS[kind] || 1000;
    const p = ((elapsed % period) + period) % period / period;
    if (kind === 'axe' || kind === 'pickaxe') {
        let angle;
        if (p < 0.55) angle = lerp(0.5, -1.3, ease(p / 0.55));          // levantar
        else if (p < 0.7) angle = lerp(-1.3, 1.45, ease((p - 0.55) / 0.15)); // golpe rápido
        else angle = lerp(1.45, 0.5, ease((p - 0.7) / 0.3));            // recuperar
        const impact = p >= 0.68 && p < 0.95 ? (p - 0.68) / 0.27 : 0;
        return { p, angle, impact, offset: 0 };
    }
    if (kind === 'rod') {
        const bite = p > 0.8; // tirón al final de cada ciclo
        const angle = 0.95 + Math.sin(p * Math.PI * 2) * 0.05 - (bite ? Math.sin((p - 0.8) / 0.2 * Math.PI) * 0.35 : 0);
        return { p, angle, impact: bite ? (p - 0.8) / 0.2 : 0, offset: 0 };
    }
    if (kind === 'shears') {
        const open = Math.abs(Math.sin(p * Math.PI)); // abre y cierra
        return { p, angle: 1.1, impact: p > 0.85 ? (p - 0.85) / 0.15 : 0, offset: open };
    }
    if (kind === 'saw') {
        return { p, angle: 1.35, impact: p < 0.5 ? p * 2 : 0, offset: Math.sin(p * Math.PI * 2) };
    }
    return { p, angle: 0.5, impact: 0, offset: 0 };
}

function drawHandle(ctx, len, w) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-w / 2, -len, w, len);
    ctx.fillStyle = '#4a2e17';
    ctx.fillRect(-w / 2, -w, w, w); // empuñadura
}

/** Dibuja la herramienta apuntando hacia -y desde el pivote (la mano) */
function drawTool(ctx, kind, item, t, pose) {
    const len = t * 0.62, w = Math.max(2, t * 0.07);
    const metal = METAL[item] || '#b8c0c8';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1f1309';
    ctx.lineWidth = 1;
    if (kind === 'axe') {
        drawHandle(ctx, len, w);
        ctx.fillStyle = metal;
        ctx.beginPath();
        ctx.moveTo(w / 2, -len + t * 0.02);
        ctx.lineTo(w / 2 + t * 0.24, -len - t * 0.08);
        ctx.quadraticCurveTo(w / 2 + t * 0.3, -len + t * 0.1, w / 2 + t * 0.24, -len + t * 0.24);
        ctx.lineTo(w / 2, -len + t * 0.16);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'pickaxe') {
        drawHandle(ctx, len, w);
        ctx.fillStyle = metal;
        ctx.beginPath();
        ctx.moveTo(-t * 0.3, -len + t * 0.1);
        ctx.quadraticCurveTo(0, -len - t * 0.14, t * 0.3, -len + t * 0.1);
        ctx.lineTo(t * 0.24, -len + t * 0.12);
        ctx.quadraticCurveTo(0, -len - t * 0.02, -t * 0.24, -len + t * 0.12);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'rod') {
        ctx.strokeStyle = item === 'FISHING_ROD_GOOD' ? '#3b2a6b' : '#7a5230';
        ctx.lineWidth = Math.max(1.5, t * 0.045);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -t * 1.05); ctx.stroke();
        ctx.fillStyle = '#9ca3af';
        ctx.beginPath(); ctx.arc(0, -t * 0.18, t * 0.06, 0, Math.PI * 2); ctx.fill(); // carrete
    } else if (kind === 'shears') {
        const open = 0.12 + pose.offset * 0.35;
        for (const s of [-1, 1]) {
            ctx.save();
            ctx.rotate(s * open);
            ctx.fillStyle = '#d1d5db';
            ctx.beginPath();
            ctx.moveTo(-w / 2, -t * 0.12); ctx.lineTo(0, -t * 0.5); ctx.lineTo(w / 2, -t * 0.12);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
        ctx.fillStyle = '#b45309';
        ctx.beginPath(); ctx.arc(0, -t * 0.06, t * 0.07, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'saw') {
        ctx.translate(0, -pose.offset * t * 0.12);
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(-w, -t * 0.12, w * 2, t * 0.16); // mango
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(-w, -t * 0.12); ctx.lineTo(-w, -t * 0.7); ctx.lineTo(w * 1.4, -t * 0.12);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    }
}

function drawParticles(ctx, x, y, t, colors, impact, seed, mineral = false) {
    const n = mineral ? 8 : 6;
    ctx.save();
    const opacity = ctx.globalAlpha;
    if (mineral && impact < 0.32) {
        const ray = t * (0.08 + impact * 0.32);
        ctx.globalAlpha = opacity * (1 - impact / 0.32);
        ctx.fillStyle = '#fff1c6';
        ctx.fillRect(x - ray, y - 0.75, ray * 2, 1.5);
        ctx.fillRect(x - 0.75, y - ray, 1.5, ray * 2);
    }
    for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (((i * 1.7 + seed) % n + n) % n - n / 2) * 0.39;
        const d = t * (0.08 + (1 - (1 - impact) ** 2) * 0.52) * (0.7 + (i % 3) * 0.2);
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d + impact * impact * t * 0.35; // cae por gravedad
        ctx.globalAlpha = opacity * (1 - impact) ** 1.5;
        ctx.fillStyle = colors[i % colors.length];
        const s = t * (0.04 + (i % 3) * 0.015);
        ctx.fillRect(px - s / 2, py - s / 2, s, s * 0.75);
    }
    ctx.restore();
}

/** Duración (ms) del pez que sube tras una captura */
export const CATCH_ICON_MS = 1200;

/**
 * Progreso 0..1 del icono flotante, o null si no hay que dibujarlo.
 * Caña: solo tras una captura real; resto de herramientas: en cada golpe.
 */
export function getWorkIconProgress(kind, pose, work, now) {
    if (kind === 'saw') return null;
    if (kind === 'rod') {
        if (!work?.successAt) return null;
        const age = now - work.successAt;
        return age >= 0 && age < CATCH_ICON_MS ? age / CATCH_ICON_MS : null;
    }
    return pose.impact ? pose.impact : null;
}

/**
 * Dibuja la herramienta y la animación de trabajo sobre un personaje.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number}} screenPos - esquina superior izquierda del personaje
 * @param {number} t - tamaño de casilla
 * @param {Object} work - { tool, resource, startTime, dirX, dirY, now? }
 * @returns {boolean} si se ha dibujado algo
 */
export function drawWorkAnimation(ctx, screenPos, t, work) {
    const kind = getWorkToolKind(work?.tool);
    if (!kind) return false;
    const now = work.now ?? Date.now();
    const elapsed = now - (work.startTime ?? now);
    const pose = getWorkPose(kind, elapsed);
    const dir = work.dirX < 0 ? -1 : 1;
    const cycle = Math.floor(elapsed / (WORK_PERIODS[kind] || 1000));
    const colors = PARTICLE_COLORS[work.resource] || PARTICLE_COLORS.wood;

    ctx.save();
    // Espejo horizontal si trabaja hacia la izquierda
    ctx.translate(screenPos.x + t / 2, 0);
    ctx.scale(dir, 1);
    const handX = t * 0.22, handY = screenPos.y + t * 0.62;

    if (kind === 'rod') {
        // Sedal hasta el corcho en el agua (casilla objetivo o una por delante)
        const len = t * 1.05;
        const tipX = handX + Math.sin(pose.angle) * len;
        const tipY = handY - Math.cos(pose.angle) * len;
        const bobX = t * (0.5 + Math.max(1, Math.abs(work.dirX || 1)) * 0.95);
        const dip = pose.impact ? Math.sin(pose.impact * Math.PI) * t * 0.12 : Math.sin(elapsed / 300) * t * 0.03;
        const bobY = screenPos.y + t * 0.75 + (work.dirY || 0) * t * 0.5 + dip;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tipX, tipY);
        ctx.quadraticCurveTo((tipX + bobX) / 2, Math.max(tipY, bobY) + t * 0.1, bobX, bobY); ctx.stroke();
        // Ondas cada ciclo
        const ripple = (elapsed % 1100) / 1100;
        ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - ripple)})`;
        ctx.beginPath(); ctx.ellipse(bobX, bobY + t * 0.05, t * (0.08 + ripple * 0.25), t * (0.03 + ripple * 0.09), 0, 0, Math.PI * 2); ctx.stroke();
        // Corcho
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(bobX, bobY - t * 0.03, t * 0.06, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bobX, bobY - t * 0.03, t * 0.06, 0, Math.PI); ctx.fill();
        if (pose.impact) drawParticles(ctx, bobX, bobY, t, colors, pose.impact, cycle);
    } else if (pose.impact) {
        // Punto de golpe: delante del personaje
        drawParticles(ctx, t * 0.85, screenPos.y + t * 0.55, t, colors, pose.impact, cycle, kind === 'pickaxe');
    }

    ctx.translate(handX, handY);
    ctx.rotate(pose.angle);
    drawTool(ctx, kind, work.tool, t, pose);
    ctx.restore();

    // Icono de la profesión que aparece y sube en cada golpe.
    // El pez solo sale cuando de verdad se ha pescado algo (work.successAt).
    const iconProgress = getWorkIconProgress(kind, pose, work, now);
    if (iconProgress !== null) {
        const x = screenPos.x + t / 2 + dir * t * 0.35;
        const y = screenPos.y - t * 0.05 - iconProgress * t * 0.3;
        const icon = getItemIcon({ axe: 'AXE', pickaxe: 'PICKAXE', rod: 'FISH', shears: 'SHEARS' }[kind], 16);
        ctx.save();
        ctx.globalAlpha *= 1 - iconProgress;
        if (icon) {
            const size = Math.round(t * 0.5);
            ctx.drawImage(icon, Math.round(x - size / 2), Math.round(y - size), size, size);
        } else {
            ctx.font = `${Math.round(t * 0.32)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('✂️', x, y);
        }
        ctx.restore();
    }
    return true;
}
