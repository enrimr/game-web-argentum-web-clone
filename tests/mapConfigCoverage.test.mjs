// Every map a portal or edge can lead to has a client config, so changeMap can load it
// (mountain_city, bandit_cave, forest_crypt, mountain_dungeon_deep used to fail online:
// "Mapa generado … no pasó validación" and the player stayed stuck on the portal).
// Run: node tests/mapConfigCoverage.test.mjs
import assert from 'assert';
import fs from 'fs';

const DIR = 'js/world/maps';
const maps = {};
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json'))) maps[f.slice(0, -5)] = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
globalThis.window = { __PRELOADED_MAPS__: maps };
const { getMapConfig } = await import('../js/world/MapConfig.js');

const targets = new Set();
for (const m of Object.values(maps)) {
  for (const p of m.portals || []) targets.add(p.targetMap);
  for (const to of Object.values(m.adjacentMaps || {})) if (to) targets.add(to);
}
for (const id of targets) {
  const cfg = getMapConfig(id);
  assert(cfg, `${id}: no client map config`);
  assert.strictEqual(cfg.type, 'static', `${id} must load from its JSON`);
}
assert.strictEqual(getMapConfig('desert_city').safeZone, true);
assert.strictEqual(getMapConfig('mountain_city').safeZone, !!maps.mountain_city.safeZone);
assert.strictEqual(getMapConfig('no_such_map'), null);
console.log(`✅ mapConfigCoverage: ${targets.size} destination maps have a config`);
