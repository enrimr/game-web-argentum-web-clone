/**
 * EquipmentRules.js
 * Equipo rechazado por el servidor (evento equipment_rejected: { items: [itemId], reason }).
 * Sin dependencias del DOM para poder probarlo con node.
 */
import { canEquipItem } from './Classes.js';

const SLOTS = ['weapon', 'shield', 'head', 'body', 'ammunition'];

/**
 * Quita de player.equipped lo que el servidor ha rechazado (por id exacto o por objeto base)
 * y lo que la clase no puede llevar. El objeto sigue en el inventario.
 * @returns {string[]} ids desequipados
 */
export function applyEquipmentRejected(player, items) {
    const eq = player?.equipped;
    if (!eq) return [];
    const rejected = (Array.isArray(items) ? items : []).map(String);
    const base = id => String(id).split('~')[0];
    const removed = [];
    for (const slot of SLOTS) {
        const id = eq[slot];
        if (!id || typeof id !== 'string') continue;
        if (rejected.includes(id) || rejected.map(base).includes(base(id)) || !canEquipItem(player.class, id)) {
            eq[slot] = null;
            removed.push(id);
        }
    }
    return removed;
}
