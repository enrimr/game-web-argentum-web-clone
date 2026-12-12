// Puertas online controladas por el servidor (doors_state / door_state)
// Ejecutar: node tests/doorSync.test.mjs
import assert from 'assert';
import { TILES } from '../js/world/TileTypes.js';
import { doorTileFor, handleDoorsState, handleDoorState, applyServerDoors, resetDoorSync } from '../js/systems/DoorSync.js';

const layer = () => {
    const l = Array.from({ length: 12 }, () => Array(12).fill(0));
    l[10][8] = TILES.DOOR_OPEN_LEFT;    // puerta doble: hoja izquierda abierta
    l[10][9] = TILES.DOOR_CLOSED_RIGHT; // hoja derecha cerrada
    return l;
};

// Se conserva el lado de la hoja al abrir/cerrar
assert.strictEqual(doorTileFor(TILES.DOOR_OPEN_LEFT, false), TILES.DOOR_CLOSED_LEFT);
assert.strictEqual(doorTileFor(TILES.DOOR_CLOSED_RIGHT, true), TILES.DOOR_OPEN_RIGHT);
assert.strictEqual(doorTileFor(TILES.DOOR_OPEN_RIGHT, false), TILES.DOOR_CLOSED_RIGHT);

resetDoorSync();
const state = { currentMap: 'newbie_city', doorLayer: layer() };

// Estado completo al entrar al mapa
handleDoorsState(state, { map: 'newbie_city', doors: [{ x: 8, y: 10, open: false }, { x: 9, y: 10, open: false }] });
assert.strictEqual(state.doorLayer[10][8], TILES.DOOR_CLOSED_LEFT, 'la hoja abierta se cierra como dice el servidor');
assert.strictEqual(state.doorLayer[10][9], TILES.DOOR_CLOSED_RIGHT);

// Otro jugador abre la puerta: se ve
assert.strictEqual(handleDoorState(state, { map: 'newbie_city', x: 9, y: 10, open: true, by: 'otro' }), true);
assert.strictEqual(state.doorLayer[10][9], TILES.DOOR_OPEN_RIGHT);
// Repetido: sin cambios
assert.strictEqual(handleDoorState(state, { map: 'newbie_city', x: 9, y: 10, open: true }), false);

// Cambios de otro mapa no tocan la capa actual, pero se recuerdan
assert.strictEqual(handleDoorState(state, { map: 'otro_mapa', x: 8, y: 10, open: true }), false);
assert.strictEqual(state.doorLayer[10][8], TILES.DOOR_CLOSED_LEFT);

// Al recargar el mapa (capa nueva con el estado del JSON) se vuelve a aplicar el del servidor
state.doorLayer = layer();
applyServerDoors(state);
assert.strictEqual(state.doorLayer[10][8], TILES.DOOR_CLOSED_LEFT, 'recarga: (8,10) sigue cerrada');
assert.strictEqual(state.doorLayer[10][9], TILES.DOOR_OPEN_RIGHT, 'recarga: (9,10) sigue abierta');

// Volver a otro_mapa aplica lo que se recibió estando fuera
state.currentMap = 'otro_mapa';
state.doorLayer = layer();
applyServerDoors(state);
assert.strictEqual(state.doorLayer[10][8], TILES.DOOR_OPEN_LEFT);

// Datos rotos no rompen nada
handleDoorsState(state, null);
handleDoorsState(state, { map: 'x' });
assert.strictEqual(handleDoorState(state, null), false);

console.log('✅ doorSync: puertas sincronizadas con el servidor');
