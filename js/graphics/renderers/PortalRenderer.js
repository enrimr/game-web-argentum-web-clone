/**
 * PortalRenderer.js
 * Dibuja los portales como el resto de objetos del mapa: en vista 3/4, apoyados en el borde
 * inferior de su casilla y centrados en ella (arco de piedra con un remolino de luz). Las
 * entradas a mazmorras son una boca de piedra con escalones que bajan. De noche brillan.
 * Solo es aspecto: destinos y teletransporte no se tocan.
 */
import { addLight } from './NightLight.js';

const DUNGEON_TARGETS = new Set(['dungeon', 'deep_dungeon']);

/** 'dungeon' para las entradas de mazmorra; 'portal' para el resto */
export function portalStyle(obj) {
    return obj && DUNGEON_TARGETS.has(obj.targetMap) ? 'dungeon' : 'portal';
}

/**
 * Geometría del portal en la casilla con esquina (x, y) de tamaño s: centro horizontal,
 * base (suelo de la casilla) y centro del brillo. Así queda centrado y anclado a la cuadrícula.
 */
export function portalGeometry(x, y, s) {
    const cx = x + s / 2;
    const base = y + s * 0.92;
    return { cx, base, glowY: base - s * 0.5, top: base - s * 1.2 };
}

function rect(ctx, col, x, y, w, h) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

/** Sombra elíptica en el suelo, como la del resto de sprites */
function shadow(ctx, cx, base, s) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, base - s * 0.01, s * 0.46, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
}

/** Contorno de un arco de medio punto: pilares de (cx±hw) hasta base, clave a la altura top */
function archPath(ctx, cx, base, hw, top) {
    ctx.beginPath();
    ctx.moveTo(cx - hw, base);
    ctx.lineTo(cx - hw, top + hw);
    ctx.arc(cx, top + hw, hw, Math.PI, 0);
    ctx.lineTo(cx + hw, base);
    ctx.closePath();
}

function drawMagicPortal(ctx, x, y, s, t, night, seed) {
    const { cx, base, top } = portalGeometry(x, y, s);
    shadow(ctx, cx, base, s);

    // Arco de piedra (sillares) con algo de volumen: cara iluminada + canto en sombra
    const ow = s * 0.4, iw = s * 0.27;
    ctx.fillStyle = '#4b4f5a';
    archPath(ctx, cx + s * 0.03, base, ow, top + s * 0.02); ctx.fill();
    ctx.fillStyle = '#8a8f99';
    archPath(ctx, cx, base, ow, top); ctx.fill();

    // Hueco con el remolino mágico
    const innerTop = top + (ow - iw) * 0.9;
    ctx.save();
    archPath(ctx, cx, base, iw, innerTop);
    ctx.clip();
    const midY = innerTop + (base - innerTop) * 0.55;
    const pulse = 0.85 + 0.15 * Math.sin(t / 450 + seed);
    const g = ctx.createRadialGradient(cx, midY, s * 0.02, cx, midY, s * 0.5);
    g.addColorStop(0, '#f5e8ff');
    g.addColorStop(0.3 * pulse, '#c084fc');
    g.addColorStop(0.7, '#7c3aed');
    g.addColorStop(1, '#2e1065');
    ctx.fillStyle = g;
    ctx.fillRect(cx - iw, innerTop, iw * 2, base - innerTop);
    // Espiral que gira
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1, s * 0.035);
    const rot = t / 700 + seed;
    for (let arm = 0; arm < 2; arm++) {
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) {
            const a = rot + arm * Math.PI + k * 0.38, r = s * 0.02 + k * s * 0.016;
            const px = cx + Math.cos(a) * r, py = midY + Math.sin(a) * r * 1.25;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
    }
    ctx.restore();

    // Juntas de los sillares y clave
    ctx.strokeStyle = '#5d626d';
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath();
    for (const fy of [0.25, 0.55]) {
        const yy = base - (base - top - ow) * fy;
        ctx.moveTo(cx - ow, yy); ctx.lineTo(cx - iw, yy);
        ctx.moveTo(cx + iw, yy); ctx.lineTo(cx + ow, yy);
    }
    ctx.stroke();
    rect(ctx, '#a3a8b2', cx - s * 0.06, top - s * 0.02, s * 0.12, s * 0.12);
    // Runas que brillan en los pilares
    const rg = 0.5 + 0.5 * Math.sin(t / 600 + seed);
    ctx.fillStyle = `rgba(216, 180, 254, ${0.45 + 0.5 * rg * Math.max(night, 0.4)})`;
    for (const side of [-1, 1]) {
        const rx = cx + side * (ow + iw) / 2 - s * 0.025;
        ctx.fillRect(rx, base - s * 0.62, s * 0.05, s * 0.05);
        ctx.fillRect(rx, base - s * 0.4, s * 0.05, s * 0.05);
    }
    // Basa de los pilares
    rect(ctx, '#5d626d', cx - ow - s * 0.03, base - s * 0.08, ow - iw + s * 0.04, s * 0.08);
    rect(ctx, '#5d626d', cx + iw - s * 0.01, base - s * 0.08, ow - iw + s * 0.04, s * 0.08);

    // Chispas que suben
    for (let i = 0; i < 3; i++) {
        const p = ((t / 1400 + i / 3 + seed * 0.1) % 1);
        ctx.fillStyle = `rgba(233, 213, 255, ${0.9 * (1 - p)})`;
        const px = cx + Math.sin(p * 6 + i * 2) * iw * 0.6;
        ctx.fillRect(px - s * 0.02, base - s * 0.1 - p * s * 0.75, s * 0.04, s * 0.04);
    }
}

function drawDungeonEntrance(ctx, x, y, s, t, night, seed) {
    const { cx, base, top } = portalGeometry(x, y, s);
    const ow = s * 0.42, iw = s * 0.28, top2 = top + s * 0.15;
    shadow(ctx, cx, base, s);
    // Boca de roca oscura
    ctx.fillStyle = '#2b2522';
    archPath(ctx, cx + s * 0.03, base, ow, top2 + s * 0.02); ctx.fill();
    ctx.fillStyle = '#5b514a';
    archPath(ctx, cx, base, ow, top2); ctx.fill();
    // Interior: oscuridad con un resplandor rojizo al fondo y escalones que bajan
    const innerTop = top2 + (ow - iw) * 0.9;
    ctx.save();
    archPath(ctx, cx, base, iw, innerTop);
    ctx.clip();
    const glow = 0.7 + 0.3 * Math.sin(t / 380 + seed);
    const g = ctx.createLinearGradient(0, innerTop, 0, base);
    g.addColorStop(0, '#0b0807');
    g.addColorStop(0.55, '#1a0f0a');
    g.addColorStop(1, `rgba(180, 60, 20, ${0.55 * glow + 0.25})`);
    ctx.fillStyle = g;
    ctx.fillRect(cx - iw, innerTop, iw * 2, base - innerTop);
    for (let i = 0; i < 3; i++) {
        const sy = base - s * 0.08 - i * s * 0.09, sw = iw * (1 - i * 0.18);
        rect(ctx, i === 0 ? '#6f645b' : i === 1 ? '#50463f' : '#3a322d', cx - sw, sy, sw * 2, s * 0.06);
    }
    ctx.restore();
    // Grietas y piedra clave con calavera estilizada
    ctx.strokeStyle = '#3d3530';
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx - ow + s * 0.04, base - s * 0.5); ctx.lineTo(cx - iw - s * 0.02, base - s * 0.42);
    ctx.moveTo(cx + iw + s * 0.02, base - s * 0.28); ctx.lineTo(cx + ow - s * 0.03, base - s * 0.34);
    ctx.stroke();
    rect(ctx, '#7a6f66', cx - s * 0.07, top2 - s * 0.03, s * 0.14, s * 0.13);
    rect(ctx, '#2b2522', cx - s * 0.04, top2 + s * 0.01, s * 0.03, s * 0.03);
    rect(ctx, '#2b2522', cx + s * 0.01, top2 + s * 0.01, s * 0.03, s * 0.03);
    // Antorchas a los lados de la entrada
    for (const side of [-1, 1]) {
        const tx = cx + side * (ow + s * 0.02);
        rect(ctx, '#3a2a1a', tx - s * 0.03, base - s * 0.62, s * 0.06, s * 0.2);
        const f = 1 + 0.15 * Math.sin(t / 90 + seed + side);
        ctx.fillStyle = '#ff7a2a';
        ctx.beginPath();
        ctx.ellipse(tx, base - s * 0.67, s * 0.045, s * 0.08 * f, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe08a';
        ctx.beginPath();
        ctx.ellipse(tx, base - s * 0.65, s * 0.02, s * 0.04 * f, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * Dibuja un portal en la casilla con esquina (x, y) y, de noche (night > 0), registra su luz.
 * @returns {'portal'|'dungeon'} el estilo usado (para tests)
 */
export function drawPortal(ctx, obj, x, y, s, t = Date.now(), night = 0) {
    const style = portalStyle(obj);
    const seed = (obj?.x || 0) * 7 + (obj?.y || 0) * 13;
    if (style === 'dungeon') drawDungeonEntrance(ctx, x, y, s, t, night, seed);
    else drawMagicPortal(ctx, x, y, s, t, night, seed);
    if (night > 0) {
        const { cx, base, glowY } = portalGeometry(x, y, s);
        if (style === 'dungeon') {
            addLight(cx, base - s * 0.67, s * 2.4, 0.85, [255, 150, 70]);
        } else {
            addLight(cx, glowY, s * 2.6, 0.9, [190, 140, 255]);
        }
    }
    return style;
}
