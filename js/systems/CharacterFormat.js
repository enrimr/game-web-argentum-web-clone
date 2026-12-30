/**
 * Conversión entre el formato del front web y el del modelo Character del servidor
 * (el mismo que usa el cliente Godot), para que un personaje se pueda usar en los dos.
 *
 * Servidor / Godot:
 *   inventory: [{slot: 1..30, itemId, quantity}] (objetos iguales en un solo hueco)
 *   equipment: {weapon, shield, helmet, armor}
 *   spells:    [{spellId, slot: 1..10}]
 * Web (gameState.player):
 *   inventory: [{type, quantity}]
 *   equipped:  {weapon, shield, head, body, ammunition, ring, amulet, belt}
 *   playerSpells (MagicSystem): [{key, ...}]
 *
 * Funciones puras (sin dependencias) para poder probarlas en Node.
 */

export const MAX_INVENTORY_SLOTS = 30;
export const MAX_SPELL_SLOTS = 10;

// equipped del web -> equipment del servidor
// (ring/amulet/belt: accesorios únicos, js/systems/Accessories.js; mismo nombre en los dos)
const EQUIP_TO_SERVER = { weapon: 'weapon', shield: 'shield', head: 'helmet', body: 'armor', ring: 'ring', amulet: 'amulet', belt: 'belt' };

/** Inventario del servidor (o el antiguo del web) -> inventario del web */
export function inventoryFromServer(list, isKnownItem = () => true) {
    if (!Array.isArray(list)) return [];
    return list
        .filter(e => e && typeof e === 'object')
        .map((e, i) => ({
            type: String(e.itemId ?? e.type ?? ''),
            quantity: Math.max(1, parseInt(e.quantity, 10) || 1),
            slot: Number.isFinite(+e.slot) ? +e.slot : i + 1
        }))
        .filter(e => e.type && isKnownItem(e.type))
        .sort((a, b) => a.slot - b.slot)
        .map(({ type, quantity }) => ({ type, quantity }))
        // Partidas antiguas con dos huecos de la misma espada -> un solo hueco con 2 unidades
        .reduce((out, it) => {
            const same = out.find(o => o.type === it.type);
            if (same) same.quantity += it.quantity; else out.push(it);
            return out;
        }, []);
}

/** Inventario del web -> formato del servidor */
export function inventoryToServer(inventory) {
    if (!Array.isArray(inventory)) return [];
    return inventory
        .filter(it => it && it.type && it.quantity > 0)
        .slice(0, MAX_INVENTORY_SLOTS)
        .map((it, i) => ({ slot: i + 1, itemId: it.type, quantity: it.quantity }));
}

/** equipment del servidor -> equipped del web (acepta también claves del web) */
export function equipmentFromServer(equipment, current = {}) {
    const out = { weapon: null, shield: null, ammunition: null, body: null, head: null, ring: null, amulet: null, belt: null, ...current };
    if (!equipment || typeof equipment !== 'object') return out;
    for (const [web, server] of Object.entries(EQUIP_TO_SERVER)) {
        const id = equipment[server] ?? equipment[web];
        if (id !== undefined) out[web] = id || null;
    }
    return out;
}

/** equipped del web -> equipment del servidor */
export function equipmentToServer(equipped) {
    const out = {};
    for (const [web, server] of Object.entries(EQUIP_TO_SERVER)) {
        out[server] = (equipped && equipped[web]) || null;
    }
    return out;
}

/** Hechizos del servidor ([{spellId, slot}], o claves sueltas) -> lista de claves */
export function spellKeysFromServer(spells) {
    if (!Array.isArray(spells)) return [];
    return spells
        .map((s, i) => (typeof s === 'string'
            ? { key: s, slot: i + 1 }
            : { key: String(s?.spellId ?? s?.key ?? ''), slot: Number.isFinite(+s?.slot) ? +s.slot : i + 1 }))
        .filter(s => s.key)
        .sort((a, b) => a.slot - b.slot)
        .map(s => s.key);
}

/** playerSpells del web -> formato del servidor */
export function spellsToServer(playerSpells) {
    if (!Array.isArray(playerSpells)) return [];
    return playerSpells
        .filter(s => s && s.key)
        .slice(0, MAX_SPELL_SLOTS)
        .map((s, i) => ({ spellId: s.key, slot: i + 1 }));
}
