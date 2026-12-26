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

/** Vacía las luces (al empezar cada fotograma) */
export function beginLights() { lights = []; }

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

let layer = null;
/**
 * Oscurece la escena según la hora y suma las luces. No hace nada de día.
 * @returns {boolean} si se ha aplicado
 */
export function renderNightLight(ctx, w, h, { now = Date.now(), indoors = false } = {}) {
    const day = getDaylight(now);
    if (day >= 1 || indoors || typeof document === 'undefined') return false;
    if (!layer) layer = document.createElement('canvas');
    if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
    const L = layer.getContext('2d');
    L.globalCompositeOperation = 'source-over';
    const amb = ambientFor(day);
    L.fillStyle = `rgb(${amb[0]},${amb[1]},${amb[2]})`;
    L.fillRect(0, 0, w, h);
    L.globalCompositeOperation = 'lighter';
    const k = 1 - day * 0.85, flick = 0.94 + 0.06 * Math.sin(now / 130);
    for (const li of lights) {
        if (li.x + li.r < 0 || li.y + li.r < 0 || li.x - li.r > w || li.y - li.r > h) continue;
        const a = Math.min(1, li.i * k * flick), [r, g, b] = li.c;
        const gr = L.createRadialGradient(li.x, li.y, 0, li.x, li.y, li.r);
        gr.addColorStop(0, `rgba(${r},${g},${b},${a})`);
        gr.addColorStop(0.45, `rgba(${r},${g},${b},${a * 0.45})`);
        gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        L.fillStyle = gr;
        L.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
    return true;
}
