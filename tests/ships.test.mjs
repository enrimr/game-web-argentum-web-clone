// Carabela, Nao y Barco pirata: coste, Navegación, bonus y solo Piratas. Ejecutar: node tests/ships.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { TILES } from '../js/world/TileTypes.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import {
    VESSELS, VESSEL_IDS, tryBuildBoat, canSail, getVesselBonus, equipBoat, ensureBoatItem,
    trainNavigation, vesselUseCheck, ownsVessel, applyBoatBuilt, BOAT_TOOL
} from '../js/systems/Boat.js';
import { getMenuRecipes, craftCarpentry } from '../js/systems/Carpentry.js';

// Los mejores cuestan más madera y Carpintería, piden más Navegación y dan más ataque y defensa
assert.deepStrictEqual(VESSEL_IDS, ['BOAT', 'CARAVEL', 'NAO', 'PIRATE_SHIP']);
for (let i = 1; i < VESSEL_IDS.length; i++) {
    const a = VESSELS[VESSEL_IDS[i - 1]], b = VESSELS[VESSEL_IDS[i]];
    for (const k of ['wood', 'carpentry', 'navigation', 'attack', 'defense']) assert.ok(b[k] > a[k], `${VESSEL_IDS[i]}.${k}`);
}
for (const id of VESSEL_IDS) assert.strictEqual(ITEM_TYPES[id]?.slot, 'boat', `${id} es un objeto equipable`);
assert.ok(VESSELS.PIRATE_SHIP.pirateOnly && !VESSELS.NAO.pirateOnly);

const p = gameState.player;
const msgs = [];
const notify = m => msgs.push(m);
gameState.isOnline = false;
gameState.map = [[TILES.GRASS, TILES.WATER]];
p.x = 0; p.y = 0; p.hasBoat = false; p.class = 'WORKER'; p.characterClass = 'trabajador';
p.skills = { CARPENTRY: 50, NAVIGATION: 1 }; p.skillExp = {}; p.equipped = { boat: null };
p.inventory = [{ type: BOAT_TOOL, quantity: 1 }, { type: 'WOOD', quantity: 100000 }];

// El barco pirata no aparece como construible para quien no es Pirata
assert.strictEqual(tryBuildBoat({ notify, vessel: 'PIRATE_SHIP' }), 'not_sailor');
assert.ok(getMenuRecipes().some(r => r.id === 'NAO'));
assert.strictEqual(craftCarpentry('NAO', 1, { gainSkill() {}, addItem() { return true; }, notify }).result, 'unknown', 'los barcos no van por la receta genérica');

// Construir la Carabela gasta su madera; sin Navegación suficiente no se equipa
assert.strictEqual(tryBuildBoat({ notify, vessel: 'CARAVEL' }), 'built');
assert.strictEqual(p.inventory.find(i => i.type === 'WOOD').quantity, 100000 - VESSELS.CARAVEL.wood);
assert.ok(ownsVessel('CARAVEL') && !ownsVessel('BOAT'), 'tener la Carabela no regala la barca');
assert.strictEqual(ensureBoatItem(), false);
assert.ok(!p.equipped.boat && !canSail());
assert.strictEqual(vesselUseCheck('CARAVEL').reason, 'low_navigation');
assert.deepStrictEqual(getVesselBonus(), { attack: 0, defense: 0 });
assert.strictEqual(tryBuildBoat({ notify, vessel: 'CARAVEL' }), 'already');

// Con la barca se navega y se entrena Navegación hasta poder usar la Carabela
assert.strictEqual(tryBuildBoat({ notify, vessel: 'BOAT' }), 'built');
assert.ok(!p.equipped.boat, 'construirla no te monta: se equipa al borde del agua');
assert.ok(equipBoat(p, 'BOAT'));
p.x = 1;
const gainSkill = (pl, sk, ok, exp) => { assert.strictEqual(sk, 'NAVIGATION'); assert.ok(exp > 0); pl.skills[sk]++; return true; };
while (p.skills.NAVIGATION < VESSELS.CARAVEL.navigation) assert.ok(trainNavigation({ gainSkill, notify }));
assert.match(msgs.at(-1), /Carabela/);
p.x = 0;
assert.strictEqual(trainNavigation({ gainSkill, notify }), false, 'en tierra no se entrena');
assert.ok(equipBoat(p, 'CARAVEL'));
assert.deepStrictEqual(getVesselBonus(), { attack: VESSELS.CARAVEL.attack, defense: VESSELS.CARAVEL.defense });

// Navegación alta y nivel online en minúsculas: el Barco pirata solo lo usan los Piratas
p.skills = { CARPENTRY: 50, navigation: 60 };
p.inventory.push({ type: 'PIRATE_SHIP', quantity: 1 });
assert.strictEqual(vesselUseCheck('PIRATE_SHIP').reason, 'not_sailor');
assert.strictEqual(equipBoat(p, 'PIRATE_SHIP'), false);
p.characterClass = 'pirata';
assert.ok(equipBoat(p, 'PIRATE_SHIP') && canSail());
assert.deepStrictEqual(getVesselBonus(), { attack: 10, defense: 15 });
p.characterClass = 'trabajador';
assert.ok(!canSail(), 'si deja de ser Pirata no puede navegar con él');

// Online: la respuesta del servidor trae el barco al inventario (sin montarte)
p.characterClass = 'pirata';
p.equipped.boat = null;
applyBoatBuilt({ vessel: 'NAO', inventory: [{ slot: 1, itemId: 'NAO', quantity: 1 }] }, notify);
assert.ok(p.inventory.some(i => i.type === 'NAO') && !p.equipped.boat);
console.log('✅ ships: OK');
