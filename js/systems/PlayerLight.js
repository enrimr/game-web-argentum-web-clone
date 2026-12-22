/**
 * PlayerLight.js
 * Halo de luz del jugador de noche y sus fuentes: arma fluorescente (hueco de arma),
 * antorcha (mano del escudo) y hada acompañante (de los novatos, hasta nivel 7).
 *
 * Se apoya en el ciclo de día y noche de NightLight.js: el halo es una luz más que se
 * registra con addLight y que solo se ve de noche (de día renderNightLight no hace nada).
 *
 * Varias fuentes: manda la de más radio y cada fuente extra suma un poco (EXTRA_SOURCE_BONUS),
 * con un tope (MAX_RADIUS). Así llevar antorcha y hada ilumina algo más que solo la antorcha,
 * pero no se acumula sin límite. Sin lógica de dibujo: se puede probar en Node.
 */
import { ITEM_TYPES } from './ItemTypes.js';

/** Halo propio del jugador sin ninguna fuente de luz (casillas) */
export const BASE_LIGHT = { radius: 1.5, intensity: 0.35, color: [255, 225, 180] };
/** Intensidad del halo cuando hay alguna fuente de luz */
export const SOURCE_INTENSITY = 0.8;
/** Casillas que suma cada fuente de luz extra */
export const EXTRA_SOURCE_BONUS = 0.5;
/** Radio máximo del halo (casillas) */
export const MAX_RADIUS = 6;

/** Definición de luz ({ radius, color }) de un objeto, o null si no da luz */
export function itemLight(itemType) {
    const l = itemType ? ITEM_TYPES[itemType]?.light : null;
    return l && l.radius > 0 ? l : null;
}

/** Objeto de hada del inventario del jugador (o null) */
export function findFairyItem(player) {
    const inv = Array.isArray(player?.inventory) ? player.inventory : [];
    return inv.find(i => i && i.quantity !== 0 && ITEM_TYPES[i.type]?.companion === 'fairy') || null;
}

/** El hada solo acompaña a los novatos: hasta este nivel (incluido); al pasarlo se va */
export const FAIRY_MAX_LEVEL = 7;

/** ¿Es novato (nivel ≤ FAIRY_MAX_LEVEL)? Sin nivel cuenta como nivel 1 */
export function isNewbie(player) {
    return !!player && (Number(player.level) || 1) <= FAIRY_MAX_LEVEL;
}

/** ¿Le acompaña el hada? (es novato, está vivo y no la ha despedido) */
export function hasFairy(player) {
    return isNewbie(player) && !player.isGhost && !player.fairyAway;
}

/**
 * Fuentes de luz que lleva el jugador: [{ source: 'weapon'|'shield'|'fairy', itemType, radius, color }]
 */
export function playerLightSources(player) {
    if (!player || player.isGhost) return [];
    const out = [];
    for (const slot of ['weapon', 'shield']) {
        const type = player.equipped?.[slot], l = itemLight(type);
        if (l) out.push({ source: slot, itemType: type, radius: l.radius, color: l.color });
    }
    if (hasFairy(player)) {
        const type = 'FAIRY', l = itemLight(type);
        if (l) out.push({ source: 'fairy', itemType: type, radius: l.radius, color: l.color });
    }
    return out;
}

/**
 * Halo del jugador: { radius (casillas), intensity, color, sources }.
 * daylight: 1 = pleno día (sin halo), 0 = noche cerrada.
 */
export function playerHalo(player, daylight = 0) {
    if (!player || player.isGhost || daylight >= 1) return { radius: 0, intensity: 0, color: BASE_LIGHT.color, sources: [] };
    const sources = playerLightSources(player).sort((a, b) => b.radius - a.radius);
    if (!sources.length) return { ...BASE_LIGHT, sources };
    const radius = Math.min(MAX_RADIUS, Math.max(BASE_LIGHT.radius, sources[0].radius) + EXTRA_SOURCE_BONUS * (sources.length - 1));
    return { radius, intensity: SOURCE_INTENSITY, color: mixColors(sources.map(s => s.color)), sources };
}

/** Radio del halo del jugador (casillas) para una luz del día dada */
export function playerLightRadius(player, daylight = 0) {
    return playerHalo(player, daylight).radius;
}

/** Media de colores [r, g, b] */
export function mixColors(colors) {
    if (!colors.length) return BASE_LIGHT.color;
    return [0, 1, 2].map(i => Math.round(colors.reduce((s, c) => s + c[i], 0) / colors.length));
}

/**
 * Equipar el hada = llamarla o despedirla (sigue en el inventario).
 * @returns {boolean} true si ahora acompaña al jugador
 */
export function toggleFairy(player) {
    if (!isNewbie(player)) return false;
    player.fairyAway = !player.fairyAway;
    return !player.fairyAway;
}
