/**
 * PoseSync.js
 * Poses de los personajes con los sprites de la propuesta 5: dormir, tocar el laúd y cabalgar
 * (navegar se deduce del agua). Se activan con /dormir, /tocar y /cabalgar; los demás las ven
 * por 'pose_state' → 'player_pose'. Los golpes se reenvían con 'attack_swing' → 'player_swing'
 * para que los demás vean la animación de ataque.
 */
export const POSES = ['sleep', 'play', 'ride'];
export const POSE_COMMANDS = {
    '/dormir': 'sleep', '/sleep': 'sleep',
    '/tocar': 'play', '/play': 'play',
    '/cabalgar': 'ride', '/montar': 'ride', '/ride': 'ride',
};
const POSE_MSG = {
    sleep: ['💤 Te echas a dormir.', '💤 Te despiertas.'],
    play: ['🎵 Tocas el laúd.', '🎵 Dejas de tocar.'],
    ride: ['🐎 Montas a caballo.', '🐎 Bajas del caballo.'],
};

/** Activa o quita una pose (la misma otra vez la quita). @returns {string} mensaje para el chat */
export function togglePose(player, pose) {
    if (!player || !POSES.includes(pose)) return '';
    if (player.isGhost) return '👻 Los fantasmas no pueden hacer eso.';
    const on = player.pose !== pose;
    player.pose = on ? pose : null;
    if (on) player.meditating = false;
    return POSE_MSG[pose][on ? 0 : 1];
}

/** Al moverse se deja de dormir y de tocar; a caballo se sigue montado */
export function poseAfterMove(pose) {
    return pose === 'ride' ? pose : null;
}

let lastPose = null, lastSocketId = null, lastSwing = 0;
/** Envía la pose si ha cambiado (o si ha cambiado el socket tras reconectar) */
export function syncPoseState(client, player, alive = true) {
    if (!client?.socket?.connected || !client.send) return false;
    const socketId = client.mySocketId || client.socket.id || null;
    if (socketId !== lastSocketId) { lastSocketId = socketId; lastPose = null; }
    const pose = alive && player && !player.isGhost && POSES.includes(player.pose) ? player.pose : null;
    let sent = false;
    if (pose !== lastPose) { lastPose = pose; client.send('pose_state', { pose }); sent = true; }
    const at = player?.animation?.attackAt || 0;
    if (at && at !== lastSwing) { lastSwing = at; client.send('attack_swing', { facing: player.facing || 'down' }); sent = true; }
    return sent;
}

/** Solo para tests */
export function resetPoseSync() { lastPose = null; lastSocketId = null; lastSwing = 0; }
