/**
 * NeighborMaps.js
 * Mundo continuo: resuelve qué casilla de un mapa vecino se ve fuera de los
 * límites del mapa actual, para pintar los mapas contiguos junto al borde.
 *
 * La geometría coincide con la regla de llegada de checkMapEdgeTransition
 * (y del servidor y Godot): al pisar la fila 0 se aparece en la fila H-2 del
 * mapa norte. Por tanto, la fila y (<0) del mapa actual es la fila y + H_norte - 2
 * del mapa norte, y lo mismo en las otras direcciones. Así, al cruzar, el
 * personaje y lo que le rodea quedan en el mismo sitio de la pantalla.
 */
import { TILES } from './TileTypes.js';

export const EDGE_OVERLAP = 2;

const dims = (m) => {
    const base = m?.layers?.base;
    if (!Array.isArray(base) || !base.length || !Array.isArray(base[0])) return null;
    return { w: base[0].length, h: base.length };
};

/**
 * Casilla equivalente en un mapa vecino para una coordenada fuera del mapa.
 * @param {string} mapId - Mapa actual
 * @param {number} x
 * @param {number} y
 * @param {(id:string)=>Object|null} getMap - Devuelve el JSON del mapa (layers.base, adjacentMaps)
 * @returns {{mapId:string,x:number,y:number}|null} null si no hay vecino (se ve negro, como antes)
 */
export function resolveNeighborTile(mapId, x, y, getMap) {
    let id = mapId;
    let m = getMap(id);
    let d = dims(m);
    if (!d) return null;
    // Primero en vertical y luego en horizontal (las esquinas pasan por el vecino norte/sur)
    for (let step = 0; step < 4; step++) {
        let dir = null;
        if (y < 0) dir = 'north';
        else if (y >= d.h) dir = 'south';
        else if (x < 0) dir = 'west';
        else if (x >= d.w) dir = 'east';
        if (!dir) return id === mapId ? null : { mapId: id, x, y };
        const next = m.adjacentMaps?.[dir];
        if (!next) return null;
        const nm = getMap(next);
        const nd = dims(nm);
        if (!nd) return null;
        if (dir === 'north') y += nd.h - EDGE_OVERLAP;
        else if (dir === 'south') y -= d.h - EDGE_OVERLAP;
        else if (dir === 'west') x += nd.w - EDGE_OVERLAP;
        else x -= d.w - EDGE_OVERLAP;
        id = next; m = nm; d = nd;
    }
    return null;
}

const TREE_TILES = new Set([TILES.TREE, TILES.DEAD_TREE].filter(t => t !== undefined));
const renderCache = new Map();

/**
 * Capas de pintado de un mapa vecino: el suelo (árboles sustituidos por hierba,
 * como hace el generador) y los árboles aparte para dibujarlos encima.
 */
export function getNeighborLayers(mapId, getMap) {
    const m = getMap(mapId);
    const base = m?.layers?.base;
    if (!Array.isArray(base)) return null;
    const cached = renderCache.get(mapId);
    if (cached && cached.src === base) return cached;
    const ground = base.map(row => row.map(t => (TREE_TILES.has(t) ? TILES.GRASS : t)));
    const trees = base.map(row => row.map(t => (TREE_TILES.has(t) ? t : 0)));
    const entry = { src: base, ground, trees, doors: m.layers.doors || null };
    renderCache.set(mapId, entry);
    return entry;
}

/** Mapas precargados en el navegador (JSON del cliente o sincronizados del servidor) */
export function getPreloadedMapJson(id) {
    return (typeof window !== 'undefined' && window.__PRELOADED_MAPS__?.[id]) || null;
}
