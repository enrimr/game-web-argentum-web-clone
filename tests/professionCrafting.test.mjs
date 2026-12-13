// Sastre, Cocinero y Alquimista fabrican y suben su skill; Comercio y Domar; todas las skills se guardan.
// Ejecutar: node tests/professionCrafting.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { gameState } = await import('../js/state.js');
const { PROFESSIONS, gainSkillExperience, skillsToServer, applyServerSkills } = await import('../js/systems/Skills.js');
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const pc = await import('../js/systems/ProfessionCrafting.js');

// Todas las recetas de las profesiones de fabricación dan objetos que existen
for (const key of pc.CRAFT_PROFESSIONS) {
    assert.ok(pc.isCraftProfession(key), key);
    for (const r of pc.getProfessionRecipes(key)) assert.ok(ITEM_TYPES[r.result], `${key}: ${r.result}`);
}
// Cocinar transforma el pescado en algo distinto que cura más
const cookFish = pc.getProfessionRecipes('COOK')[0];
assert.strictEqual(cookFish.result, 'FISH_COOKED');
assert.ok(ITEM_TYPES.FISH_COOKED.value > ITEM_TYPES.FISH.value);

const msgs = [];
const deps = {
    gainSkill: gainSkillExperience,
    addItem: (type, qty) => { const it = gameState.player.inventory.find(i => i.type === type); if (it) it.quantity += qty; else gameState.player.inventory.push({ type, quantity: qty }); return true; },
    notify: m => msgs.push(m)
};
gameState.player = { class: 'GUERRERO', skills: { COOKING: 1 }, skillExp: {}, inventory: [{ type: 'FISH', quantity: 3 }, { type: 'WOOD', quantity: 2 }], level: 1, exp: 0 };
let r = pc.craftProfession('COOK', 0, 5, deps);
assert.strictEqual(r.made, 2, 'solo hay madera para 2');
assert.strictEqual(pc.maxCraftableRecipe(cookFish), 0);
assert.deepStrictEqual(gameState.player.inventory.map(i => [i.type, i.quantity]), [['FISH', 1], ['FISH_COOKED', 2]]);
assert.ok(gameState.player.skillExp.COOKING > 0 || gameState.player.skills.COOKING > 1, 'Cocina entrena');
assert.strictEqual(pc.craftProfession('COOK', 0, 1, deps).result, 'no_materials');
// Nivel insuficiente
gameState.player.inventory.push({ type: 'PELT', quantity: 9 }, { type: 'WOOL', quantity: 9 });
assert.strictEqual(pc.craftProfession('TAILOR', 1, 1, deps).result, 'low_skill');
// Subir de nivel con fabricación
gameState.player.skills.TAILORING = 5;
r = pc.craftProfession('TAILOR', 0, 3, deps);
assert.strictEqual(r.made, 3);
assert.ok(gameState.player.skills.TAILORING > 5 || gameState.player.skillExp.TAILORING > 0, 'Sastrería entrena');
// Inventario lleno: devuelve los materiales
const before = JSON.stringify(gameState.player.inventory);
gameState.player.skills.ALCHEMY = 30;
gameState.player.inventory.push({ type: 'FANG', quantity: 2 });
const snap = JSON.stringify(gameState.player.inventory);
r = pc.craftProfession('ALCHEMIST', 1, 1, { ...deps, addItem: (t, q) => (t === 'FANG' ? deps.addItem(t, q) : false) });
assert.strictEqual(r.result, 'full');
assert.strictEqual(JSON.stringify(gameState.player.inventory), snap);
assert.ok(before);

// Comercio: más oro, más experiencia (con tope)
assert.ok(pc.tradingExp(500) > pc.tradingExp(10));
assert.strictEqual(pc.tradingExp(100000), 60);

// Domar: el animal más cercano a 2 casillas
const npcs = new Map([
    ['a', { instanceId: 'a', x: 14, y: 10, hp: 5 }],
    ['b', { instanceId: 'b', x: 11, y: 11, hp: 5 }],
    ['c', { instanceId: 'c', x: 10, y: 11, hp: 0 }],
    ['g', { instanceId: 'g', x: 10, y: 10, hp: 9, behavior: { isGuard: true } }],
    ['p', { instanceId: 'p', x: 10, y: 10, hp: 9, petOf: { name: 'Ana' } }]
]);
assert.strictEqual(pc.findTameTarget({ x: 10, y: 10 }, npcs).instanceId, 'b');
assert.strictEqual(pc.findTameTarget({ x: 30, y: 30 }, npcs), null);

// Domar sube con cada intento (éxito, fallo o ya tienes mascota), no con errores de alcance
assert.strictEqual(pc.tameAttemptExp({ success: true, level: 2 }), 50);
assert.strictEqual(pc.tameAttemptExp({ success: false, reason: 'failed', level: 2 }), 20);
assert.ok(pc.tameAttemptExp({ success: false, reason: 'has_pet' }) > 0);
for (const reason of ['too_far', 'not_found', 'not_tameable', 'is_pet']) assert.strictEqual(pc.tameAttemptExp({ success: false, reason }), 0);

// Domar sube con el combate de tu mascota (golpea o recibe), no con el de otras
const myPet = { instanceId: 'pet1' };
assert.ok(pc.petCombatTamingExp({ instanceId: 'pet1', targetInstanceId: 'n1' }, myPet) > 0);
assert.ok(pc.petCombatTamingExp({ instanceId: 'n1', targetInstanceId: 'pet1' }, myPet) > 0);
assert.strictEqual(pc.petCombatTamingExp({ instanceId: 'pet2', targetInstanceId: 'n1' }, myPet), 0);
assert.strictEqual(pc.petCombatTamingExp({ instanceId: 'pet1' }, null), 0);
const tamer = { skills: { TAMING: 1 }, skillExp: {} };
for (let i = 0; i < 40; i++) gainSkillExperience(tamer, 'TAMING', true, pc.petCombatTamingExp({ instanceId: 'pet1' }, myPet));
assert.ok(tamer.skills.TAMING > 1, 'pelear con la mascota sube Domar');

// Guardado: se envían todas las skills que entiende el servidor y se cargan de vuelta
const sent = skillsToServer({ skills: { TAILORING: 7, COOKING: 3, ALCHEMY: 2, TAMING: 4, TRADING: 9, CARPENTRY: 12, NAVIGATION: 5, COMBAT: 40, HIDING: 3 } });
assert.deepStrictEqual(sent, { taming: 4, carpentry: 12, navigation: 5, tailoring: 7, cooking: 3, alchemy: 2, trading: 9, stealth: 3, combat: 40 });
const loaded = { skills: { TAILORING: 1, COOKING: 20 } };
applyServerSkills(loaded, { tailoring: 15, cooking: 4, taming: 6 });
assert.strictEqual(loaded.skills.TAILORING, 15);
assert.strictEqual(loaded.skills.COOKING, 20, 'no baja lo local');
assert.strictEqual(loaded.skills.TAMING, 6);
assert.ok(PROFESSIONS.TAMER && PROFESSIONS.MERCHANT);

// Herrero: mineral → lingote → espada; el sastre curte las pieles en cuero
assert.ok(pc.isCraftProfession('BLACKSMITH'));
const bsRecipes = pc.getProfessionRecipes('BLACKSMITH');
assert.strictEqual(bsRecipes[0].result, 'IRON_INGOT', 'lo primero es fundir hierro');
for (const r of bsRecipes) assert.ok(!r.materials.some(m => /_ORE$/.test(m.itemType)) || /_INGOT$/.test(r.result), `${r.result}: las armas se forjan con lingotes`);
gameState.player = { class: 'GUERRERO', skills: { BLACKSMITHING: 10 }, skillExp: {}, inventory: [{ type: 'IRON_ORE', quantity: 10 }, { type: 'WOOD', quantity: 1 }], level: 1, exp: 0, x: 20, y: 20 };
// Como en AO, solo se funde y se forja junto a la fragua de una herrería (un herrero a FORGE_RANGE casillas)
gameState.currentMap = 'newbie_city';
gameState.npcs = [{ type: 'merchant', x: 20, y: 21, currentMap: 'newbie_city' }, { type: 'blacksmith', x: 20 + pc.FORGE_RANGE + 1, y: 20, currentMap: 'newbie_city' }];
r = pc.craftProfession('BLACKSMITH', 0, 99, deps);
assert.deepStrictEqual(r, { result: 'no_forge', made: 0 }, 'lejos de la herrería no se forja');
assert.strictEqual(gameState.player.inventory[0].quantity, 10, 'no gasta mineral');
assert.ok(msgs.at(-1).includes('herrero'));
gameState.npcs.push({ type: 'blacksmith', x: 23, y: 23, currentMap: 'otro_mapa' });
assert.strictEqual(pc.findNearbyForge(), null, 'un herrero de otro mapa no cuenta');
gameState.npcs.push({ type: 'blacksmith', x: 20 + pc.FORGE_RANGE, y: 18, currentMap: 'newbie_city' });
assert.ok(pc.findNearbyForge(), 'a FORGE_RANGE casillas sí');
r = pc.craftProfession('BLACKSMITH', 0, 99, deps);
assert.strictEqual(r.made, 3, '10 de mineral dan 3 lingotes');
const swordIdx = bsRecipes.findIndex(x => x.result === 'SWORD');
r = pc.craftProfession('BLACKSMITH', swordIdx, 1, deps);
assert.strictEqual(r.made, 1);
assert.deepStrictEqual(gameState.player.inventory.map(i => [i.type, i.quantity]), [['IRON_ORE', 1], ['SWORD', 1]]);
assert.ok(gameState.player.skillExp.BLACKSMITHING > 0 || gameState.player.skills.BLACKSMITHING > 10, 'Herrería entrena');
// Online: la herrería la decide el servidor (smith_craft); el inventario no cambia hasta que responde
{
    const { inventoryToServer, inventoryFromServer } = await import('../js/systems/CharacterFormat.js');
    const sent = [];
    const sock = { emit: (ev, d) => sent.push([ev, d]) };
    gameState.player.inventory = [{ type: 'IRON_ORE', quantity: 7 }];
    const before = JSON.stringify(gameState.player.inventory);
    assert.strictEqual(pc.requestSmithCraft(sock, 0, 5, { notify: m => msgs.push(m), inventoryToServer }), 'pending');
    assert.strictEqual(sent[0][0], 'smith_craft');
    assert.strictEqual(sent[0][1].recipe, 'IRON_INGOT');
    assert.strictEqual(sent[0][1].qty, 5);
    assert.strictEqual(sent[0][1].skill, undefined, 'el nivel de Herrería no lo manda el cliente');
    assert.strictEqual(sent[0][1].inventory[0].itemId, 'IRON_ORE');
    assert.strictEqual(JSON.stringify(gameState.player.inventory), before, 'no se gasta nada hasta la respuesta');
    // Lejos del herrero ni se pide
    const npcs = gameState.npcs; gameState.npcs = [];
    assert.strictEqual(pc.requestSmithCraft(sock, 0, 1, { notify: m => msgs.push(m), inventoryToServer }), 'no_forge');
    assert.strictEqual(sent.length, 1);
    gameState.npcs = npcs;
    const exp0 = JSON.stringify(gameState.player.skillExp);
    pc.applySmithCrafted({ recipe: 'IRON_INGOT', made: 2, inventory: [{ slot: 1, itemId: 'IRON_ORE', quantity: 1 }, { slot: 2, itemId: 'IRON_INGOT', quantity: 2 }] },
        { gainSkill: gainSkillExperience, inventoryFromServer, notify: m => msgs.push(m) });
    assert.deepStrictEqual(gameState.player.inventory.map(i => [i.type, i.quantity]), [['IRON_ORE', 1], ['IRON_INGOT', 2]]);
    assert.notStrictEqual(JSON.stringify(gameState.player.skillExp), exp0, 'Herrería entrena con lo que hizo el servidor');
    assert.ok(msgs.at(-1).includes('Lingote') || msgs.some(m => m.includes('2 ×')));
    assert.ok(pc.smithFailMessage({ reason: 'no_forge', recipe: 'SWORD' }).includes('herrería'));
    // Servidor nuevo: el nivel y la exp de Herrería son los suyos
    let charExp = 0;
    pc.applySmithCrafted({ recipe: 'IRON_INGOT', made: 1, skill: 15, skillExp: 12, levelsGained: 2, inventory: [{ slot: 1, itemId: 'IRON_INGOT', quantity: 3 }] },
        { gainSkill: () => assert.fail('no sube en local'), inventoryFromServer, notify: m => msgs.push(m), addExp: n => { charExp += n; } });
    assert.strictEqual(gameState.player.skills.BLACKSMITHING, 15);
    assert.strictEqual(gameState.player.skillExp.BLACKSMITHING, 12);
    assert.strictEqual(charExp, 100);
    assert.ok(msgs.at(-1).includes('nivel 15'));
}
gameState.player.inventory = [{ type: 'PELT', quantity: 4 }];
gameState.player.skills.TAILORING = 1;
gameState.npcs = []; // el sastre cose en cualquier sitio
assert.strictEqual(pc.craftProfession('TAILOR', 0, 5, deps).made, 2);
assert.deepStrictEqual(gameState.player.inventory.map(i => [i.type, i.quantity]), [['LEATHER', 2]]);

console.log('✅ professionCrafting OK');
