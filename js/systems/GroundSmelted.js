/**
 * Objetos en el suelo en el modo online, compartidos por todos los jugadores del mapa.
 *
 * Al tirar algo se lo decimos al servidor (ground_drop): lo quita del inventario guardado, apunta el montón
 * y avisa al resto del mapa (ground_item_added). Al entrar o cambiar de mapa manda la lista (ground_items).
 * Lo recoge el primero que esté al lado (ground_pickup); los demás lo ven desaparecer (ground_item_removed).
 */
import { removeNeighborDrop } from '../world/NeighborMaps.js';
import { gameState } from '../state.js';
import { sfx } from './GameSfx.js';
import { ITEM_TYPES } from './ItemTypes.js';
import socketClient from '../api/SocketClient.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import { addChatMessage, updateUI } from '../ui/UI.js';

/** Mismos que SMELTED_ITEMS en src/systems/Smithing.js del servidor */
export const SMELTED_ITEMS = ['IRON_INGOT', 'SILVER_INGOT', 'GOLD_INGOT'];

/** Montones de oro (GOLD_ITEM en src/systems/GoldDrops.js del servidor): al recogerlos suman oro, no ocupan inventario */
export const GOLD_ITEM = 'GOLD';
const isGold = d => d?.itemId === GOLD_ITEM;

const FAIL_MSG = {
    too_far: '📦 Acércate más para recogerlo.',
    full: '❌ ¡Inventario lleno! No puedes recogerlo.',
    unknown: '📦 Eso ya no está en el suelo.',
    ghost: '👻 Como fantasma no puedes recoger objetos.',
    too_many: '🗑️ Has tirado demasiados montones; recoge alguno antes.',
    no_items: '🗑️ El servidor dice que no tienes eso.',
    no_gold: '💰 No tienes tanto oro.',
    bad_qty: '💰 La cantidad tiene que ser un número entero mayor que 0.'
};

function setGold(gold) {
    const n = Number(gold);
    if (Number.isFinite(n)) gameState.player.gold = Math.max(0, Math.floor(n));
}

const itemName = id => ITEM_TYPES[id]?.name || id;

function onlineSocket() {
    const socket = socketClient?.socket;
    return socket && socket.connected && gameState.isOnline ? socket : null;
}

/** ¿Tirar/recoger este objeto pasa por el servidor? */
export function isServerGroundItem(itemType) {
    return !!itemType && !!onlineSocket();
}

function setInventory(list) {
    if (Array.isArray(list)) gameState.player.inventory = inventoryFromServer(list, id => !!ITEM_TYPES[id]);
}

// Montones conocidos de cada mapa (dropId -> montón): sobreviven a que se regeneren los objetos del mapa
const groundByMap = new Map();
const mapDrops = map => {
    if (!groundByMap.has(map)) groundByMap.set(map, new Map());
    return groundByMap.get(map);
};
// Montones que ha tirado este jugador (el hada no los recoge; el servidor también lo impide: own_drop)
const thrownByMe = new Set();
const withMine = (o, d) => (d.mine || thrownByMe.has(d.dropId) ? { ...o, thrownByMe: true } : o);
const toObject = d => withMine(isGold(d)
    ? { type: 'gold', x: d.x, y: d.y, amount: d.qty, groundDropId: d.dropId }
    : { type: 'item', x: d.x, y: d.y, itemType: d.itemId, quantity: d.qty, groundDropId: d.dropId }, d);

/** Pone en gameState.objects los montones del mapa actual (llamar tras regenerar los objetos) */
export function syncGroundObjects() {
    if (!Array.isArray(gameState.objects)) return;
    gameState.objects = gameState.objects.filter(o => !o.groundDropId);
    for (const d of mapDrops(gameState.currentMap).values()) {
        if (isGold(d) || ITEM_TYPES[d.itemId]) gameState.objects.push(toObject(d));
    }
}

/** Lista completa de un mapa (al entrar o cambiar de mapa) */
export function applyGroundItems(data) {
    if (!data || !Array.isArray(data.items)) return;
    const drops = new Map();
    for (const d of data.items) if (d?.dropId) drops.set(d.dropId, d);
    groundByMap.set(data.map, drops);
    if (data.map === gameState.currentMap) syncGroundObjects();
}

/** Otro jugador ha tirado algo en este mapa */
export function applyGroundItemAdded(d) {
    if (!d?.dropId) return;
    mapDrops(d.map).set(d.dropId, d);
    if (d.map === gameState.currentMap) syncGroundObjects();
}

/** Alguien lo ha recogido (o ha caducado) */
export function applyGroundItemRemoved(d) {
    if (!d?.dropId) return;
    for (const drops of groundByMap.values()) drops.delete(d.dropId);
    removeObject(d.dropId);
}

let listening = false;
function listen(socket) {
    if (listening) return;
    listening = true;
    socket.on('ground_dropped', applyGroundDropped);
    socket.on('ground_drop_failed', d => { setInventory(d?.inventory); setGold(d?.gold); addChatMessage('system', FAIL_MSG[d?.reason] || '🗑️ No se ha podido tirar.'); updateUI(); });
    socket.on('ground_picked', applyGroundPicked);
    socket.on('ground_pickup_failed', applyGroundPickupFailed);
}

/** Escucha los objetos del suelo del mapa (al conectar, antes de game_joined) */
export function listenGroundItems(socket) {
    if (!socket) return;
    socket.on('ground_items', applyGroundItems);
    socket.on('ground_item_added', applyGroundItemAdded);
    socket.on('ground_item_removed', applyGroundItemRemoved);
    listen(socket);
}

/** Pide al servidor tirar `quantity` lingotes; el inventario no cambia hasta que responde */
export function requestGroundDrop(itemType, quantity) {
    const socket = onlineSocket();
    if (!socket) return false;
    listen(socket);
    socket.emit('ground_drop', { itemId: itemType, qty: quantity, inventory: inventoryToServer(gameState.player.inventory) });
    return true;
}

/**
 * Tira `amount` de oro en la casilla del jugador. Online lo valida y lo apunta el servidor (ground_drop con
 * itemId GOLD); sin conexión se deja un montón local. Devuelve { ok, reason? }.
 */
export function requestGoldDrop(amount) {
    const n = Number(amount);
    const have = Math.floor(Number(gameState.player.gold) || 0);
    if (!Number.isInteger(n) || n < 1) return { ok: false, reason: 'bad_qty' };
    if (n > have) return { ok: false, reason: 'no_gold' };
    if (gameState.player.isGhost) return { ok: false, reason: 'ghost' };
    const socket = onlineSocket();
    if (socket) {
        listen(socket);
        socket.emit('ground_drop', { itemId: GOLD_ITEM, qty: n });
        return { ok: true, pending: true };
    }
    gameState.player.gold = have - n;
    if (!Array.isArray(gameState.objects)) gameState.objects = [];
    gameState.objects.push({ type: 'gold', x: gameState.player.x, y: gameState.player.y, amount: n, thrownByMe: true });
    sfx('gold');
    addChatMessage('system', `💰 Has tirado ${n} de oro al suelo`);
    updateUI();
    return { ok: true };
}

/** Texto del motivo de un fallo al tirar oro */
export const goldDropFailMessage = reason => reason === 'ghost' ? '👻 Como fantasma no puedes tirar oro.' : (FAIL_MSG[reason] || '💰 No se ha podido tirar el oro.');

export function requestGroundPickup(obj, { fairy = false } = {}) {
    const socket = onlineSocket();
    if (!socket || !obj?.groundDropId) return false;
    listen(socket);
    socket.emit('ground_pickup', { dropId: obj.groundDropId, inventory: inventoryToServer(gameState.player.inventory), ...(fairy ? { fairy: true } : {}) });
    return true;
}

export function applyGroundDropped(d) {
    if (!d?.dropId) return;
    thrownByMe.add(d.dropId);
    setInventory(d.inventory);
    if (isGold(d)) setGold(d.gold);
    mapDrops(d.map ?? gameState.currentMap).set(d.dropId, d);
    syncGroundObjects();
    addChatMessage('system', isGold(d) ? `💰 Has tirado ${d.qty} de oro al suelo` : `🗑️ Has tirado ${d.qty}x ${itemName(d.itemId)} al suelo`);
    updateUI();
}

const removeObject = dropId => {
    removeNeighborDrop(dropId);
    for (const drops of groundByMap.values()) drops.delete(dropId);
    const i = gameState.objects.findIndex(o => o.groundDropId === dropId);
    if (i !== -1) gameState.objects.splice(i, 1);
};

export function applyGroundPicked(d) {
    if (!d?.dropId) return;
    setInventory(d.inventory);
    if (isGold(d)) setGold(d.gold);
    removeObject(d.dropId);
    addChatMessage('system', isGold(d) ? `💰 ¡Has recogido ${d.qty} de oro!` : `¡Has recogido ${d.qty}x ${itemName(d.itemId)}!`);
    updateUI();
}

export function applyGroundPickupFailed(d) {
    setInventory(d?.inventory);
    setGold(d?.gold);
    // El hada intentó traer algo que tiró el propio jugador (p. ej. tras reconectar): se marca y sin aviso
    if (d?.reason === 'own_drop') {
        thrownByMe.add(d.dropId);
        for (const o of gameState.objects || []) if (o.groundDropId === d.dropId) o.thrownByMe = true;
        return;
    }
    // El servidor ya no lo tiene apuntado (p. ej. tras reconectar): se quita del suelo
    if (d?.reason === 'unknown') removeObject(d.dropId);
    addChatMessage('system', FAIL_MSG[d?.reason] || '📦 No se ha podido recoger.');
    updateUI();
}

/**
 * Aviso al que remató a un monstruo: su botín ha caído al suelo (los montones llegan con ground_item_added).
 * Devuelve el texto del aviso (o null si no soltó nada).
 */
export function announceGroundLoot(data, say = addChatMessage) {
    const items = (data?.items || []).filter(it => it?.itemId);
    if (!items.length) return null;
    const list = items.map(it => {
        if (isGold(it)) return `💰 ${it.amount} de oro`;
        const def = ITEM_TYPES[it.itemId];
        return `${def?.icon || '📦'} ${it.amount}x ${def?.name || it.name || it.itemId}`;
    }).join(', ');
    const msg = `💀 ${data.npcName || 'El monstruo'} ha soltado en el suelo: ${list}. Acércate para recogerlo.`;
    say('system', msg);
    for (const it of items) {
        const def = ITEM_TYPES[it.itemId];
        if (def?.rarity && def.affixLines) {
            say('system', `${def.rarity === 'legendary' ? '🌟' : '✨'} ¡${def.rarityName}! ${def.name}: ${def.affixLines.join(', ')} (en el suelo)`);
        }
    }
    return msg;
}
