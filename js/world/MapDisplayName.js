/**
 * Nombre legible (en español, sin emojis) de un mapa a partir de su id técnico.
 * El sistema i18n traduce el resultado al inglés cuando ese es el idioma activo.
 */
import { WORLD_MAP_LAYOUT } from './WorldMapLayout.js';
import { MAP_DEFINITIONS } from './MapDefinitions.js';

// Ids antiguos que ya no están en el mundo pero pueden quedar guardados en personajes
const LEGACY_NAMES = {
    newbie_field: 'Campos de Ullathorpe',
    dark_forest: 'Bosque Oscuro',
    field: 'Campo Principal',
    city: 'Ciudad Imperial',
    dungeon: 'Mazmorra Antigua',
    forest: 'Bosque Encantado',
    canarias_capital: 'Las Palmas de GC',
    canarias_playa_canteras: 'Playa de Las Canteras'
};

// Nombre genérico por familia de id, para mapas que no tienen nombre conocido
const GENERIC_BY_PREFIX = [
    ['dark_forest', 'Bosque Oscuro'],
    ['forest', 'Bosque'],
    ['fields', 'Campos'],
    ['mountain', 'Montaña'],
    ['desert', 'Desierto'],
    ['dungeon', 'Mazmorra'],
    ['cave', 'Cueva'],
    ['city', 'Ciudad'],
    ['coast', 'Costa'],
    ['beach', 'Playa']
];

export const UNKNOWN_MAP_NAME = 'Tierras desconocidas';

/** Quita emojis/símbolos del principio y espacios sobrantes. */
export function stripLeadingSymbols(name) {
    return String(name || '').replace(/^[^\p{L}\p{N}¿¡(]+/u, '').trim();
}

export function getMapDisplayName(mapId) {
    const id = String(mapId || '').trim();
    if (!id) return UNKNOWN_MAP_NAME;
    const raw = WORLD_MAP_LAYOUT.maps?.[id]?.name || MAP_DEFINITIONS[id]?.name || LEGACY_NAMES[id];
    const clean = stripLeadingSymbols(raw);
    if (clean) return clean;
    const generic = GENERIC_BY_PREFIX.find(([p]) => id === p || id.startsWith(p + '_') || id.includes('_' + p));
    return generic ? generic[1] : UNKNOWN_MAP_NAME;
}
