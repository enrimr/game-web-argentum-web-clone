/**
 * PoseSync.js
 * Poses de los personajes con los sprites de la propuesta 5: dormir, tocar el laúd, cabalgar y
 * descansar junto a la hoguera (navegar se deduce del agua). Se activan con /dormir, /tocar y
 * /cabalgar (hace falta un caballo, objeto HORSE, y se anda más rápido; /tocar pide un laúd, LUTE); «rest» la pone el
 * descanso en una hoguera (js/systems/Bonfire.js) y se quita al moverse. Los demás las ven
 * por 'pose_state' → 'player_pose'. Los golpes se reenvían con 'attack_swing' → 'player_swing'
 * para que los demás vean la animación de ataque.
 */
export const POSES = ['sleep', 'play', 'ride', 'rest'];
/** Objeto «Caballo» (mismo id en el servidor, src/systems/PoseState.js) */
export const HORSE_ITEM = 'HORSE';
/** A caballo se anda así de rápido (divide el retardo entre pasos) */
export const HORSE_SPEED = 1.6;

/** ¿Lleva un caballo en el inventario? */
export function hasHorse(player) {
    return hasItem(player, HORSE_ITEM);
}

/** 🌊 Objeto «Caballito de mar» (mismo id en el servidor): montura del tritón, solo en el agua */
export const SEAHORSE_ITEM = 'SEAHORSE';
export function hasSeahorse(player) {
    return hasItem(player, SEAHORSE_ITEM) && String(player?.race || '').toLowerCase() === 'triton';
}
/** ¿Tiene montura para el terreno? En el agua, caballito de mar; en tierra, caballo */
export function hasMountFor(player, onWater) {
    return onWater ? hasSeahorse(player) : hasHorse(player);
}

/** Objeto «Laúd» (mismo id en el servidor): sin él no se puede tocar */
export const LUTE_ITEM = 'LUTE';
/** ¿Lleva un laúd en el inventario? */
export function hasLute(player) {
    return hasItem(player, LUTE_ITEM);
}

function hasItem(player, id) {
    return (player?.inventory || []).some(it => it && (it.type || it.itemType || it.itemId) === id && (it.quantity ?? 1) > 0);
}

/** Mensaje si falta el objeto de la pose (también lo usa el rechazo del servidor) */
export const POSE_MISSING_MSG = {
    no_horse: '🐎 No tienes caballo. Cómpralo al Mercader general o doma uno salvaje (habilidad Domar).',
    no_lute: '🎵 No tienes laúd. El Mercader general vende laúdes.',
};

/**
 * Botones de pose en móvil: dormir siempre; tocar y cabalgar solo si llevas laúd o caballo.
 * @returns {string[]} poses cuyo botón se ve
 */
export function availablePoseButtons(player) {
    if (!player || player.isGhost) return [];
    const out = ['sleep'];
    if (hasLute(player)) out.push('play');
    if (hasHorse(player) || hasSeahorse(player)) out.push('ride');
    return out;
}

/** Retardo entre pasos: a caballo (y fuera del agua) se anda más rápido */
export function moveDelayFor(player, base, sailing = false) {
    // En el agua solo se va montado en el caballito de mar (el tritón), nunca en la barca
    return player?.pose === 'ride' && !player.isGhost && (!sailing || hasSeahorse(player)) ? base / HORSE_SPEED : base;
}

/** Si ha vendido o perdido el caballo, se baja. @returns {boolean} true si lo ha bajado */
export function dismountIfNoHorse(player, onWater = false) {
    if (player?.pose !== 'ride' || hasMountFor(player, onWater)) return false;
    player.pose = null;
    return true;
}
export const POSE_COMMANDS = {
    '/dormir': 'sleep', '/sleep': 'sleep',
    '/tocar': 'play', '/play': 'play',
    '/cabalgar': 'ride', '/montar': 'ride', '/ride': 'ride',
};
const POSE_MSG = {
    sleep: ['💤 Te echas a dormir.', '💤 Te despiertas.'],
    play: ['🎵 Tocas el laúd.', '🎵 Dejas de tocar.'],
    ride: ['🐎 Montas a caballo: ahora andas más rápido.', '🐎 Bajas del caballo.'],
    rest: ['🔥 Te sientas junto al fuego.', '🔥 Te levantas.'],
};

/**
 * Activa o quita una pose (la misma otra vez la quita). @returns {string} mensaje para el chat
 * @param {{ sailing?: boolean }} [opts] sailing: está en el agua (no se puede montar)
 */
export function togglePose(player, pose, opts = {}) {
    if (!player || !POSES.includes(pose)) return '';
    if (player.isGhost) return '👻 Los fantasmas no pueden hacer eso.';
    const on = player.pose !== pose;
    // 🌊 Tritón en el agua: monta su caballito de mar
    if (on && pose === 'ride' && opts.swimming) {
        if (!hasSeahorse(player)) return '🌊 No tienes caballito de mar. Doma uno salvaje en el mar (habilidad Domar).';
        player.pose = 'ride'; player.meditating = false;
        return '🌊 Montas tu caballito de mar: ahora nadas más rápido.';
    }
    if (on && pose === 'ride' && !opts.sailing && !hasHorse(player) && hasSeahorse(player)) return '🌊 El caballito de mar solo nada por el mar: métete en el agua para montarlo.';
    if (on && pose === 'ride' && !hasHorse(player)) return POSE_MISSING_MSG.no_horse;
    if (on && pose === 'play' && !hasLute(player)) return POSE_MISSING_MSG.no_lute;
    if (on && pose === 'ride' && opts.sailing) return '🐎 No puedes montar a caballo en la barca.';
    player.pose = on ? pose : null;
    if (on) player.meditating = false;
    return POSE_MSG[pose][on ? 0 : 1];
}

/** Al moverse se deja de dormir, tocar o descansar; a caballo se sigue montado */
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
