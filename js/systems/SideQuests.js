/**
 * Misiones secundarias de los NPC dadores (idea de Zelda: Breath of the Wild).
 * Las lleva el servidor (calima-online-server/src/systems/SideQuests.js): manda `side_quests_update`
 * con todas las misiones y su estado (available | active | ready | done) y aquí se guarda en
 * gameState.sideQuests. Aceptar y cobrar se piden al servidor junto al NPC (`side_quest_accept`,
 * `side_quest_turn_in`); la respuesta llega en `side_quest_result`.
 *
 * Misiones de coleccionar (objective 'collect'): el progreso sale del inventario del jugador
 * (resolveQuest) y al canjearlas se manda el inventario; el servidor consume los objetos y da
 * la recompensa (p. ej. puntos de habilidad).
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { inventoryToServer } from './CharacterFormat.js';

const itemName = (itemId) => ITEM_TYPES[itemId]?.name || itemId;

/** Unidades de un objeto en el inventario del web ({ type, quantity }) */
export function countItem(itemId, inventory = gameState.player?.inventory) {
    if (!itemId || !Array.isArray(inventory)) return 0;
    return inventory.reduce((n, it) => n + (it && it.type === itemId ? Math.max(0, Number(it.quantity) || 0) : 0), 0);
}

/** Misión con el progreso de las de coleccionar calculado con el inventario (lista para canjear si ya hay todo) */
export function resolveQuest(q, inventory = gameState.player?.inventory) {
    if (!q || q.objective !== 'collect' || (q.status !== 'active' && q.status !== 'ready')) return q;
    const progress = Math.min(q.count, countItem(q.itemId, inventory));
    return { ...q, progress, status: progress >= q.count ? 'ready' : 'active' };
}

export function formatQuestReward(reward) {
    if (!reward) return '';
    const parts = [];
    if (reward.gold) parts.push(`${reward.gold} oro`);
    if (reward.experience) parts.push(`${reward.experience} EXP`);
    if (reward.skillPoints) parts.push(`${reward.skillPoints} ${reward.skillPoints === 1 ? 'punto' : 'puntos'} de habilidad`);
    for (const it of reward.items || []) parts.push(`${it.quantity}x ${it.name || itemName(it.itemId)}`);
    return parts.join(', ');
}

/** Misiones que da un NPC (por su id de dador) */
export function questsForGiver(giverId, quests = gameState.sideQuests) {
    if (!giverId || !Array.isArray(quests)) return [];
    return quests.filter(q => q.giverId === giverId).map(q => resolveQuest(q));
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
    return Array.isArray(quests) ? quests.map(q => resolveQuest(q)).filter(q => q.status === 'active' || q.status === 'ready') : [];
}

/** Lo que hay que entregar en una misión de coleccionar («5x Piel»), o '' */
export function questDeliveryText(q) {
    return q?.objective === 'collect' ? `${q.count}x ${itemName(q.itemId)}` : '';
}

export function questProgressText(q) {
    if (q.status === 'ready' && q.objective === 'collect') return `${q.label}: ${q.count}/${q.count} — llévaselas a ${q.giverName} para canjearlas`;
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
        const p = gameState.player;
        if (p && Number.isFinite(Number(data.skillPoints))) p.skillPoints = Math.max(0, Math.floor(Number(data.skillPoints)));
        if (data.consumed) say('system', `🎒 Entregas ${data.consumed.quantity}x ${itemName(data.consumed.itemId)}.`);
        say('system', `🏆 ¡Misión «${data.name}» completada! +${formatQuestReward(data.reward)}`);
        if (data.reward?.skillPoints) say('system', `✨ Tienes ${p?.skillPoints ?? data.skillPoints} puntos de habilidad para repartir (ventana de Habilidades).`);
        if (data.lostItems?.length) say('system', '🎒 Tu inventario está lleno: parte de la recompensa se ha perdido.');
    }
}

function send(event, payload, socket) {
    if (!gameState.isOnline || !socket) return false;
    socket.emit(event, payload);
    return true;
}
export const requestAcceptQuest = (questId, socket) => send('side_quest_accept', { questId }, socket);
/** Cobrar / canjear. En las de coleccionar va el inventario actual para que el servidor vea lo reunido. */
export function requestTurnInQuest(questId, socket) {
    const q = Array.isArray(gameState.sideQuests) ? gameState.sideQuests.find(x => x.id === questId) : null;
    const payload = q?.objective === 'collect' ? { questId, inventory: inventoryToServer(gameState.player?.inventory) } : { questId };
    return send('side_quest_turn_in', payload, socket);
}
