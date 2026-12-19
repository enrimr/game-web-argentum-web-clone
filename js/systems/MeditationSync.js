/**
 * MeditationSync.js
 * Sincroniza el estado "meditando" del jugador local para que los demás jugadores
 * online vean su aura de meditación (más grande cuanto más nivel de Meditación).
 *
 * La meditación se activa/desactiva desde muchos sitios (botón, moverse, maná lleno, morir...),
 * así que en vez de avisar en cada uno se comprueba en cada frame y solo se envía cuando cambia.
 */

let lastKey = 'off';
let lastSocketId = null;

/** Lo que hay que mandar al servidor: { level } si medita, null si no */
export function meditationPayload(player, alive = true) {
    if (!player || !player.meditating || !alive) return null;
    const level = Math.round(Number(player.skills?.MEDITATE) || 0);
    return { level: Math.max(0, Math.min(100, level)) };
}

/**
 * Envía 'meditate_state' si ha cambiado desde el último envío (o si ha cambiado el socket,
 * p. ej. tras reconectar, porque el servidor empieza de cero).
 * @returns {boolean} true si ha enviado algo
 */
export function syncMeditationState(client, player, alive = true) {
    if (!client?.socket?.connected || !client.sendMeditationState) return false;
    const payload = meditationPayload(player, alive);
    const key = payload ? `on:${payload.level}` : 'off';
    const socketId = client.mySocketId || client.socket.id || null;
    if (socketId !== lastSocketId) {
        lastSocketId = socketId;
        lastKey = 'off'; // el servidor no sabe nada de este socket todavía
    }
    if (key === lastKey) return false;
    lastKey = key;
    client.sendMeditationState(payload);
    return true;
}

/** Solo para tests */
export function resetMeditationSync() {
    lastKey = 'off';
    lastSocketId = null;
}
