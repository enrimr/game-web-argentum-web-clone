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
