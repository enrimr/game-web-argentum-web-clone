#!/usr/bin/env node
/**
 * Genera el mapa del poblado de las hadas (fairy_glade.json) en el cliente y, si está al lado,
 * en el servidor (../calima-online-server o /ws/related/calima-online-server).
 * Las casas salen de js/world/FairyVillage.js (FAIRY_HOUSES) y se construyen como las de Ullathorpe:
 * muros BUILDING, suelo interior, tejado (capa roofs), fila de ventanas (capa windows), fachada con una
 * celda de puerta abierta (capa doors) y escalón delante. Los sprites son los de las casas cozy con
 * paleta de hada (CozyObjects.js). Uso: node tools/buildFairyGlade.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FAIRY_HOUSES } from '../js/world/FairyVillage.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 60, H = 40;
const T = { GRASS: 0, WATER: 1, TREE: 3, BUILDING: 5, PATH: 8, DOOR_OPEN: 9, FLOOR_INTERIOR: 11, ROOF: 12, WINDOW: 13, DOOR_SHADOW: 14, FACADE: 15, WINDOW_WALKABLE: 19 };

let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const base = Array.from({ length: H }, () => Array(W).fill(T.GRASS));
const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) base[y][x] = v; };

// Bosque que rodea el claro (borde doble e irregular)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (edge === 0 || (edge === 1 && rand() < 0.55) || (edge === 2 && rand() < 0.15)) set(x, y, T.TREE);
}
// Estanque de la luna en el centro
const PX = 30, PY = 19;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (((x - PX) / 5) ** 2 + ((y - PY) / 3) ** 2 <= 1) set(x, y, T.WATER);
}
// Camino de anillo alrededor del estanque y caminos a la entrada y al árbol de la Reina
for (let a = 0; a < Math.PI * 2; a += 0.01) set(Math.round(PX + Math.cos(a) * 9), Math.round(PY + Math.sin(a) * 6), T.PATH);
for (let y = PY + 6; y <= 37; y++) set(30, y, T.PATH), set(29, y, T.PATH);
for (let y = 9; y <= PY - 6; y++) set(30, y, T.PATH), set(29, y, T.PATH);
// Casas (como las de Ullathorpe): muros, interior, ventanas, fachada con una puerta y escalón delante
const empty = () => Array.from({ length: H }, () => Array(W).fill(0));
const roofs = empty(), doors = empty(), windows = empty();
const doorTile = h => ({ x: h.x + Math.floor(h.w / 2), y: h.y + h.h - 1 });
for (const h of FAIRY_HOUSES) {
    const x1 = h.x + h.w - 1, facadeY = h.y + h.h - 1, windowY = facadeY - 1, d = doorTile(h);
    for (let y = h.y; y <= facadeY; y++) for (let x = h.x; x <= x1; x++) {
        const wall = x === h.x || x === x1 || y === h.y;
        set(x, y, wall ? T.BUILDING : T.FLOOR_INTERIOR);
        if (y < windowY) roofs[y][x] = T.ROOF;
    }
    for (let x = h.x; x <= x1; x++) {
        windows[windowY][x] = x === d.x ? T.WINDOW_WALKABLE : T.WINDOW;
        set(x, facadeY, x === d.x ? T.FLOOR_INTERIOR : T.FACADE);
    }
    doors[d.y][d.x] = T.DOOR_OPEN;
    set(d.x, d.y + 1, T.DOOR_SHADOW);
}
// Cada puerta se une a la red de caminos: camino más corto (BFS) por hierba hasta el camino más cercano
// Red principal: caminos conectados con el anillo del estanque (se amplía con cada puerta unida)
const net = new Set();
for (const st = [[30, 30]]; st.length;) {
    const [x, y] = st.pop(), k = `${x},${y}`;
    if (net.has(k) || base[y]?.[x] !== T.PATH) continue;
    net.add(k); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
for (const h of FAIRY_HOUSES) {
    const dt = doorTile(h), d = { x: dt.x, y: dt.y + 1 };
    const prev = new Map([[`${d.x},${d.y}`, null]]), q = [d];
    let goal = null;
    while (q.length && !goal) {
        const c = q.shift();
        for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
            const x = c.x + dx, y = c.y + dy, k = `${x},${y}`;
            if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2 || prev.has(k)) continue;
            const v = base[y][x];
            if (v !== T.GRASS && v !== T.PATH) continue;
            prev.set(k, c);
            if (net.has(k)) { goal = { x, y }; break; }
            q.push({ x, y });
        }
    }
    for (let c = goal; c; c = prev.get(`${c.x},${c.y}`)) { if (base[c.y][c.x] === T.GRASS) set(c.x, c.y, T.PATH); net.add(`${c.x},${c.y}`); }
    net.add(`${d.x},${d.y}`);
}
const nearPath = (x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => base[y + dy]?.[x + dx] === T.DOOR_SHADOW);
// Arbolillos sueltos sin tapar casas, caminos ni la entrada
for (let i = 0; i < 40; i++) {
    const x = 3 + Math.floor(rand() * (W - 6)), y = 3 + Math.floor(rand() * (H - 6));
    const nearHouse = FAIRY_HOUSES.some(h => x >= h.x - 1 && x <= h.x + h.w && y >= h.y - 1 && y <= h.y + h.h + 1);
    if (base[y][x] === T.GRASS && !nearHouse && !nearPath(x, y) && Math.abs(x - 30) > 3) set(x, y, T.TREE);
}
// Salida oeste a pie hacia la Aldea Élfica (borde x=0, filas 18-23, igual que el borde este de elf_village)
for (let y = 18; y <= 23; y++) set(0, y, T.PATH), set(1, y, T.PATH);
for (let x = 2; x <= 20; x++) set(x, 18, T.PATH), set(x, 19, T.PATH);
// Entrada: piedra de viaje de vuelta a la Aldea Élfica
set(30, 37, T.PATH); set(29, 37, T.PATH);

const map = {
    name: '🧚 Claro de las Hadas',
    description: 'Poblado oculto donde viven las hadas que los jugadores liberan al pasar de nivel 7.',
    type: 'city',
    safeZone: true,
    worldPosition: { x: 6, y: 4 }, // celda del mapa del mundo junto a elf_village (5,4)
    layers: { base, props: [], roofs, doors, windows },
    portals: [{ x: 30, y: 37, targetMap: 'elf_village', targetX: 33, targetY: 26, name: '🌀 Piedra de viaje: Aldea Élfica de Sylvaran' }],
    npcs: [],
    adjacentMaps: { west: 'elf_village' },
    enemies: { enabled: false },
    playerSpawn: { x: 30, y: 35 }
};

const json = JSON.stringify(map, null, 2).replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, nums) => `[${nums.replace(/\s+/g, '')}]`);
const targets = [path.join(ROOT, 'js/world/maps')];
for (const s of [path.join(ROOT, '../calima-online-server'), '/ws/related/calima-online-server']) {
    if (fs.existsSync(path.join(s, 'src/data/maps'))) { targets.push(path.join(s, 'src/data/maps')); break; }
}
for (const dir of targets) {
    fs.writeFileSync(path.join(dir, 'fairy_glade.json'), json + '\n');
    console.log(`✅ ${path.join(dir, 'fairy_glade.json')}`);
}
