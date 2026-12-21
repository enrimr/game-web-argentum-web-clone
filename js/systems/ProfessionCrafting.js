/**
 * Fabricación de las profesiones Herrero, Sastre, Cocinero y Alquimista con las recetas de PROFESSIONS
 * (js/systems/Skills.js). Cada unidad gasta materiales, entrena la skill principal y va a la mochila.
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { PROFESSIONS, SKILLS, SERVER_SKILL_KEYS } from './Skills.js';
import { countItem } from './Carpentry.js';
import { NPC_TYPE } from '../entities/NPCTypes.js';

/** Profesiones que se practican fabricando desde el panel de habilidades */
export const CRAFT_PROFESSIONS = ['BLACKSMITH', 'TAILOR', 'COOK', 'ALCHEMIST'];

export const isCraftProfession = key => CRAFT_PROFESSIONS.includes(key) && !!PROFESSIONS[key]?.craftingRecipes;

/** Nivel de la skill principal (local en MAYÚSCULAS o guardada en minúsculas); mínimo 1 */
export function professionLevel(profKey, player = gameState.player) {
    const skill = PROFESSIONS[profKey]?.mainSkill;
    const sk = player?.skills || {};
    return Math.max(1, Number(sk[skill]) || 0, Number(sk[SERVER_SKILL_KEYS[skill]]) || 0);
}

// ==================== HERRERÍA (solo junto a la fragua) ====================

/** Casillas máximas al herrero (su fragua y yunque) para poder fundir y forjar */
export const FORGE_RANGE = 4;

/** Profesiones que solo se practican en una herrería */
export const needsForge = profKey => profKey === 'BLACKSMITH';

/** Herrero (fragua y yunque) a FORGE_RANGE casillas del jugador en su mapa, o null */
export function findNearbyForge(player = gameState.player, npcs = gameState.npcs) {
    if (!player) return null;
    let best = null;
    let bestDist = Infinity;
    for (const npc of (npcs || [])) {
        if (!npc || npc.type !== NPC_TYPE.BLACKSMITH) continue;
        if (npc.currentMap != null && gameState.currentMap != null && npc.currentMap !== gameState.currentMap) continue;
        const d = Math.max(Math.abs(npc.x - player.x), Math.abs(npc.y - player.y));
        if (d <= FORGE_RANGE && d < bestDist) { best = npc; bestDist = d; }
    }
    return best;
}

export const NO_FORGE_MSG = `🔨 Para fundir y forjar necesitas la fragua y el yunque de una herrería: acércate a un herrero (${FORGE_RANGE} casillas).`;

export function getProfessionRecipes(profKey) {
    return (PROFESSIONS[profKey]?.craftingRecipes || []).slice().sort((a, b) => a.minLevel - b.minLevel);
}

export function maxCraftableRecipe(recipe, inventory = gameState.player?.inventory) {
    let max = Infinity;
    for (const m of recipe.materials) max = Math.min(max, Math.floor(countItem(m.itemType, inventory) / m.quantity));
    return Number.isFinite(max) ? max : 0;
}

export const itemName = type => ITEM_TYPES[type]?.name || type;

export function recipeMaterialsText(recipe) {
    return recipe.materials.map(m => `${m.quantity} de ${itemName(m.itemType).toLowerCase()}`).join(', ');
}

function consume(type, amount) {
    const p = gameState.player;
    let left = amount;
    for (const it of p.inventory) {
        if (left <= 0) break;
        if (it.type !== type) continue;
        const take = Math.min(left, it.quantity);
        it.quantity -= take;
        left -= take;
    }
    p.inventory = p.inventory.filter(it => !(it.type === type && it.quantity <= 0));
}

/**
 * Fabrica `qty` unidades de la receta `index` de la profesión.
 * @param {{ gainSkill: Function, addItem: (type, qty)=>boolean, notify: (msg:string)=>void }} deps
 * @returns {{ result: 'unknown'|'no_forge'|'low_skill'|'no_materials'|'full'|'crafted'|'level_up', made: number }}
 */
export function craftProfession(profKey, index, qty, { gainSkill, addItem, notify }) {
    const p = gameState.player;
    const prof = PROFESSIONS[profKey];
    const recipe = getProfessionRecipes(profKey)[index];
    if (!isCraftProfession(profKey) || !recipe || !ITEM_TYPES[recipe.result]) return { result: 'unknown', made: 0 };
    const skill = prof.mainSkill;
    const skillName = SKILLS[skill]?.name || skill;
    const name = itemName(recipe.result);
    if (needsForge(profKey) && !findNearbyForge(p)) {
        notify(NO_FORGE_MSG);
        return { result: 'no_forge', made: 0 };
    }
    const startLevel = professionLevel(profKey, p);
    if (startLevel < recipe.minLevel) {
        notify(`${prof.icon} Necesitas ${skillName} nivel ${recipe.minLevel} para hacer ${name} (tienes ${startLevel}).`);
        return { result: 'low_skill', made: 0 };
    }
    if (maxCraftableRecipe(recipe) < 1) {
        notify(`${prof.icon} No tienes materiales para ${name}: ${recipeMaterialsText(recipe)}.`);
        return { result: 'no_materials', made: 0 };
    }
    if (!p.skills) p.skills = {};
    p.skills[skill] = startLevel;
    const want = Math.max(1, Math.floor(Number(qty) || 1));
    let made = 0;
    let full = false;
    while (made < want && maxCraftableRecipe(recipe) >= 1) {
        for (const m of recipe.materials) consume(m.itemType, m.quantity);
        if (!addItem(recipe.result, 1)) {
            for (const m of recipe.materials) addItem(m.itemType, m.quantity);
            full = true;
            break;
        }
        made++;
        gainSkill(p, skill, true, recipe.expGained);
    }
    if (made === 0) {
        notify('🎒 No tienes sitio en el inventario.');
        return { result: 'full', made: 0 };
    }
    notify(`${prof.icon} Has hecho ${made > 1 ? made + ' × ' : ''}${name}.` + (full ? ' Inventario lleno.' : ''));
    const lvl = p.skills[skill];
    if (lvl > startLevel) {
        const unlocked = getProfessionRecipes(profKey).filter(r => r.minLevel > startLevel && r.minLevel <= lvl).map(r => itemName(r.result));
        notify(`⭐ ¡Tu ${skillName} ha subido a nivel ${lvl}!` + (unlocked.length ? ` Ya puedes hacer: ${unlocked.join(', ')}.` : ''));
        return { result: 'level_up', made };
    }
    return { result: 'crafted', made };
}

// ==================== HERRERÍA ONLINE (la valida el servidor) ====================

/** Mensaje para un smith_craft_failed del servidor */
export function smithFailMessage(data) {
    const name = itemName(data?.recipe);
    switch (data?.reason) {
        case 'no_forge': return `${NO_FORGE_MSG} (el servidor no te ve junto a una herrería)`;
        case 'low_skill': return `🔨 El servidor no lo acepta: necesitas Herrería nivel ${data.need} para hacer ${name} (tienes ${data.have}).`;
        case 'no_materials': return `🔨 El servidor no lo acepta: no tienes materiales para ${name}.`;
        case 'full': return '🎒 No tienes sitio en el inventario.';
        case 'ghost': return '👻 Los fantasmas no pueden forjar.';
        default: return `🔨 El servidor no ha aceptado la receta ${name}.`;
    }
}

/**
 * Herrería en el modo online: comprueba en local (para avisar rápido) y pide al servidor que funda o forje.
 * El inventario no se toca hasta que responde (smith_crafted / smith_craft_failed).
 * @returns {'unknown'|'no_forge'|'low_skill'|'no_materials'|'pending'}
 */
/** Exp de personaje por cada nivel de skill (EXP_POR_SKILL de gainSkillExperience) */
const SKILL_LEVEL_CHAR_EXP = 50;

export function requestSmithCraft(socket, index, qty, { notify, inventoryToServer }) {
    const p = gameState.player;
    const recipe = getProfessionRecipes('BLACKSMITH')[index];
    if (!recipe || !ITEM_TYPES[recipe.result]) return 'unknown';
    if (!findNearbyForge(p)) { notify(NO_FORGE_MSG); return 'no_forge'; }
    const level = professionLevel('BLACKSMITH', p);
    if (level < recipe.minLevel) {
        notify(`🔨 Necesitas Herrería nivel ${recipe.minLevel} para hacer ${itemName(recipe.result)} (tienes ${level}).`);
        return 'low_skill';
    }
    if (maxCraftableRecipe(recipe) < 1) {
        notify(`🔨 No tienes materiales para ${itemName(recipe.result)}: ${recipeMaterialsText(recipe)}.`);
        return 'no_materials';
    }
    socket.emit('smith_craft', {
        recipe: recipe.result,
        qty: Math.max(1, Math.floor(Number(qty) || 1)),
        inventory: inventoryToServer(p.inventory)
    });
    return 'pending';
}

/**
 * Respuesta smith_crafted: el inventario y el nivel de Herrería son los del servidor
 * (con un servidor antiguo, sin `skill`, la Herrería sube en local por cada unidad hecha).
 * @param {{ gainSkill: Function, inventoryFromServer: Function, notify: Function }} deps
 */
export function applySmithCrafted(data, { gainSkill, inventoryFromServer, notify, addExp }) {
    const p = gameState.player;
    if (!p || !data) return;
    const recipe = getProfessionRecipes('BLACKSMITH').find(r => r.result === data.recipe);
    if (Array.isArray(data.inventory)) p.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    const made = Math.max(0, Number(data.made) || 0);
    if (!recipe || !made) return;
    const skill = PROFESSIONS.BLACKSMITH.mainSkill;
    const startLevel = professionLevel('BLACKSMITH', p);
    if (!p.skills) p.skills = {};
    if (Number.isFinite(Number(data.skill))) {
        // Servidor nuevo: él sube la Herrería; aquí solo se copia (y se da la exp de personaje por nivel)
        const gained = Math.max(0, Math.floor(Number(data.levelsGained) || 0));
        p.skills[skill] = Math.max(1, Math.min(100, Math.floor(Number(data.skill))));
        if (!p.skillExp) p.skillExp = {};
        p.skillExp[skill] = Math.max(0, Number(data.skillExp) || 0);
        if (gained && addExp) addExp(SKILL_LEVEL_CHAR_EXP * gained);
    } else {
        p.skills[skill] = startLevel;
        for (let i = 0; i < made; i++) gainSkill(p, skill, true, recipe.expGained);
    }
    notify(`🔨 Has hecho ${made > 1 ? made + ' × ' : ''}${itemName(recipe.result)}.`);
    const lvl = p.skills[skill];
    if (lvl > startLevel) {
        const unlocked = getProfessionRecipes('BLACKSMITH').filter(r => r.minLevel > startLevel && r.minLevel <= lvl).map(r => itemName(r.result));
        notify(`⭐ ¡Tu ${SKILLS[skill]?.name || skill} ha subido a nivel ${lvl}!` + (unlocked.length ? ` Ya puedes hacer: ${unlocked.join(', ')}.` : ''));
    }
}

// ==================== MERCADER ====================

/** Exp de Comercio por operación: crece con el oro movido (mín. 2, máx. 60) */
export function tradingExp(gold) {
    return Math.max(2, Math.min(60, Math.round((Number(gold) || 0) / 5)));
}

// ==================== DOMADOR ====================

export const TAME_RANGE = 2;

// Copia de UNTAMABLE_CLASSES del servidor (Professions.js): el servidor sigue siendo quien decide.
// Estas clases no doman nada: ni caballos ni otros animales o criaturas.
export const UNTAMABLE_CLASSES = ['PIRATE', 'SHAPESHIFTER', 'THIEF', 'BANDIT'];
export const HORSE_UNTAMABLE_CLASSES = UNTAMABLE_CLASSES;
const CLASS_ES_TO_KEY = { pirata: 'PIRATE', trampantojo: 'SHAPESHIFTER', ladron: 'THIEF', 'ladrón': 'THIEF', bandido: 'BANDIT' };

export function canClassTame(cls) {
    const c = String(cls || '').toLowerCase();
    return !UNTAMABLE_CLASSES.includes(CLASS_ES_TO_KEY[c] || c.toUpperCase());
}
export const canClassTameHorse = canClassTame;

/** ¿Es un caballo salvaje? (mismo criterio que isWildHorse del servidor) */
export function isWildHorseNpc(npc) {
    if (!npc) return false;
    return Number(npc.npcTypeId) === 25 || /^caballo\b/i.test(String(npc.name || ''));
}

/** 🌊 ¿Es un caballito de mar salvaje? (isWildSeahorse del servidor) */
export function isWildSeahorseNpc(npc) {
    if (!npc) return false;
    return Number(npc.npcTypeId) === 43 || npc.look === 'seahorse' || /^caballito de mar\b/i.test(String(npc.name || ''));
}

/** NPC del servidor más cercano a TAME_RANGE casillas que se puede intentar domar */
export function findTameTarget(player = gameState.player, npcs = gameState.syncedNPCs) {
    let best = null;
    let bestDist = Infinity;
    for (const npc of (npcs?.values ? npcs.values() : [])) {
        if (!npc || npc.petOf || npc.isAlive === false || npc.hp <= 0 || npc.behavior?.isGuard) continue;
        if (npc.map != null && player.map != null && String(npc.map) !== String(player.map)) continue;
        const d = Math.max(Math.abs(npc.x - player.x), Math.abs(npc.y - player.y));
        if (d <= TAME_RANGE && d < bestDist) { best = npc; bestDist = d; }
    }
    return best;
}

/**
 * Experiencia de Domar por un intento (respuesta tame_result del servidor). Entrena todo intento
 * real sobre un animal domable a tu alcance, salga bien, falle o ya tengas mascota; 0 si no hubo intento.
 */
export function tameAttemptExp(data) {
    if (!data) return 0;
    const lvl = Number(data.level) || 1;
    if (data.success) return 40 + lvl * 5;
    if (data.reason === 'failed') return 10 + lvl * 5;
    if (data.reason === 'has_pet') return 5;
    return 0;
}

/** Experiencia de Domar por un golpe de combate en el que participa tu mascota (atacando o recibiendo); 0 si no es tuya */
export function petCombatTamingExp(data, pet = gameState.pet) {
    const petId = pet?.instanceId;
    if (!data || petId == null) return 0;
    if (data.instanceId === petId) return 4;          // tu mascota golpea
    if (data.targetInstanceId === petId) return 2;    // tu mascota recibe un golpe
    return 0;
}
