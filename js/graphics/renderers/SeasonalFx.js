/**
 * Efectos de las temporadas (ver systems/Seasons.js):
 *  - Navidad, Fin de Año y Reyes: guirnaldas de luces en los árboles (brillan de noche).
 *  - Navidad: nieve cayendo.
 *  - Fin de Año: fuegos artificiales.
 *  - Reyes: la estrella con su cola y polvo dorado.
 * Todo se calcula a partir del tiempo y de semillas fijas (sin estado), así que
 * las posiciones son puras y se pueden testear.
 */
import { addLight } from './NightLight.js';

const BULB_COLORS = [[255, 60, 60], [255, 210, 70], [80, 220, 110], [90, 160, 255], [255, 120, 220]];

/** Hash entero → [0, 1) estable */
export function rand(n) {
    let x = (n | 0) ^ 0x9e3779b9;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
}

const seedOf = (wx, wy) => wx * 73856093 ^ wy * 19349663;

/** ¿Lleva la temporada luces en los árboles? */
export const hasTreeLights = (season) => season === 'christmas' || season === 'newyear' || season === 'reyes';

/**
 * Bombillas de un árbol cuyo sprite ocupa (x, y, w, h) en pantalla: una guirnalda
 * en espiral sobre la copa. Devuelve [{x, y, c, on}] (on: 0..1 de parpadeo).
 */
export function treeBulbs(x, y, w, h, wx, wy, now = Date.now()) {
    const seed = seedOf(wx, wy);
    const cx = x + w / 2, cy = y + h * 0.36, rx = w * 0.3, ry = h * 0.2;
    const n = w > 40 ? 9 : 6;
    const out = [];
    for (let i = 0; i < n; i++) {
        // Dos vueltas de guirnalda de arriba abajo, más anchas abajo (silueta de abeto)
        const f = (i + 0.5) / n;
        const a = f * Math.PI * 4 + rand(seed + 1) * 6.28;
        const spread = 0.45 + f * 0.55;
        const bx = cx + Math.cos(a) * rx * spread;
        const by = cy - ry + f * ry * 2 + Math.sin(a) * ry * 0.18;
        const c = BULB_COLORS[(i + Math.floor(rand(seed + 2) * 5)) % BULB_COLORS.length];
        const on = 0.55 + 0.45 * Math.sin(now / 380 + i * 1.7 + seed);
        out.push({ x: bx, y: by, c, on });
    }
    return out;
}

/** Dibuja las luces de un árbol (llamado desde la capa de árboles) */
export function decorateTree(ctx, season, x, y, w, h, wx, wy, now = Date.now()) {
    if (!hasTreeLights(season)) return;
    const bulbs = treeBulbs(x, y, w, h, wx, wy, now);
    ctx.save();
    // Cable de la guirnalda
    ctx.strokeStyle = 'rgba(40, 60, 30, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    bulbs.forEach((b, i) => (i ? ctx.lineTo(b.x, b.y) : ctx.moveTo(b.x, b.y)));
    ctx.stroke();
    for (const b of bulbs) {
        const [r, g, bl] = b.c;
        ctx.globalAlpha = 0.35 * b.on;
        ctx.fillStyle = `rgb(${r},${g},${bl})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.6 + 0.4 * b.on;
        ctx.beginPath(); ctx.arc(b.x, b.y, 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = b.on;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(b.x - 0.5, b.y - 1, 1, 1);
        addLight(b.x, b.y, 9, 0.35 * b.on, b.c);
    }
    // Estrella en lo alto de uno de cada cuatro árboles grandes
    if (w > 40 && rand(seedOf(wx, wy) + 3) < 0.25) {
        const sx = x + w / 2, sy = y + h * 0.13;
        ctx.globalAlpha = 1;
        drawStar(ctx, sx, sy, 5, 2.2, 5, '#ffd84a');
        addLight(sx, sy, 16, 0.6, [255, 220, 120]);
    }
    ctx.restore();
}

function drawStar(ctx, x, y, R, r, points, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const a = -Math.PI / 2 + i * Math.PI / points;
        const rad = i % 2 ? r : R;
        ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
}

const mod = (a, b) => ((a % b) + b) % b;

/** Copos de nieve en pantalla. camPx: cámara en píxeles (paralaje) */
export function snowLayout(w, h, now = Date.now(), camPx = { x: 0, y: 0 }, count = 110) {
    const t = now / 1000;
    const out = [];
    for (let i = 0; i < count; i++) {
        const depth = 0.4 + rand(i * 7 + 1) * 0.6; // copos cercanos: más grandes y rápidos
        const speed = 18 + depth * 34;
        const x = mod(rand(i * 7 + 2) * (w + 40) + Math.sin(t * (0.6 + depth) + i) * 14 - camPx.x * depth * 0.6, w + 40) - 20;
        const y = mod(rand(i * 7 + 3) * (h + 40) + t * speed - camPx.y * depth * 0.6, h + 40) - 20;
        out.push({ x, y, r: 0.8 + depth * 1.8, a: 0.5 + depth * 0.45 });
    }
    return out;
}

const FW_PERIOD = 700, FW_LIFE = 2200, FW_RISE = 550, FW_SPARKS = 40;
const FW_COLORS = [[255, 80, 80], [255, 210, 80], [120, 255, 140], [110, 170, 255], [230, 120, 255], [255, 255, 255]];

/** Fuegos artificiales activos en un instante: [{x, y, phase, t, c, R}] */
export function fireworksAt(w, h, now = Date.now()) {
    const out = [];
    const last = Math.floor(now / FW_PERIOD);
    for (let k = last - Math.ceil(FW_LIFE / FW_PERIOD); k <= last; k++) {
        if (rand(k * 13 + 5) < 0.25) continue; // algunos huecos para que no sea constante
        const age = now - k * FW_PERIOD;
        if (age < 0 || age >= FW_LIFE) continue;
        const x = w * (0.12 + rand(k * 13 + 1) * 0.76);
        const y = h * (0.12 + rand(k * 13 + 2) * 0.33);
        const c = FW_COLORS[Math.floor(rand(k * 13 + 3) * FW_COLORS.length)];
        const R = Math.min(w, h) * (0.12 + rand(k * 13 + 4) * 0.1);
        out.push(age < FW_RISE
            ? { x, y, phase: 'rise', t: age / FW_RISE, c, R, h, k }
            : { x, y, phase: 'burst', t: (age - FW_RISE) / (FW_LIFE - FW_RISE), c, R, h, k });
    }
    return out;
}

function drawFireworks(ctx, w, h, now) {
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fireworksAt(w, h, now)) {
        const [r, g, b] = f.c;
        if (f.phase === 'rise') {
            // Cohete subiendo con estela
            const yy = f.h + 10 - (f.h + 10 - f.y) * (1 - (1 - f.t) ** 2);
            const grad = ctx.createLinearGradient(f.x, yy, f.x, yy + 28);
            grad.addColorStop(0, 'rgba(255,230,180,0.95)');
            grad.addColorStop(1, 'rgba(255,160,60,0)');
            ctx.strokeStyle = grad; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(f.x, yy); ctx.lineTo(f.x, yy + 28); ctx.stroke();
            continue;
        }
        const e = 1 - (1 - f.t) ** 3;
        const fade = (1 - f.t) ** 1.4;
        if (f.t < 0.12) {
            // Destello inicial
            const fl = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.R * 0.8);
            fl.addColorStop(0, `rgba(255,255,255,${0.5 * (1 - f.t / 0.12)})`);
            fl.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = fl;
            ctx.beginPath(); ctx.arc(f.x, f.y, f.R * 0.8, 0, Math.PI * 2); ctx.fill();
        }
        for (let i = 0; i < FW_SPARKS; i++) {
            const a = (i / FW_SPARKS) * Math.PI * 2 + rand(f.k + i) * 0.2;
            const d = f.R * e * (0.85 + rand(f.k * 31 + i) * 0.3);
            const px = f.x + Math.cos(a) * d;
            const py = f.y + Math.sin(a) * d + f.t * f.t * 26; // gravedad
            const tw = (i + Math.floor(now / 90)) % 3 ? 1 : 0.5; // chisporroteo
            ctx.fillStyle = `rgba(${r},${g},${b},${fade * tw})`;
            ctx.fillRect(px - 2, py - 2, 4, 4);
            if (f.t < 0.5) { ctx.fillStyle = `rgba(255,255,255,${fade * tw * 0.7})`; ctx.fillRect(px - 1, py - 1, 2, 2); }
            ctx.fillStyle = `rgba(${r},${g},${b},${fade * 0.35})`;
            const tx = f.x + Math.cos(a) * d * 0.82, ty = f.y + Math.sin(a) * d * 0.82 + f.t * f.t * 20;
            ctx.fillRect(tx - 1, ty - 1, 2, 2);
        }
    }
    ctx.globalCompositeOperation = 'source-over';
}

function drawSnow(ctx, w, h, now, camPx) {
    ctx.fillStyle = '#ffffff';
    for (const f of snowLayout(w, h, now, camPx)) {
        ctx.globalAlpha = f.a;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
}

/** Posición de la estrella de Oriente (se desliza muy despacio por lo alto) */
export function starPosition(w, h, now = Date.now()) {
    const p = (now % 240000) / 240000; // una pasada cada 4 minutos
    return { x: w * (0.85 - 0.7 * p), y: h * (0.11 + 0.04 * Math.sin(p * Math.PI)) };
}

function drawReyes(ctx, w, h, now) {
    const { x, y } = starPosition(w, h, now);
    const pulse = 0.85 + 0.15 * Math.sin(now / 500);
    ctx.globalCompositeOperation = 'lighter';
    // Cola de la estrella, hacia abajo y a la derecha (de donde viene)
    const len = Math.min(w, h) * 0.35;
    for (let i = 0; i < 26; i++) {
        const f = i / 26;
        const tx = x + len * f * 0.9 + Math.sin(now / 700 + i) * 2 * f;
        const ty = y + len * f * 0.35;
        ctx.fillStyle = `rgba(255,220,140,${(1 - f) * 0.5})`;
        const s = (1 - f) * 3.5 + 0.5;
        ctx.beginPath(); ctx.arc(tx, ty, s, 0, Math.PI * 2); ctx.fill();
    }
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 34 * pulse);
    glow.addColorStop(0, 'rgba(255,250,220,0.9)');
    glow.addColorStop(0.3, 'rgba(255,220,130,0.45)');
    glow.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 34 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    drawStar(ctx, x, y, 12 * pulse, 3, 4, '#fff6d0');
    drawStar(ctx, x, y, 6, 2, 4, '#ffe27a');
    // Polvo dorado que cae
    ctx.globalCompositeOperation = 'lighter';
    for (const f of snowLayout(w, h, now * 0.6, { x: 0, y: 0 }, 45)) {
        const tw = 0.5 + 0.5 * Math.sin(now / 200 + f.x);
        ctx.fillStyle = `rgba(255,215,100,${f.a * tw * 0.8})`;
        ctx.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r);
    }
    ctx.globalCompositeOperation = 'source-over';
}

/**
 * Capa de pantalla de la temporada (por encima de la noche, para que brille).
 * Dentro de los edificios no nieva ni hay fuegos.
 */
export function renderSeasonSky(ctx, w, h, { season, indoors = false, now = Date.now(), camPx = { x: 0, y: 0 } } = {}) {
    if (!season || indoors) return false;
    ctx.save();
    if (season === 'christmas') drawSnow(ctx, w, h, now, camPx);
    else if (season === 'newyear') drawFireworks(ctx, w, h, now);
    else if (season === 'reyes') drawReyes(ctx, w, h, now);
    ctx.restore();
    return true;
}
