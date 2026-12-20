/**
 * Estado de los guardias online que manda el servidor (ver Game.js: guards_state / npc_status_changed)
 */
import { gameState } from '../state.js';

/** ¿Está paralizado este guardia según el servidor? (ver Game.js, npc_status_changed) */
export function isGuardParalyzed(npc, now = Date.now()) {
    const map = gameState.paralyzedGuards;
    if (!map || npc.mapIndex === undefined || !String(npc.type).startsWith('guard')) return false;
    const until = map.get(`${npc.currentMap || gameState.currentMap}:${npc.mapIndex}`);
    return !!until && until > now;
}

/** ¿Está envenenado este guardia según el servidor? (ver Game.js, npc_status_changed) */
export function isGuardPoisoned(npc) {
    const set = gameState.poisonedGuards;
    if (!set || npc.mapIndex === undefined || !String(npc.type).startsWith('guard')) return false;
    return set.has(`${npc.currentMap || gameState.currentMap}:${npc.mapIndex}`);
}
