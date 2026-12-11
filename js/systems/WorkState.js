/**
 * WorkState.js
 * Estado visual "trabajando" del jugador local (herramienta en mano + animación)
 * y su sincronización para que los demás jugadores online también lo vean.
 */

import { gameState } from '../state.js';

let localWork = null;
let stopTimer = null;

function send(work) {
    if (!gameState.isOnline) return;
    import('../api/SocketClient.js')
        .then(({ default: socketClient }) => socketClient.sendWorkState?.(work))
        .catch(() => {});
}

/**
 * Empieza a mostrar la animación de trabajo.
 * @param {Object} work - { tool, resource, targetX?, targetY? }
 * @param {number} [durationMs] - si se indica, se para sola pasado ese tiempo
 */
export function startWork({ tool, resource, targetX, targetY }, durationMs) {
    const p = gameState.player;
    if (!tool || !p) return null;
    const dirX = targetX !== undefined ? Math.sign(targetX - p.x) : (p.direction === 'left' ? -1 : 1);
    const dirY = targetY !== undefined ? Math.sign(targetY - p.y) : 0;
    localWork = { tool, resource: resource || null, dirX: dirX || 1, dirY, startTime: Date.now() };
    send({ tool: localWork.tool, resource: localWork.resource, dirX: localWork.dirX, dirY });
    clearTimeout(stopTimer);
    stopTimer = durationMs ? setTimeout(stopWork, durationMs) : null;
    return localWork;
}

export function stopWork() {
    clearTimeout(stopTimer);
    stopTimer = null;
    if (!localWork) return;
    localWork = null;
    send(null);
}

/**
 * Marca que el trabajo actual ha dado fruto (p. ej. se ha pescado algo),
 * para mostrar el icono de captura. También se avisa a los demás jugadores.
 */
export function markWorkSuccess() {
    if (!localWork) return;
    localWork.successAt = Date.now();
    send({ tool: localWork.tool, resource: localWork.resource, dirX: localWork.dirX, dirY: localWork.dirY, caught: true });
}

export function getLocalWork() {
    return localWork;
}
