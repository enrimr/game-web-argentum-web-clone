/**
 * Skills.js
 * Sistema de habilidades y profesiones
 * Inspirado en el sistema de skills de Argentum Online
 */

import { getSkillModifier } from './Classes.js';
import { addExp } from './Experience.js';

// Definición de habilidades (como en AO)
export const SKILLS = {
    // Habilidades de combate
    COMBAT: {
        id: 1,
        name: 'Combate con Armas',
        description: 'Mejora tu efectividad en combate cuerpo a cuerpo',
        type: 'combat',
        maxLevel: 100,
        icon: '⚔️'
    },
    DEFENSE: {
        id: 2,
        name: 'Defensa con Escudos',
        description: 'Aumenta tu capacidad de bloquear ataques',
        type: 'combat',
        maxLevel: 100,
        icon: '🛡️'
    },
    RANGED: {
        id: 3,
        name: 'Combate a Distancia',
        description: 'Mejora tu puntería con arcos y proyectiles',
        type: 'combat',
        maxLevel: 100,
        icon: '🏹'
    },
    WRESTLING: {
        id: 4,
        name: 'Combate Cuerpo a Cuerpo',
        description: 'Lucha sin armas con mayor efectividad',
        type: 'combat',
        maxLevel: 100,
        icon: '👊'
    },
    TACTICS: {
        id: 5,
        name: 'Evasión en Combate',
        description: 'Esquiva ataques enemigos',
        type: 'combat',
        maxLevel: 100,
        icon: '🤸'
    },
    
    // Habilidades mágicas
    MAGIC: {
        id: 6,
        name: 'Magia',
        description: 'Aumenta el poder de tus hechizos',
        type: 'magic',
        maxLevel: 100,
        icon: '✨'
    },
    MEDITATE: {
        id: 7,
        name: 'Meditar',
        description: 'Recupera maná más rápido',
        type: 'magic',
        maxLevel: 100,
        icon: '🧘'
    },
    
    // Habilidades de trabajo
    MINING: {
        id: 8,
        name: 'Minería',
        description: 'Extrae minerales de las minas',
        type: 'work',
        maxLevel: 100,
        icon: '⛏️',
        profession: 'minero'
    },
    WOODCUTTING: {
        id: 9,
        name: 'Talar',
        description: 'Corta árboles para obtener madera',
        type: 'work',
        maxLevel: 100,
        icon: '🪓',
        profession: 'leñador'
    },
    FISHING: {
        id: 10,
        name: 'Pesca',
        description: 'Pesca en ríos y lagos',
        type: 'work',
        maxLevel: 100,
        icon: '🎣',
        profession: 'pescador'
    },
    BLACKSMITHING: {
        id: 11,
        name: 'Herrería',
        description: 'Forja armas y armaduras',
        type: 'craft',
        maxLevel: 100,
        icon: '🔨',
        profession: 'herrero'
    },
    CARPENTRY: {
        id: 12,
        name: 'Carpintería',
        description: 'Construye flechas, arcos, escudos y barcas (usa el serrucho: lista según tu nivel)',
        type: 'craft',
        maxLevel: 100,
        icon: '🪚',
        profession: 'carpintero'
    },
    TAILORING: {
        id: 21,
        name: 'Sastrería',
        description: 'Curte pieles y cose ropa y armaduras de cuero',
        type: 'craft',
        maxLevel: 100,
        icon: '🧵',
        profession: 'sastre'
    },
    COOKING: {
        id: 22,
        name: 'Cocina',
        description: 'Cocina el pescado y la carne para recuperar vida',
        type: 'craft',
        maxLevel: 100,
        icon: '🍳',
        profession: 'cocinero'
    },
    ALCHEMY: {
        id: 23,
        name: 'Alquimia',
        description: 'Prepara pociones de vida, maná y antídotos',
        type: 'craft',
        maxLevel: 100,
        icon: '⚗️',
        profession: 'alquimista'
    },
    
    // Habilidades sociales
    TRADING: {
        id: 13,
        name: 'Comercio',
        description: 'Mejores precios al comprar y vender',
        type: 'social',
        maxLevel: 100,
        icon: '💰',
        profession: 'mercader'
    },
    LEADERSHIP: {
        id: 14,
        name: 'Liderazgo',
        description: 'Comandar grupos de aventureros',
        type: 'social',
        maxLevel: 100,
        icon: '👑'
    },
    
    // Habilidades especiales
    STEALING: {
        id: 15,
        name: 'Robar',
        description: 'Roba items de otros personajes',
        type: 'rogue',
        maxLevel: 100,
        icon: '🦹'
    },
    HIDING: {
        id: 16,
        name: 'Ocultarse',
        description: 'Vuélvete invisible temporalmente',
        type: 'rogue',
        maxLevel: 100,
        icon: '🥷'
    },
    LOCKPICKING: {
        id: 24,
        name: 'Abrir Cerraduras',
        description: 'Abre cofres y puertas cerradas sin llave',
        type: 'rogue',
        maxLevel: 100,
        icon: '🔓'
    },
    STABBING: {
        id: 17,
        name: 'Apuñalar',
        description: 'Ataque crítico desde las sombras',
        type: 'rogue',
        maxLevel: 100,
        icon: '🗡️'
    },
    TAMING: {
        id: 18,
        name: 'Domar Animales',
        description: 'Domestica criaturas salvajes',
        type: 'special',
        maxLevel: 100,
        icon: '🐺',
        profession: 'domador'
    },
    SURVIVAL: {
        id: 19,
        name: 'Supervivencia',
        description: 'Resistencia en ambientes hostiles',
        type: 'special',
        maxLevel: 100,
        icon: '🏕️'
    },
    NAVIGATION: {
        id: 20,
        name: 'Navegación',
        description: 'Maneja barcos y embarcaciones: se entrena navegando y desbloquea la Carabela, la Nao y el Barco pirata',
        type: 'special',
        maxLevel: 100,
        icon: '⛵',
        profession: 'navegante'
    }
};

// Profesiones (trabajos) como en AO
export const PROFESSIONS = {
    MINER: {
        id: 'minero',
        name: 'Minero',
        description: 'Extrae minerales preciosos de las profundidades',
        mainSkill: 'MINING',
        icon: '⛏️',
        workInterval: 3000, // ms entre acciones
        resources: [
            { id: 'IRON_ORE', name: 'Mineral de Hierro', minLevel: 1, chance: 0.7 },
            { id: 'COAL', name: 'Carbón', minLevel: 5, chance: 0.6 },
            { id: 'SILVER_ORE', name: 'Mineral de Plata', minLevel: 20, chance: 0.4 },
            { id: 'GOLD_ORE', name: 'Mineral de Oro', minLevel: 40, chance: 0.2 },
            { id: 'DIAMOND', name: 'Diamante', minLevel: 70, chance: 0.05 }
        ]
    },
    
    LUMBERJACK: {
        id: 'leñador',
        name: 'Leñador',
        description: 'Tala árboles para obtener madera',
        mainSkill: 'WOODCUTTING',
        icon: '🪓',
        workInterval: 2500,
        resources: [
            { id: 'WOOD', name: 'Madera', minLevel: 1, chance: 0.8 },
            { id: 'OAK_WOOD', name: 'Madera de Roble', minLevel: 15, chance: 0.5 },
            { id: 'ELVEN_WOOD', name: 'Madera Élfica', minLevel: 50, chance: 0.2 }
        ]
    },
    
    FISHERMAN: {
        id: 'pescador',
        name: 'Pescador',
        description: 'Pesca en ríos, lagos y mares',
        mainSkill: 'FISHING',
        icon: '🎣',
        workInterval: 4000,
        resources: [
            { id: 'FISH', name: 'Pez', minLevel: 1, chance: 0.7 },
            { id: 'BIG_FISH', name: 'Pez Grande', minLevel: 20, chance: 0.3 },
            { id: 'RARE_FISH', name: 'Pez Raro', minLevel: 50, chance: 0.1 }
        ]
    },
    
    BLACKSMITH: {
        id: 'herrero',
        name: 'Herrero',
        description: 'Funde el mineral en lingotes y forja con ellos armas, armaduras y herramientas',
        mainSkill: 'BLACKSMITHING',
        icon: '🔨',
        workInterval: 5000,
        // Primero se funde (mineral → lingote) y después se forja con los lingotes
        craftingRecipes: [
            { result: 'IRON_INGOT', materials: [{ itemType: 'IRON_ORE', quantity: 3 }], minLevel: 1, expGained: 10 },
            { result: 'PICKAXE_IRON', materials: [{ itemType: 'IRON_INGOT', quantity: 3 }, { itemType: 'WOOD', quantity: 2 }], minLevel: 5, expGained: 30 },
            { result: 'AXE_IRON', materials: [{ itemType: 'IRON_INGOT', quantity: 3 }, { itemType: 'WOOD', quantity: 2 }], minLevel: 5, expGained: 30 },
            { result: 'SWORD', materials: [{ itemType: 'IRON_INGOT', quantity: 3 }, { itemType: 'WOOD', quantity: 1 }], minLevel: 10, expGained: 50 },
            { result: 'SHIELD_IRON', materials: [{ itemType: 'IRON_INGOT', quantity: 5 }, { itemType: 'WOOD', quantity: 3 }], minLevel: 15, expGained: 60 },
            { result: 'SILVER_INGOT', materials: [{ itemType: 'SILVER_ORE', quantity: 2 }, { itemType: 'COAL', quantity: 1 }], minLevel: 20, expGained: 25 },
            { result: 'SWORD_IRON', materials: [{ itemType: 'IRON_INGOT', quantity: 6 }, { itemType: 'COAL', quantity: 2 }], minLevel: 25, expGained: 100 },
            { result: 'HELMET_FULL', materials: [{ itemType: 'IRON_INGOT', quantity: 6 }], minLevel: 30, expGained: 110 },
            { result: 'SCIMITAR', materials: [{ itemType: 'IRON_INGOT', quantity: 5 }, { itemType: 'SILVER_INGOT', quantity: 3 }], minLevel: 35, expGained: 130 },
            { result: 'GOLD_INGOT', materials: [{ itemType: 'GOLD_ORE', quantity: 2 }, { itemType: 'COAL', quantity: 1 }], minLevel: 40, expGained: 40 },
            { result: 'ARMOR_PLATE', materials: [{ itemType: 'IRON_INGOT', quantity: 12 }, { itemType: 'COAL', quantity: 3 }], minLevel: 45, expGained: 180 },
            { result: 'HELMET_GOLD', materials: [{ itemType: 'IRON_INGOT', quantity: 4 }, { itemType: 'GOLD_INGOT', quantity: 4 }], minLevel: 55, expGained: 220 },
            { result: 'ARMOR_PLATE_GOLD', materials: [{ itemType: 'IRON_INGOT', quantity: 8 }, { itemType: 'GOLD_INGOT', quantity: 8 }], minLevel: 70, expGained: 300 }
        ]
    },
    
    CARPENTER: {
        id: 'carpintero',
        name: 'Carpintero',
        description: 'Crea arcos, flechas y estructuras de madera',
        mainSkill: 'CARPENTRY',
        icon: '🪚',
        workInterval: 4000,
        craftingRecipes: [
            {
                result: 'ARROW',
                materials: [
                    { itemType: 'WOOD', quantity: 1 },
                    { itemType: 'FEATHER', quantity: 1 }
                ],
                minLevel: 5,
                quantity: 10,
                expGained: 20
            },
            {
                result: 'BOW',
                materials: [
                    { itemType: 'WOOD', quantity: 15 },
                    { itemType: 'STRING', quantity: 2 }
                ],
                minLevel: 20,
                expGained: 80
            },
            {
                result: 'BOW_ELVEN',
                materials: [
                    { itemType: 'ELVEN_WOOD', quantity: 20 },
                    { itemType: 'STRING', quantity: 3 }
                ],
                minLevel: 60,
                expGained: 200
            }
        ]
    },

    NAVIGATOR: {
        id: 'navegante',
        name: 'Navegante',
        description: 'Gobierna barcas y barcos. Equipa la embarcación al borde del agua para montarte y desequípala junto a la orilla para bajar',
        mainSkill: 'NAVIGATION',
        icon: '⛵',
        // Embarcaciones que desbloquea según el nivel de Navegación (js/systems/Boat.js VESSELS)
        unlocks: [
            { id: 'BOAT', name: 'Barca', minLevel: 0 },
            { id: 'CARAVEL', name: 'Carabela', minLevel: 10 },
            { id: 'NAO', name: 'Nao', minLevel: 25 },
            { id: 'PIRATE_SHIP', name: 'Barco pirata (solo Piratas)', minLevel: 40 }
        ]
    },

    TAILOR: {
        id: 'sastre',
        name: 'Sastre',
        description: 'Curte las pieles y el cuero que sueltan las bestias y cose ropa y armaduras',
        mainSkill: 'TAILORING',
        icon: '🧵',
        workInterval: 4000,
        craftingRecipes: [
            { result: 'LEATHER', materials: [{ itemType: 'PELT', quantity: 2 }], minLevel: 1, expGained: 10 },
            { result: 'HELMET_LEATHER', materials: [{ itemType: 'PELT', quantity: 3 }], minLevel: 5, expGained: 30 },
            { result: 'ARMOR_LEATHER', materials: [{ itemType: 'PELT', quantity: 6 }, { itemType: 'WOOL', quantity: 2 }], minLevel: 15, expGained: 70 },
            { result: 'ROBE_MAGE', materials: [{ itemType: 'WOOL', quantity: 10 }], minLevel: 30, expGained: 120 },
            { result: 'TURBAN_DESERT', materials: [{ itemType: 'WOOL', quantity: 4 }, { itemType: 'LEATHER', quantity: 1 }], minLevel: 20, expGained: 80 },
            { result: 'ROBE_DESERT', materials: [{ itemType: 'WOOL', quantity: 8 }, { itemType: 'LEATHER', quantity: 3 }], minLevel: 25, expGained: 100 },
            { result: 'HOOD_MAGE', materials: [{ itemType: 'WOOL', quantity: 5 }, { itemType: 'TROLL_HIDE', quantity: 1 }], minLevel: 40, expGained: 150 },
            { result: 'CLOAK_ELVEN', materials: [{ itemType: 'SPIDER_SILK', quantity: 6 }, { itemType: 'LEATHER', quantity: 4 }], minLevel: 50, expGained: 220 }
        ]
    },

    COOK: {
        id: 'cocinero',
        name: 'Cocinero',
        description: 'Cocina lo que pescas y cazas: la comida cura más que el pescado crudo',
        mainSkill: 'COOKING',
        icon: '🍳',
        workInterval: 3000,
        craftingRecipes: [
            { result: 'FISH_COOKED', materials: [{ itemType: 'FISH', quantity: 1 }, { itemType: 'WOOD', quantity: 1 }], minLevel: 1, expGained: 10 },
            { result: 'FISH_BIG_COOKED', materials: [{ itemType: 'FISH_BIG', quantity: 1 }, { itemType: 'WOOD', quantity: 2 }], minLevel: 20, expGained: 30 },
            { result: 'FISH_RARE_COOKED', materials: [{ itemType: 'FISH_RARE', quantity: 1 }, { itemType: 'WOOD', quantity: 3 }], minLevel: 50, expGained: 80 }
        ]
    },

    ALCHEMIST: {
        id: 'alquimista',
        name: 'Alquimista',
        description: 'Destila pociones con lo que dan los monstruos y la naturaleza',
        mainSkill: 'ALCHEMY',
        icon: '⚗️',
        workInterval: 5000,
        craftingRecipes: [
            { result: 'POTION_RED', materials: [{ itemType: 'FISH', quantity: 2 }], minLevel: 5, expGained: 25 },
            { result: 'POTION_BLUE', materials: [{ itemType: 'FANG', quantity: 2 }], minLevel: 15, expGained: 50 },
            { result: 'POTION_GREEN', materials: [{ itemType: 'FANG', quantity: 1 }, { itemType: 'PELT', quantity: 1 }], minLevel: 25, expGained: 70 }
        ]
    },

    TAMER: {
        id: 'domador',
        name: 'Domador',
        description: 'Amansa animales salvajes para que luchen a tu lado',
        mainSkill: 'TAMING',
        icon: '🐺'
    },

    MERCHANT: {
        id: 'mercader',
        name: 'Mercader',
        description: 'Compra barato y vende caro a los comerciantes de las ciudades',
        mainSkill: 'TRADING',
        icon: '💰'
    }
};

/** Rango de una profesión según el nivel de su skill principal */
export function getProfessionRank(level) {
    const lvl = Number(level) || 0;
    if (lvl >= 75) return 'Gran Maestro';
    if (lvl >= 50) return 'Maestro';
    if (lvl >= 25) return 'Oficial';
    if (lvl >= 10) return 'Aprendiz';
    return 'Novato';
}

/** Profesiones con el nivel del jugador (skills locales en MAYÚSCULAS o del servidor en minúsculas) */
export function getPlayerProfessions(player) {
    const sk = player?.skills || {};
    return Object.entries(PROFESSIONS).map(([key, prof]) => {
        const level = Math.max(Number(sk[prof.mainSkill]) || 0, Number(sk[prof.mainSkill.toLowerCase()]) || 0);
        return { key, ...prof, level, rank: getProfessionRank(level) };
    });
}

/**
 * Calcula la experiencia necesaria para el siguiente nivel de skill
 * Fórmula similar a AO - progresión exponencial
 */
export function calculateSkillExpRequired(currentLevel) {
    // Formula exponencial: cada nivel requiere más exp
    return Math.floor(currentLevel * 50 * (1 + currentLevel / 100));
}

/**
 * Calcula la probabilidad de éxito basada en el nivel de skill
 * Usa la fórmula cuadrática de Argentum Online
 * @param {number} skillLevel - Nivel actual de la skill (1-100)
 * @returns {number} Probabilidad de éxito (menor número = más fácil)
 */
export function calculateSuccessChance(skillLevel) {
    // Formula cuadrática de AO: -0.00125*x^2 - 0.3*x + 49
    // Skill 1: ~48 (difícil, 1/48 = 2% chance)
    // Skill 50: ~19 (medio, 1/19 = 5% chance)
    // Skill 100: ~5 (fácil, 1/5 = 20% chance)
    return Math.floor(-0.00125 * skillLevel * skillLevel - 0.3 * skillLevel + 49);
}

/**
 * Gana experiencia en una skill y sube de nivel si corresponde
 * @param {Object} player - Objeto del jugador
 * @param {string} skillName - Nombre de la skill (ej: 'WOODCUTTING')
 * @param {boolean} success - Si la acción fue exitosa
 * @returns {boolean} True si subió de nivel
 */
export function gainSkillExperience(player, skillName, success, baseExpOverride = null) {
    // Obtener el modificador de clase
    const classModifier = getSkillModifier(player.class, skillName);
    
    // Exp ganada: 10 si éxito, 5 si fallo
    // El modificador de clase afecta la exp ganada (más difícil = menos exp efectiva)
    const baseExp = baseExpOverride ?? (success ? 10 : 5);
    if (!player.skills) player.skills = {};
    if (!player.skillExp) player.skillExp = {};
    const expGained = Math.max(1, Math.floor(baseExp / classModifier));
    
    // Añadir experiencia
    player.skillExp[skillName] = (player.skillExp[skillName] || 0) + expGained;
    
    // Calcular exp necesaria para siguiente nivel (multiplicada por modificador de clase)
    const currentLevel = player.skills[skillName] || 1;
    const baseExpNeeded = calculateSkillExpRequired(currentLevel);
    const expNeeded = Math.floor(baseExpNeeded * classModifier);
    
    // ¿Subió de nivel?
    if (player.skillExp[skillName] >= expNeeded) {
        // Subir nivel de skill
        player.skills[skillName] = Math.min(100, currentLevel + 1);
        player.skillExp[skillName] = 0; // Resetear experiencia de skill
        
        // Ganar experiencia de personaje (como en Argentum Online)
        const EXP_POR_SKILL = 50;
        addExp(EXP_POR_SKILL);
        
        return true; // Indicar que subió de nivel de skill
    }
    
    return false; // No subió de nivel
}

/**
 * Calcula el multiplicador de éxito basado en el nivel de skill
 */
export function getSkillSuccessRate(skillLevel, taskDifficulty) {
    const baseRate = 0.5;
    const levelBonus = (skillLevel / 100) * 0.4;
    const difficultyPenalty = (taskDifficulty / 100) * 0.3;
    
    return Math.min(0.95, Math.max(0.05, baseRate + levelBonus - difficultyPenalty));
}

/**
 * Obtiene la experiencia ganada por realizar una acción
 */
export function calculateSkillExpGain(skillLevel, taskDifficulty, success) {
    const baseExp = 10;
    const difficultyMultiplier = 1 + (taskDifficulty / 100);
    const successMultiplier = success ? 1 : 0.5;
    
    return Math.floor(baseExp * difficultyMultiplier * successMultiplier);
}

/** Skills del web (MAYÚSCULAS) ↔ claves del modelo Character del servidor */
export const SERVER_SKILL_KEYS = {
    MEDITATE: 'meditation', SURVIVAL: 'survival', TAMING: 'taming', MINING: 'mining',
    WOODCUTTING: 'woodcutting', FISHING: 'fishing', BLACKSMITHING: 'blacksmithing',
    CARPENTRY: 'carpentry', NAVIGATION: 'navigation', TAILORING: 'tailoring', COOKING: 'cooking',
    ALCHEMY: 'alchemy', TRADING: 'trading', LOCKPICKING: 'lockpicking', HIDING: 'stealth', MAGIC: 'magic',
    COMBAT: 'combat', DEFENSE: 'defense', RANGED: 'ranged', WRESTLING: 'wrestling', TACTICS: 'tactics',
    LEADERSHIP: 'leadership', STEALING: 'stealing', STABBING: 'stabbing'
};

/** Skills para update_stats: todas las que el servidor guarda (el servidor nunca las baja) */
export function skillsToServer(player) {
    const sk = player?.skills || {};
    const out = {};
    for (const [local, server] of Object.entries(SERVER_SKILL_KEYS)) {
        const lvl = Math.max(Number(sk[local]) || 0, Number(sk[server]) || 0);
        if (lvl > 0) out[server] = Math.min(100, Math.floor(lvl));
    }
    return out;
}

/** Carga las skills guardadas en el servidor (se queda con el mayor de local y guardado) */
export function applyServerSkills(player, saved) {
    if (!player || !saved || typeof saved !== 'object') return;
    player.skills = player.skills || {};
    for (const [local, server] of Object.entries(SERVER_SKILL_KEYS)) {
        const v = Number(saved[server]) || 0;
        if (v <= 0) continue;
        player.skills[server] = v;
        player.skills[local] = Math.max(Number(player.skills[local]) || 0, v);
    }
}
