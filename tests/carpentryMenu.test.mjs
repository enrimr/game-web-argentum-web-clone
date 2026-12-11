// Carpintería estilo AO: lista de objetos según el nivel. Ejecutar: node tests/carpentryMenu.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import {
    CARPENTRY_RECIPES, getAvailableRecipes, getMenuRecipes, getNextRecipe, maxCraftable, craftCarpentry, getRecipe
} from '../js/systems/Carpentry.js';

for (const r of CARPENTRY_RECIPES) {
    if (r.item !== 'BOAT') assert.ok(ITEM_TYPES[r.item], `existe ${r.item}`);
    for (const m of Object.keys(r.materials)) assert.ok(ITEM_TYPES[m], `existe material ${m}`);
}

const p = gameState.player;
gameState.isOnline = false;
p.hasBoat = false; p.class = 'warrior'; p.skillExp = {};
p.skills = { carpentry: 1 };

// Nivel 1: solo flechas; la siguiente es la caña
assert.deepStrictEqual(getAvailableRecipes().map(r => r.id), ['ARROW']);
assert.strictEqual(getNextRecipe().id, 'FISHING_ROD');
// La ventana siempre enseña la barca (bloqueada) para que se sepa cómo conseguirla
assert.deepStrictEqual(getMenuRecipes().map(r => r.id), ['ARROW', 'BOAT']);

// Nivel 10 (personaje del servidor): incluye barca, no la caña buena
p.skills = { carpentry: 10 };
const ids = getAvailableRecipes().map(r => r.id);
assert.ok(ids.includes('BOW') && ids.includes('SHIELD') && ids.includes('BOAT'));
assert.ok(!ids.includes('FISHING_ROD_GOOD'));
p.hasBoat = true;
assert.ok(!getAvailableRecipes().some(r => r.id === 'BOAT'), 'si ya tiene barca no se ofrece');
assert.strictEqual(getMenuRecipes().filter(r => r.id === 'BOAT').length, 1, 'en la ventana sale una vez (como hecha)');

const inv = () => p.inventory;
const addItem = (type, qty) => {
    const it = inv().find(i => i.type === type && ITEM_TYPES[type].stackable);
    if (it) it.quantity += qty; else inv().push({ type, quantity: qty });
    return true;
};
const msgs = []; const notify = m => msgs.push(m);
const gainSkill = (pl, skill) => { assert.strictEqual(skill, 'CARPENTRY'); return false; };

// Sin serrucho no se construye
p.inventory = [{ type: 'WOOD', quantity: 100 }];
assert.strictEqual(craftCarpentry('BOW', 1, { gainSkill, addItem, notify }).result, 'no_tool');

// Arco: gasta 40 de madera; cantidad limitada por materiales
p.inventory.push({ type: 'CARPENTER_SAW', quantity: 1 });
assert.strictEqual(maxCraftable(getRecipe('BOW')), 2);
const r = craftCarpentry('BOW', 5, { gainSkill, addItem, notify });
assert.strictEqual(r.made, 2);
assert.strictEqual(inv().filter(i => i.type === 'BOW').length, 2);
assert.strictEqual(inv().find(i => i.type === 'WOOD').quantity, 20);

// Por encima del nivel no se puede
assert.strictEqual(craftCarpentry('BOW_ELVEN', 1, { gainSkill, addItem, notify }).result, 'low_skill');

// Sin materiales
p.inventory = [{ type: 'CARPENTER_SAW', quantity: 1 }];
assert.strictEqual(craftCarpentry('ARROW', 1, { gainSkill, addItem, notify }).result, 'no_materials');

// Subir de nivel avisa de lo desbloqueado
p.skills = { CARPENTRY: 2 };
p.inventory = [{ type: 'CARPENTER_SAW', quantity: 1 }, { type: 'WOOD', quantity: 5 }];
const up = (pl, skill) => { pl.skills[skill]++; return true; };
assert.strictEqual(craftCarpentry('ARROW', 1, { gainSkill: up, addItem, notify }).result, 'level_up');
assert.ok(msgs.at(-1).includes('Caña de Pescar'));
assert.ok(!inv().some(i => i.type === 'WOOD'), 'la madera gastada se quita');
console.log('✅ carpentryMenu: OK');
