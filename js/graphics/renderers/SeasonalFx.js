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

/** Proporción de árboles con luces: unos cuantos en las ciudades, muy pocos en el campo */
export const TREE_DECOR_CHANCE = { town: 0.3, wild: 0.03 };

/** ¿Lleva luces este árbol? Fijo por casilla (no parpadea al moverse la cámara) */
export function isTreeDecorated(wx, wy, town = false) {
    return rand(seedOf(wx, wy) + 11) < (town ? TREE_DECOR_CHANCE.town : TREE_DECOR_CHANCE.wild);
}

/** ¿Es el mapa una ciudad (zona segura)? mapInfo: definición del mapa, si se conoce */
export function isTownMap(mapId, mapInfo) {
    if (mapInfo && typeof mapInfo.safeZone === 'boolean') return mapInfo.safeZone;
    return /city|village|town|newbie/.test(String(mapId || ''));
}

/** Dibuja las luces de un árbol (llamado desde la capa de árboles) si le tocan */
export function decorateTree(ctx, season, x, y, w, h, wx, wy, { town = false, now = Date.now() } = {}) {
    if (!hasTreeLights(season) || !isTreeDecorated(wx, wy, town)) return;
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

// ───────────── Adornos de casas y plazas ─────────────

/** Corona de acebo en la puerta (centrada en cx, cy) */
export function drawWreath(ctx, cx, cy, r = 6) {
    ctx.save();
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        ctx.fillStyle = i % 2 ? '#1f6b34' : '#2f8a45';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#d8262c';
    for (const a of [0.6, 2.2, 3.9, 5.2]) { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.2, 0, Math.PI * 2); ctx.fill(); }
    // Lazo rojo abajo
    ctx.beginPath(); ctx.moveTo(cx, cy + r); ctx.lineTo(cx - 4, cy + r - 2.5); ctx.lineTo(cx - 4, cy + r + 2.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy + r); ctx.lineTo(cx + 4, cy + r - 2.5); ctx.lineTo(cx + 4, cy + r + 2.5); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 1, cy + r - 1, 2, 5);
    ctx.restore();
}

/** Bombillas de la guirnalda de un tramo de alero (una casilla de ancho): [{x, y, c, on}] */
export function eaveBulbs(x, y, w, wx, wy, now = Date.now()) {
    const out = [];
    for (let i = 0; i < 3; i++) {
        const f = (i + 0.5) / 3;
        const c = BULB_COLORS[mod(wx * 3 + i + wy, BULB_COLORS.length)];
        const on = 0.55 + 0.45 * Math.sin(now / 420 + (wx * 3 + i) * 1.3);
        out.push({ x: x + f * w, y: y + Math.sin(f * Math.PI) * 4, c, on });
    }
    return out;
}

/** Guirnalda de luces colgando del borde inferior del tejado */
export function drawEaveLights(ctx, x, y, w, wx, wy, now = Date.now()) {
    const bulbs = eaveBulbs(x, y, w, wx, wy, now);
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 50, 25, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y + 8, x + w, y);
    ctx.stroke();
    for (const b of bulbs) {
        const [r, g, bl] = b.c;
        ctx.globalAlpha = 0.35 * b.on;
        ctx.fillStyle = `rgb(${r},${g},${bl})`;
        ctx.beginPath(); ctx.arc(b.x, b.y + 1.5, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.65 + 0.35 * b.on;
        ctx.beginPath(); ctx.arc(b.x, b.y + 1.5, 1.8, 0, Math.PI * 2); ctx.fill();
        addLight(b.x, b.y + 1.5, 8, 0.3 * b.on, b.c);
    }
    ctx.restore();
}

/** Abeto de Navidad de plaza: base del tronco en (cx, baseY), alto h */
export function drawXmasTree(ctx, cx, baseY, h, seed = 0, now = Date.now()) {
    ctx.save();
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(cx - 3, baseY - h * 0.12, 6, h * 0.12);
    const tiers = 4, top = baseY - h;
    for (let t = 0; t < tiers; t++) {
        const y0 = top + (t / tiers) * h * 0.7, y1 = y0 + h * 0.32;
        const half = h * (0.14 + t * 0.075);
        ctx.fillStyle = '#173f24';
        ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx - half - 1, y1 + 1); ctx.lineTo(cx + half + 1, y1 + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = t % 2 ? '#2a7040' : '#24633a';
        ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx - half, y1); ctx.lineTo(cx + half, y1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; // nieve en las puntas
        ctx.fillRect(cx - half, y1 - 1, 3, 1.5); ctx.fillRect(cx + half - 3, y1 - 1, 3, 1.5);
    }
    // Bolas y luces
    const n = 14;
    for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        const yy = top + h * (0.12 + f * 0.72);
        const span = h * (0.1 + f * 0.3);
        const xx = cx + (rand(seed + i * 5) - 0.5) * span * 1.6;
        const c = BULB_COLORS[(i + seed) % BULB_COLORS.length];
        const on = 0.55 + 0.45 * Math.sin(now / 360 + i * 1.9 + seed);
        ctx.globalAlpha = 0.35 * on;
        ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        ctx.beginPath(); ctx.arc(xx, yy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(xx, yy, 2.2, 0, Math.PI * 2); ctx.fill();
        addLight(xx, yy, 10, 0.35 * on, c);
    }
    ctx.globalAlpha = 1;
    drawStar(ctx, cx, top, 7, 3, 5, '#ffd84a');
    addLight(cx, top, 26, 0.75, [255, 220, 120]);
    ctx.restore();
}

/** Regalo envuelto: esquina inferior izquierda en (x, baseY), lado s */
export function drawGift(ctx, x, baseY, s, color = '#c8262c', ribbon = '#ffd84a') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 1, baseY - 1, s, 2);
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - s, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, baseY - s, s, 2);
    ctx.fillStyle = ribbon;
    ctx.fillRect(x + s / 2 - 1, baseY - s, 2, s);
    ctx.fillRect(x, baseY - s / 2 - 1, s, 2);
    ctx.beginPath(); ctx.arc(x + s / 2 - 2, baseY - s - 1.5, 2, 0, Math.PI * 2); ctx.arc(x + s / 2 + 2, baseY - s - 1.5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

/** Muñeco de nieve: base en (cx, baseY) */
export function drawSnowman(ctx, cx, baseY) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(cx, baseY, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8d4e0';
    ctx.beginPath(); ctx.arc(cx, baseY - 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, baseY - 21, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6f9fc';
    ctx.beginPath(); ctx.arc(cx - 1, baseY - 9, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - 0.5, baseY - 22, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8262c'; // bufanda
    ctx.fillRect(cx - 6, baseY - 17, 12, 2.5); ctx.fillRect(cx + 2, baseY - 16, 2.5, 6);
    ctx.fillStyle = '#222';
    ctx.fillRect(cx - 3, baseY - 24, 1.5, 1.5); ctx.fillRect(cx + 1.5, baseY - 24, 1.5, 1.5);
    ctx.fillRect(cx - 0.7, baseY - 12, 1.5, 1.5); ctx.fillRect(cx - 0.7, baseY - 8, 1.5, 1.5);
    ctx.fillStyle = '#ff8a1f'; // nariz de zanahoria
    ctx.beginPath(); ctx.moveTo(cx, baseY - 22); ctx.lineTo(cx + 5, baseY - 21); ctx.lineTo(cx, baseY - 20.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2a33'; // sombrero
    ctx.fillRect(cx - 5.5, baseY - 28, 11, 1.8); ctx.fillRect(cx - 3.5, baseY - 33, 7, 5);
    ctx.restore();
}

const PAVED = new Set([2, 6, 8]); // STONE, FLOOR, PATH (TileTypes.js)

/**
 * Centros de plaza de un mapa: piedra/monumento rodeado de suelo empedrado
 * (la plaza de Ullathorpe y las de los pueblos). Como mucho `max`, separados.
 */
export function findPlazaCenters(map, max = 2) {
    const out = [];
    if (!Array.isArray(map)) return out;
    for (let y = 2; y < map.length - 2; y++) {
        const row = map[y];
        if (!row) continue;
        for (let x = 2; x < row.length - 2; x++) {
            if (row[x] !== 2) continue;
            let paved = 0, total = 0;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
                if (!dx && !dy) continue;
                total++;
                if (PAVED.has(map[y + dy]?.[x + dx])) paved++;
            }
            if (paved / total < 0.85) continue;
            if (out.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) < 12)) continue;
            out.push({ x, y });
            if (out.length >= max) return out;
        }
    }
    return out;
}

/**
 * Adornos de una plaza alrededor de su centro: dos abetos, regalos y un muñeco
 * de nieve. Solo en casillas empedradas. [{kind, x, y, seed}]
 */
export function plazaDecor(map, center) {
    const spots = [
        { kind: 'tree', dx: -3, dy: -2 }, { kind: 'tree', dx: 3, dy: -2 },
        { kind: 'gifts', dx: -2, dy: -2 }, { kind: 'gifts', dx: 4, dy: -1 },
        { kind: 'snowman', dx: -3, dy: 2 }
    ];
    const out = [];
    for (const s of spots) {
        const x = center.x + s.dx, y = center.y + s.dy;
        if (PAVED.has(map[y]?.[x])) out.push({ kind: s.kind, x, y, seed: x * 7 + y * 13 });
    }
    return out;
}

/** Dibuja un adorno de plaza (x, y: esquina de su casilla en pantalla) */
export function drawPlazaItem(ctx, item, x, y, tile, now = Date.now()) {
    if (item.kind === 'tree') drawXmasTree(ctx, x + tile / 2, y + tile, tile * 2.6, item.seed, now);
    else if (item.kind === 'gifts') {
        drawGift(ctx, x + 2, y + tile - 2, 11, '#c8262c', '#ffd84a');
        drawGift(ctx, x + 14, y + tile - 1, 9, '#2f6fb8', '#f4f1de');
        drawGift(ctx, x + 9, y + tile - 11, 7, '#2f8a45', '#d8262c');
    } else if (item.kind === 'snowman') drawSnowman(ctx, x + tile / 2, y + tile - 2);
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
