/**
 * Carpintería estilo Argentum Online: al usar el serrucho se abre una lista con los objetos
 * que tu nivel de Carpintería permite construir. Cada objeto gasta madera, entrena la skill
 * y se añade al inventario. La barca sigue su propio flujo (js/systems/Boat.js).
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import {
    getCarpentryLevel, hasBuildTool, BOAT_WOOD_COST, BOAT_MIN_CARPENTRY,
    CARVE_WOOD_COST, CARVE_ARROWS, CARVE_SKILL_EXP, VESSELS, isVessel, ownsVessel
} from './Boat.js';

const vesselRecipe = id => ({ id, item: id, yield: 1, level: VESSELS[id].carpentry, materials: { WOOD: VESSELS[id].wood }, exp: 0 });

/** Recetas ordenadas por nivel. Las embarcaciones (Barca, Carabela, Nao, Barco pirata) van por tryBuildBoat. */
export const CARPENTRY_RECIPES = [
    { id: 'ARROW', item: 'ARROW', yield: CARVE_ARROWS, level: 1, materials: { WOOD: CARVE_WOOD_COST }, exp: CARVE_SKILL_EXP },
    { id: 'FISHING_ROD', item: 'FISHING_ROD', yield: 1, level: 3, materials: { WOOD: 20 }, exp: 250 },
    { id: 'BOW', item: 'BOW', yield: 1, level: 5, materials: { WOOD: 40 }, exp: 300 },
    { id: 'SHIELD', item: 'SHIELD', yield: 1, level: 8, materials: { WOOD: 60 }, exp: 350 },
    { id: 'BOAT', item: 'BOAT', yield: 1, level: BOAT_MIN_CARPENTRY, materials: { WOOD: BOAT_WOOD_COST }, exp: 0 },
    { id: 'FISHING_ROD_GOOD', item: 'FISHING_ROD_GOOD', yield: 1, level: 15, materials: { OAK_WOOD: 30 }, exp: 400 },
    vesselRecipe('CARAVEL'),
    { id: 'BOW_ELVEN', item: 'BOW_ELVEN', yield: 1, level: 25, materials: { ELVEN_WOOD: 30 }, exp: 500 },
    vesselRecipe('NAO'),
    vesselRecipe('PIRATE_SHIP')
];

export const getRecipe = id => CARPENTRY_RECIPES.find(r => r.id === id);

export function recipeName(recipe) {
    if (isVessel(recipe.item)) return VESSELS[recipe.item].name;
    return ITEM_TYPES[recipe.item]?.name || recipe.item;
}

export function countItem(type, inventory = gameState.player?.inventory) {
    return (inventory || []).reduce((n, it) => n + (it?.type === type ? Number(it.quantity) || 0 : 0), 0);
}

/** Recetas que el nivel actual permite construir (como en AO, las demás no se listan) */
export function getAvailableRecipes(player = gameState.player) {
    const lvl = getCarpentryLevel(player);
    return CARPENTRY_RECIPES.filter(r => r.level <= lvl && !(isVessel(r.item) && ownsVessel(r.item, player)));
}

/**
 * Recetas que muestra la ventana del serrucho: las disponibles por nivel y, siempre, la barca
 * (bloqueada si falta nivel o ya se tiene) para que el jugador sepa cómo conseguirla.
 */
export function getMenuRecipes(player = gameState.player) {
    const list = getAvailableRecipes(player);
    if (!list.some(r => r.item === 'BOAT')) {
        const boat = getRecipe('BOAT');
        const at = list.findIndex(r => r.level > boat.level);
        list.splice(at < 0 ? list.length : at, 0, boat);
    }
    return list;
}

/** Siguiente receta que se desbloquea al subir Carpintería (o null) */
export function getNextRecipe(player = gameState.player) {
    const lvl = getCarpentryLevel(player);
    return CARPENTRY_RECIPES.find(r => r.level > lvl && r.item !== 'BOAT') || null;
}

/** Cuántas unidades se pueden hacer con los materiales del inventario */
export function maxCraftable(recipe, inventory = gameState.player?.inventory) {
    let max = Infinity;
    for (const [type, qty] of Object.entries(recipe.materials)) {
        max = Math.min(max, Math.floor(countItem(type, inventory) / qty));
    }
    return Number.isFinite(max) ? max : 0;
}

function consumeItem(type, amount) {
    let left = amount;
    const inv = gameState.player.inventory;
    for (let i = 0; i < inv.length && left > 0; i++) {
        if (inv[i].type !== type) continue;
        const take = Math.min(left, inv[i].quantity);
        inv[i].quantity -= take;
        left -= take;
    }
    gameState.player.inventory = inv.filter(it => !(it.type === type && it.quantity <= 0));
}

/**
 * Construye `qty` unidades de una receta (no la barca: esa va por tryBuildBoat).
 * @param {string} recipeId
 * @param {number} qty
 * @param {{ gainSkill: Function, addItem: (type, qty)=>boolean, notify: (msg:string)=>void }} deps
 * @returns {{ result: 'unknown'|'no_tool'|'low_skill'|'no_materials'|'full'|'crafted'|'level_up', made: number }}
 */
export function craftCarpentry(recipeId, qty, { gainSkill, addItem, notify }) {
    const p = gameState.player;
    const recipe = getRecipe(recipeId);
    if (!recipe || isVessel(recipe.item)) return { result: 'unknown', made: 0 };
    const name = recipeName(recipe);
    if (!hasBuildTool(p.inventory)) {
        notify('🪚 Necesitas un Serrucho de Carpintero en el inventario.');
        return { result: 'no_tool', made: 0 };
    }
    const startLevel = getCarpentryLevel(p);
    if (startLevel < recipe.level) {
        notify(`🪚 Necesitas Carpintería nivel ${recipe.level} para construir ${name} (tienes ${startLevel}).`);
        return { result: 'low_skill', made: 0 };
    }
    const want = Math.max(1, Math.floor(Number(qty) || 1));
    if (maxCraftable(recipe) < 1) {
        notify(`🪵 No tienes materiales para ${name}: ${materialsText(recipe)}.`);
        return { result: 'no_materials', made: 0 };
    }
    if (!p.skills) p.skills = {};
    // Los personajes del servidor traen 'carpentry'; a partir de aquí se usa CARPENTRY
    p.skills.CARPENTRY = startLevel;

    let made = 0;
    let full = false;
    while (made < want && maxCraftable(recipe) >= 1) {
        for (const [type, n] of Object.entries(recipe.materials)) consumeItem(type, n);
        if (!addItem(recipe.item, recipe.yield)) {
            for (const [type, n] of Object.entries(recipe.materials)) addItem(type, n);
            full = true;
            break;
        }
        made++;
        gainSkill(p, 'CARPENTRY', true, recipe.exp);
    }
    if (made === 0) {
        notify('🎒 No tienes sitio en el inventario.');
        return { result: 'full', made: 0 };
    }
    const total = made * recipe.yield;
    notify(`🪚 Has construido ${total > 1 ? total + ' × ' : ''}${name}.` + (full ? ' Inventario lleno.' : ''));
    const lvl = p.skills.CARPENTRY;
    if (lvl > startLevel) {
        const unlocked = CARPENTRY_RECIPES.filter(r => r.level > startLevel && r.level <= lvl).map(recipeName);
        notify(`⭐ ¡Tu Carpintería ha subido a nivel ${lvl}!` + (unlocked.length ? ` Ya puedes construir: ${unlocked.join(', ')}.` : ''));
        return { result: 'level_up', made };
    }
    return { result: 'crafted', made };
}

export function materialsText(recipe) {
    return Object.entries(recipe.materials)
        .map(([type, n]) => `${n} de ${(ITEM_TYPES[type]?.name || type).toLowerCase()}`)
        .join(', ');
}
