/**
 * WorldLightRenderer.js
 * Dibuja las fuentes de luz fijas del mundo (WorldLights.js) y, de noche, registra su luz
 * en NightLight para que iluminen su entorno. Se calculan una vez por mapa y en cada
 * fotograma solo se dibujan las que están en pantalla.
 */
import { computeWorldLights, LIGHT_KINDS } from '../../world/WorldLights.js';
import { addLight, addStaticLights, getDaylight } from './NightLight.js';

let cacheKey = null, cacheMap = null, cached = [];

/** Luces del mapa actual (recalcula solo si cambia el mapa) */
export function getWorldLights(state) {
    if (state.map !== cacheMap || state.currentMap !== cacheKey) {
        cacheMap = state.map;
        cacheKey = state.currentMap;
        cached = computeWorldLights({
            map: state.map, propLayer: state.propLayer, doorLayer: state.doorLayer,
            mapId: state.currentMap, objects: state.objects,
        });
    }
    return cached;
}

/** Llama pequeña que titila; (cx, by) = base de la llama */
function flame(ctx, cx, by, s, t, seed, colors = ['#ff6a1f', '#ffc23e', '#fff3b0']) {
    colors.forEach((col, i) => {
        const f = 1 + 0.15 * Math.sin(t / (80 + i * 21) + seed + i);
        const w = s * (0.13 - i * 0.035), h = s * (0.3 - i * 0.08) * f;
        const sway = Math.sin(t / (160 + i * 29) + seed) * s * 0.025;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx - w, by);
        ctx.quadraticCurveTo(cx - w, by - h * 0.6, cx + sway, by - h);
        ctx.quadraticCurveTo(cx + w, by - h * 0.6, cx + w, by);
        ctx.closePath();
        ctx.fill();
    });
}

function rect(ctx, col, x, y, w, h) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

/** Dibuja un tipo de luz en la casilla con esquina (x, y) de tamaño s */
export function drawLightFixture(ctx, l, x, y, s, t, night) {
    const cx = x + s / 2, seed = l.x * 7 + l.y * 13;
    switch (l.kind) {
        case 'wall_torch': {
            const tx = cx + (l.side || 0) * s * 0.18;
            rect(ctx, '#3a2a1a', tx - s * 0.09, y + s * 0.5, s * 0.18, s * 0.06); // soporte
            rect(ctx, '#6b4423', tx - s * 0.04, y + s * 0.3, s * 0.08, s * 0.24);
            flame(ctx, tx, y + s * 0.32, s, t, seed);
            break;
        }
        case 'torch': {
            rect(ctx, '#5a3a1e', cx - s * 0.04, y + s * 0.2, s * 0.08, s * 0.72);
            rect(ctx, '#2e2418', cx - s * 0.07, y + s * 0.16, s * 0.14, s * 0.08);
            flame(ctx, cx, y + s * 0.18, s, t, seed);
            break;
        }
        case 'lamp': {
            rect(ctx, '#2b2f36', cx - s * 0.035, y + s * 0.15, s * 0.07, s * 0.8);
            rect(ctx, '#2b2f36', cx - s * 0.12, y + s * 0.9, s * 0.24, s * 0.06);
            rect(ctx, '#2b2f36', cx - s * 0.13, y - s * 0.02, s * 0.26, s * 0.05);
            ctx.fillStyle = night > 0.05 ? '#ffe9a8' : '#e9e2c4';
            ctx.fillRect(cx - s * 0.1, y + s * 0.03, s * 0.2, s * 0.14);
            rect(ctx, '#2b2f36', cx - s * 0.015, y + s * 0.03, s * 0.03, s * 0.14);
            break;
        }
        case 'lantern': {
            rect(ctx, '#6b4423', cx - s * 0.04, y + s * 0.1, s * 0.08, s * 0.85);
            rect(ctx, '#6b4423', cx, y + s * 0.1, s * 0.22, s * 0.05);
            rect(ctx, '#333', cx + s * 0.16, y + s * 0.15, s * 0.02, s * 0.06);
            rect(ctx, '#3a3a3a', cx + s * 0.09, y + s * 0.2, s * 0.16, s * 0.2);
            ctx.fillStyle = night > 0.05 ? '#ffd27a' : '#c9a86a';
            ctx.fillRect(cx + s * 0.11, y + s * 0.23, s * 0.12, s * 0.14);
            break;
        }
        case 'brazier': {
            rect(ctx, '#7a5a2a', cx - s * 0.03, y + s * 0.55, s * 0.06, s * 0.35);
            rect(ctx, '#7a5a2a', cx - s * 0.15, y + s * 0.88, s * 0.3, s * 0.05);
            ctx.fillStyle = '#b5893a';
            ctx.beginPath();
            ctx.moveTo(cx - s * 0.22, y + s * 0.42); ctx.lineTo(cx + s * 0.22, y + s * 0.42);
            ctx.lineTo(cx + s * 0.12, y + s * 0.58); ctx.lineTo(cx - s * 0.12, y + s * 0.58);
            ctx.closePath(); ctx.fill();
            flame(ctx, cx - s * 0.06, y + s * 0.44, s * 0.9, t, seed);
            flame(ctx, cx + s * 0.07, y + s * 0.44, s, t, seed + 2);
            break;
        }
        case 'crystal': {
            const g = 0.75 + 0.25 * Math.sin(t / 600 + seed);
            rect(ctx, '#6d7a86', cx - s * 0.16, y + s * 0.8, s * 0.32, s * 0.12);
            ctx.fillStyle = `rgba(140, 230, 255, ${0.65 + 0.35 * g})`;
            ctx.beginPath();
            ctx.moveTo(cx, y + s * 0.12); ctx.lineTo(cx + s * 0.12, y + s * 0.45);
            ctx.lineTo(cx, y + s * 0.82); ctx.lineTo(cx - s * 0.12, y + s * 0.45);
            ctx.closePath(); ctx.fill();
            rect(ctx, 'rgba(255,255,255,0.7)', cx - s * 0.03, y + s * 0.3, s * 0.04, s * 0.18);
            break;
        }
        case 'mushroom': {
            const caps = [[-0.18, 0.72, 0.12], [0.1, 0.62, 0.15], [0.24, 0.8, 0.09]];
            for (const [dx, dy, r] of caps) {
                rect(ctx, '#e8e0cc', cx + dx * s - s * 0.02, y + dy * s, s * 0.04, s * 0.14);
                ctx.fillStyle = night > 0.05 ? '#9dffd6' : '#5fc7a3';
                ctx.beginPath();
                ctx.ellipse(cx + dx * s, y + dy * s, r * s, r * s * 0.6, 0, Math.PI, 0);
                ctx.fill();
            }
            break;
        }
        case 'lighthouse': {
            const top = y - s * 1.3;
            ctx.fillStyle = '#8a8478';
            ctx.fillRect(cx - s * 0.32, y + s * 0.78, s * 0.64, s * 0.18);
            // Torre a franjas blancas y rojas, más estrecha arriba
            for (let i = 0; i < 4; i++) {
                const y0 = top + s * 0.45 + i * s * 0.42, w = s * (0.22 + i * 0.03);
                ctx.fillStyle = i % 2 ? '#c8372d' : '#f1ece1';
                ctx.fillRect(cx - w, y0, w * 2, s * 0.43);
            }
            rect(ctx, '#2f3338', cx - s * 0.26, top + s * 0.4, s * 0.52, s * 0.06);
            ctx.fillStyle = night > 0.05 ? '#fff2b8' : '#d8e6ee';
            ctx.fillRect(cx - s * 0.16, top + s * 0.12, s * 0.32, s * 0.28);
            ctx.fillStyle = '#2f3338';
            ctx.beginPath();
            ctx.moveTo(cx - s * 0.22, top + s * 0.13); ctx.lineTo(cx, top - s * 0.12); ctx.lineTo(cx + s * 0.22, top + s * 0.13);
            ctx.closePath(); ctx.fill();
            break;
        }
        case 'rune': {
            const g = 0.5 + 0.5 * Math.sin(t / 700 + seed);
            ctx.fillStyle = `rgba(120, 210, 255, ${0.35 + 0.5 * g * Math.max(night, 0.3)})`;
            ctx.fillRect(cx - s * 0.04, y + s * 0.2, s * 0.08, s * 0.08);
            ctx.fillRect(cx - s * 0.08, y + s * 0.36, s * 0.16, s * 0.04);
            break;
        }
        default: break; // la lava ya se dibuja como casilla
    }
}

/** Luz de una fuente (centro de la llama) con su casilla en (x, y) de tamaño s */
function fixtureLight(l, x, y, s) {
    const k = LIGHT_KINDS[l.kind];
    if (!k) return null;
    const cx = x + s / 2 + (l.kind === 'wall_torch' ? (l.side || 0) * s * 0.18 : l.kind === 'lantern' ? s * 0.17 : 0);
    return { x: cx, y: y + s * k.fy, r: k.r * s, i: k.i, c: k.c };
}

/** Registra el haz que gira de los faros (la luz de la fuente va en el grupo fijo del mapa) */
function lightOf(l, x, y, s, t) {
    const k = LIGHT_KINDS[l.kind];
    if (!k) return;
    const { x: cx, y: ly } = fixtureLight(l, x, y, s);
    if (l.kind === 'lighthouse') {
        const a = t / 1400 + l.x;
        for (let j = 1; j <= 3; j++) {
            addLight(cx + Math.cos(a) * s * j * 2.6, ly + Math.sin(a) * s * j * 1.6 + s, s * (1.6 + j * 0.5), 0.55 - j * 0.12, k.c);
        }
    }
}

/**
 * Dibuja las luces fijas visibles. Recibe la cámara (casillas), el tamaño de casilla, la vista
 * (casillas) y toScreen(x, y) → posición en pantalla.
 * @returns {number} cuántas se han dibujado (para tests)
 */
export function renderWorldLights(state, camera, ctx, s, viewW, viewH, toScreen, t = Date.now()) {
    const list = getWorldLights(state);
    if (!list.length) return 0;
    const day = getDaylight(t), night = 1 - day;
    let n = 0;
    const dim = !!state.playerInBuilding;
    // De noche la luz de todas las fuentes del mapa va en un grupo fijo, sumado una vez (NightLight)
    if (night > 0) {
        const o = toScreen(0, 0);
        addStaticLights(groupKey(list, s), () => list.map(l => fixtureLight(l, l.x * s, l.y * s, s)), o.x, o.y);
    }
    if (dim) ctx.globalAlpha = 0.7;
    for (const l of list) {
        // Margen: el faro y las luces se ven aunque la casilla quede justo fuera
        if (l.x < camera.x - 3 || l.y < camera.y - 3 || l.x > camera.x + viewW + 3 || l.y > camera.y + viewH + 4) continue;
        const { x, y } = toScreen(l.x, l.y);
        drawLightFixture(ctx, l, x, y, s, t, night);
        if (night > 0) lightOf(l, x, y, s, t);
        n++;
    }
    if (dim) ctx.globalAlpha = 1;
    return n;
}

const groupKeys = new WeakMap();
/** Clave del grupo fijo: la lista de luces del mapa (se recalcula al cambiar de mapa) y el tamaño de casilla */
function groupKey(list, s) {
    let m = groupKeys.get(list);
    if (!m) { m = new Map(); groupKeys.set(list, m); }
    if (!m.has(s)) m.set(s, {});
    return m.get(s);
}

/** Luz cálida que sale de las ventanas de noche (la llama renderWindowLayer) */
export function addWindowLight(x, y, s) {
    addLight(x + s / 2, y + s / 2, s * 1.4, 0.4, [255, 200, 120]);
}
