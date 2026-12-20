/**
 * Aliento de fuego de los dragones (eventos del servidor npc_breath_charge y
 * npc_combat_action con ability 'fire_breath').
 *  - charge: brasas que brillan en la boca del dragón mientras «toma aire».
 *  - fire: chorro de llamas desde el dragón hasta el objetivo.
 * Coordenadas en casillas del mundo; el render recibe worldToScreen para no depender del renderer.
 */

const active = [];

/** Ataque especial del servidor -> efecto del golpe */
export const ABILITY_FX = { fire_breath: 'fire', shadow_leap: 'shadow', lava_eruption: 'eruption' };

/**
 * Añade un efecto. kind: 'charge' | 'fire' | 'shadow' | 'eruption'.
 * opts.ability ('fire_breath' | 'shadow_leap' | 'lava_eruption') colorea la carga; opts.aoe (casillas) marca el área de la erupción.
 */
export function addBreathFx(kind, from, to, durationMs = kind === 'charge' ? 900 : 700, now = Date.now(), opts = {}) {
    if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(to.x)) return null;
    const fx = { kind, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, start: now, end: now + Math.max(100, durationMs), seed: Math.random() * 1000,
        ability: opts.ability || 'fire_breath', aoe: Number(opts.aoe) || 0 };
    active.push(fx);
    if (active.length > 24) active.shift();
    return fx;
}

/** Efectos vivos (quita los terminados) */
export function getBreathFx(now = Date.now()) {
    for (let i = active.length - 1; i >= 0; i--) if (active[i].end <= now) active.splice(i, 1);
    return active;
}

export function clearBreathFx() { active.length = 0; }

/** Dibuja los efectos vivos. toScreen(x, y) -> {x, y} en píxeles de la esquina de la casilla */
export function renderBreathFx(ctx, toScreen, tile, now = Date.now()) {
    const list = getBreathFx(now);
    if (!list.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fx of list) {
        const p = (now - fx.start) / (fx.end - fx.start);
        const a = toScreen(fx.from.x, fx.from.y), b = toScreen(fx.to.x, fx.to.y);
        const ax = a.x + tile / 2, ay = a.y + tile / 2, bx = b.x + tile / 2, by = b.y + tile / 2;
        if (fx.kind === 'charge' && fx.ability === 'lava_eruption') {
            // Guayota: el suelo se agrieta y brilla donde va a brotar la lava
            const r = tile * (fx.aoe + 0.5);
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(255,${90 + 80 * p},20,${0.5 + 0.4 * Math.sin(now / 80) ** 2})`;
            ctx.lineWidth = Math.max(2, tile * 0.08);
            ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = `rgba(255,70,0,${0.12 + 0.2 * p})`;
            ctx.beginPath(); ctx.arc(bx, by, r * p, 0, Math.PI * 2); ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            continue;
        }
        if (fx.kind === 'charge' && fx.ability === 'shadow_leap') {
            // Tibicena: se envuelve en sombra y le arden los ojos
            const r = tile * (0.4 + 0.4 * p);
            ctx.globalCompositeOperation = 'source-over';
            const g = ctx.createRadialGradient(ax, ay, 0, ax, ay, r);
            g.addColorStop(0, 'rgba(20,0,30,0.7)'); g.addColorStop(1, 'rgba(20,0,30,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = `rgba(255,30,30,${0.5 + 0.5 * p})`;
            ctx.beginPath(); ctx.arc(ax + tile * 0.12, ay - tile * 0.12, tile * 0.07, 0, Math.PI * 2); ctx.fill();
            continue;
        }
        if (fx.kind === 'eruption') {
            // Columnas de lava que brotan en el área y caen
            const fade = p < 0.6 ? 1 : (1 - p) / 0.4;
            const area = tile * (fx.aoe + 0.5);
            for (let i = 0; i < 14; i++) {
                const ang = fx.seed + i * 2.399, d = area * Math.sqrt(((i * 0.618 + fx.seed) % 1));
                const x = bx + Math.cos(ang) * d, y = by + Math.sin(ang) * d;
                const hgt = tile * (0.6 + 0.8 * Math.sin(Math.PI * Math.min(1, p * 1.4 + i * 0.03)));
                const g = ctx.createLinearGradient(x, y, x, y - hgt);
                g.addColorStop(0, `rgba(255,90,10,${0.8 * fade})`); g.addColorStop(1, 'rgba(255,220,120,0)');
                ctx.fillStyle = g; ctx.fillRect(x - tile * 0.12, y - hgt, tile * 0.24, hgt);
            }
            continue;
        }
        if (fx.kind === 'shadow') {
            // Estela de sombra con chispas rojas del salto del Tibicena
            const fade = 1 - p;
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(25,5,35,${0.65 * fade})`;
            ctx.lineWidth = tile * 0.45; ctx.lineCap = 'round';
            const t = Math.min(1, p * 2.5);
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * t, ay + (by - ay) * t); ctx.stroke();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 8; i++) {
                const k = ((i / 8) + fx.seed) % 1 * t;
                ctx.fillStyle = `rgba(255,40,40,${0.7 * fade})`;
                ctx.fillRect(ax + (bx - ax) * k + Math.sin(i * 7 + fx.seed) * tile * 0.2, ay + (by - ay) * k + Math.cos(i * 5) * tile * 0.2, 2, 2);
            }
            continue;
        }
        if (fx.kind === 'charge') {
            const r = tile * (0.25 + 0.35 * p);
            const g = ctx.createRadialGradient(ax, ay, 0, ax, ay, r);
            g.addColorStop(0, 'rgba(255,240,160,0.9)');
            g.addColorStop(0.5, 'rgba(255,120,20,0.6)');
            g.addColorStop(1, 'rgba(255,40,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.fill();
            continue;
        }
        // Chorro: bolas de fuego que avanzan y se abren en cono hacia el objetivo
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const fade = p < 0.75 ? 1 : (1 - p) / 0.25;
        const reach = Math.min(1, p * 2.2);
        for (let i = 0; i < 26; i++) {
            const t = ((i / 26) + p * 1.7 + fx.seed) % 1 * reach;
            const wob = Math.sin(fx.seed + i * 12.9898 + now / 60) * t * tile * 0.45;
            const x = ax + dx * t + nx * wob, y = ay + dy * t + ny * wob;
            const r = tile * (0.22 + 0.42 * t);
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, `rgba(255,235,150,${0.85 * fade})`);
            g.addColorStop(0.45, `rgba(255,110,20,${0.6 * fade})`);
            g.addColorStop(1, 'rgba(180,20,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.restore();
}
