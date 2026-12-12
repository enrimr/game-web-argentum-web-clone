/**
 * DoorSync.js
 * Puertas online: el servidor decide si están abiertas o cerradas y avisa a todos
 * los jugadores del mapa (doors_state al entrar/cambiar de mapa, door_state al cambiar).
 * Aquí se guarda ese estado por mapa y se aplica a gameState.doorLayer, también
 * cuando el mapa se vuelve a cargar (cualquier ruta de carga reemplaza doorLayer).
 */

import { TILES, isToggleableDoor, isOpenDoor } from '../world/TileTypes.js';

// mapa -> Map("x,y" -> abierta)
const serverDoors = new Map();
let appliedLayer = null;
let appliedMap = null;

/** Tile de la puerta con el estado pedido, conservando hacia qué lado abre */
export function doorTileFor(tile, open) {
    const right = tile === TILES.DOOR_OPEN_RIGHT || tile === TILES.DOOR_CLOSED_RIGHT;
    if (open) return right ? TILES.DOOR_OPEN_RIGHT : TILES.DOOR_OPEN_LEFT;
    return right ? TILES.DOOR_CLOSED_RIGHT : TILES.DOOR_CLOSED_LEFT;
}

/** Pone una puerta de la capa de puertas abierta/cerrada. Devuelve true si cambió */
export function setDoorTile(state, x, y, open) {
    const tile = state.doorLayer?.[y]?.[x];
    if (!isToggleableDoor(tile) || isOpenDoor(tile) === open) return false;
    state.doorLayer[y][x] = doorTileFor(tile, open);
    return true;
}

/** Estado completo de las puertas de un mapa (doors_state) */
export function handleDoorsState(state, data) {
    if (!data || !data.map || !Array.isArray(data.doors)) return;
    const doors = new Map();
    for (const d of data.doors) doors.set(`${d.x},${d.y}`, !!d.open);
    serverDoors.set(data.map, doors);
    if (data.map === state.currentMap) applyServerDoors(state, true);
}

/**
 * Una puerta ha cambiado (door_state).
 * @returns {boolean} true si se ve el cambio (mapa actual y el tile cambió)
 */
export function handleDoorState(state, data) {
    if (!data || !data.map) return false;
    if (!serverDoors.has(data.map)) serverDoors.set(data.map, new Map());
    serverDoors.get(data.map).set(`${data.x},${data.y}`, !!data.open);
    if (data.map !== state.currentMap) return false;
    return setDoorTile(state, data.x, data.y, !!data.open);
}

/**
 * Aplica el estado del servidor a la capa de puertas actual. Sin `force` solo lo hace
 * si la capa o el mapa han cambiado desde la última vez (barato para llamarlo en cada frame).
 */
export function applyServerDoors(state, force = false) {
    if (!state.doorLayer) return;
    if (!force && appliedLayer === state.doorLayer && appliedMap === state.currentMap) return;
    appliedLayer = state.doorLayer;
    appliedMap = state.currentMap;
    const doors = serverDoors.get(state.currentMap);
    if (!doors) return;
    for (const [key, open] of doors) {
        const [x, y] = key.split(',').map(Number);
        setDoorTile(state, x, y, open);
    }
}

/** Solo para tests */
export function resetDoorSync() {
    serverDoors.clear();
    appliedLayer = null;
    appliedMap = null;
}
