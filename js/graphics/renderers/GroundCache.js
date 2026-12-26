/**
 * GroundCache.js
 * Caché del suelo del mapa en un lienzo fuera de pantalla.
 *
 * El suelo (terreno, transiciones, montañas, fachadas...) no cambia de un fotograma a otro, pero
 * elegir el sprite de cada casilla (máscaras de vecinos, variantes, overlays) costaba varios ms por
 * fotograma. Se pinta el mapa entero una vez y cada fotograma se copia la parte visible con un solo
 * drawImage. El agua (animada) se sigue pintando casilla a casilla encima.
 *
 * Se repinta si cambia cualquier cosa de la que dependen los sprites: el mapa, las capas de puertas,
 * tejados y ventanas (contenido, no solo la referencia), el juego de sprites o la visibilidad de los
 * edificios. Comparar las capas cuesta microsegundos (unas 10 000 casillas).
 */

const LAYERS = ['map', 'doorLayer', 'roofLayer', 'windowLayer'];

/** Copia plana del contenido de una capa (filas de arrays) */
function flatten(layer, w, h) {
    const out = new Array(w * h);
    for (let y = 0; y < h; y++) {
        const row = layer?.[y];
        for (let x = 0; x < w; x++) out[y * w + x] = row ? row[x] : undefined;
    }
    return out;
}

/** ¿El contenido de la capa difiere de la copia guardada? */
function differs(layer, flat, w, h) {
    for (let y = 0; y < h; y++) {
        const row = layer?.[y];
        const o = y * w;
        if (!row) { for (let x = 0; x < w; x++) if (flat[o + x] !== undefined) return true; continue; }
        for (let x = 0; x < w; x++) if (row[x] !== flat[o + x]) return true;
    }
    return false;
}

/**
 * Instantánea de lo que determina el suelo dibujado.
 * @param {Object} state - gameState (map, doorLayer, roofLayer, windowLayer, currentMap, buildingVisibility)
 * @param {Object} extra - claves adicionales que invalidan (p. ej. { sprites, buildings })
 */
export function groundSnapshot(state, w, h, extra = {}) {
    const snap = { w, h, currentMap: state.currentMap, extra: { ...extra }, vis: visibilityKey(state), layers: {} };
    for (const k of LAYERS) snap.layers[k] = flatten(state[k], w, h);
    return snap;
}

/** ¿Sigue valiendo la instantánea para este estado? */
export function groundSnapshotValid(snap, state, w, h, extra = {}) {
    return groundSnapshotChange(snap, state, w, h, extra) === null;
}

/** Qué ha cambiado respecto a la instantánea (null si nada) */
export function groundSnapshotChange(snap, state, w, h, extra = {}) {
    if (!snap) return 'none';
    if (snap.w !== w || snap.h !== h) return 'size';
    if (snap.currentMap !== state.currentMap) return 'currentMap';
    for (const k of Object.keys(extra)) if (snap.extra[k] !== extra[k]) return k;
    if (Object.keys(snap.extra).length !== Object.keys(extra).length) return 'extra';
    if (snap.vis !== visibilityKey(state)) return 'buildingVisibility';
    for (const k of LAYERS) if (differs(state[k], snap.layers[k], w, h)) return k;
    return null;
}

function visibilityKey(state) {
    const v = state.buildingVisibility;
    if (!v) return '';
    let key = '';
    for (const id in v) if (v[id] === false) key += id + '|';
    return key;
}

export const CHUNK = 5; // casillas por lado de cada trozo que se pinta de una vez

/**
 * Caché del suelo: el mapa se pinta por trozos de CHUNK×CHUNK casillas, solo cuando se ven, y se
 * reutilizan mientras la instantánea siga valiendo (al cambiar de mapa no se pinta todo de golpe).
 * @param {Function} createCanvas - (w, h) => canvas
 */
export function createGroundCache(createCanvas) {
    let snap = null, canvas = null, water = null, dirty = null, cw = 0;
    return {
        /**
         * Devuelve { canvas, water, painted } con los trozos de [x0,x1)×[y0,y1) ya pintados.
         * paintTile(ctx, x, y) pinta la casilla; si es agua no la pinta y devuelve lo que haga falta
         * para pintarla (water[y * w + x]; el agua está animada y se pinta aparte cada fotograma).
         */
        get(state, w, h, T, extra, x0, y0, x1, y1, paintTile) {
            const change = canvas ? groundSnapshotChange(snap, state, w, h, extra) : 'none';
            if (change) {
                if (!canvas || canvas.width !== w * T || canvas.height !== h * T) canvas = createCanvas(w * T, h * T);
                const c = canvas.getContext('2d');
                c.setTransform(1, 0, 0, 1, 0, 0);
                c.clearRect(0, 0, canvas.width, canvas.height);
                c.imageSmoothingEnabled = false;
                water = new Array(w * h).fill(null);
                cw = Math.ceil(w / CHUNK);
                dirty = new Uint8Array(cw * Math.ceil(h / CHUNK)).fill(1);
                snap = groundSnapshot(state, w, h, extra);
            }
            let painted = 0;
            const cx0 = Math.max(0, Math.floor(x0 / CHUNK)), cy0 = Math.max(0, Math.floor(y0 / CHUNK));
            const cx1 = Math.min(cw - 1, Math.floor((x1 - 1) / CHUNK)), cy1 = Math.min(Math.ceil(h / CHUNK) - 1, Math.floor((y1 - 1) / CHUNK));
            for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
                if (!dirty[cy * cw + cx]) continue;
                dirty[cy * cw + cx] = 0; painted++;
                const c = canvas.getContext('2d');
                for (let y = cy * CHUNK; y < Math.min(h, cy * CHUNK + CHUNK); y++) {
                    for (let x = cx * CHUNK; x < Math.min(w, cx * CHUNK + CHUNK); x++) {
                        water[y * w + x] = paintTile(c, x, y) || null;
                    }
                }
            }
            return { canvas, water, painted, change };
        },
        invalidate() { snap = null; }
    };
}
