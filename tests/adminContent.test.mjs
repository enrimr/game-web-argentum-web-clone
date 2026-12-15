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
