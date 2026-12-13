/**
 * Lingotes en el suelo en el modo online.
 *
 * Los lingotes solo salen de la fundición del servidor, que no acepta más de los que tiene guardados.
 * Como el suelo solo existe en el navegador, al tirarlos se lo decimos al servidor (ground_drop): los quita
 * del inventario guardado y apunta el montón. Al recogerlos (ground_pickup) los devuelve si estás al lado.
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import socketClient from '../api/SocketClient.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import { addChatMessage, updateUI } from '../ui/UI.js';

/** Mismos que SMELTED_ITEMS en src/systems/Smithing.js del servidor */
export const SMELTED_ITEMS = ['IRON_INGOT', 'SILVER_INGOT', 'GOLD_INGOT'];

const FAIL_MSG = {
    too_far: '📦 Acércate más para recoger los lingotes.',
    full: '❌ ¡Inventario lleno! No puedes recoger los lingotes.',
    unknown: '📦 Esos lingotes ya no están.',
    too_many: '🗑️ Has tirado demasiados montones; recoge alguno antes.',
    no_items: '🗑️ El servidor dice que no tienes esos lingotes.'
};

const itemName = id => ITEM_TYPES[id]?.name || id;

function onlineSocket() {
    const socket = socketClient?.socket;
    return socket && socket.connected && gameState.isOnline ? socket : null;
}

/** ¿Tirar/recoger este objeto pasa por el servidor? */
export function isServerGroundItem(itemType) {
    return SMELTED_ITEMS.includes(itemType) && !!onlineSocket();
}

function setInventory(list) {
    if (Array.isArray(list)) gameState.player.inventory = inventoryFromServer(list, id => !!ITEM_TYPES[id]);
}

let listening = false;
function listen(socket) {
    if (listening) return;
    listening = true;
    socket.on('ground_dropped', applyGroundDropped);
    socket.on('ground_drop_failed', d => { setInventory(d?.inventory); addChatMessage('system', FAIL_MSG[d?.reason] || '🗑️ No se han podido tirar los lingotes.'); updateUI(); });
    socket.on('ground_picked', applyGroundPicked);
    socket.on('ground_pickup_failed', applyGroundPickupFailed);
}

/** Pide al servidor tirar `quantity` lingotes; el inventario no cambia hasta que responde */
export function requestGroundDrop(itemType, quantity) {
    const socket = onlineSocket();
    if (!socket) return false;
    listen(socket);
    socket.emit('ground_drop', { itemId: itemType, qty: quantity, inventory: inventoryToServer(gameState.player.inventory) });
    return true;
}

export function requestGroundPickup(obj) {
    const socket = onlineSocket();
    if (!socket || !obj?.groundDropId) return false;
    listen(socket);
    socket.emit('ground_pickup', { dropId: obj.groundDropId, inventory: inventoryToServer(gameState.player.inventory) });
    return true;
}

export function applyGroundDropped(d) {
    if (!d?.dropId) return;
    setInventory(d.inventory);
    gameState.objects.push({ type: 'item', x: d.x, y: d.y, itemType: d.itemId, quantity: d.qty, groundDropId: d.dropId });
    addChatMessage('system', `🗑️ Has tirado ${d.qty}x ${itemName(d.itemId)} al suelo`);
    updateUI();
}

const removeObject = dropId => {
    const i = gameState.objects.findIndex(o => o.groundDropId === dropId);
    if (i !== -1) gameState.objects.splice(i, 1);
};

export function applyGroundPicked(d) {
    if (!d?.dropId) return;
    setInventory(d.inventory);
    removeObject(d.dropId);
    addChatMessage('system', `¡Has recogido ${d.qty}x ${itemName(d.itemId)}!`);
    updateUI();
}

export function applyGroundPickupFailed(d) {
    setInventory(d?.inventory);
    // El servidor ya no lo tiene apuntado (p. ej. tras reconectar): se quita del suelo
    if (d?.reason === 'unknown') removeObject(d.dropId);
    addChatMessage('system', FAIL_MSG[d?.reason] || '📦 No se han podido recoger los lingotes.');
    updateUI();
}
