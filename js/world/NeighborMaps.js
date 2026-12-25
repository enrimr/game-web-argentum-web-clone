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

// ==================== Contenido de los mapas contiguos ====================
// El servidor manda 'neighbor_view' con los jugadores, NPCs/monstruos y objetos del suelo que hay
// junto al borde en los mapas contiguos, ya en coordenadas del mapa actual. Se pintan y también se
// puede interactuar con ellos (atacar, hablar, recoger): se manda el id real y el servidor mide la
// distancia pasando su posición al mapa del jugador (mismas reglas que dentro de un mapa).

let neighborView = null;
const ghostPlayers = new Map(); // socketId -> objeto reutilizado (cachés de sprites/animación)

/** Guarda la última vista recibida del servidor */
export function applyNeighborView(view) {
    if (!view || typeof view.map !== 'string') return;
    neighborView = {
        map: view.map,
        players: Array.isArray(view.players) ? view.players : [],
        npcs: Array.isArray(view.npcs) ? view.npcs : [],
        items: Array.isArray(view.items) ? view.items : []
    };
}

/** Vista vigente para el mapa actual (la de otro mapa se ignora: llegó antes de cambiar) */
export function currentNeighborView(currentMap) {
    return neighborView && neighborView.map === currentMap ? neighborView : null;
}

/** Jugadores del otro lado como entradas [id, jugador] para el pintado de jugadores online */
export function neighborPlayerEntries(currentMap) {
    const v = currentNeighborView(currentMap);
    if (!v) return [];
    const out = [];
    for (const p of v.players) {
        const id = `nb:${p.socketId}`;
        const g = ghostPlayers.get(id) || {};
        Object.assign(g, p, { map: currentMap, targetX: p.x, targetY: p.y, isNeighbor: true });
        if (!g.update) g.update = () => {};
        ghostPlayers.set(id, g);
        out.push([id, g]);
    }
    if (ghostPlayers.size > 200) ghostPlayers.clear();
    return out;
}

/** NPCs y monstruos del otro lado como entradas [id, npc] con la forma de gameState.syncedNPCs */
export function neighborNPCEntries(currentMap) {
    const v = currentNeighborView(currentMap);
    if (!v) return [];
    return v.npcs.map(n => [`nb:${n.instanceId}`, {
        ...n, map: currentMap, isAlive: true, isNeighbor: true,
        hp: n.hp ?? 1, maxHp: n.maxHp ?? n.hp ?? 1,
        behavior: n.behavior || { hostile: n.type !== 'friendly' && n.type !== 'merchant' && n.type !== 'priest' }
    }]);
}

/** Jugadores del otro lado como [socketId real, jugador] (para atacarlos: player_attack) */
export function neighborPlayerTargets(currentMap) {
    return neighborPlayerEntries(currentMap).map(([id, p]) => [id.slice(3), p]);
}

/** NPCs/monstruos del otro lado como [instanceId real, npc] (attack_npc / diálogo) */
export function neighborNPCTargets(currentMap) {
    return neighborNPCEntries(currentMap).map(([id, n]) => [id.slice(3), n]);
}

/** Entidad del otro lado del borde en la casilla (x, y) del mapa actual, con la forma de getEntityAtPosition */
export function neighborEntityAt(currentMap, x, y) {
    for (const [socketId, p] of neighborPlayerTargets(currentMap)) {
        if (Math.round(p.x) === x && Math.round(p.y) === y) return { type: 'onlinePlayer', entity: p, socketId };
    }
    for (const [instanceId, n] of neighborNPCTargets(currentMap)) {
        if (n.x === x && n.y === y) return { type: 'syncedNPC', entity: n, instanceId };
    }
    const obj = neighborObjects(currentMap).find(o => o.x === x && o.y === y);
    return obj ? { type: 'object', entity: obj } : null;
}

/** Un objeto recogido (por mí o por otro) deja de verse al otro lado sin esperar a la siguiente vista */
export function removeNeighborDrop(dropId) {
    if (neighborView && dropId) neighborView.items = neighborView.items.filter(d => d.dropId !== dropId);
}

/** Objetos del suelo del otro lado con la forma de gameState.objects */
export function neighborObjects(currentMap) {
    const v = currentNeighborView(currentMap);
    if (!v) return [];
    return v.items.map(d => (d.itemId === 'GOLD' || d.itemId === 'gold'
        ? { type: 'gold', x: d.x, y: d.y, amount: d.qty, neighborDropId: d.dropId, groundDropId: d.dropId, isNeighbor: true }
        : { type: 'item', x: d.x, y: d.y, itemType: d.itemId, quantity: d.qty, neighborDropId: d.dropId, groundDropId: d.dropId, isNeighbor: true }));
}

/** Tejado del mapa contiguo que se ve en (worldX, worldY), fuera del mapa actual */
export function neighborRoofAt(mapId, worldX, worldY, getMap = getPreloadedMapJson) {
    const n = resolveNeighborTile(mapId, worldX, worldY, getMap);
    if (!n) return null;
    const layers = getMap(n.mapId)?.layers;
    const roof = layers?.roofs?.[n.y]?.[n.x];
    return roof ? { ...n, tile: roof, layers } : null;
}
