/**
 * Ataque a guardias de ciudad en partida online (como en Godot).
 *
 * En la web el botón de acción (ESPACIO / botón táctil) sirve para HABLAR con
 * cualquier NPC, guardias incluidos. Para ATACAR a un guardia se hace clic/toque
 * sobre él: cuerpo a cuerpo si está al lado, con arco si lo llevas equipado, o
 * caminando hasta él. El primer clic de un ciudadano solo avisa (te volverías
 * criminal) y el segundo confirma, igual que el aviso de Godot.
 */
import { gameState } from '../state.js';
import { addChatMessage } from '../ui/UI.js';
import { inputHint } from '../ui/inputHints.js';
import { isServerGuard, serverGuardId } from '../systems/MagicSystem.js';
import socketClient from '../api/SocketClient.js';

const CITIZEN_THRESHOLD = 20; // igual que CRIMINALITY_CONFIG.CITIZEN_THRESHOLD
let warnedGuard = null;

export { isServerGuard };

/** Reinicia el aviso (tests) */
export function resetGuardWarning() {
    warnedGuard = null;
}

/**
 * Clic/toque en un guardia del servidor.
 * @param {Object} guard - NPC guardia (de gameState.npcs)
 * @param {Object} opts - { hasRanged: bool, moveTo: fn(x, y, guard), face: fn(x, y) }
 * @returns {'warned'|'melee'|'ranged'|'move'|'ghost'}
 */
export function attackGuardFromClick(guard, opts = {}) {
    const player = gameState.player;
    if (player.isGhost) {
        addChatMessage('system', '👻 Como fantasma no puedes atacar.');
        return 'ghost';
    }
    if ((player.criminalStatus || 0) < CITIZEN_THRESHOLD && warnedGuard !== guard) {
        warnedGuard = guard;
        addChatMessage('system', `⚠️ ADVERTENCIA: Atacar a ${guard.name || 'un guardia'} te convertirá en criminal! Toca de nuevo para confirmar.`);
        addChatMessage('system', `💬 Para hablar con el guardia, míralo y usa ${inputHint('el botón de acción (ESPACIO)', 'el botón ACCIÓN')}.`);
        return 'warned';
    }

    const dist = Math.abs(guard.x - player.x) + Math.abs(guard.y - player.y);
    const position = { x: player.x, y: player.y };
    if (opts.hasRanged) {
        opts.face && opts.face(guard.x, guard.y);
        socketClient.attackNPC(serverGuardId(guard), 'ranged', position);
        return 'ranged';
    }
    if (dist === 1) {
        opts.face && opts.face(guard.x, guard.y);
        socketClient.attackNPC(serverGuardId(guard), 'melee', position);
        return 'melee';
    }
    opts.moveTo && opts.moveTo(guard.x, guard.y, guard);
    addChatMessage('system', `🎯 Objetivo: ${guard.name || 'guardia'}`);
    return 'move';
}

/** Al llegar junto al guardia tras caminar hasta él: golpe cuerpo a cuerpo */
export function meleeGuardOnArrival(guard) {
    if (!isServerGuard(guard)) {
        addChatMessage('system', '❌ El guardia ya no está disponible');
        return false;
    }
    const player = gameState.player;
    if (Math.abs(guard.x - player.x) + Math.abs(guard.y - player.y) !== 1) {
        addChatMessage('system', '❌ El guardia se ha movido, ya no está en rango');
        return false;
    }
    socketClient.attackNPC(serverGuardId(guard), 'melee', { x: player.x, y: player.y });
    return true;
}
