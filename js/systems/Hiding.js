/**
 * Hiding.js
 * 🥷 Ocultarse (habilidad HIDING): lo decide el servidor ('hide' → 'hide_result').
 * Mientras estás oculto los monstruos no te persiguen y los demás jugadores no te ven.
 * Moverte, atacar, lanzar hechizos o ponerte a trabajar te descubre ('player_hidden').
 */

import { gameState } from '../state.js';

/** ¿Está oculto el jugador local ahora mismo? */
export function isPlayerHidden(player = gameState.player, now = Date.now()) {
    return !!player?.isHidden && (!player.hiddenUntil || player.hiddenUntil > now);
}

const REVEAL_MESSAGES = {
    move: '👁️ Al moverte vuelves a ser visible.',
    attack: '👁️ Al atacar vuelves a ser visible.',
    work: '👁️ Al ponerte a trabajar vuelves a ser visible.',
    expired: '👁️ Ya no estás oculto.',
    manual: '👁️ Sales de las sombras.'
};

const FAIL_MESSAGES = {
    failed: '🥷 No consigues ocultarte. Inténtalo de nuevo.',
    dead: '👻 Como fantasma no puedes ocultarte.',
    cooldown: '🥷 Espera un momento antes de volver a intentarlo.'
};

/**
 * Pide al servidor ocultarse (o dejar de estarlo si ya lo estás).
 * @returns {string|null} mensaje para el chat si no se pudo pedir
 */
export function requestHide({ socket, player = gameState.player, online = gameState.isOnline } = {}) {
    if (!player) return null;
    if (player.isGhost) return FAIL_MESSAGES.dead;
    if (!online || !socket || !socket.isConnected) return '🥷 Ocultarse solo funciona en el modo online.';
    socket.requestHide();
    return null;
}

/**
 * Respuesta del servidor a 'hide'.
 * @returns {string} mensaje para el chat
 */
export function applyHideResult(data, player = gameState.player, now = Date.now()) {
    if (!player || !data) return '';
    if (data.success && data.hidden) {
        player.isHidden = true;
        player.hiddenUntil = now + (Number(data.durationMs) || 0);
        const secs = Math.round((Number(data.durationMs) || 0) / 1000);
        return `🥷 Te ocultas en las sombras${secs ? ` (${secs} s)` : ''}. Los monstruos no te ven; si te mueves o atacas, te descubren.`;
    }
    if (data.success && data.hidden === false) {
        player.isHidden = false;
        player.hiddenUntil = 0;
        return REVEAL_MESSAGES[data.reason] || REVEAL_MESSAGES.manual;
    }
    return FAIL_MESSAGES[data.reason] || FAIL_MESSAGES.failed;
}

/**
 * Aviso 'player_hidden' {socketId, hidden, reason}: otro jugador (o tú) se oculta o aparece.
 * @returns {string|null} mensaje para el chat si eras tú y dejas de estar oculto
 */
export function applyPlayerHidden(data, { mySocketId, player = gameState.player, onlinePlayers = gameState.onlinePlayers } = {}) {
    if (!data) return null;
    if (data.socketId === mySocketId) {
        if (data.hidden || !player?.isHidden) return null;
        player.isHidden = false;
        player.hiddenUntil = 0;
        // 'manual' ya lo cuenta hide_result
        return data.reason === 'manual' ? null : (REVEAL_MESSAGES[data.reason] || REVEAL_MESSAGES.expired);
    }
    const other = onlinePlayers?.get?.(data.socketId);
    if (other) other.isHidden = !!data.hidden;
    return null;
}

/** Botón de ocultarse del móvil: marcado mientras estás oculto */
export function updateHideButton(doc = document, hidden = isPlayerHidden()) {
    const btn = doc.querySelector('.touch-btn[data-action="hide"]');
    if (!btn) return;
    btn.classList.toggle('active', hidden);
    btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    const label = btn.querySelector('.action-label');
    if (label) label.textContent = hidden ? 'Visible' : 'Ocultar';
}
