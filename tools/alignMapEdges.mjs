#!/usr/bin/env node
/**
 * alignMapEdges.mjs
 * Mundo continuo: hace que las dos filas/columnas de borde que comparten dos mapas
 * contiguos (EDGE_OVERLAP = 2, la regla de llegada de las transiciones) sean
 * idénticas en ambos mapas, para que al cruzar no cambien de golpe.
 *
 * Regla por casilla (conmutativa, se itera hasta un punto fijo para las esquinas):
 *   - si una de las dos bloquea, gana la que bloquea (no se abren huecos en vallas ni muros);
 *   - entre dos del mismo tipo gana el id de tile mayor (p. ej. camino sobre hierba).
 * Comprueba al final que cada par conectado conserva al menos un paso transitable.
 *
 * Uso: node tools/alignMapEdges.mjs <dir-mapas> [--check]
 *   (los mapas están copiados en cliente web, servidor y Godot: ejecútalo en los tres)
 * Solo reescribe las líneas de la capa base, conservando el formato del JSON.
 */
import fs from 'node:fs';
import path from 'node:path';

const OVERLAP = 2;
const WALKABLE = new Set([0, 6, 8, 9, 11, 14, 17, 19, 20, 21, 28, 31, 32, 38]);
const key = (t) => (WALKABLE.has(t) ? 0 : 1000) + t;
const pick = (a, b) => (key(a) >= key(b) ? a : b);

// Las esquinas (2x2) se dejan como están: también las comparte el mapa en diagonal, que no
// tiene por qué casar con los otros dos, y alinearlas contagiaría tiles entre bordes distintos.
/** Celdas compartidas por el par (a al norte/oeste de b): lista de [[ya,xa],[yb,xb]] */
export function sharedCells(A, B, dir, corners = false) {
    const cells = [];
    const c = corners ? 0 : OVERLAP;
    const H = A.length, W = A[0].length;
    if (dir === 'south') {
        const L = Math.min(W, B[0].length);
        for (let k = 0; k < OVERLAP; k++) for (let i = c; i < L - c; i++) cells.push([[H - OVERLAP + k, i], [k, i]]);
    } else {
        const L = Math.min(H, B.length);
        for (let k = 0; k < OVERLAP; k++) for (let i = c; i < L - c; i++) cells.push([[i, W - OVERLAP + k], [i, k]]);
    }
    return cells;
}

/** Alinea en memoria. maps: { id: json }. Devuelve { changed:Set<id>, pairs:[...] } */
export function alignMaps(maps) {
    const pairs = [];
    for (const [id, m] of Object.entries(maps)) {
        for (const dir of ['south', 'east']) {
            const other = m.adjacentMaps?.[dir];
            if (other && maps[other] && other !== id) pairs.push({ a: id, b: other, dir });
        }
    }
    const changed = new Set();
    for (let iter = 0, dirty = true; dirty && iter < 10; iter++) {
        dirty = false;
        for (const { a, b, dir } of pairs) {
            const A = maps[a].layers.base, B = maps[b].layers.base;
            for (const [[ya, xa], [yb, xb]] of sharedCells(A, B, dir)) {
                const t = pick(A[ya][xa], B[yb][xb]);
                if (A[ya][xa] !== t) { A[ya][xa] = t; changed.add(a); dirty = true; }
                if (B[yb][xb] !== t) { B[yb][xb] = t; changed.add(b); dirty = true; }
            }
        }
    }
    // Huecos encerrados: una casilla pisable del borde a la que no se llega desde la entrada de
    // alguno de los dos mapas se cierra (si no, al cruzar por ella quedarías atrapado)
    for (let iter = 0, dirty = true; dirty && iter < 20; iter++) {
      dirty = false;
      for (const { a, b, dir } of pairs) {
        const A = maps[a].layers.base, B = maps[b].layers.base;
        const ra = reachable(A, maps[a].playerSpawn), rb = reachable(B, maps[b].playerSpawn);
        const cells = sharedCells(A, B, dir, true);
        const solids = cells.map(([[y, x]]) => A[y][x]).filter(t => !WALKABLE.has(t) && t !== 1);
        const fill = solids.length ? mode(solids) : 3;
        for (const [[ya, xa], [yb, xb]] of cells) {
            if (!WALKABLE.has(A[ya][xa]) && !WALKABLE.has(B[yb][xb])) continue;
            if (A[ya][xa] === 1 || B[yb][xb] === 1) continue; // rutas en barca: el agua no se toca
            if (ra && rb && (!ra.has(`${xa},${ya}`) || !rb.has(`${xb},${yb}`))) {
                if (A[ya][xa] === fill && B[yb][xb] === fill) continue;
                A[ya][xa] = fill; B[yb][xb] = fill; changed.add(a); changed.add(b); dirty = true;
            }
        }
      }
    }
    return { changed, pairs };
}

function mode(list) {
    const c = new Map();
    for (const t of list) c.set(t, (c.get(t) || 0) + 1);
    return [...c].sort((p, q) => q[1] - p[1])[0][0];
}

/** Casillas pisables a las que se llega desde `start` (null si no hay entrada definida) */
function reachable(base, start) {
    if (!start || !WALKABLE.has(base[start.y]?.[start.x])) return null;
    const seen = new Set([`${start.x},${start.y}`]);
    const q = [[start.x, start.y]];
    while (q.length) {
        const [x, y] = q.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
            if (!seen.has(k) && WALKABLE.has(base[ny]?.[nx])) { seen.add(k); q.push([nx, ny]); }
        }
    }
    return seen;
}

/** ¿Queda algún paso transitable (las dos casillas compartidas) en el par? */
export function hasPassage(A, B, dir) {
    const cells = sharedCells(A, B, dir);
    const half = cells.length / OVERLAP;
    for (let i = 0; i < half; i++) {
        const ok = [cells[i], cells[i + half]].every(([[ya, xa], [yb, xb]]) =>
            WALKABLE.has(A[ya][xa]) && WALKABLE.has(B[yb][xb]));
        if (ok) return true;
    }
    return false;
}

function rewriteBase(file, base) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    const start = lines.findIndex(l => /^\s*"base":\s*\[\s*$/.test(l));
    if (start < 0) throw new Error(`${file}: formato de "base" no reconocido`);
    for (let y = 0; y < base.length; y++) {
        const line = lines[start + 1 + y];
        const m = /^(\s*)\[[\d,\s]*\](,?)\s*$/.exec(line);
        if (!m) throw new Error(`${file}: fila ${y} de "base" no reconocida`);
        lines[start + 1 + y] = `${m[1]}[${base[y].join(',')}]${m[2]}`;
    }
    fs.writeFileSync(file, lines.join('\n'));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
    const dir = process.argv[2];
    const check = process.argv.includes('--check');
    if (!dir) { console.error('Uso: node tools/alignMapEdges.mjs <dir-mapas> [--check]'); process.exit(1); }
    const maps = {};
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
        const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (Array.isArray(j?.layers?.base)) maps[f.slice(0, -5)] = j;
    }
    const { changed, pairs } = alignMaps(maps);
    for (const p of pairs) {
        if (!hasPassage(maps[p.a].layers.base, maps[p.b].layers.base, p.dir)) {
            console.warn(`⚠️  ${p.a} → ${p.dir} → ${p.b}: sin paso transitable en el borde`);
        }
    }
    if (check) {
        console.log(changed.size ? `Bordes desalineados en: ${[...changed].join(', ')}` : 'Bordes alineados');
        process.exit(changed.size ? 1 : 0);
    }
    for (const id of changed) rewriteBase(path.join(dir, `${id}.json`), maps[id].layers.base);
    console.log(`${pairs.length} pares, ${changed.size} mapas reescritos`);
}
