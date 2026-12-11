// Admin: sin emojis, con los gráficos del juego (objetos, hechizos, NPCs, personajes)
// Ejecutar: node tests/adminIcons.test.mjs
import assert from 'assert';
import fs from 'fs';

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2139}\u{23F0}-\u{23FF}\u{FE0F}]/u;
for (const f of ['admin/index.html', 'admin/js/admin.js', 'admin/js/adminIcons.js', 'admin/js/adminBots.js']) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    const bad = lines.map((l, i) => [i + 1, l]).filter(([, l]) => EMOJI.test(l));
    assert.deepStrictEqual(bad, [], `${f} no debe tener emojis`);
}

const icons = fs.readFileSync('admin/js/adminIcons.js', 'utf8');
for (const mod of ['CozyItems.js', 'SpellIcons.js', 'NPCSprites.js', 'EnemySprites.js', 'CustomCharacterSprites.js', 'MonsterLook.js']) {
    assert.ok(icons.includes(mod), `adminIcons usa ${mod}`);
}
const admin = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(admin.includes("from './adminIcons.js'"));
assert.ok(/itemIcon\(i\.itemId\)/.test(admin), 'el editor de inventario pinta el icono del objeto');
assert.ok(/spellIcon\(id\)/.test(admin), 'el editor de hechizos pinta el icono del hechizo');
assert.ok(/npcInstanceIcon\(npc/.test(admin), 'los NPCs usan su sprite del juego');
assert.ok(admin.includes('hydrateIcons()'));

// Todos los iconos de interfaz referenciados existen en el catálogo del juego
const { ITEM_ICONS } = await import('../js/graphics/sprites/CozyItems.js');
const { SPELL_ICONS } = await import('../js/graphics/sprites/SpellIcons.js');
for (const [, id] of icons.matchAll(/itemIcon\('([A-Z_]+)'/g)) assert.ok(ITEM_ICONS[id], `objeto ${id}`);
for (const [, id] of icons.matchAll(/spellIcon\('([A-Z_]+)'/g)) assert.ok(SPELL_ICONS[id], `hechizo ${id}`);
const html = fs.readFileSync('admin/index.html', 'utf8');
const uiKeys = new Set([...icons.slice(icons.indexOf('const UI')).matchAll(/^\s{4}(\w+): /gm)].map(m => m[1]));
for (const [, k] of html.matchAll(/data-icon="(\w+)"/g)) assert.ok(uiKeys.has(k), `icono de UI ${k}`);
for (const [, k] of admin.matchAll(/uiIcon\('(\w+)'/g)) assert.ok(uiKeys.has(k), `icono de UI ${k}`);
console.log('adminIcons.test.mjs OK');
