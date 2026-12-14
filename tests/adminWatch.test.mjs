// Admin: modo «Ver» (lo que ve un jugador, criatura o NPC; GET /api/admin/watch)
// Ejecutar: node tests/adminWatch.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="watch"') && html.includes('id="watchSection"') && html.includes('id="watchBox"'));
const adminJs = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(/case 'watch':\s*loadWatch\(\)/.test(adminJs), 'la sección carga la lista');
assert.ok(adminJs.includes('initWatchAdmin('));
assert.ok(adminJs.includes("watchEntity('player'") && adminJs.includes("watchEntity('npc'"), 'botones Ver en Online y NPCs');
const src = fs.readFileSync('admin/js/adminWatch.js', 'utf8');
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
assert.ok(!EMOJI.test(src), 'sin emojis');

const { filterTargets, screenPos, townSpriteKey, TABS } = await import('../admin/js/adminWatch.js');

const targets = {
    players: [{ kind: 'player', id: 'c1', name: 'Ana', map: 'newbie_city', mapName: 'Ullathorpe' }, { kind: 'player', id: 'bot:1', name: 'Bot', map: 'x', mapName: 'Campo' }],
    npcs: [{ kind: 'npc', id: 'n1', name: 'Lobo', map: 'x', mapName: 'Campo' }],
    towns: [{ kind: 'town', id: 'newbie_city:0', name: 'Banquero', npcType: 'banker_city', map: 'newbie_city', mapName: 'Ullathorpe' }]
};
assert.deepStrictEqual(Object.keys(TABS), ['players', 'npcs', 'towns']);
assert.deepStrictEqual(filterTargets(targets, 'players', 'ulla').map(t => t.id), ['c1']);
assert.deepStrictEqual(filterTargets(targets, 'players', '').length, 2);
assert.deepStrictEqual(filterTargets(targets, 'towns', 'banker').map(t => t.id), ['newbie_city:0']);
assert.deepStrictEqual(filterTargets(null, 'npcs', ''), []);

// Posición en % dentro de la ventana de 20×13
assert.deepStrictEqual(screenPos({ x: 10, y: 6 }, { x: 0, y: 0, width: 20, height: 13 }), { left: 50, top: (6 / 13) * 100 });
assert.deepStrictEqual(screenPos({ x: 40, y: 27 }, { x: 40, y: 27, width: 20, height: 13 }), { left: 0, top: 0 });

// Sprites de NPCs de ciudad iguales que en el juego
assert.strictEqual(townSpriteKey('banker_city'), 'npc_banker');
assert.strictEqual(townSpriteKey('guard_unknown'), 'npc_guard');
assert.strictEqual(townSpriteKey('nada'), 'npc');

// Todos los mapas que pinta el modo Ver existen en el cliente (mismos JSON que el servidor)
for (const f of fs.readdirSync('js/world/maps').filter(f => f.endsWith('.json'))) {
    const m = JSON.parse(fs.readFileSync(`js/world/maps/${f}`, 'utf8'));
    assert.ok(Array.isArray(m.layers?.base) && m.layers.base.length, `${f} sin capa base`);
}
console.log('adminWatch OK');
