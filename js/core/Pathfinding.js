/**
 * Pathfinding.js
 * Búsqueda de camino (BFS en 4 direcciones) para el movimiento por clic / toque.
 * Puro: no depende del estado del juego, así se puede probar en Node.
 */

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Primer paso del camino más corto desde `from` hasta una casilla que cumpla `isGoal`.
 * @param {{x:number,y:number}} from
 * @param {(x:number,y:number)=>boolean} isGoal
 * @param {(x:number,y:number)=>boolean} isFree - casilla transitable (y libre)
 * @param {{width:number,height:number,maxNodes?:number}} bounds
 * @returns {{x:number,y:number,length:number}|null} siguiente casilla y longitud del camino, o null si no hay camino
 */
export function nextStepTowards(from, isGoal, isFree, bounds) {
    const path = findPath(from, isGoal, isFree, bounds);
    if (!path || path.length === 0) return null;
    return { x: path[0].x, y: path[0].y, length: path.length };
}

/**
 * Camino más corto (sin incluir el origen). [] si ya estás en la meta; null si no hay camino.
 */
export function findPath(from, isGoal, isFree, { width, height, maxNodes = width * height }) {
    if (isGoal(from.x, from.y)) return [];
    const key = (x, y) => y * width + x;
    const prev = new Map([[key(from.x, from.y), -1]]);
    const queue = [[from.x, from.y]];
    for (let head = 0; head < queue.length && prev.size <= maxNodes; head++) {
        const [cx, cy] = queue[head];
        for (const [dx, dy] of DIRS) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const k = key(nx, ny);
            if (prev.has(k) || !isFree(nx, ny)) continue;
            prev.set(k, key(cx, cy));
            if (isGoal(nx, ny)) {
                const path = [];
                for (let c = k; c !== key(from.x, from.y); c = prev.get(c)) {
                    path.push({ x: c % width, y: Math.floor(c / width) });
                }
                return path.reverse();
            }
            queue.push([nx, ny]);
        }
    }
    return null;
}

/**
 * Casilla alcanzable más cercana (Manhattan) a (tx, ty): para clics en árboles, agua o muros.
 * @returns {{x:number,y:number}|null}
 */
export function closestReachable(from, tx, ty, isFree, { width, height }) {
    const dist = (x, y) => Math.abs(x - tx) + Math.abs(y - ty);
    let best = { x: from.x, y: from.y, d: dist(from.x, from.y) };
    const seen = new Set([from.y * width + from.x]);
    const queue = [[from.x, from.y]];
    for (let head = 0; head < queue.length; head++) {
        const [cx, cy] = queue[head];
        for (const [dx, dy] of DIRS) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const k = ny * width + nx;
            if (seen.has(k) || !isFree(nx, ny)) continue;
            seen.add(k);
            const d = dist(nx, ny);
            if (d < best.d) best = { x: nx, y: ny, d };
            queue.push([nx, ny]);
        }
    }
    return { x: best.x, y: best.y };
}
