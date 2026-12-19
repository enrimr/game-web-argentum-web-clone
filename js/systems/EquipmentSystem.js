/**
 * EquipmentSystem.js
 * Sistema de gestión de equipamiento visual
 * Maneja qué equipo tiene cada personaje y cómo se renderiza en capas
 */

/**
 * Estructura de equipamiento visual
 * Cada personaje puede tener:
 * - armor: Túnica/Armadura (Layer 2)
 * - helmet: Casco/Capucha (Layer 3)
 * - weapon: Arma (Layer 4)
 * - shield: Escudo (Layer 5)
 */

import { getEquippedItemSprite, resolveWornItem } from '../graphics/sprites/EquippedItemSprites.js';

/** Prefijo de las capas que son un objeto real (se dibujan con su icono cozy) */
export const ITEM_PREFIX = 'item:';
/** Capa visual -> hueco de equipo */
const LAYER_SLOT = { armor: 'body', helmet: 'head', weapon: 'weapon', shield: 'shield' };

/**
 * Mapeo de clases a equipamiento por defecto
 */
const CLASS_EQUIPMENT_DEFAULTS = {
    'Guerrero': {
        armor: 'armorPlate',
        helmet: 'helmetFull',
        weapon: 'weaponSwordLong',
        shield: 'shieldLarge'
    },
    'Mago': {
        armor: 'armorRobeLightBlue',
        helmet: 'helmetHood',
        weapon: 'weaponStaff',
        shield: null
    },
    'Arquero': {
        armor: 'armorLeather',
        helmet: 'helmetLight',
        weapon: 'weaponBow',
        shield: null
    },
    'Clérigo': {
        armor: 'armorCleric',
        helmet: 'helmetCrown',
        weapon: 'weaponHammer',
        shield: 'shieldSmall'
    },
    'Asesino': {
        armor: 'armorLeatherDark',
        helmet: 'helmetHoodBrown',
        weapon: 'weaponDagger',
        shield: null
    },
    'Paladín': {
        armor: 'armorPlateGold',
        helmet: 'helmetFullGold',
        weapon: 'weaponSwordLong',
        shield: 'shieldLarge'
    }
};

/**
 * Obtiene el equipamiento visual por defecto para una clase
 * @param {string} className - Nombre de la clase
 * @returns {object} Equipamiento visual
 */
export function getDefaultEquipmentForClass(className) {
    return CLASS_EQUIPMENT_DEFAULTS[className] || {
        armor: null,
        helmet: null,
        weapon: 'weaponSwordShort',
        shield: 'shieldWooden'
    };
}

/**
 * Obtiene equipamiento aleatorio para una clase específica
 * @param {string} className - Nombre de la clase
 * @returns {object} Equipamiento visual
 */
export function getRandomEquipmentForClass(className) {
    const defaults = CLASS_EQUIPMENT_DEFAULTS[className];
    
    if (!defaults) {
        return getDefaultEquipmentForClass(className);
    }
    
    // Agregar algo de variación aleatoria
    const variations = {
        'Guerrero': [
            { armor: 'armorPlate', helmet: 'helmetFull', weapon: 'weaponSwordLong', shield: 'shieldLarge' },
            { armor: 'armorPlateGold', helmet: 'helmetFullGold', weapon: 'weaponSwordLong', shield: 'shieldLarge' },
            { armor: 'armorPlate', helmet: 'helmetFull', weapon: 'weaponHammer', shield: 'shieldLarge' }
        ],
        'Mago': [
            { armor: 'armorRobeLightBlue', helmet: 'helmetHood', weapon: 'weaponStaff', shield: null },
            { armor: 'armorRobeDark', helmet: 'helmetHood', weapon: 'weaponStaff', shield: null }
        ],
        'Arquero': [
            { armor: 'armorLeather', helmet: 'helmetLight', weapon: 'weaponBow', shield: null },
            { armor: 'armorLeather', helmet: null, weapon: 'weaponBow', shield: null }
        ],
        'Clérigo': [
            { armor: 'armorCleric', helmet: 'helmetCrown', weapon: 'weaponHammer', shield: 'shieldSmall' },
            { armor: 'armorCleric', helmet: 'helmetCrown', weapon: 'weaponStaff', shield: null }
        ],
        'Asesino': [
            { armor: 'armorLeatherDark', helmet: 'helmetHoodBrown', weapon: 'weaponDagger', shield: null },
            { armor: 'armorLeatherDark', helmet: 'helmetHood', weapon: 'weaponDagger', shield: null }
        ],
        'Paladín': [
            { armor: 'armorPlateGold', helmet: 'helmetFullGold', weapon: 'weaponSwordLong', shield: 'shieldLarge' },
            { armor: 'armorPlateGold', helmet: 'helmetFullGold', weapon: 'weaponHammer', shield: 'shieldLarge' }
        ]
    };
    
    const classVariations = variations[className] || [defaults];
    return classVariations[Math.floor(Math.random() * classVariations.length)];
}

/**
 * Renderiza el equipamiento de un personaje en capas
 * @param {CanvasRenderingContext2D} ctx - Contexto del canvas
 * @param {object} screenPos - Posición en pantalla {x, y}
 * @param {object} equipment - Equipamiento del personaje
 * @param {object} sprites - Objeto con todos los sprites
 */
export function renderEquipmentLayers(ctx, screenPos, equipment, sprites, tileSize, opts = {}) {
    if (!equipment) return;
    const tile = tileSize || sprites?.player?.width || 32;
    const { race = 'human', facing = 'down', working = false } = opts;
    // Capas en orden: armadura (2), casco (3), arma (4), escudo (5)
    for (const layer of ['armor', 'helmet', 'weapon', 'shield']) {
        const key = equipment[layer];
        if (!key) continue;
        // Trabajando, la herramienta la dibuja la animación de trabajo
        if (working && layer === 'weapon') continue;
        if (typeof key === 'string' && key.startsWith(ITEM_PREFIX)) {
            // Objeto real equipado: mismo dibujo y paleta que su icono, ajustado a raza y dirección
            const sprite = getEquippedItemSprite(key.slice(ITEM_PREFIX.length), LAYER_SLOT[layer], tile, race, facing);
            if (sprite) ctx.drawImage(sprite, screenPos.x - sprite.equipPad, screenPos.y - sprite.equipPad);
        } else if (sprites[key]) {
            ctx.drawImage(sprites[key], screenPos.x, screenPos.y);
        }
    }
}

/**
 * Obtiene el equipamiento visual desde el inventario del jugador
 * @param {object} player - Objeto jugador con inventario y equipped
 * @returns {object} Equipamiento visual para renderizar
 */
export function getPlayerVisualEquipment(player) {
    if (!player?.equipped) {
        return {
            armor: null,
            helmet: null,
            weapon: null,
            shield: null
        };
    }
    
    // Mapear items equipados a sprites visuales
    const equipment = {
        armor: null,
        helmet: null,
        weapon: null,
        shield: null
    };
    
    // Armadura corporal equipada (slot 'body')
    if (player.equipped.body) {
        equipment.armor = mapItemToVisualSprite(player.equipped.body, 'armor');
    }
    
    // Casco equipado (slot 'head')
    if (player.equipped.head) {
        equipment.helmet = mapItemToVisualSprite(player.equipped.head, 'helmet');
    }
    
    // Arma equipada
    if (player.equipped.weapon) {
        equipment.weapon = mapItemToVisualSprite(player.equipped.weapon, 'weapon');
    }
    
    // Escudo equipado
    if (player.equipped.shield) {
        equipment.shield = mapItemToVisualSprite(player.equipped.shield, 'shield');
    }
    
    return equipment;
}

/**
 * Mapea un item del inventario a su sprite visual correspondiente
 * @param {string} itemType - Tipo de item del inventario
 * @param {string} category - Categoría (weapon, shield, armor, helmet)
 * @returns {string|null} Capa visual ('item:TIPO') o null si no se ve puesto
 */
function mapItemToVisualSprite(itemType, category) {
    const type = String(itemType?.type ?? itemType ?? '');
    return resolveWornItem(type, LAYER_SLOT[category]) ? ITEM_PREFIX + type : null;
}

/**
 * Crea equipo visual aleatorio para un bot basado en su clase
 * @param {string} className - Clase del bot
 * @returns {object} Equipamiento visual
 */
export function createBotEquipment(className) {
    return getRandomEquipmentForClass(className);
}
