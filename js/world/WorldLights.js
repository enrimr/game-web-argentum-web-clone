/**
 * WorldLights.js
 * Fuentes de luz fijas del mundo (antorchas, farolas, faros, braseros...), colocadas solas a
 * partir de las casillas de cada mapa: no hace falta tocar los JSON que comparten servidor y Godot.
 *
 * - Antorcha de pared a cada lado de las puertas de los edificios.
 * - Una luz junto a los caminos cada pocas casillas; su tipo depende de la zona y su lore:
 *   farola (ciudad castellana), farol de madera (campos de francos y bretones), brasero de bronce
 *   (desierto fenicio), tea de pino (montaña de mahos y guanches), cristal (aldea atlante),
 *   setas brillantes (bosques).
 * - Faro en los puntos de costa que más mar dominan.
 * - Lava y columnas de ruinas (runas atlantes) brillan por sí mismas.
 *
 * Es determinista: todos los jugadores ven las luces en el mismo sitio.
 */

const T = {
    GRASS: 0, WATER: 1, STONE: 2, WALL: 4, MOUNTAIN: 22, FLOOR: 6, DUNGEON_WALL: 7, PATH: 8, FLOOR_INTERIOR: 11,
    SAND: 20, DUNE: 21, ROCK: 23, LAVA: 25, ASH: 31, PUMICE: 32, COLUMN: 37, BRIDGE: 38,
};
const DOORS = new Set([9, 16, 17, 18]);
/** Suelos en los que se puede plantar una luz junto al camino */
const LAMP_GROUND = new Set([T.GRASS, T.SAND, T.DUNE, T.ASH, T.PUMICE, T.STONE]);
/** Paredes de cuevas y mazmorras */
const CAVE_WALLS = new Set([T.WALL, T.DUNGEON_WALL, T.MOUNTAIN, T.ROCK]);
/** Casillas de costa en las que puede alzarse un faro */
const COAST_GROUND = new Set([T.GRASS, T.SAND, T.DUNE, T.ROCK, T.STONE, T.PUMICE]);

/** Aspecto de cada tipo de luz: radio (casillas), intensidad, color y altura de la llama (fracción de casilla) */
export const LIGHT_KINDS = {
    wall_torch: { name: 'Antorcha de pared', r: 3.2, i: 0.95, c: [255, 160, 70], fy: 0.25 },
    torch: { name: 'Tea de pino', r: 3, i: 0.9, c: [255, 150, 60], fy: 0.12 },
    lamp: { name: 'Farola', r: 3.6, i: 0.9, c: [255, 214, 140], fy: 0.05 },
    lantern: { name: 'Farol de madera', r: 3.2, i: 0.85, c: [255, 196, 110], fy: 0.2 },
    brazier: { name: 'Brasero', r: 3.4, i: 1, c: [255, 140, 50], fy: 0.45 },
    crystal: { name: 'Cristal atlante', r: 3, i: 0.8, c: [120, 220, 255], fy: 0.4 },
    mushroom: { name: 'Setas brillantes', r: 2.2, i: 0.7, c: [140, 255, 200], fy: 0.7 },
    lighthouse: { name: 'Faro', r: 7, i: 1, c: [255, 232, 170], fy: -0.9 },
    lava: { name: 'Lava', r: 2.2, i: 0.75, c: [255, 90, 30], fy: 0.5 },
    rune: { name: 'Runa atlante', r: 1.8, i: 0.6, c: [110, 200, 255], fy: 0.3 },
};

/** Zona del mapa a partir de su id (decide qué luz va junto a los caminos y cada cuánto) */
export function lightZone(mapId = '') {
    const id = String(mapId);
    if (/elf_village/.test(id)) return { lamp: 'crystal', gap: 6 };
    if (/fairy_glade/.test(id)) return { lamp: 'crystal', gap: 5 };
    if (/desert_city/.test(id)) return { lamp: 'brazier', gap: 6 };
    if (/city|village/.test(id)) return { lamp: 'lamp', gap: 6 };
    if (/cave|dungeon|crypt|tube|test_arena/.test(id)) return { lamp: null, gap: 0, dungeon: true };
    if (/volcan/.test(id)) return { lamp: 'brazier', gap: 8 };
    if (/desert|dunes|ruins_road|ruins/.test(id)) return { lamp: 'brazier', gap: 8 };
    if (/forest|pines|outskirts|garajonay/.test(id)) return { lamp: 'mushroom', gap: 7 };
    if (/mountain|roque|masca|peak|pass/.test(id)) return { lamp: 'torch', gap: 8 };
    if (/coast|beach|isle/.test(id)) return { lamp: 'torch', gap: 8 };
    return { lamp: 'lantern', gap: 8 }; // campos y caminos
}

function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Calcula las luces fijas de un mapa.
 * @param {{ map: number[][], propLayer?: number[][], doorLayer?: number[][], mapId?: string, objects?: Array<{x:number,y:number}> }} m
 * @returns {Array<{x:number, y:number, kind:string, side?:number}>} casillas del mundo
 */
export function computeWorldLights({ map, propLayer = [], doorLayer = [], mapId = '', objects = [] } = {}) {
    if (!Array.isArray(map) || !map.length) return [];
    const H = map.length, W = map[0].length;
    const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? map[y][x] : -1);
    const prop = (x, y) => propLayer?.[y]?.[x] || 0;
    const door = (x, y) => DOORS.has(doorLayer?.[y]?.[x]) || DOORS.has(at(x, y));
    const taken = new Set(objects.filter(o => o && Number.isFinite(o.x)).map(o => `${o.x},${o.y}`));
    const out = [];
    const used = new Set();
    const put = (x, y, kind, extra) => {
        const k = `${x},${y}`;
        if (used.has(k)) return;
        used.add(k);
        out.push({ x, y, kind, ...extra });
    };
    const zone = lightZone(mapId);

    // 1) Antorchas a los lados de cada puerta (en la fachada)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!door(x, y)) continue;
        if (!door(x - 1, y) && at(x - 1, y) !== T.PATH) put(x - 1, y, 'wall_torch', { side: -1 });
        if (!door(x + 1, y) && at(x + 1, y) !== T.PATH) put(x + 1, y, 'wall_torch', { side: 1 });
    }

    // 2) Luces junto a los caminos, separadas al menos `gap` casillas entre sí
    if (zone.lamp) {
        const lamps = [];
        const cands = [];
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            if (!LAMP_GROUND.has(at(x, y)) || prop(x, y) || taken.has(`${x},${y}`) || used.has(`${x},${y}`)) continue;
            const nextToPath = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].some(t => t === T.PATH || t === T.BRIDGE);
            if (nextToPath) cands.push({ x, y, h: hash(x, y) });
        }
        cands.sort((a, b) => a.h - b.h);
        const g = zone.gap;
        for (const c of cands) {
            if (lamps.some(l => Math.abs(l.x - c.x) < g && Math.abs(l.y - c.y) < g)) continue;
            lamps.push(c);
            put(c.x, c.y, zone.lamp);
        }
    }

    // 3) Antorchas en las cuevas y mazmorras: en el suelo pegado a la pared, separadas
    if (zone.dungeon) {
        const torches = [];
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            const t = at(x, y);
            if (CAVE_WALLS.has(t) || t === T.WATER || t === T.LAVA || prop(x, y) || taken.has(`${x},${y}`)) continue;
            if (!CAVE_WALLS.has(at(x, y - 1))) continue;
            if (torches.some(l => Math.abs(l.x - x) < 9 && Math.abs(l.y - y) < 7)) continue;
            torches.push({ x, y });
            put(x, y, 'torch');
        }
    }

    // 4) Faros: los puntos de costa con más mar alrededor (uno cada 25 casillas como mucho)
    // Solo junto al mar: mucha agua y que llegue al borde del mapa (no en lagos ni ríos)
    let water = 0, edgeWater = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (at(x, y) !== T.WATER) continue;
        water++;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edgeWater++;
    }
    if (water >= 150 && edgeWater >= 15 && !zone.dungeon) {
        const R = 4, cands = [];
        for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
            if (!COAST_GROUND.has(at(x, y)) || prop(x, y) || used.has(`${x},${y}`) || taken.has(`${x},${y}`)) continue;
            if (![at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].includes(T.WATER)) continue;
            if (!COAST_GROUND.has(at(x, y - 1))) continue; // la torre sube una casilla por encima
            let n = 0;
            for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (at(x + dx, y + dy) === T.WATER) n++;
            cands.push({ x, y, s: n + hash(x, y) });
        }
        cands.sort((a, b) => b.s - a.s);
        const towers = [];
        for (const c of cands) {
            if (towers.length >= 2 || c.s < 30) break;
            if (towers.some(t => Math.abs(t.x - c.x) < 25 && Math.abs(t.y - c.y) < 25)) continue;
            towers.push(c);
            put(c.x, c.y, 'lighthouse');
        }
    }

    // 5) Lo que brilla por sí mismo: lava (una de cada tres casillas) y columnas con runas
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const t = at(x, y);
        if (t === T.LAVA && hash(x, y) < 0.35) put(x, y, 'lava');
        else if (t === T.COLUMN) put(x, y, 'rune');
    }
    return out;
}
