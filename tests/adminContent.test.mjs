// Admin: sección «Contenido» (editor del contenido del juego guardado en la BD, /api/admin/content)
// Ejecutar: node tests/adminContent.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="content"') && html.includes('id="contentSection"') && html.includes('id="contentBox"'));
const adminJs = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(/case 'content':\s*loadContent\(\)/.test(adminJs), 'la sección carga el editor');

const { entryLabel, filterEntries, parseEditor, listHtml, COLLECTION_LABELS } = await import('../admin/js/adminContent.js');
const entries = [
    { id: '12', state: 'edited', data: { name: 'Gran Dragón Ancestral' } },
    { id: 'SWORD', state: 'file', data: { name: 'Espada' } },
    { id: 'POTION_RED', state: 'file', data: 25 }
];
assert.equal(entryLabel(entries[0]), '12 · Gran Dragón Ancestral');
assert.equal(entryLabel(entries[2]), 'POTION_RED · 25');
assert.deepEqual(filterEntries(entries, 'dragón').map(e => e.id), ['12']);
assert.equal(filterEntries(entries, '').length, 3);
assert.deepEqual(parseEditor('{"a":1}'), { data: { a: 1 } });
assert.ok(parseEditor('{a').error.startsWith('JSON no válido'));
const list = listHtml(entries, ['OLD'], '12');
assert.ok(list.includes('cnt-row active') && list.includes('Editado') && list.includes('cnt-row-deleted'));
assert.ok(listHtml([{ id: '<x>', state: 'file', data: {} }], [], null).includes('&lt;x&gt;'), 'escapa HTML');
assert.equal(listHtml([], [], null).includes('Sin resultados'), true);
assert.ok(COLLECTION_LABELS.npcTypes);
console.log('adminContent OK');

// Formulario de enemigos (npcTypes)
const { NPC_FORM, hasForm, npcFormHtml, applyNpcForm } = await import('../admin/js/adminContent.js');
assert.ok(hasForm('npcTypes') && !hasForm('items'));
const goblin = { npcTypeId: 1, name: 'Goblin', type: 'enemy', appearance: { body: 301, head: 0 }, stats: { level: 1, hp: 75, maxHp: 75, minHit: 4, maxHit: 7 },
    behavior: { hostile: true, movement: 'random' }, rewards: { experience: 20, gold: 18, items: [] }, spawnConfig: { respawnTime: 15000, spawnMaps: [{ mapId: 'x' }] }, sounds: { idle: 0 } };
const form = npcFormHtml(goblin);
assert.ok(form.includes('value="Goblin"') && form.includes('data-path="stats.hp"') && form.includes('value="75"'));
assert.ok(form.includes('data-path="behavior.hostile" checked'), 'checkbox marcado');
assert.ok(NPC_FORM.flatMap(g => g.fields).some(f => f.path === 'rewards.gold'));
const r = applyNpcForm(goblin, { name: 'Goblin Rey', 'stats.hp': '120', 'behavior.hostile': false, 'appearance.body': '302', look: '' });
assert.equal(r.data.name, 'Goblin Rey');
assert.equal(r.data.stats.hp, 120);
assert.equal(r.data.stats.maxHp, 120, 'maxHp sigue a la vida');
assert.equal(r.data.appearance.body, 302);
assert.equal(r.data.behavior.hostile, false);
assert.ok(!('look' in r.data), 'campo vacío opcional no se guarda');
assert.deepEqual(r.data.spawnConfig.spawnMaps, [{ mapId: 'x' }], 'conserva lo que no está en el formulario');
assert.deepEqual(r.data.sounds, { idle: 0 });
assert.equal(goblin.stats.hp, 75, 'no muta la base');
assert.ok(applyNpcForm(goblin, { name: ' ' }).error.includes('nombre'));
assert.ok(applyNpcForm(goblin, { 'stats.hp': 'abc' }).error.includes('número'));
assert.ok(applyNpcForm(goblin, { 'stats.minHit': '9', 'stats.maxHit': '3' }).error);
assert.ok(npcFormHtml({ name: '<b>' }).includes('&lt;b&gt;'), 'escapa HTML');
console.log('adminContent form OK');
