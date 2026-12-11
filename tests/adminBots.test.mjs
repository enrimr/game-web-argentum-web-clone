// Bots del multijugador: se gestionan desde el admin y, en online, no se generan en local
// Ejecutar: node tests/adminBots.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="bots"'), 'entrada «Bots» en el menú del admin');
assert.ok(html.includes('id="botsSection"') && html.includes('id="botsGrid"'));
const admin = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(admin.includes("case 'bots':") && admin.includes('initBotsAdmin('));

const src = fs.readFileSync('admin/js/adminBots.js', 'utf8');
for (const route of ["api('', 'POST'", "'PUT'", "/teleport`", "/resurrect`", "'DELETE'"]) {
    assert.ok(src.includes(route), `el admin usa ${route}`);
}

// Cada hueco de equipo tiene objetos del juego para elegir
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
for (const [key, slot] of [['weapon', 'weapon'], ['shield', 'shield'], ['helmet', 'head'], ['armor', 'body']]) {
    assert.ok(new RegExp(`key: '${key}'[^}]*slot: '${slot}'`).test(src), `${key} -> ${slot}`);
    assert.ok(Object.values(ITEM_TYPES).some(it => it.slot === slot), `hay objetos para ${slot}`);
}

// En multijugador el cliente no crea bots locales (los manda el servidor como jugadores)
const { botManager } = await import('../js/systems/BotManager.js');
const online = { isOnline: true, currentMap: 'newbie_city' };
botManager.init(online);
botManager.onPlayerMapChange('forest', online);
botManager.update(16, online);
assert.strictEqual(online.bots.length, 0, 'sin bots locales en online');

console.log('✅ adminBots OK');
