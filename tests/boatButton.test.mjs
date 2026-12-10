// El botón "Construir barca" solo aparece junto al agua si se cumplen TODOS los requisitos.
// Ejecutar: node tests/boatButton.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { TILES } from '../js/world/TileTypes.js';
import { shouldOfferBoatBuild, BOAT_TOOL, BOAT_MIN_CARPENTRY, BOAT_WOOD_COST } from '../js/systems/Boat.js';

const p = gameState.player;
gameState.isOnline = false;
gameState.map = [[TILES.WATER, TILES.GRASS], [TILES.GRASS, TILES.GRASS]];
p.x = 1; p.y = 1; p.hasBoat = false;
p.skills = { CARPENTRY: 1 }; p.skillExp = {};
p.inventory = [];
assert.strictEqual(shouldOfferBoatBuild(), false, 'sin requisitos no aparece junto al agua');

p.inventory = [{ type: BOAT_TOOL, quantity: 1 }, { type: 'WOOD', quantity: BOAT_WOOD_COST }];
assert.strictEqual(shouldOfferBoatBuild(), false, 'sin nivel de Carpintería no aparece');

p.skills.CARPENTRY = BOAT_MIN_CARPENTRY;
p.inventory = [{ type: BOAT_TOOL, quantity: 1 }, { type: 'WOOD', quantity: BOAT_WOOD_COST - 1 }];
assert.strictEqual(shouldOfferBoatBuild(), false, 'sin madera suficiente no aparece');

p.inventory = [{ type: BOAT_TOOL, quantity: 1 }, { type: 'WOOD', quantity: BOAT_WOOD_COST }];
assert.strictEqual(shouldOfferBoatBuild(), true, 'con todo cumplido aparece');

gameState.map = [[TILES.GRASS, TILES.GRASS], [TILES.GRASS, TILES.GRASS]];
assert.strictEqual(shouldOfferBoatBuild(), false, 'lejos del agua no aparece');

gameState.map = [[TILES.WATER, TILES.GRASS], [TILES.GRASS, TILES.GRASS]];
p.hasBoat = true;
assert.strictEqual(shouldOfferBoatBuild(), false, 'con barca no aparece');

console.log('✅ boatButton OK');
