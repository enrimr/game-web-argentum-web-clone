/**
 * ServerEconomy.js
 * En el modo online, compras (shop_buy), fabricación (craft_item) y recolección (gather_attempt)
 * las hace el servidor: el navegador solo pide la acción y copia el inventario y el oro que le devuelve.
 * (La herrería va aparte con smith_craft, ver ProfessionCrafting.js.)
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import socketClient from '../api/SocketClient.js';
import { SKILLS, SERVER_SKILL_KEYS } from './Skills.js';
import { reconcileSkill, resetPredictions } from './SkillPrediction.js';

export const SERVER_TIMEOUT_MS = 8000;

/** Socket conectado si estamos en el modo online, o null */
export function onlineSocket() {
    const s = socketClient?.socket;
    return gameState.isOnline && s && s.connected ? s : null;
}

/** Copia inventario y oro que manda el servidor */
export function applyServerState(data) {
    const p = gameState.player;
    if (!p || !data) return;
    if (Array.isArray(data.inventory)) p.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    if (Number.isFinite(Number(data.gold))) p.gold = Math.max(0, Math.floor(Number(data.gold)));
}

/**
 * Pide una acción al servidor y espera `<event>` ok o `<event>_failed`.
 * @returns {Promise<{ ok: boolean, data: object }>} (ok=false, data.reason='timeout' si no contesta)
 */
export function requestServer(socket, event, okEvent, payload) {
    const failEvent = `${event}_failed`;
    return new Promise(resolve => {
        let timer = null;
        const done = (ok, data) => {
            clearTimeout(timer);
            socket.off(okEvent, onOk);
            socket.off(failEvent, onFail);
            if (data && data.reason !== 'timeout') applyServerState(data);
            resolve({ ok, data: data || {} });
        };
        const onOk = data => done(true, data);
        const onFail = data => done(false, data);
        socket.on(okEvent, onOk);
        socket.on(failEvent, onFail);
        timer = setTimeout(() => done(false, { reason: 'timeout' }), SERVER_TIMEOUT_MS);
        socket.emit(event, { ...payload, inventory: inventoryToServer(gameState.player?.inventory) });
    });
}

const NAME = id => ITEM_TYPES[id]?.name || id;

/** Mensaje para un *_failed del servidor */
export function serverFailMessage(data) {
    switch (data?.reason) {
        case 'ghost': return '👻 Los fantasmas no pueden hacer eso.';
        case 'no_gold': return `❌ El servidor no lo acepta: no tienes suficiente oro (necesitas ${data.cost}).`;
        case 'no_stock': return `❌ Al mercader no le quedan suficientes (tiene ${Number(data.have) || 0}).`;
        case 'not_bought': return '❌ El servidor no lo acepta: ningún mercader a tu lado compra eso.';
        case 'no_items': return '❌ El servidor no ve esos objetos en tu inventario.';
        case 'no_resource': return '❌ El servidor no ve ese recurso ahí.';
        case 'not_sold': return '❌ El servidor no lo acepta: no estás junto a un mercader que venda eso.';
        case 'full': return '🎒 No tienes sitio en el inventario.';
        case 'low_skill': return `❌ El servidor no lo acepta: necesitas nivel ${data.need} (tienes ${data.have}).`;
        case 'no_materials': return `❌ El servidor no lo acepta: no tienes materiales para ${NAME(data.recipe)}.`;
        case 'no_tool': return '❌ El servidor no ve la herramienta equipada.';
        case 'too_far': return '🚶 El servidor no te ve junto al recurso.';
        case 'no_water': return '🎣 El servidor no ve agua ahí.';
        case 'depleted': return '💀 Este recurso está agotado.';
        case 'too_fast': return '⏳ Demasiado rápido.';
        case 'timeout': return '⌛ El servidor no ha contestado.';
        default: return '❌ El servidor no lo ha aceptado.';
    }
}

/**
 * Nivel de profesión que manda el servidor (training: { skill, level, exp, levelsGained }):
 * en el modo online las profesiones las sube el servidor y la web solo copia el resultado.
 * @returns {boolean} true si ha subido de nivel
 */
export function applyServerTraining(training, notify) {
    const p = gameState.player;
    if (!p || !training?.skill || !Number.isFinite(Number(training.level))) return false;
    const skill = training.skill;
    p.skills = p.skills || {};
    p.skillExp = p.skillExp || {};
    const before = Number(p.skills[skill]) || 0;
    // Valor del servidor + lo estimado en local que aún no ha contado (SkillPrediction.js)
    const { level } = reconcileSkill(skill, training.level, training.exp, training.times);
    const up = level > before;
    if (up && notify) notify('system', `⭐ ¡Tu habilidad ${SKILLS[skill]?.name || skill} ha subido a nivel ${level}!`);
    return up;
}

/**
 * Skills guardadas que manda el servidor al entrar (skills_sync): en el modo online todas las sube
 * el servidor, así que se copian tal cual (también los puntos de habilidad sin gastar).
 */
export function applySkillsSync(data) {
    const p = gameState.player;
    if (!p || !data) return;
    resetPredictions();
    p.skills = p.skills || {};
    p.skillExp = p.skillExp || {};
    const saved = data.skills || {};
    for (const [local, server] of Object.entries(SERVER_SKILL_KEYS)) {
        const v = Math.max(1, Math.min(100, Math.floor(Number(saved[server]) || 0)));
        p.skills[local] = v;
        p.skills[server] = v;
        const xp = Number(data.skillExp?.[server]);
        p.skillExp[local] = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
    }
    if (Number.isFinite(Number(data.skillPoints))) p.skillPoints = Math.max(0, Math.floor(Number(data.skillPoints)));
}

/** Exp de skills que manda el servidor por su cuenta (skill_training: navegar, golpes de la mascota) */
export function applySkillTrainings(data, notify) {
    let up = false;
    for (const t of Array.isArray(data?.trainings) ? data.trainings : []) up = applyServerTraining(t, notify) || up;
    return up;
}

/** Gasta un punto de habilidad en el servidor; resuelve con skill_point_result */
export function requestSpendSkillPoint(skill) {
    const socket = onlineSocket();
    if (!socket) return Promise.resolve(null);
    return new Promise(resolve => {
        const done = data => { clearTimeout(timer); socket.off('skill_point_result', done); resolve(data); };
        const timer = setTimeout(() => { socket.off('skill_point_result', done); resolve({ success: false, reason: 'timeout' }); }, SERVER_TIMEOUT_MS);
        socket.on('skill_point_result', done);
        socket.emit('spend_skill_point', { skill });
    });
}

/** Existencias del mercader que manda el servidor ({ itemId: cantidad }) */
export function applyMerchantStock(merchant, stock) {
    if (!merchant || !Array.isArray(merchant.inventory) || !stock) return;
    for (const item of merchant.inventory) {
        const n = Number(stock[item.itemType]);
        if (Number.isFinite(n)) item.quantity = Math.max(0, Math.floor(n));
    }
}

/**
 * Fabricación online (sastre, cocinero, alquimista, carpintero y serrucho): la hace el servidor.
 * Al volver, la skill sube en local por cada unidad hecha (exp de la receta), como offline.
 * @param {{ profession: string, recipe: string, qty: number, skill: string, exp: number, gainSkill: Function, notify: Function, onDone?: Function }} o
 */
export async function serverCraft(socket, { profession, recipe, qty, skill, exp, gainSkill, notify, onDone }) {
    const { ok, data } = await requestServer(socket, 'craft_item', 'item_crafted', {
        profession, recipe, qty: Math.max(1, Math.floor(Number(qty) || 1))
    });
    if (!ok) {
        notify(serverFailMessage({ ...data, recipe }));
    } else {
        const made = Math.max(0, Math.floor(Number(data.made) || 0));
        const produced = Math.max(made, Math.floor(Number(data.produced) || 0));
        notify(`✅ Has hecho ${produced > 1 ? produced + ' × ' : ''}${NAME(data.result || recipe)}.`);
        // El nivel lo sube el servidor (exp de la receta por unidad hecha)
        if (applyServerTraining(data.training)) notify(`⭐ ¡Tu habilidad ha subido a nivel ${data.training.level}!`);
    }
    onDone?.(ok, data);
    return ok;
}
