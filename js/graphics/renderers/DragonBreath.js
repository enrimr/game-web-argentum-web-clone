/**
 * Aliento de fuego de los dragones (eventos del servidor npc_breath_charge y
 * npc_combat_action con ability 'fire_breath').
 *  - charge: brasas que brillan en la boca del dragón mientras «toma aire».
 *  - fire: chorro de llamas desde el dragón hasta el objetivo.
 * Coordenadas en casillas del mundo; el render recibe worldToScreen para no depender del renderer.
 */

const active = [];

/** Añade un efecto. kind: 'charge' | 'fire' */
export function addBreathFx(kind, from, to, durationMs = kind === 'charge' ? 900 : 700, now = Date.now()) {
    if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(to.x)) return null;
    const fx = { kind, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, start: now, end: now + Math.max(100, durationMs), seed: Math.random() * 1000 };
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
