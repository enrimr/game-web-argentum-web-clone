// Every edge connection (adjacentMaps) can actually be crossed in both directions:
// reciprocal link, a walkable tile on the edge reachable from the map's spawn, and the
// landing tile on the other side is walkable (e.g. desert_ruins <-> desert_city).
// Run: node tests/edgeTransitions.test.mjs
import assert from 'assert';
import fs from 'fs';
import { isTileWalkable } from '../js/world/TileTypes.js';

const DIR = 'js/world/maps';
const maps = {};
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json'))) maps[f.slice(0, -5)] = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));

const OPP = { north: 'south', south: 'north', east: 'west', west: 'east' };
const walk = (m, x, y) => {
  const b = m.layers.base, d = m.layers.doors || [];
  return y >= 0 && y < b.length && x >= 0 && x < b[0].length && isTileWalkable(b[y][x]) && !(d[y] && d[y][x]);
};
// Tiles reachable from spawn plus every arrival edge (so maps only entered from a side count too)
function reachable(m, starts) {
  const seen = new Set(), q = [];
  for (const [x, y] of starts) if (walk(m, x, y)) { seen.add(`${x},${y}`); q.push([x, y]); }
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && walk(m, nx, ny)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return seen;
}
// Same landing rule as checkMapEdgeTransition (MapTransitions.js)
function edgeTiles(m, dir) {
  const h = m.layers.base.length, w = m.layers.base[0].length, out = [];
  if (dir === 'north' || dir === 'south') for (let x = 0; x < w; x++) out.push([x, dir === 'north' ? 0 : h - 1]);
  else for (let y = 0; y < h; y++) out.push([dir === 'west' ? 0 : w - 1, y]);
  return out;
}
const landing = (dest, dir, x, y) => {
  const h = dest.layers.base.length, w = dest.layers.base[0].length;
  return { north: [x, h - 2], south: [x, 1], east: [1, y], west: [w - 2, y] }[dir];
};

const SEA = new Set(['sunny_coast|dragon_isle', 'dragon_isle|sunny_coast']); // by boat only
let checked = 0;
for (const [id, m] of Object.entries(maps)) {
  for (const [dir, to] of Object.entries(m.adjacentMaps || {})) {
    if (!to || SEA.has(`${id}|${to}`)) continue;
    const dest = maps[to];
    assert(dest, `${id} ${dir} -> ${to}: map file missing`);
    assert.strictEqual(dest.adjacentMaps?.[OPP[dir]], id, `${id} ${dir} -> ${to} must be reciprocal`);
    const sp = m.playerSpawn || { x: 30, y: 20 };
    const arrivals = Object.keys(m.adjacentMaps).flatMap(d => edgeTiles(m, d));
    const reach = reachable(m, [[sp.x, sp.y], ...arrivals]);
    const crossings = edgeTiles(m, dir).filter(([x, y]) => reach.has(`${x},${y}`) && walk(dest, ...landing(dest, dir, x, y)));
    assert(crossings.length > 0, `${id} -> ${to} (${dir}): no walkable crossing`);
    checked++;
  }
}
assert(checked > 10, 'should check many edges');

// The reported case: from the desert ruins you walk west (through the Maspalomas dunes) into Arenaria and back
for (const [from, to] of [['desert_ruins', 'maspalomas_dunes'], ['maspalomas_dunes', 'desert_city']]) {
  assert.strictEqual(maps[from].adjacentMaps.west, to);
  const west = edgeTiles(maps[from], 'west').filter(([x, y]) => walk(maps[from], x, y));
  assert(west.length >= 1 && west.every(([x, y]) => walk(maps[to], ...landing(maps[to], 'west', x, y))));
}
console.log(`✅ edgeTransitions: ${checked} edge crossings OK`);
