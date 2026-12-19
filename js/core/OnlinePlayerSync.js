/**
 * OnlinePlayerSync.js
 * Rendimiento con muchos jugadores online:
 * - Los `player_moved` del servidor se encolan y se aplican una sola vez por fotograma
 *   (si un jugador manda varios pasos entre dos fotogramas, solo cuenta el último).
 * - Solo se interpolan y se pintan los jugadores que están dentro de la vista; los que
 *   están fuera saltan directamente a su destino (nadie los ve moverse).
 */

// socketId -> última posición recibida en este fotograma
const pendingMoves = new Map();

/** Guardar el último movimiento de un jugador (se aplica en el próximo fotograma) */
export function queuePlayerMove(socketId, position) {
    if (socketId == null || !position) return;
    pendingMoves.set(socketId, position);
}

/** Número de movimientos pendientes (para tests/depuración) */
export function pendingMoveCount() {
    return pendingMoves.size;
}

/** Descartar movimientos pendientes (p. ej. al cambiar de mapa) */
export function clearPendingMoves() {
    pendingMoves.clear();
}

/**
 * Aplicar los movimientos pendientes (una vez por fotograma)
 * @param {Map} onlinePlayers
 * @returns {number} movimientos aplicados
 */
export function flushPlayerMoves(onlinePlayers) {
    if (pendingMoves.size === 0) return 0;
    let applied = 0;
    if (onlinePlayers) {
        for (const [socketId, pos] of pendingMoves) {
            const player = onlinePlayers.get(socketId);
            if (!player) continue;
            player.updatePosition(pos.x, pos.y, pos.heading);
            applied++;
        }
    }
    pendingMoves.clear();
    return applied;
}

/**
 * ¿Está el jugador dentro de la vista? Se mira tanto su posición dibujada como su destino,
 * con un margen de una casilla para que no aparezca/desaparezca de golpe en el borde.
 */
export function isPlayerInView(player, camera, viewWidth, viewHeight, margin = 1) {
    if (!player || !camera) return false;
    const inside = (x, y) => x > camera.x - 1 - margin && x < camera.x + viewWidth + margin &&
        y > camera.y - 1 - margin && y < camera.y + viewHeight + margin;
    return inside(player.x, player.y) || inside(player.targetX ?? player.x, player.targetY ?? player.y);
}

/**
 * Jugadores online que hay que pintar: mismo mapa, no ocultos y dentro de la vista
 * @returns {Array<[string, Object]>}
 */
export function getVisibleOnlinePlayers(onlinePlayers, { currentMap, camera, viewWidth, viewHeight }) {
    const out = [];
    if (!onlinePlayers) return out;
    for (const entry of onlinePlayers) {
        const player = entry[1];
        if (player.map !== currentMap || player.isHidden) continue;
        if (!isPlayerInView(player, camera, viewWidth, viewHeight, 0)) continue;
        out.push(entry);
    }
    return out;
}

/**
 * Actualizar las posiciones de los jugadores online (una vez por fotograma):
 * aplica la cola, interpola a los visibles y hace saltar a destino al resto.
 * @returns {{ applied: number, interpolated: number, snapped: number }}
 */
export function updateOnlinePlayers(onlinePlayers, { currentMap, camera, viewWidth, viewHeight }) {
    const applied = flushPlayerMoves(onlinePlayers);
    let interpolated = 0;
    let snapped = 0;
    if (!onlinePlayers) return { applied, interpolated, snapped };
    for (const player of onlinePlayers.values()) {
        if (player.x === player.targetX && player.y === player.targetY) continue;
        if (player.map === currentMap && isPlayerInView(player, camera, viewWidth, viewHeight)) {
            player.update();
            interpolated++;
        } else {
            player.x = player.targetX;
            player.y = player.targetY;
            snapped++;
        }
    }
    return { applied, interpolated, snapped };
}
