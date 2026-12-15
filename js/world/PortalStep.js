/**
 * PortalStep.js
 * Teletransporte al pisar un portal (como en Godot): sin pulsar ESPACIO.
 * Solo salta cuando el jugador LLEGA a la casilla del portal (no si ya estaba encima,
 * p. ej. al aparecer o tras cancelar), para no rebotar entre portales.
 */

/** Portal en (x, y) de una lista de objetos, o null */
export function getPortalAt(objects, x, y) {
    if (!Array.isArray(objects)) return null;
    return objects.find(o => o && o.type === 'portal' && o.x === x && o.y === y) || null;
}

/**
 * Crea un detector de pisadas sobre portales.
 * @returns {(state: {currentMap: string, player: {x:number,y:number}, objects: Array}) => Object|null}
 *          Devuelve el portal pisado en este paso o null.
 */
export function createPortalStepDetector() {
    let last = null; // { map, x, y }
    return function check(state) {
        const { x, y } = state.player;
        const map = state.currentMap;
        // Solo cuenta un paso dentro del mismo mapa: aparecer en un mapa nuevo no es pisar
        const stepped = !!last && last.map === map && (last.x !== x || last.y !== y);
        last = { map, x, y };
        return stepped ? getPortalAt(state.objects, x, y) : null;
    };
}

/** "… Niveles 9-12." -> { min: 9, max: 12 } (o null si la descripción no lo indica) */
export function parseLevelRange(description) {
    const m = /Niveles?\s+(\d+)\s*-\s*(\d+)/i.exec(description || '');
    return m ? { min: Number(m[1]), max: Number(m[2]) } : null;
}

/** Diferencia de niveles a partir de la cual se avisa antes de cruzar un portal */
export const PORTAL_DANGER_LEVEL_GAP = 3;
/** Diferencia de niveles a partir de la cual la zona se considera letal (aviso más fuerte) */
export const PORTAL_LETHAL_LEVEL_GAP = 6;

/**
 * Aviso si el mapa destino es demasiado peligroso para el nivel del jugador, o null.
 * @param {{name?: string, description?: string}} targetMap - Datos del mapa destino
 * @param {number} playerLevel
 */
export function portalDangerWarning(targetMap, playerLevel) {
    const range = parseLevelRange(targetMap?.description);
    const level = Number(playerLevel) || 1;
    if (!range || range.min - level < PORTAL_DANGER_LEVEL_GAP) return null;
    const name = (targetMap.name || 'ese mapa').replace(/^[^\p{L}\p{N}]+/u, '');
    if (range.min - level >= PORTAL_LETHAL_LEVEL_GAP) {
        return `💀 ZONA LETAL: ${name} tiene enemigos de nivel ${range.min}-${range.max} y tú eres nivel ${level}. Lo más probable es que mueras nada más llegar. Vuelve a pisar el portal (o pulsa ACCIÓN sobre él) si aun así quieres viajar.`;
    }
    return `⚠️ Cuidado: ${name} tiene enemigos de nivel ${range.min}-${range.max} y tú eres nivel ${level}. Vuelve a pisar el portal (o pulsa ACCIÓN sobre él) si quieres viajar igualmente.`;
}

/**
 * Puerta de confirmación: el primer intento de cruzar un portal peligroso solo avisa;
 * el siguiente intento sobre el mismo portal deja pasar.
 * @param {(mapId: string) => object} getMapInfo - Devuelve {name, description} del mapa
 * @param {(msg: string) => void} warn
 */
export function createPortalDangerGate(getMapInfo, warn) {
    let pending = null;
    return function allow(portal, playerLevel) {
        const key = portal ? `${portal.targetMap}@${portal.x},${portal.y}` : null;
        const msg = portal ? portalDangerWarning(getMapInfo(portal.targetMap), playerLevel) : null;
        if (!msg || pending === key) { pending = null; return true; }
        pending = key;
        warn(msg);
        return false;
    };
}
