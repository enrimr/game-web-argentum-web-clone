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
        const p = gameState.player;
        const made = Math.max(0, Math.floor(Number(data.made) || 0));
        const before = Number(p.skills?.[skill]) || 0;
        for (let i = 0; i < made; i++) gainSkill(p, skill, true, exp);
        const produced = Math.max(made, Math.floor(Number(data.produced) || 0));
        notify(`✅ Has hecho ${produced > 1 ? produced + ' × ' : ''}${NAME(data.result || recipe)}.`);
        const after = Number(p.skills?.[skill]) || 0;
        if (after > before) notify(`⭐ ¡Tu habilidad ha subido a nivel ${after}!`);
    }
    onDone?.(ok, data);
    return ok;
}
