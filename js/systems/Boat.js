/**
 * Barca: se construye con BOAT_WOOD_COST de madera junto al agua y permite navegar
 * (las casillas de agua pasan a ser transitables para el jugador). El mar al sur de la
 * Playa de las Caracolas lleva a la Isla del Dragón. Mismo coste que el servidor (src/systems/Boat.js).
 */
import { gameState } from '../state.js';
import { TILES } from '../world/TileTypes.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import { ITEM_TYPES } from './ItemTypes.js';

export const BOAT_WOOD_COST = 10000;

export const hasBoat = () => !!gameState.player?.hasBoat;

export function isWaterAt(x, y) {
    return gameState.map?.[y]?.[x] === TILES.WATER;
}

/** El jugador puede pisar (x, y): caminable a pie, o agua si tiene barca */
export function canPlayerEnter(walkable, x, y) {
    return walkable || (hasBoat() && isWaterAt(x, y));
}

/** ¿Hay agua en alguna de las 8 casillas vecinas (o debajo)? */
export function isNearWater() {
    const p = gameState.player;
    if (!p) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isWaterAt(p.x + dx, p.y + dy)) return true;
    return false;
}

export function countWood(inventory = gameState.player?.inventory) {
    return (inventory || []).reduce((n, it) => n + (it?.type === 'WOOD' ? Number(it.quantity) || 0 : 0), 0);
}

/** Quita `amount` de madera de las pilas del inventario (muta el inventario del jugador) */
function consumeWood(amount) {
    let left = amount;
    const inv = gameState.player.inventory;
    for (let i = 0; i < inv.length && left > 0; i++) {
        if (inv[i].type !== 'WOOD') continue;
        const take = Math.min(left, inv[i].quantity);
        inv[i].quantity -= take;
        left -= take;
    }
    gameState.player.inventory = inv.filter(it => !(it.type === 'WOOD' && it.quantity <= 0));
}

/**
 * Intenta construir la barca.
 * @param {{ socket?: object, notify: (msg:string)=>void, onDone?: ()=>void }} opts
 * @returns {'already'|'not_near_water'|'not_enough_wood'|'pending'|'built'}
 */
export function tryBuildBoat({ socket, notify, onDone } = {}) {
    if (hasBoat()) { notify('⛵ Ya tienes una barca. Camina hacia el agua para navegar.'); return 'already'; }
    if (!isNearWater()) { notify('🌊 Tienes que estar junto al agua para construir la barca.'); return 'not_near_water'; }
    const have = countWood();
    if (have < BOAT_WOOD_COST) {
        notify(`🪵 Necesitas ${BOAT_WOOD_COST} de madera para construir una barca (tienes ${have}). Tala árboles con el hacha.`);
        return 'not_enough_wood';
    }
    if (socket && gameState.isOnline) {
        // Online decide el servidor: responde con boat_built / boat_build_failed
        socket.emit('build_boat', { inventory: inventoryToServer(gameState.player.inventory) });
        return 'pending';
    }
    consumeWood(BOAT_WOOD_COST);
    gameState.player.hasBoat = true;
    notify(`⛵ ¡Has construido una barca con ${BOAT_WOOD_COST} de madera! Camina hacia el agua para navegar. Al sur de la Playa de las Caracolas está la Isla del Dragón.`);
    onDone?.();
    return 'built';
}

/** Respuesta del servidor a build_boat */
export function applyBoatBuilt(data, notify) {
    gameState.player.hasBoat = true;
    if (Array.isArray(data?.inventory)) {
        gameState.player.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    }
    if (!data?.alreadyHad) notify(`⛵ ¡Has construido una barca con ${BOAT_WOOD_COST} de madera! Camina hacia el agua para navegar.`);
}
