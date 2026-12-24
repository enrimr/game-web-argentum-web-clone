/**
 * Adornos de plaza de temporada (abetos, regalos, muñeco de nieve) del mapa
 * actual y sus colisiones. Lo comparten el render (LayerRenderers) y la
 * comprobación de casilla caminable (BaseGenerator.isWalkable), para que la
 * zona bloqueada coincida siempre con lo que se dibuja.
 *
 * Abetos, regalos y muñeco de nieve bloquean solo su propia casilla. La copa
 * del abeto sobresale hacia arriba y a los lados, pero esas casillas siguen
 * libres y se pasa por detrás, como con los árboles normales.
 */
import { gameState } from '../state.js';
import { hasTreeLights, isTownMap, findPlazaCenters, plazaDecor } from '../graphics/renderers/SeasonalFx.js';
import { currentSeason } from '../systems/Seasons.js';
import { getStaticMap } from './StaticWorldMaps.js';

/** Tipos de adorno de plaza que no se pueden atravesar */
export const SOLID_PLAZA_KINDS = new Set(['tree', 'gifts', 'snowman']);

/** Casillas bloqueadas ("x,y") por los adornos dados */
export function plazaBlockedTiles(items) {
    const out = new Set();
    for (const it of items || []) if (SOLID_PLAZA_KINDS.has(it.kind)) out.add(`${it.x},${it.y}`);
    return out;
}

function inTownMap() {
    const id = gameState.currentMap;
    let info = null;
    try { info = getStaticMap(id); } catch { /* mapa solo del servidor */ }
    return isTownMap(id, info);
}

// Se recalcula al cambiar de mapa o de temporada
let cache = { map: null, id: null, season: undefined, items: [], blocked: new Set() };
function current() {
    const map = gameState.map, season = currentSeason();
    if (cache.map !== map || cache.id !== gameState.currentMap || cache.season !== season) {
        const items = hasTreeLights(season) && inTownMap() ? findPlazaCenters(map).flatMap(c => plazaDecor(map, c)) : [];
        cache = { map, id: gameState.currentMap, season, items, blocked: plazaBlockedTiles(items) };
    }
    return cache;
}

/** Adornos de plaza del mapa actual (vacío fuera de temporada o fuera de ciudad) */
export function currentPlazaDecor() {
    return current().items;
}

/** ¿Hay un adorno de temporada que bloquea la casilla (x, y) del mapa actual? */
export function isSeasonalObstacle(x, y) {
    if (!Array.isArray(gameState.map)) return false;
    return current().blocked.has(`${x},${y}`);
}
