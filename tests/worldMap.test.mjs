// Mapa del mundo y Ullathorpe sin conexión coherentes con js/world/maps/*.json
// Ejecutar: node tests/worldMap.test.mjs
import assert from 'assert';
import fs from 'fs';
import { WORLD_MAP_LAYOUT as L } from '../js/world/WorldMapLayout.js';

const maps = {};
for (const f of fs.readdirSync('js/world/maps').filter(f => f.endsWith('.json'))) maps[f.slice(0, -5)] = JSON.parse(fs.readFileSync('js/world/maps/' + f, 'utf8'));

assert(fs.existsSync(L.image), 'falta la imagen del mapa');
const png = fs.readFileSync(L.image);
assert.strictEqual(png.readUInt32BE(16), L.width);
assert.strictEqual(png.readUInt32BE(20), L.height);

// Todas las conexiones reales (bordes y portales) aparecen, y ninguna inventada
const want = new Set();
for (const [id, m] of Object.entries(maps)) {
  if (!L.maps[id]) continue;
  // Los mapas ocultos (sin worldPosition, p. ej. fairy_glade) no salen en el mapa ni sus conexiones
  for (const to of Object.values(m.adjacentMaps || {})) if (L.maps[to]) want.add([id, to].sort().join('|'));
  for (const p of m.portals || []) if (L.maps[p.targetMap]) want.add([id, p.targetMap].sort().join('|'));
}
const got = new Set(L.links.map(([a, b]) => [a, b].sort().join('|')));
assert.deepStrictEqual([...got].sort(), [...want].sort());
for (const id of ['newbie_city', 'mountain_peak', 'bandit_cave', 'forest_cave', 'forest_crypt', 'mountain_dungeon', 'mountain_dungeon_deep']) assert(L.maps[id], id);
assert(L.links.some(l => l[2] === 'waystone') && L.links.some(l => l[2] === 'entrance'));
// Mapas sin solaparse
const ids = Object.keys(L.maps);
for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
  const a = L.maps[ids[i]], b = L.maps[ids[j]];
  assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${ids[i]} solapa ${ids[j]}`);
}

// Ullathorpe sin conexión se carga del JSON (portales nuevos), no del layout antiguo
const cfg = fs.readFileSync('js/world/MapConfig.js', 'utf8');
assert(/newbie_city:\s*{[^}]*type:\s*'static'/.test(cfg), 'newbie_city debe ser static');
assert(!/canarias_capital|newbie_field/.test(JSON.stringify(maps.newbie_city.portals)));
console.log(`✅ worldMap: ${ids.length} mapas, ${L.links.length} conexiones`);
