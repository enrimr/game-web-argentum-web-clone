/**
 * SyncedNPCs.js
 * Estado de muerte de los NPCs sincronizados con el servidor (partida online)
 */

import { gameState } from '../state.js';

/** ¿El servidor rechazó el ataque porque el NPC ya no está (muerto o inexistente)? */
export function isGoneNPCReason(reason) {
    return /ya está muerto|no encontrado/i.test(String(reason || ''));
}

/**
 * Marca un NPC del servidor como muerto y lo quita del mapa tras la animación.
 * Idempotente: se llama desde npc_died, npc_hp_changed (hp 0) y attack_npc_result.
 */
export function markSyncedNPCDead(instanceId, delayMs = 1000) {
    const npc = gameState.syncedNPCs && gameState.syncedNPCs.get(instanceId);
    if (!npc || npc.isAlive === false) return;
    npc.isAlive = false;
    npc.hp = 0;
    setTimeout(() => {
        // Solo borrar si sigue siendo el mismo objeto (no ha respawneado mientras tanto)
        if (gameState.syncedNPCs.get(instanceId) === npc) gameState.syncedNPCs.delete(instanceId);
    }, delayMs);
}
