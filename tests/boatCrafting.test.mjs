// Barca: serrucho de carpintero + Carpintería mínima. Ejecutar: node tests/boatCrafting.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { TILES } from '../js/world/TileTypes.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';
import {
    tryBuildBoat, carveWood, boatRequirements, getCarpentryLevel,
    BOAT_TOOL, BOAT_MIN_CARPENTRY, BOAT_WOOD_COST, CARVE_WOOD_COST, CARVE_ARROWS
} from '../js/systems/Boat.js';

assert.strictEqual(BOAT_TOOL, 'CARPENTER_SAW');
assert.ok(ITEM_TYPES.CARPENTER_SAW && ITEM_TYPES.CARPENTER_SAW.use === 'carpentry');
assert.ok(NPC_DEFINITIONS.merchant_general.inventory.some(i => i.itemType === BOAT_TOOL), 'el mercader vende el serrucho');

const p = gameState.player;
gameState.isOnline = false;
gameState.map = [[TILES.WATER, TILES.GRASS], [TILES.GRASS, TILES.GRASS]];
p.x = 1; p.y = 1; p.hasBoat = false;
p.skills = { CARPENTRY: 1 }; p.skillExp = {}; p.class = 'warrior';
p.inventory = [{ type: 'WOOD', quantity: BOAT_WOOD_COST }];
const msgs = [];
const notify = m => msgs.push(m);

// Sin serrucho no se construye aunque haya madera
assert.strictEqual(tryBuildBoat({ notify }), 'no_tool');
p.inventory.push({ type: BOAT_TOOL, quantity: 1 });
assert.strictEqual(tryBuildBoat({ notify }), 'low_skill');
assert.strictEqual(p.hasBoat, false);

// Personajes del servidor traen 'carpentry' en minúsculas
assert.strictEqual(getCarpentryLevel({ skills: { carpentry: 12 } }), 12);
assert.strictEqual(getCarpentryLevel({ skills: {} }), 1);

// Trabajar madera con el serrucho da flechas y sube Carpintería
const added = [];
const addItem = (type, qty) => { added.push([type, qty]); return true; };
let levels = 0;
const gainSkill = (pl, skill, ok, exp) => { assert.strictEqual(skill, 'CARPENTRY'); assert.ok(exp > 10); pl.skills[skill]++; levels++; return true; };
assert.strictEqual(carveWood({ gainSkill, addItem, notify }), 'level_up');
assert.deepStrictEqual(added[0], ['ARROW', CARVE_ARROWS]);
assert.strictEqual(boatRequirements().wood, BOAT_WOOD_COST - CARVE_WOOD_COST);

// Con nivel suficiente y madera, se construye
p.skills.CARPENTRY = BOAT_MIN_CARPENTRY;
p.inventory.push({ type: 'WOOD', quantity: CARVE_WOOD_COST });
assert.ok(boatRequirements().ok);
// Se puede construir lejos del agua
gameState.map = [[TILES.GRASS, TILES.GRASS, TILES.GRASS, TILES.GRASS], [TILES.GRASS, TILES.GRASS, TILES.GRASS, TILES.GRASS], [TILES.GRASS, TILES.GRASS, TILES.GRASS, TILES.GRASS], [TILES.GRASS, TILES.GRASS, TILES.GRASS, TILES.WATER]];
p.x = 0; p.y = 0;
assert.strictEqual(tryBuildBoat({ notify }), 'built');
assert.strictEqual(p.hasBoat, true);
assert.ok(p.inventory.some(i => i.type === BOAT_TOOL), 'el serrucho no se gasta');

// Sin madera no se puede trabajar
p.inventory = [{ type: BOAT_TOOL, quantity: 1 }];
assert.strictEqual(carveWood({ gainSkill, addItem, notify }), 'no_wood');
console.log('✅ boatCrafting: OK');
