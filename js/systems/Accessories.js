/**
 * Accesorios únicos (anillos, amuletos, cinturones) con bonus fijos de atributos.
 *
 * La fuente maestra es la BD del servidor (calima-online-server src/config/accessories.js,
 * ruta `equipment.accessories` de la configuración de balanceo): llega al conectar en
 * 'balance_config' (BalanceConfig.js) y sustituye a esta tabla. Sin conexión se usa esta copia
 * (los mismos valores con los que el servidor siembra la BD).
 *
 * Los bonus no se guardan en el personaje: se calculan a partir de lo equipado (effectiveAttributes),
 * así que al desequipar vuelven los atributos base. Módulo sin dependencias (se prueba en Node).
 */

export const ACCESSORY_SLOTS = ['ring', 'amulet', 'belt'];
export const ATTRIBUTE_KEYS = ['strength', 'dexterity', 'intelligence', 'constitution', 'charisma'];
export const ACCESSORY_BONUS_KEYS = [...ATTRIBUTE_KEYS, 'defense'];

export const BONUS_LABELS = {
    strength: 'Fuerza', dexterity: 'Agilidad', intelligence: 'Inteligencia',
    constitution: 'Constitución', charisma: 'Carisma', defense: '% defensa'
};
const SLOT_INFO = {
    ring: { icon: '💍', label: 'Anillo' },
    amulet: { icon: '📿', label: 'Amuleto' },
    belt: { icon: '🎗️', label: 'Cinturón' }
};

export const UNIQUE_ACCESSORIES = {
    RING_BEAR: { name: 'Anillo del Oso Pardo', slot: 'ring', bonuses: { strength: 6, constitution: 2 } },
    RING_HAWK: { name: 'Anillo del Halcón', slot: 'ring', bonuses: { dexterity: 6, charisma: 2 } },
    RING_SAGE: { name: 'Anillo del Sabio Guanche', slot: 'ring', bonuses: { intelligence: 6, charisma: 2 } },
    RING_MAGMA: { name: 'Anillo de Magma', slot: 'ring', bonuses: { strength: 4, intelligence: 4 } },
    BELT_TROLL: { name: 'Cinturón del Troll', slot: 'belt', bonuses: { constitution: 6, defense: 3 } },
    BELT_GIANT: { name: 'Cinturón del Gigante', slot: 'belt', bonuses: { strength: 8 } },
    BELT_HUNTER: { name: 'Cinturón del Cazador', slot: 'belt', bonuses: { dexterity: 5, defense: 2 } },
    AMULET_TIBICENA: { name: 'Amuleto del Tibicena', slot: 'amulet', bonuses: { strength: 3, dexterity: 3, constitution: 3 } },
    AMULET_GUAYOTA: { name: 'Amuleto de Guayota', slot: 'amulet', bonuses: { intelligence: 8, defense: 2 } },
    AMULET_DRAGON: { name: 'Amuleto del Dragón Ancestral', slot: 'amulet', bonuses: { strength: 5, intelligence: 5, defense: 4 } }
};

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const validDef = d => isObj(d) && typeof d.name === 'string' && ACCESSORY_SLOTS.includes(d.slot);

export function accessoryDef(itemId) {
    if (typeof itemId !== 'string') return null;
    const d = UNIQUE_ACCESSORIES[itemId.split('~')[0]];
    return validDef(d) ? d : null;
}
export const isAccessory = id => !!accessoryDef(id);

/** "+6 Fuerza, +2 Constitución" */
export function bonusText(bonuses) {
    return ACCESSORY_BONUS_KEYS
        .filter(k => Number(bonuses?.[k]))
        .map(k => `${bonuses[k] > 0 ? '+' : ''}${bonuses[k]} ${BONUS_LABELS[k]}`)
        .join(', ');
}

/** Definición de objeto (ITEM_TYPES) de un accesorio */
export function accessoryItemDef(def) {
    const info = SLOT_INFO[def.slot];
    return {
        name: def.name,
        icon: info.icon,
        stackable: false,
        maxStack: 1,
        type: 'accessory',
        sprite: 'goldIngot', // sprite genérico del suelo (el icono lo pone CozyItems según el hueco)
        slot: def.slot,
        unique: true,
        bonuses: { ...def.bonuses },
        description: `${info.label} único (${bonusText(def.bonuses)})`
    };
}

const installed = new Set();
/** Registra los accesorios como objetos en `itemTypes` (BASE_ITEM_TYPES) */
export function installAccessoryItems(itemTypes) {
    for (const id of installed) if (!validDef(UNIQUE_ACCESSORIES[id])) delete itemTypes[id];
    installed.clear();
    for (const [id, d] of Object.entries(UNIQUE_ACCESSORIES)) {
        if (!validDef(d)) continue;
        itemTypes[id] = accessoryItemDef(d);
        installed.add(id);
    }
}

/** Sustituye la tabla por la del servidor y actualiza los objetos. Devuelve true si era válida. */
export function applyServerAccessories(table, itemTypes) {
    if (!isObj(table)) return false;
    for (const k of Object.keys(UNIQUE_ACCESSORIES)) delete UNIQUE_ACCESSORIES[k];
    for (const [id, d] of Object.entries(table)) if (validDef(d)) UNIQUE_ACCESSORIES[id] = structuredClone(d);
    if (itemTypes) installAccessoryItems(itemTypes);
    return true;
}

/** Suma de los bonus de los accesorios equipados (cada uno solo cuenta en su hueco). */
export function accessoryBonuses(equipped) {
    const total = Object.fromEntries(ACCESSORY_BONUS_KEYS.map(k => [k, 0]));
    if (!isObj(equipped)) return total;
    for (const slot of ACCESSORY_SLOTS) {
        const d = accessoryDef(equipped[slot]);
        if (!d || d.slot !== slot) continue;
        for (const k of ACCESSORY_BONUS_KEYS) {
            const v = Number(d.bonuses?.[k]);
            if (Number.isFinite(v)) total[k] += Math.trunc(v);
        }
    }
    return total;
}

/** Atributos del jugador con los accesorios: { strength: { base, bonus, total }, ... } */
export function effectiveAttributes(player) {
    const b = accessoryBonuses(player?.equipped);
    const out = {};
    for (const k of ATTRIBUTE_KEYS) {
        const base = Number(player?.[k]) || 0;
        out[k] = { base, bonus: b[k], total: base + b[k] };
    }
    out.defense = b.defense;
    return out;
}
