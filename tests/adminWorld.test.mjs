// Admin: sección «Mundo» con el catálogo de mapas y criaturas (GET /api/admin/world)
// Ejecutar: node tests/adminWorld.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="world"') && html.includes('id="worldSection"') && html.includes('id="worldBox"'));
const adminJs = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(/case 'world':\s*loadWorld\(\)/.test(adminJs), 'la sección carga el catálogo');
assert.ok(adminJs.includes('initWorldAdmin('));
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
assert.ok(!EMOJI.test(fs.readFileSync('admin/js/adminWorld.js', 'utf8')), 'sin emojis en el código del admin');

const { thumbStyle, worldFromLayout, filterMaps, filterCreatures, mapCardHtml, creatureRowHtml, MAP_TYPES } = await import('../admin/js/adminWorld.js');
const { WORLD_MAP_LAYOUT } = await import('../js/world/WorldMapLayout.js');

// Sin servidor: todos los mapas de la imagen del mundo, incluidos los nuevos de Canarias
const offline = worldFromLayout();
assert.strictEqual(offline.maps.length, Object.keys(WORLD_MAP_LAYOUT.maps).length);
for (const id of ['tamadaba_pines', 'roque_nublo', 'masca_ravine', 'garajonay_forest', 'maspalomas_dunes']) {
    const m = offline.maps.find(x => x.id === id);
    assert.ok(m && m.levels, `mapa nuevo ${id} con niveles`);
    assert.ok(thumbStyle(id).includes('background-position'), `miniatura de ${id}`);
}
for (const m of offline.maps) assert.ok(MAP_TYPES[m.type], `tipo de mapa sin nombre: ${m.type}`);
assert.strictEqual(thumbStyle('no_existe'), null);
const s = thumbStyle('x', 90, { image: 'img/w.png', width: 400, height: 200, maps: { x: { x: 100, y: 40, w: 180, h: 120 } } });
assert.ok(s.includes('width:90px;height:60px') && s.includes('background-size:200px 100px') && s.includes('-50px -20px'));

// Con datos del servidor
const world = {
    summary: { maps: 2, towns: 1, monsters: 1, animals: 1 },
    maps: [
        { id: 'masca_ravine', name: 'Barranco <de> Masca', description: 'Niveles 15-18.', type: 'mountain', safeZone: false, levels: [15, 18], width: 60, height: 40,
          adjacent: { west: 'mountain_city' }, portals: [], npcs: [{ name: 'Cabrero', type: 'merchant' }],
          monsters: [{ id: 7, name: 'Orco Guerrero', count: 4 }], animals: [{ id: 30, name: 'Oveja', count: 4 }] },
        { id: 'mountain_city', name: 'Piedra Alta', description: '', type: 'city', safeZone: true, levels: null, width: 60, height: 40,
          adjacent: {}, portals: [], npcs: [], monsters: [], animals: [] }
    ],
    creatures: [
        { id: 7, name: 'Orco Guerrero', kind: 'monster', look: 'orc', level: 17, hp: 420, minHit: 22, maxHit: 34, defense: 14, evasion: 10, experience: 480, gold: 80, maps: [{ map: 'masca_ravine', count: 4 }] },
        { id: 30, name: 'Oveja', kind: 'animal', look: 'sheep', level: 2, hp: 30, minHit: 1, maxHit: 2, defense: 1, evasion: 4, experience: 3, gold: 0, maps: [] }
    ]
};
const card = mapCardHtml(world.maps[0], world);
assert.ok(card.includes('Barranco &lt;de&gt; Masca') && !card.includes('<de>'), 'escapa nombres');
assert.ok(card.includes('Niv. 15-18') && card.includes('Orco Guerrero') && card.includes('×4') && card.includes('O: Piedra Alta') && card.includes('Cabrero'));
assert.ok(card.includes('world-thumb') && card.includes('background-position'));
assert.ok(mapCardHtml(world.maps[1], world).includes('Zona segura'));
const row = creatureRowHtml(world.creatures[0], world);
assert.ok(row.includes('Barranco &lt;de&gt; Masca') && row.includes('22-34') && row.includes('Monstruo'));
assert.ok(creatureRowHtml(world.creatures[1], world).includes('No aparece en ningún mapa'));

assert.deepStrictEqual(filterMaps(world, 'orco').map(m => m.id), ['masca_ravine']);
assert.deepStrictEqual(filterMaps(world, 'CIUDAD').map(m => m.id), ['mountain_city']);
assert.deepStrictEqual(filterCreatures(world, 'masca').map(c => c.id), [7]);
assert.deepStrictEqual(filterCreatures(world, 'animal').map(c => c.id), [30]);
assert.strictEqual(filterCreatures(world, '').length, 2);

console.log('adminWorld OK');
