/**
 * Efectos de las temporadas (ver systems/Seasons.js):
 *  - Navidad, Fin de Año y Reyes: guirnaldas de luces en los árboles (brillan de noche).
 *  - Navidad: nieve cayendo.
 *  - Fin de Año: fuegos artificiales.
 *  - Reyes: la estrella con su cola y polvo dorado.
 * Todo se calcula a partir del tiempo y de semillas fijas (sin estado), así que
 * las posiciones son puras y se pueden testear.
 */
import { addLight, addLightCluster, getDaylight } from './NightLight.js';
import { isOpenDoor } from '../../world/TileTypes.js';

/** Encendido de las luces de los árboles: 0 de día (apagadas), 1 de noche cerrada */
export function treeGlow(now = Date.now(), daylight = getDaylight(now)) {
    return Math.max(0, Math.min(1, 1 - daylight));
}

const BULB_COLORS = [[255, 60, 60], [255, 210, 70], [80, 220, 110], [90, 160, 255], [255, 120, 220]];

const BULB_CSS = new Map();
/** Color CSS de una bombilla (cacheado: se pide para cada bombilla de cada fotograma) */
const bulbCss = (c) => { let v = BULB_CSS.get(c); if (!v) { v = `rgb(${c[0]},${c[1]},${c[2]})`; BULB_CSS.set(c, v); } return v; };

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
export function decorateTree(ctx, season, x, y, w, h, wx, wy, opts = {}) {
    // Se llama para cada árbol de la vista: la hora y la luz solo se calculan si el árbol lleva luces
    if (!hasTreeLights(season) || !isTreeDecorated(wx, wy, !!opts.town)) return;
    const now = opts.now ?? Date.now(), glow = opts.glow ?? treeGlow(now);
    const lit = 0.25 + 0.75 * glow; // de día las bombillas se ven, pero apagadas
    const bulbs = treeBulbs(x, y, w, h, wx, wy, now);
    ctx.save();
    // Cable de la guirnalda
    ctx.strokeStyle = 'rgba(40, 60, 30, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    bulbs.forEach((b, i) => (i ? ctx.lineTo(b.x, b.y) : ctx.moveTo(b.x, b.y)));
    ctx.stroke();
    for (const b of bulbs) {
        ctx.fillStyle = bulbCss(b.c);
        // De día (glow 0) el halo y el brillo serían transparentes: no se dibujan
        if (glow > 0) { ctx.globalAlpha = 0.35 * b.on * glow; ctx.beginPath(); ctx.arc(b.x, b.y, 3.8, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = (0.6 + 0.4 * b.on) * lit;
        ctx.beginPath(); ctx.arc(b.x, b.y, 2.1, 0, Math.PI * 2); ctx.fill();
        if (glow > 0) {
            ctx.globalAlpha = b.on * glow;
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.fillRect(b.x - 0.5, b.y - 1, 1, 1);
        }
    }
    const star = w > 40 && rand(seedOf(wx, wy) + 3) < 0.25;
    // Estrella en lo alto de uno de cada cuatro árboles grandes
    if (star) {
        ctx.globalAlpha = 1;
        drawStar(ctx, x + w / 2, y + h * 0.13, 5, 2.2, 5, '#ffd84a');
    }
    ctx.restore();
    // Luz de noche: las bombillas (y la estrella) del árbol como un grupo que parpadea junto
    if (glow > 0) addLightCluster(`t|${wx},${wy},${w},${h}`, x, y, TREE_BULB_PERIOD_MS, (t) => treeLights(w, h, wx, wy, t, star), glow);
}

/** Periodo del parpadeo de las bombillas de los árboles (sin(now / 380)) */
export const TREE_BULB_PERIOD_MS = 760 * Math.PI;

/** Luces de un árbol con luces en el instante t, relativas a la esquina de su sprite (intensidad a glow 1) */
export function treeLights(w, h, wx, wy, t, star = w > 40 && rand(seedOf(wx, wy) + 3) < 0.25) {
    const out = treeBulbs(0, 0, w, h, wx, wy, t).map(b => ({ x: b.x, y: b.y, r: 9, i: 0.35 * b.on, c: b.c }));
    if (star) out.push({ x: w / 2, y: h * 0.13, r: 16, i: 0.6, c: [255, 220, 120] });
    return out;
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

/**
 * Corona de la puerta que empieza en (wx, wy) de la capa de puertas: solo en la casilla
 * izquierda de cada puerta (las dobles llevan una, centrada) y solo con la puerta cerrada;
 * si alguna hoja está abierta, la corona no se ve. Devuelve null o { double }.
 */
export function wreathDoorAt(doors, wx, wy) {
    const row = doors?.[wy];
    if (!row?.[wx] || row[wx - 1]) return null;
    let w = 0;
    while (row[wx + w]) {
        if (isOpenDoor(row[wx + w])) return null;
        w++;
    }
    return { double: w > 1 };
}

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

/** Periodo del parpadeo de las guirnaldas de los aleros (sin(now / 420)) */
export const EAVE_BULB_PERIOD_MS = 840 * Math.PI;

/**
 * Luces de un tramo de alero de n casillas (de ancho w) que empieza en la casilla (wx, wy), en el
 * instante t y relativas al borde del tejado de la primera casilla
 */
export function eaveLights(n, w, wx, wy, t) {
    const out = [];
    for (let j = 0; j < n; j++) {
        for (const b of eaveBulbs(j * w, 0, w, wx + j, wy, t)) out.push({ x: b.x, y: b.y + 1.5, r: 8, i: 0.3 * b.on, c: b.c });
    }
    return out;
}

/**
 * Guirnalda de luces colgando del borde inferior del tejado. Su luz de noche la registra quien
 * la llama, por tramos (eaveLights + addLightCluster); con opts.light también va aquí, una a una.
 */
export function drawEaveLights(ctx, x, y, w, wx, wy, now = Date.now(), opts = {}) {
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
        if (opts.light) addLight(b.x, b.y + 1.5, 8, 0.3 * b.on, b.c);
    }
    ctx.restore();
}

// Los abetos de plaza se dibujan en dos pasadas (pie y copa): sus luces se emiten solo en una
let treeLightsMuted = false;
let treeLightSink = null; // si está puesto, las luces se recogen aquí en vez de registrarse
const treeLight = (x, y, r, i, c) => {
    if (treeLightSink) treeLightSink.push({ x, y, r, i, c });
    else if (!treeLightsMuted) addLight(x, y, r, i, c);
};

/** Luces de un abeto de plaza en el instante t, relativas a la base del tronco (intensidad a glow 1) */
export function plazaTreeLights(model, h, seed, t) {
    const draw = model === 'lightcone' ? drawLightConeTree : model === 'pine' ? drawPineTree : drawXmasTree;
    const out = [];
    const prev = [treeLightSink, lightsPass];
    treeLightSink = out; lightsPass = true;
    try { draw(NOOP_CTX, 0, 0, h, seed, t, 1); } finally { [treeLightSink, lightsPass] = prev; }
    return out;
}

/** Abeto de Navidad de plaza: base del tronco en (cx, baseY), alto h */
export function drawXmasTree(ctx, cx, baseY, h, seed = 0, now = Date.now(), glow = treeGlow(now)) {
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
        ctx.globalAlpha = 0.35 * on * glow;
        ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        ctx.beginPath(); ctx.arc(xx, yy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(xx, yy, 2.2, 0, Math.PI * 2); ctx.fill();
        treeLight(xx, yy, 10, 0.35 * on * glow, c);
    }
    ctx.globalAlpha = 1;
    drawStar(ctx, cx, top, 7, 3, 5, '#ffd84a');
    treeLight(cx, top, 26, 0.75 * glow, [255, 220, 120]);
    ctx.restore();
}

/** Modelos de abeto de plaza: el clásico y los dos de las fotos (cono de luces y abeto decorado) */
export const XMAS_TREE_MODELS = ['classic', 'lightcone', 'pine'];

/**
 * Árbol cono de luces (como los de las plazas de las ciudades): estructura cónica de
 * bombillas en espiral roja y dorada, trazos blancos y estrella azul hielo.
 * De día se ve la estructura con las bombillas apagadas; de noche brilla entero.
 */
/** Halo aditivo del árbol de luces (va directo al canvas del juego: suma sobre el suelo) */
function drawLightConeHalo(ctx, cx, baseY, h, glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, baseY - h * 0.35, 0, cx, baseY - h * 0.35, h * 0.55);
    g.addColorStop(0, `rgba(255,170,80,${0.28 * glow})`);
    g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, baseY - h * 0.35, h * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

export function drawLightConeTree(ctx, cx, baseY, h, seed = 0, now = Date.now(), glow = treeGlow(now)) {
    ctx.save();
    const top = baseY - h * 0.9, half = h * 0.25;
    const rows = Math.max(10, Math.round(h / 3.2));
    // Base y sombra
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 1, half * 1.05, 3, 0, 0, Math.PI * 2); ctx.fill();
    // Silueta (tela de bombillas)
    ctx.fillStyle = mixRgb([92, 70, 48], [70, 22, 18], glow);
    ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx - half, baseY - 2); ctx.lineTo(cx + half, baseY - 2); ctx.closePath(); ctx.fill();
    const red = [235, 40, 45], gold = [255, 200, 70];
    const dayRed = [128, 44, 44], dayGold = [170, 140, 80];
    for (let r = 0; r < (lightsPass ? 0 : rows); r++) {
        const f = (r + 0.5) / rows;
        const y = top + f * (baseY - 2 - top);
        const w = half * f;
        const n = Math.max(2, Math.round(w / 1.9));
        for (let i = 0; i < n; i++) {
            const u = (i + 0.5) / n;           // 0..1 de izquierda a derecha
            const xx = cx - w + u * w * 2;
            // Espiral: bandas inclinadas que suben girando; abajo predomina el rojo
            const band = ((f * 2.6 - u * 0.9 + rand(seed) * 0.5) % 1 + 1) % 1;
            const isRed = f > 0.8 ? band < 0.8 : band < 0.5;
            const tw = 0.75 + 0.25 * Math.sin(now / 300 + r * 2.1 + i * 1.3 + seed);
            const on = isRed ? red : gold, off = isRed ? dayRed : dayGold;
            const c = mixRgb(off, on, glow);
            ctx.globalAlpha = 0.65 + 0.35 * (glow * tw + (1 - glow));
            ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
            ctx.fillRect(xx - 1, y - 1, 2, 2);
        }
    }
    ctx.globalAlpha = 1;
    // Trazos blancos curvos (como las ramas de luz de la foto) y bordes de las bandas
    ctx.strokeStyle = glow > 0.05 ? `rgba(255,250,235,${0.35 + 0.65 * glow})` : 'rgba(225,225,215,0.55)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
        const fy = 0.3 + k * 0.22;
        ctx.beginPath();
        ctx.moveTo(cx - half * fy * 0.9, top + fy * (baseY - top) + 3);
        ctx.quadraticCurveTo(cx, top + (fy - 0.05) * (baseY - top), cx + half * (fy + 0.12) * 0.9, top + (fy + 0.1) * (baseY - top));
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - 2, baseY - 3); ctx.quadraticCurveTo(cx - half * 0.15, baseY - h * 0.25, cx + half * 0.3, baseY - h * 0.33);
    ctx.moveTo(cx + 3, baseY - 3); ctx.quadraticCurveTo(cx + half * 0.25, baseY - h * 0.18, cx + half * 0.55, baseY - h * 0.2);
    ctx.stroke();
    // Brillo de noche: halo sobre el cono y luz en el suelo
    if (glow > 0) {
        if (!skipConeHalo) drawLightConeHalo(ctx, cx, baseY, h, glow);
        for (let k = 0; k < 4; k++) {
            const f = (k + 0.5) / 4, c = k % 2 ? gold : red;
            treeLight(cx, top + f * (baseY - top), 14 + f * 18, 0.45 * glow, c);
        }
        treeLight(cx, baseY - 2, h * 0.45, 0.35 * glow, [255, 160, 90]);
    }
    // Estrella azul hielo de ocho puntas
    const ice = mixRgb([150, 175, 180], [140, 240, 255], glow);
    drawStar(ctx, cx, top - 3, 6.5, 2, 8, `rgb(${ice[0]},${ice[1]},${ice[2]})`);
    if (glow > 0) {
        drawStar(ctx, cx, top - 3, 3, 1.2, 8, `rgba(240,255,255,${glow})`);
        treeLight(cx, top - 3, 22, 0.7 * glow, [140, 240, 255]);
    }
    ctx.restore();
}

/**
 * Abeto natural decorado (como el de casa): ramas de pino espesas, cinta dorada en
 * espiral, bolas rojas y verde azulado, placas blancas, lucecitas cálidas y estrella
 * de cuerda. Las lucecitas solo brillan de noche.
 */
export function drawPineTree(ctx, cx, baseY, h, seed = 0, now = Date.now(), glow = treeGlow(now)) {
    ctx.save();
    const top = baseY - h * 0.92, trunkH = h * 0.1, crownB = baseY - trunkH * 0.6;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 1, h * 0.2, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2f2a'; // pie metálico
    ctx.fillRect(cx - 2, baseY - trunkH, 4, trunkH);
    ctx.fillRect(cx - 6, baseY - 2, 12, 1.5);
    // Copa de pino: mechones de agujas, más ancha abajo, borde irregular
    const halfAt = f => h * 0.3 * (0.08 + 0.92 * f);
    // Masa de la copa en tres pisos, para que no se vea hueca
    for (let t = 0; t < 3; t++) {
        const f0 = t * 0.28, f1 = Math.min(1, f0 + 0.48);
        const y0 = top + 2 + f0 * (crownB - top), y1 = top + f1 * (crownB - top);
        ctx.fillStyle = t % 2 ? '#1e4a2c' : '#204f2f';
        ctx.beginPath(); ctx.moveTo(cx, y0);
        ctx.lineTo(cx - halfAt(f1), y1); ctx.lineTo(cx + halfAt(f1), y1); ctx.closePath(); ctx.fill();
    }
    const tufts = Math.round(h * 1.6);
    for (let pass = 0; pass < (lightsPass ? 0 : 2); pass++) {
        for (let i = 0; i < tufts; i++) {
            const f = rand(seed * 31 + i * 3 + 1) ** 0.8;
            const y = top + 4 + f * (crownB - top - 4);
            const w = halfAt(f);
            const xx = cx + (rand(seed * 31 + i * 3 + 2) * 2 - 1) * w;
            const len = 3 + rand(seed + i) * 4;
            const dir = xx < cx ? -1 : 1;
            ctx.strokeStyle = pass ? (i % 3 ? '#2f6a3c' : '#3f8150') : '#173a22';
            ctx.lineWidth = pass ? 1 : 1.6;
            ctx.beginPath();
            ctx.moveTo(xx, y);
            ctx.lineTo(xx + dir * len * 0.8, y + len * 0.5);
            ctx.moveTo(xx, y);
            ctx.lineTo(xx + dir * len * 0.2, y + len * 0.8);
            ctx.stroke();
        }
    }
    // Cinta dorada en espiral (tres vueltas)
    ctx.strokeStyle = '#c9a54a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
        const f = 0.18 + (k / 40) * 0.78;
        const a = f * Math.PI * 6 + rand(seed + 7) * 6.28;
        const xx = cx + Math.sin(a) * halfAt(f) * 0.95;
        const yy = top + f * (crownB - top) + Math.cos(a) * 2;
        if (Math.cos(a) < -0.2) { ctx.stroke(); ctx.beginPath(); ctx.moveTo(xx, yy); continue; } // por detrás
        ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    // Bolas y placas blancas
    const ORN = ['#c8262c', '#1f8a80', '#c8262c', '#f4f1e8', '#2d6a8a', '#d9c39a'];
    for (let i = 0; i < 12; i++) {
        const f = 0.2 + rand(seed * 17 + i) * 0.75;
        const xx = cx + (rand(seed * 17 + i + 50) * 2 - 1) * halfAt(f) * 0.8;
        const yy = top + f * (crownB - top);
        const col = ORN[i % ORN.length];
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(xx, yy, col === '#f4f1e8' ? 2.6 : 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(xx - 1, yy - 1, 1, 1);
    }
    // Lucecitas cálidas: apagadas de día, encendidas de noche
    for (let i = 0; i < 16; i++) {
        const f = 0.12 + ((i + 0.5) / 16) * 0.84;
        const xx = cx + (rand(seed * 23 + i) * 2 - 1) * halfAt(f) * 0.85;
        const yy = top + f * (crownB - top);
        const tw = 0.6 + 0.4 * Math.sin(now / 420 + i * 2.3 + seed);
        if (glow > 0) {
            ctx.globalAlpha = 0.45 * glow * tw;
            ctx.fillStyle = 'rgb(255,214,140)';
            ctx.beginPath(); ctx.arc(xx, yy, 3, 0, Math.PI * 2); ctx.fill();
            treeLight(xx, yy, 9, 0.3 * glow * tw, [255, 210, 140]);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow > 0.3 ? '#fff4d6' : '#b9b39a';
        ctx.fillRect(xx - 0.6, yy - 0.6, 1.3, 1.3);
    }
    // Estrella de cuerda (no luce; de noche la iluminan las lucecitas)
    drawStar(ctx, cx, top + 1, 7, 3, 5, '#e4d3a8');
    ctx.strokeStyle = '#a88c58'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(cx - 4, top - 2); ctx.lineTo(cx + 3, top + 4); ctx.moveTo(cx + 4, top - 2); ctx.lineTo(cx - 3, top + 4); ctx.stroke();
    if (glow > 0) treeLight(cx, baseY - h * 0.45, h * 0.5, 0.3 * glow, [255, 200, 130]);
    ctx.restore();
}

function mixRgb(a, b, t) {
    return a.map((v, i) => Math.round(v + (b[i] - v) * t));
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
 * (la plaza de Brezalia y las de los pueblos). Como mucho `max`, separados.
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
 * Adornos de una plaza alrededor de su centro: tres abetos (uno de cada modelo),
 * regalos y un muñeco de nieve. Solo en casillas empedradas. [{kind, x, y, seed, model?}]
 */
export function plazaDecor(map, center) {
    // El cono de luces (rojo), grande, en el centro de la plaza (sobre el monumento);
    // el clásico y el abeto decorado a los lados, alternando su lado según la plaza
    const side = mod(center.x + center.y, 2) ? ['pine', 'classic'] : ['classic', 'pine'];
    const spots = [
        { kind: 'tree', dx: 0, dy: 0, model: 'lightcone' },
        { kind: 'tree', dx: -3, dy: -2, model: side[0] }, { kind: 'tree', dx: 3, dy: -2, model: side[1] },
        { kind: 'gifts', dx: -2, dy: -2 }, { kind: 'gifts', dx: 4, dy: -1 },
        { kind: 'snowman', dx: -3, dy: 2 }
    ];
    const out = [];
    for (const s of spots) {
        const x = center.x + s.dx, y = center.y + s.dy;
        const model = s.model;
        if (!PAVED.has(map[y]?.[x])) continue;
        const item = { kind: s.kind, x, y, seed: x * 7 + y * 13 };
        if (model) item.model = model;
        out.push(item);
    }
    return out;
}

/** Alto en px de un abeto de plaza: el cono de luces es el grande del centro */
export function plazaTreeHeight(item, tile) {
    return tile * (item.model === 'lightcone' ? 4.4 : 2.6);
}

/**
 * Copa de un abeto de plaza: lo que sobresale por encima de su casilla, en el formato
 * de CanopyReveal ({ offX, width, h }: px relativos a la esquina de la casilla). null si no es abeto.
 */
export function plazaTreeCanopy(item, tile) {
    if (item?.kind !== 'tree') return null;
    const h = plazaTreeHeight(item, tile);
    const width = Math.ceil(h * 0.8);
    return { offX: Math.round(tile / 2 - width / 2), width, h: Math.ceil(h - tile + 12) };
}

/**
 * Dibuja un adorno de plaza (x, y: esquina de su casilla en pantalla).
 * part: 'all'; 'base' (solo lo que cae en su casilla o por debajo, antes de las
 * entidades) o 'canopy' (solo la copa por encima de su casilla, después de ellas,
 * para tapar a quien pasa por detrás).
 */
// ---- Caché de los árboles de plaza ----
// Cada árbol son cientos de primitivas (rellenos, trazos, arcos) y el abeto se pinta dos veces por
// fotograma (base y copa). Se pinta en un canvas aparte y se reutiliza: de día es estático y de noche el
// parpadeo es periódico (todas sus luces usan la misma onda), así que se guardan PLAZA_PHASES fotogramas
// de un ciclo y se van alternando. Las luces del sistema de iluminación se siguen calculando cada fotograma.
export const PLAZA_PHASES = 24;
export const PLAZA_PERIOD_MS = { lightcone: 600 * Math.PI, pine: 840 * Math.PI, xmas: 720 * Math.PI };
let skipConeHalo = false;
let lightsPass = false;
const plazaCache = new Map();
const NOOP_GRADIENT = { addColorStop() {} };
const NOOP = () => {}, NOOP_GRAD_FN = () => NOOP_GRADIENT; // compartidas: sin crear funciones por llamada
const NOOP_CTX = new Proxy({}, {
    get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient') ? NOOP_GRAD_FN : NOOP,
    set: () => true
});

/** Instante equivalente (mismo parpadeo) cuantizado a una de las PLAZA_PHASES fases del ciclo */
export function plazaPhase(model, now) {
    const period = PLAZA_PERIOD_MS[model] || PLAZA_PERIOD_MS.xmas;
    const step = period / PLAZA_PHASES;
    const idx = Math.floor((((now % period) + period) % period) / step) % PLAZA_PHASES;
    return { idx, t: idx * step };
}

function plazaTreeBitmap(item, draw, h, now, glow) {
    if (typeof document === 'undefined') return null;
    const glowQ = Math.round(glow * 100) / 100;
    const ph = glowQ > 0 ? plazaPhase(item.model, now) : { idx: 0, t: 0 };
    const id = `${item.model}|${item.seed}|${h}`;
    let tree = plazaCache.get(id);
    if (!tree || tree.glowQ !== glowQ) {
        if (!tree && plazaCache.size > 16) plazaCache.clear();
        tree = { glowQ, frames: new Map() };
        plazaCache.set(id, tree);
    }
    let e = tree.frames.get(ph.idx);
    if (e) return e;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(h * 0.9 + 40);
    canvas.height = Math.ceil(h * 1.1 + 40);
    const c2 = canvas.getContext('2d');
    if (!c2) return null;
    e = { canvas, ox: Math.floor(canvas.width / 2), oy: Math.ceil(h * 1.1 + 28) };
    treeLightsMuted = true; skipConeHalo = true;
    try { draw(c2, e.ox, e.oy, h, item.seed, glowQ > 0 ? ph.t : now, glowQ); }
    finally { treeLightsMuted = false; skipConeHalo = false; }
    tree.frames.set(ph.idx, e);
    return e;
}

export function drawPlazaItem(ctx, item, x, y, tile, now = Date.now(), part = 'all') {
    if (item.kind === 'tree') {
        const draw = item.model === 'lightcone' ? drawLightConeTree : item.model === 'pine' ? drawPineTree : drawXmasTree;
        const h = plazaTreeHeight(item, tile);
        if (part !== 'all') {
            const pad = h; // de sobra para la copa, el halo y la estrella
            ctx.save();
            ctx.beginPath();
            if (part === 'base') ctx.rect(x - pad, y, tile + pad * 2, tile + pad);
            else ctx.rect(x - pad, y - pad * 2, tile + pad * 2, pad * 2);
            ctx.clip();
        }
        const cx = x + tile / 2, baseY = y + tile;
        const glow = treeGlow(now);
        try {
            const img = plazaTreeBitmap(item, draw, h, now, glow);
            if (img) {
                ctx.drawImage(img.canvas, cx - img.ox, baseY - img.oy);
                if (item.model === 'lightcone' && glow > 0) drawLightConeHalo(ctx, cx, baseY, h, glow);
                // Las luces del sistema de iluminación se siguen calculando cada fotograma (posición y parpadeo reales)
                // en un grupo que parpadea junto (el cono no parpadea: una sola fase)
                if (part !== 'canopy' && glow > 0) {
                    const model = item.model === 'lightcone' || item.model === 'pine' ? item.model : 'xmas';
                    addLightCluster(`p|${model}|${item.seed}|${h}`, cx, baseY, model === 'lightcone' ? 0 : PLAZA_PERIOD_MS[model],
                        (t) => plazaTreeLights(item.model, h, item.seed, t), glow);
                }
            } else {
                treeLightsMuted = part === 'canopy';
                draw(ctx, cx, baseY, h, item.seed, now, glow);
            }
        }
        finally { treeLightsMuted = false; if (part !== 'all') ctx.restore(); }
    }
    else if (part === 'canopy') return;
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

const FW_PERIOD = 1400, FW_LIFE = 2200, FW_RISE = 550, FW_SPARKS = 40;
const FW_CELL = 480;   // celda del mundo (px) con su propia secuencia de fuegos
const FW_LIFT = 240;   // altura (px) desde la que sube el cohete hasta estallar
const FW_PAD = 140;    // margen fuera de pantalla para no cortar estallidos en los bordes
const FW_COLORS = [[255, 80, 80], [255, 210, 80], [120, 255, 140], [110, 170, 255], [230, 120, 255], [255, 255, 255]];

/**
 * Fuegos artificiales activos en un instante: [{x, y, y0, phase, t, c, R, k}] en coordenadas
 * de pantalla. Están anclados al mundo: cada celda de FW_CELL px tiene su propia secuencia,
 * así que al moverse la cámara (camPx, en píxeles) se desplazan con el escenario y no
 * siguen al jugador.
 */
export function fireworksAt(w, h, now = Date.now(), camPx = { x: 0, y: 0 }) {
    const out = [];
    const cx0 = Math.floor((camPx.x - FW_PAD) / FW_CELL), cx1 = Math.floor((camPx.x + w + FW_PAD) / FW_CELL);
    const cy0 = Math.floor((camPx.y - FW_PAD) / FW_CELL), cy1 = Math.floor((camPx.y + h + FW_LIFT + FW_PAD) / FW_CELL);
    for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
            const cell = seedOf(cx, cy);
            const shift = rand(cell + 7) * FW_PERIOD; // desfase por celda para que no estallen a la vez
            const last = Math.floor((now + shift) / FW_PERIOD);
            for (let k = last - Math.ceil(FW_LIFE / FW_PERIOD); k <= last; k++) {
                const seed = (cell + Math.imul(k, 13)) | 0;
                if (rand(seed + 5) < 0.25) continue; // algunos huecos para que no sea constante
                const age = now + shift - k * FW_PERIOD;
                if (age < 0 || age >= FW_LIFE) continue;
                const x = cx * FW_CELL + FW_CELL * (0.1 + rand(seed + 1) * 0.8) - camPx.x;
                const y = cy * FW_CELL + FW_CELL * rand(seed + 2) - camPx.y;
                if (x < -FW_PAD || x > w + FW_PAD || y < -FW_PAD || y > h + FW_PAD) continue;
                const c = FW_COLORS[Math.floor(rand(seed + 3) * FW_COLORS.length)];
                const R = 60 + rand(seed + 4) * 45;
                const y0 = y + FW_LIFT;
                out.push(age < FW_RISE
                    ? { x, y, y0, phase: 'rise', t: age / FW_RISE, c, R, k: seed }
                    : { x, y, y0, phase: 'burst', t: (age - FW_RISE) / (FW_LIFE - FW_RISE), c, R, k: seed });
            }
        }
    }
    return out;
}

function drawFireworks(ctx, w, h, now, camPx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fireworksAt(w, h, now, camPx)) {
        const [r, g, b] = f.c;
        if (f.phase === 'rise') {
            // Cohete subiendo con estela
            const yy = f.y0 - (f.y0 - f.y) * (1 - (1 - f.t) ** 2);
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

// Los copos se agrupan por opacidad (cuantizada) y cada grupo se rellena de una vez:
// unas pocas llamadas fill() por fotograma en vez de una por copo
const SNOW_ALPHA_STEPS = 8;
function drawSnow(ctx, w, h, now, camPx) {
    ctx.fillStyle = '#ffffff';
    const groups = Array.from({ length: SNOW_ALPHA_STEPS }, () => []);
    for (const f of snowLayout(w, h, now, camPx)) {
        groups[Math.min(SNOW_ALPHA_STEPS - 1, Math.floor((f.a - 0.5) / 0.45 * SNOW_ALPHA_STEPS))].push(f);
    }
    groups.forEach((g, i) => {
        if (!g.length) return;
        ctx.globalAlpha = 0.5 + (i + 0.5) / SNOW_ALPHA_STEPS * 0.45;
        ctx.beginPath();
        for (const f of g) { ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); }
        ctx.fill();
    });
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
    else if (season === 'newyear') drawFireworks(ctx, w, h, now, camPx);
    else if (season === 'reyes') drawReyes(ctx, w, h, now);
    ctx.restore();
    return true;
}
