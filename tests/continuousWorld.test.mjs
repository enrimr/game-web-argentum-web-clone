// Continuous world: outside the current map the neighbour map is drawn with the same
// geometry as the edge landing rule (row 0 -> row H-2 of the northern map, etc.), so
// crossing an edge keeps the player and the surrounding tiles in the same place on screen.
// Run: node tests/continuousWorld.test.mjs
import assert from 'assert';
import fs from 'fs';
import { resolveNeighborTile, getNeighborLayers, EDGE_OVERLAP } from '../js/world/NeighborMaps.js';
import { TILES } from '../js/world/TileTypes.js';

const DIR = 'js/world/maps';
const maps = {};
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json'))) maps[f.slice(0, -5)] = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
const get = id => maps[id] || null;
const size = m => ({ w: m.layers.base[0].length, h: m.layers.base.length });
// Landing rule shared by web (checkMapEdgeTransition), server (validateMapChange) and Godot
const landing = (dir, x, y, dest) => {
  const { w, h } = size(dest);
  return { north: [x, h - 2], south: [x, 1], east: [1, y], west: [w - 2, y] }[dir];
};
const edgeTile = (dir, m) => {
  const { w, h } = size(m);
  return { north: [20, 0], south: [20, h - 1], east: [w - 1, 15], west: [0, 15] }[dir];
};
const DELTA = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

assert.strictEqual(EDGE_OVERLAP, 2);

// Inside the map there is nothing to resolve; unknown maps resolve to nothing
assert.strictEqual(resolveNeighborTile('newbie_city', 10, 10, get), null);
assert.strictEqual(resolveNeighborTile('nope', -1, 5, get), null);

let checked = 0;
for (const [id, m] of Object.entries(maps)) {
  const { w, h } = size(m);
  for (const dir of ['north', 'south', 'east', 'west']) {
    const to = m.adjacentMaps?.[dir];
    const [ex, ey] = edgeTile(dir, m);
    const [dx, dy] = DELTA[dir];
    const out = resolveNeighborTile(id, ex + dx, ey + dy, get);
    if (!to || !maps[to]) {
      // Edges without a neighbour keep showing nothing (black), as before
      assert.strictEqual(out, null, `${id} ${dir}: no neighbour must resolve to null`);
      continue;
    }
    // The player stands on the edge tile and crosses: after landing, every tile beyond the
    // old edge is the same tile of the new map at the same screen offset
    const [lx, ly] = landing(dir, ex, ey, maps[to]);
    for (let k = 1; k <= 6; k++) {
      for (let side = -3; side <= 3; side++) {
        const ox = dx ? dx * k : side, oy = dy ? dy * k : side;
        const n = resolveNeighborTile(id, ex + ox, ey + oy, get);
        const tx = lx + ox, ty = ly + oy;
        const { w: tw, h: th } = size(maps[to]);
        if (tx < 0 || ty < 0 || tx >= tw || ty >= th) continue; // past the neighbour too
        // Sideways offsets may leave the current map along the edge (corners): only check
        // tiles whose cross-axis coordinate is still inside the current map
        if ((dy && (ex + ox < 0 || ex + ox >= w)) || (dx && (ey + oy < 0 || ey + oy >= h))) continue;
        assert.deepStrictEqual(n, { mapId: to, x: tx, y: ty }, `${id} ${dir} -> ${to} offset ${ox},${oy}`);
        checked++;
      }
    }
  }
}
assert(checked > 100, 'should check many neighbour tiles');

// Corners go through the vertical neighbour first (north of fields_north, then its east)
{
  const m = maps.fields_north, n = m.adjacentMaps.north;
  const r = resolveNeighborTile('fields_north', -1, -1, get);
  const nw = maps[n].adjacentMaps.west;
  if (nw && maps[nw]) assert.strictEqual(r.mapId, nw);
  else assert.strictEqual(r, null);
}

// Render layers: trees are drawn apart (on top), the ground under them is grass
{
  const id = Object.keys(maps).find(k => maps[k].layers.base.some(r => r.includes(TILES.TREE)));
  const L = getNeighborLayers(id, get);
  const y = maps[id].layers.base.findIndex(r => r.includes(TILES.TREE));
  const x = maps[id].layers.base[y].indexOf(TILES.TREE);
  assert.strictEqual(L.ground[y][x], TILES.GRASS);
  assert.strictEqual(L.trees[y][x], TILES.TREE);
  assert.strictEqual(getNeighborLayers(id, get), L, 'cached');
}

console.log(`✅ continuousWorld: ${checked} neighbour tiles consistent across edge crossings`);

// ---- Bordes alineados y contenido del otro lado (tools/alignMapEdges.mjs, 'neighbor_view') ----
{
  const { alignMaps } = await import('../tools/alignMapEdges.mjs');
  const nb = await import('../js/world/NeighborMaps.js');
  // Las filas de borde compartidas son idénticas: al cruzar no cambian de aspecto
  const copy = JSON.parse(JSON.stringify(maps));
  const { changed, pairs } = alignMaps(copy);
  assert.strictEqual(changed.size, 0, `bordes desalineados: ${[...changed].join(', ')} (node tools/alignMapEdges.mjs js/world/maps)`);
  assert.ok(pairs.length > 40);
  // Y cada casilla fuera del mapa en las 2 filas compartidas resuelve al mismo tile que la de dentro
  for (const [id, m] of Object.entries(maps)) {
    const { w, h } = size(m);
    if (m.adjacentMaps?.north && get(m.adjacentMaps.north)) {
      const n = get(m.adjacentMaps.north), nh = size(n).h;
      for (let x = EDGE_OVERLAP; x < Math.min(w, size(n).w) - EDGE_OVERLAP; x++) for (let k = 0; k < EDGE_OVERLAP; k++)
        assert.strictEqual(n.layers.base[nh - EDGE_OVERLAP + k][x], m.layers.base[k][x], `${id} norte ${x},${k}`);
    }
  }
  // Regla «gana lo que bloquea»: una valla no se convierte en hierba ni en árboles al cruzar
  const g = (w, h, t) => Array.from({ length: h }, () => Array(w).fill(t));
  const W_ = TILES.WALL, T_ = TILES.TREE, P_ = TILES.PATH;
  const toy = { a: { layers: { base: g(8, 4, 0) }, adjacentMaps: { south: 'b' } }, b: { layers: { base: g(8, 4, 0) }, adjacentMaps: { north: 'a' } } };
  toy.a.layers.base[3] = [W_, W_, W_, W_, P_, W_, W_, W_];
  toy.b.layers.base[1] = [T_, T_, T_, T_, P_, T_, T_, T_];
  alignMaps(toy);
  assert.deepStrictEqual(toy.a.layers.base.slice(2).map(r => r.slice(2, 6)), toy.b.layers.base.slice(0, 2).map(r => r.slice(2, 6)));
  assert.deepStrictEqual(toy.b.layers.base[1].slice(2, 6), [W_, W_, P_, W_]);

  // Lo que manda el servidor solo vale para el mapa al que va
  nb.applyNeighborView({ map: 'training_fields', players: [{ socketId: 's1', username: 'Ana', x: 5, y: -3 }],
    npcs: [{ instanceId: 'w1', look: 'wolf', type: 'hostile', x: -2, y: 4, hp: 10, maxHp: 20 }],
    items: [{ dropId: 'd1', itemId: 'GOLD', qty: 7, x: 61, y: 9 }, { dropId: 'd2', itemId: 'HEALTH_POTION', qty: 1, x: 3, y: 41 }] });
  assert.deepStrictEqual(nb.neighborPlayerEntries('newbie_city'), []);
  const [[pid, ghost]] = nb.neighborPlayerEntries('training_fields');
  assert.strictEqual(pid, 'nb:s1');
  assert.deepStrictEqual([ghost.x, ghost.y, ghost.map, ghost.isNeighbor], [5, -3, 'training_fields', true]);
  assert.strictEqual(nb.neighborPlayerEntries('training_fields')[0][1], ghost, 'se reutiliza (cachés de sprites)');
  const [[nid, npc]] = nb.neighborNPCEntries('training_fields');
  assert.deepStrictEqual([nid, npc.isAlive, npc.behavior.hostile, npc.hp, npc.maxHp], ['nb:w1', true, true, 10, 20]);
  assert.deepStrictEqual(nb.neighborObjects('training_fields').map(o => [o.type, o.x, o.y]), [['gold', 61, 9], ['item', 3, 41]]);
  // Se pueden recoger desde este lado (ground_pickup con el id real; el servidor mide la distancia)
  assert.deepStrictEqual(nb.neighborObjects('training_fields').map(o => [o.groundDropId, o.isNeighbor]), [['d1', true], ['d2', true]]);

  // Tejados del mapa contiguo con la misma geometría que el suelo
  const fakeMaps = {
    c: { layers: { base: g(6, 6, 0) }, adjacentMaps: { north: 'n' } },
    n: { layers: { base: g(6, 5, 0), roofs: g(6, 5, 0) }, adjacentMaps: { south: 'c' } }
  };
  fakeMaps.n.layers.roofs[1][2] = TILES.ROOF;
  const r = nb.neighborRoofAt('c', 2, 1 - (5 - EDGE_OVERLAP), id => fakeMaps[id]);
  assert.deepStrictEqual([r.mapId, r.x, r.y, r.tile], ['n', 2, 1, TILES.ROOF]);
  assert.strictEqual(nb.neighborRoofAt('c', 3, -2, id => fakeMaps[id]), null);
}
console.log('✅ continuous world: aligned edges + neighbour content');
