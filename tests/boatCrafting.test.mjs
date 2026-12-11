// Barca: serrucho de carpintero + Carpintería mínima. Ejecutar: node tests/boatCrafting.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { TILES } from '../js/world/TileTypes.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';
import {
    tryBuildBoat, carveWood, boatRequirements, getCarpentryLevel,
    canSail, canPlayerEnter, boardVessel, leaveVessel, isWaterAt, ensureBoatItem, applyBoatBuilt, applyBoatBuildFailed, BOAT_ITEM,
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

// La barca construida aparece en el inventario como objeto equipable, sin equipar (se equipa al borde del agua)
assert.ok(ITEM_TYPES[BOAT_ITEM] && ITEM_TYPES[BOAT_ITEM].slot === 'boat');
assert.strictEqual(p.inventory.filter(i => i.type === BOAT_ITEM).length, 1, 'la barca está en el inventario');
assert.ok(!p.equipped.boat, 'construirla no te monta');
assert.ok(!canSail() && !canPlayerEnter(false, 3, 3), 'sin equiparla no se entra al agua');

// Equipar = montarse: solo al borde del agua, y te pasa a la casilla de agua
{
    const r = boardVessel(BOAT_ITEM);
    assert.strictEqual(r.reason, 'not_at_shore', 'lejos del agua no te puedes montar');
    assert.ok(!p.equipped.boat && p.x === 0 && p.y === 0);
    p.x = 2; p.y = 2;
    assert.ok(boardVessel(BOAT_ITEM).ok, 'al borde del agua te montas');
    assert.deepStrictEqual([p.x, p.y, p.equipped.boat], [3, 3, BOAT_ITEM], 'te subes a la casilla de agua');
    assert.ok(canSail());
    assert.ok(!canPlayerEnter(true, 2, 3), 'montado en el agua no se pisa tierra: hay que desequiparla');
    // Desequipar = bajarse a la orilla
    assert.ok(leaveVessel().ok);
    assert.ok(!p.equipped.boat && !isWaterAt(p.x, p.y) && Math.abs(p.x - 3) <= 1 && Math.abs(p.y - 3) <= 1, 'te bajas a tierra al lado');
    // Sin orilla al lado no te puedes bajar
    gameState.map = [[TILES.WATER, TILES.WATER, TILES.WATER], [TILES.WATER, TILES.WATER, TILES.WATER], [TILES.WATER, TILES.WATER, TILES.WATER]];
    p.x = 1; p.y = 1; p.equipped.boat = BOAT_ITEM;
    assert.strictEqual(leaveVessel().reason, 'no_shore');
    assert.strictEqual(p.equipped.boat, BOAT_ITEM, 'sigue montado');
    // Varado en el agua sin nada equipado (al cargar): se le monta solo
    p.equipped.boat = null;
    assert.ok(canPlayerEnter(false, 0, 0) && p.equipped.boat === BOAT_ITEM);
    p.equipped.boat = null; p.x = 0; p.y = 0;
}

// Personajes que ya tenían barca (antes de ser objeto) la reciben en el inventario
p.inventory = [{ type: BOAT_TOOL, quantity: 1 }];
assert.strictEqual(ensureBoatItem(), true);
assert.strictEqual(ensureBoatItem(), false, 'no se duplica');
p.inventory = [];
applyBoatBuilt({ hasBoat: true, alreadyHad: true }, notify);
assert.ok(p.inventory.some(i => i.type === BOAT_ITEM), 'online: la respuesta del servidor también la añade');
p.equipped.boat = null;

// Online: la madera se gasta y la barca aparece al momento; el servidor confirma con su inventario
{
    const sent = [];
    const socket = { emit: (ev, d) => sent.push([ev, d]) };
    gameState.isOnline = true;
    p.hasBoat = false; p.equipped.boat = null;
    p.inventory = [{ type: 'WOOD', quantity: BOAT_WOOD_COST + 7 }, { type: BOAT_TOOL, quantity: 1 }];
    assert.strictEqual(tryBuildBoat({ socket, notify }), 'pending');
    assert.strictEqual(sent[0][0], 'build_boat');
    assert.strictEqual(sent[0][1].inventory[0].quantity, BOAT_WOOD_COST + 7, 'al servidor va el inventario previo');
    assert.deepStrictEqual(p.inventory.find(i => i.type === 'WOOD'), { type: 'WOOD', quantity: 7 }, 'la madera se gasta ya');
    assert.ok(p.inventory.some(i => i.type === BOAT_ITEM) && !p.equipped.boat);
    applyBoatBuilt({ hasBoat: true, inventory: [{ slot: 1, itemId: 'WOOD', quantity: 7 }, { slot: 2, itemId: BOAT_TOOL, quantity: 1 }, { slot: 3, itemId: BOAT_ITEM, quantity: 1 }] }, notify);
    assert.strictEqual(p.inventory.filter(i => i.type === BOAT_ITEM).length, 1);
    assert.strictEqual(p.inventory.find(i => i.type === 'WOOD').quantity, 7);

    // Si el servidor la rechaza, se devuelve la madera y se quita la barca
    p.hasBoat = false; p.equipped.boat = null;
    p.inventory = [{ type: 'WOOD', quantity: BOAT_WOOD_COST }, { type: BOAT_TOOL, quantity: 1 }];
    tryBuildBoat({ socket, notify });
    assert.ok(!p.inventory.some(i => i.type === 'WOOD'));
    applyBoatBuildFailed();
    assert.deepStrictEqual(p.inventory, [{ type: 'WOOD', quantity: BOAT_WOOD_COST }, { type: BOAT_TOOL, quantity: 1 }]);
    assert.strictEqual(p.hasBoat, false);
    assert.ok(!p.equipped.boat);
    gameState.isOnline = false;
}

// Sin madera no se puede trabajar
p.inventory = [{ type: BOAT_TOOL, quantity: 1 }];
assert.strictEqual(carveWood({ gainSkill, addItem, notify }), 'no_wood');
console.log('✅ boatCrafting: OK');
