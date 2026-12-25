/**
 * Misiones secundarias de los NPC dadores (idea de Zelda: Breath of the Wild).
 * Las lleva el servidor (calima-online-server/src/systems/SideQuests.js): manda `side_quests_update`
 * con todas las misiones y su estado (available | active | ready | done) y aquí se guarda en
 * gameState.sideQuests. Aceptar y cobrar se piden al servidor junto al NPC (`side_quest_accept`,
 * `side_quest_turn_in`); la respuesta llega en `side_quest_result`.
 */
import { gameState } from '../state.js';

export function formatQuestReward(reward) {
    if (!reward) return '';
    const parts = [];
    if (reward.gold) parts.push(`${reward.gold} oro`);
    if (reward.experience) parts.push(`${reward.experience} EXP`);
    for (const it of reward.items || []) parts.push(`${it.quantity}x ${it.name || it.itemId}`);
    return parts.join(', ');
}

/** Misiones que da un NPC (por su id de dador) */
export function questsForGiver(giverId, quests = gameState.sideQuests) {
    if (!giverId || !Array.isArray(quests)) return [];
    return quests.filter(q => q.giverId === giverId);
}

/**
 * Indicador sobre la cabeza del NPC: 'ready' (? dorado: vuelve a cobrar), 'available' (! amarillo:
 * tiene un encargo para ti) o null (nada pendiente: encargo en curso o ya completado).
 */
export function giverIndicator(giverId, quests = gameState.sideQuests) {
    const list = questsForGiver(giverId, quests);
    if (list.some(q => q.status === 'ready')) return 'ready';
    if (list.some(q => q.status === 'available')) return 'available';
    return null;
}

/** Misiones en curso o por cobrar (para la ventana de Misiones) */
export function trackedSideQuests(quests = gameState.sideQuests) {
    return Array.isArray(quests) ? quests.filter(q => q.status === 'active' || q.status === 'ready') : [];
}

export function questProgressText(q) {
    if (q.status === 'ready') return `${q.label}: ${q.count}/${q.count} — vuelve con ${q.giverName}`;
    return `${q.label}: ${Math.min(q.progress || 0, q.count)}/${q.count}`;
}

/** Procesa side_quests_update: guarda el estado y avisa en el chat del progreso */
export function handleSideQuestsUpdate(data, say) {
    if (!data || !Array.isArray(data.quests)) return;
    gameState.sideQuests = data.quests;
    if (!say) return;
    for (const id of data.progressed || []) {
        const q = data.quests.find(x => x.id === id);
        if (!q) continue;
        if ((data.ready || []).includes(id)) say('system', `📜 ¡Encargo cumplido: «${q.name}»! Vuelve con ${q.giverName} para cobrar.`);
        else say('system', `📜 ${q.name} — ${questProgressText(q)}`);
    }
}

/** Procesa side_quest_result (aceptar / cobrar) */
export function handleSideQuestResult(data, say) {
    if (!data || !say) return;
    if (!data.success) { say('system', `❌ ${data.reason || 'No se pudo completar la acción'}`); return; }
    if (data.action === 'accepted') say('system', `📜 Misión aceptada: «${data.name}». Ábrela en Misiones para ver tu progreso.`);
    if (data.action === 'completed') {
        say('system', `🏆 ¡Misión «${data.name}» completada! +${formatQuestReward(data.reward)}`);
        if (data.lostItems?.length) say('system', '🎒 Tu inventario está lleno: parte de la recompensa se ha perdido.');
    }
}

function send(event, questId, socket) {
    if (!gameState.isOnline || !socket) return false;
    socket.emit(event, { questId });
    return true;
}
export const requestAcceptQuest = (questId, socket) => send('side_quest_accept', questId, socket);
export const requestTurnInQuest = (questId, socket) => send('side_quest_turn_in', questId, socket);
