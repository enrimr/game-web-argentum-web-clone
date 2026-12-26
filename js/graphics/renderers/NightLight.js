/**
 * NightLight.js
 * Ciclo de día y noche y luz de noche: de noche el mundo se oscurece con una luz ambiente azulada
 * y lo que brilla (orbes, ojos, hogueras, runas...) ilumina su entorno, como en la propuesta 5.
 *
 * El ciclo sale del reloj (UTC), así que todos los jugadores ven la misma hora.
 * Para probar: ?time=night|dusk|day en la URL o localStorage.calima_time.
 */

/** Duración de un día del juego (ms) */
export const DAY_MS = 40 * 60 * 1000;
// Fases del día (fracción del ciclo): día, atardecer, noche y amanecer
const DUSK_START = 0.55, NIGHT_START = 0.65, NIGHT_END = 0.9;
/** Luz ambiente de noche (multiplica la escena) */
export const NIGHT_AMBIENT = [82, 92, 150];
const FORCED = { night: 0, dusk: 0.5, day: 1 };

// getDaylight() se llama muchas veces por fotograma (cada árbol con luces, cada capa): leer la URL y
// localStorage cada vez se notaba en el perfil. Se relee como mucho cada FORCED_TTL_MS.
const FORCED_TTL_MS = 500;
let forcedCache = { at: -Infinity, v: null };
function forcedTime() {
    const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (t - forcedCache.at < FORCED_TTL_MS && t >= forcedCache.at) return forcedCache.v;
    forcedCache = { at: t, v: readForcedTime() };
    return forcedCache.v;
}
function readForcedTime() {
    try {
        const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('time');
        if (q && q in FORCED) return FORCED[q];
        const s = typeof localStorage !== 'undefined' && localStorage.getItem('calima_time');
        if (s && s in FORCED) return FORCED[s];
    } catch { /* sin acceso a location/localStorage */ }
    return null;
}

/** Luz del día: 1 = pleno día, 0 = noche cerrada */
export function getDaylight(now = Date.now(), forced = forcedTime()) {
    if (forced != null) return forced;
    const p = (((now % DAY_MS) + DAY_MS) % DAY_MS) / DAY_MS;
    if (p < DUSK_START) return 1;
    if (p < NIGHT_START) return 1 - (p - DUSK_START) / (NIGHT_START - DUSK_START);
    if (p < NIGHT_END) return 0;
    return (p - NIGHT_END) / (1 - NIGHT_END);
}

/** Luz ambiente para una luz del día dada (blanco de día, azul oscuro de noche) */
export function ambientFor(day) {
    return NIGHT_AMBIENT.map(c => Math.round(c + (255 - c) * day));
}

// Luces del fotograma actual en coordenadas de pantalla
let lights = [];

// Grupos de luces fijas del fotograma (las del mapa): { key, build, ox, oy }
let groups = [];

/** Vacía las luces (al empezar cada fotograma) */
export function beginLights() { lights = []; groups = []; }

/** Luces registradas en este fotograma (para tests) */
export function getLights() { return lights; }

/**
 * Añade una luz: centro (x, y) en pantalla, radio r, intensidad i y color c [r, g, b]
 */
export function addLight(x, y, r, i, c) {
    if (!(r > 0) || !(i > 0) || !c) return;
    lights.push({ x, y, r, i, c });
}

/**
 * Registra la luz de un sprite redondo (sprite.lt, en coordenadas del canvas) dibujado
 * con su esquina en (left, top). mirror: dibujado volteado en horizontal. s: escala.
 */
export function addSpriteLight(sprite, left, top, mirror = false, s = 1) {
    const L = sprite && sprite.lt;
    if (!L) return;
    const lx = mirror ? sprite.width - L.x : L.x;
    addLight(left + lx * s, top + L.y * s, L.r * s, L.i, L.c);
}

/**
 * Añade un grupo de luces fijas en el mundo (farolas, antorchas... de un mapa). build() devuelve sus
 * luces { x, y, r, i, c } en píxeles del mundo y solo se llama cuando cambia key; (ox, oy) es dónde
 * cae en pantalla el origen del mundo en este fotograma.
 *
 * Las luces de un grupo se suman una vez en un canvas (a la resolución de la capa de luz) y cada
 * fotograma se pinta ese canvas con el parpadeo como globalAlpha. Da la misma luz que pintarlas una a
 * una: 'lighter' es una suma que satura (da igual el orden y dónde se sature, porque el ambiente ya
 * pasa del 6 % del parpadeo) y su intensidad no llega a 1, así que el parpadeo multiplica la suma.
 */
export function addStaticLights(key, build, ox, oy) {
    if (key == null || typeof build !== 'function') return;
    groups.push({ key, build, ox, oy });
}

/** Grupos de luces fijas de este fotograma (para tests) */
export function getStaticLightGroups() { return groups; }

const groupCache = new Map(); // key → { canvas, x, y, n } (x, y: esquina en px del mundo)
const GROUP_CACHE_MAX = 4;
function groupLayer(g) {
    let e = groupCache.get(g.key);
    if (e) return e;
    if (groupCache.size >= GROUP_CACHE_MAX) groupCache.clear();
    const list = (g.build() || []).filter(l => l && l.r > 0 && l.i > 0 && l.c);
    e = { canvas: null, x: 0, y: 0, n: list.length };
    if (list.length) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const l of list) { x0 = Math.min(x0, l.x - l.r); y0 = Math.min(y0, l.y - l.r); x1 = Math.max(x1, l.x + l.r); y1 = Math.max(y1, l.y + l.r); }
        // Esquina en px pares del mundo: un px de la capa = 2 del mundo
        x0 = Math.floor(x0 / 2) * 2 - 2; y0 = Math.floor(y0 / 2) * 2 - 2;
        const cw = Math.ceil((x1 - x0) * LIGHT_SCALE) + 2, ch = Math.ceil((y1 - y0) * LIGHT_SCALE) + 2;
        const cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        const G = cv.getContext('2d');
        G.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, -x0 * LIGHT_SCALE, -y0 * LIGHT_SCALE);
        G.globalCompositeOperation = 'lighter';
        for (const l of list) {
            G.globalAlpha = Math.min(1, l.i);
            G.drawImage(lightSprite(l.c, l.r * LIGHT_SCALE), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        }
        Object.assign(e, { canvas: cv, x: x0, y: y0 });
    }
    groupCache.set(g.key, e);
    return e;
}

let layer = null;

const LIGHT_SCALE = 0.5; // resolución de la capa de luz respecto al canvas
// Radios de los sprites de luz: se usa el menor que cubre la luz en la capa (reducir un sprite
// enorme a una bombilla de pocos píxeles es caro); el degradado es suave y se escala sin notarse
const SPRITE_RS = [8, 16, 32, 64];
const spriteCache = new Map();
/** Mancha de luz de color c a intensidad 1 para un radio en píxeles de la capa, cacheada por color y tamaño */
function lightSprite(c, px) {
    const R = SPRITE_RS.find(v => v >= px) || SPRITE_RS[SPRITE_RS.length - 1];
    const key = `${c[0]},${c[1]},${c[2]}`;
    const id = `${key}|${R}`;
    let s = spriteCache.get(id);
    if (s) return s;
    if (spriteCache.size > 128) spriteCache.clear();
    s = document.createElement('canvas');
    s.width = s.height = R * 2;
    const g = s.getContext('2d');
    const gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, `rgba(${key},1)`);
    gr.addColorStop(0.45, `rgba(${key},0.45)`);
    gr.addColorStop(1, `rgba(${key},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, R * 2, R * 2);
    spriteCache.set(id, s);
    return s;
}
/**
 * Oscurece la escena según la hora y suma las luces. No hace nada de día.
 * @returns {boolean} si se ha aplicado
 */
export function renderNightLight(ctx, w, h, { now = Date.now(), indoors = false } = {}) {
    const day = getDaylight(now);
    if (day >= 1 || indoors || typeof document === 'undefined') return false;
    if (!layer) layer = document.createElement('canvas');
    // La capa de luz (ambiente plano + manchas difuminadas) se calcula a media resolución y se
    // estira al multiplicarla: no tiene bordes nítidos que perder y rellena 4 veces menos píxeles
    const lw = Math.ceil(w * LIGHT_SCALE), lh = Math.ceil(h * LIGHT_SCALE);
    if (layer.width !== lw || layer.height !== lh) { layer.width = lw; layer.height = lh; }
    const L = layer.getContext('2d');
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    L.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, 0, 0);
    L.globalCompositeOperation = 'source-over';
    const amb = ambientFor(day);
    L.fillStyle = `rgb(${amb[0]},${amb[1]},${amb[2]})`;
    L.fillRect(0, 0, w, h);
    L.globalCompositeOperation = 'lighter';
    const k = 1 - day * 0.85, flick = 0.94 + 0.06 * Math.sin(now / 130);
    // Cada luz es la misma mancha radial (alfa 1 → 0,45 → 0) de su color, escalada a su radio y con
    // su intensidad como globalAlpha: se reutiliza un sprite por color en vez de crear un degradado por
    // luz y fotograma (en Navidad cada bombilla es una luz y eran cientos de degradados por fotograma).
    // Medida (__nlLegacy): como antes, las luces fijas una a una
    const legacy = typeof window !== 'undefined' && !!window.__nlLegacy;
    const list = legacy && groups.length
        ? lights.concat(...groups.map(g => (g.build() || []).filter(Boolean).map(l => ({ ...l, x: l.x + g.ox, y: l.y + g.oy }))))
        : lights;
    for (const li of list) {
        if (!(li.r > 0) || !(li.i > 0)) continue;
        if (li.x + li.r < 0 || li.y + li.r < 0 || li.x - li.r > w || li.y - li.r > h) continue;
        L.globalAlpha = Math.min(1, li.i * k * flick);
        L.drawImage(lightSprite(li.c, li.r * LIGHT_SCALE), li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    // Luces fijas: un dibujo por grupo (cada uno con su intensidad ya sumada)
    for (const g of legacy ? [] : groups) {
        const e = groupLayer(g);
        if (!e.canvas) continue;
        const gx = g.ox + e.x, gy = g.oy + e.y, gw = e.canvas.width / LIGHT_SCALE, gh = e.canvas.height / LIGHT_SCALE;
        if (gx + gw < 0 || gy + gh < 0 || gx > w || gy > h) continue;
        L.globalAlpha = Math.min(1, k * flick);
        L.drawImage(e.canvas, gx, gy, gw, gh);
    }
    L.globalAlpha = 1;
    // Medida (tools/prodPerf.mjs --bench): capa de luz y multiplicado por separado, forzando el rasterizado
    const pf = typeof window !== 'undefined' && window.__perf?.flush ? window.__perf.layers : null;
    let t1 = 0;
    if (pf) { L.getImageData(0, 0, 1, 1); t1 = performance.now(); pf['night:capa'] = (pf['night:capa'] || 0) + t1 - t0; }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(layer, 0, 0, w, h);
    ctx.restore();
    if (pf) { ctx.getImageData(0, 0, 1, 1); pf['night:mul'] = (pf['night:mul'] || 0) + performance.now() - t1; }
    return true;
}
