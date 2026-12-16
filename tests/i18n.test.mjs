// Traducción de la interfaz al inglés (js/i18n.js)
// Ejecutar: node tests/i18n.test.mjs
import assert from 'assert';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const I18N = require('../js/i18n.js');
const tr = I18N.translateString;

assert.strictEqual(tr('Inventario'), 'Inventory');
assert.strictEqual(tr('📦 Inventario'), '📦 Inventory', 'conserva el emoji inicial');
assert.strictEqual(tr('Oro:'), 'Gold:', 'conserva los dos puntos');
assert.strictEqual(tr('  Nivel: '), '  Level: ', 'conserva espacios');
assert.strictEqual(tr('Nivel 12'), 'Level 12');
assert.strictEqual(tr('🎵 Música: ON'), '🎵 Music: ON');
assert.strictEqual(tr('← Volver'), '← Back');
assert.strictEqual(tr('Libro: Bola de Fuego'), 'Book: Fireball');
assert.strictEqual(tr('hola qué tal'), 'hola qué tal', 'texto desconocido sin cambios');
assert.strictEqual(tr('42'), '42');
for (const [es, en] of Object.entries(I18N.dictionary)) {
    assert.ok(typeof en === 'string' && en.length > 0, `traducción vacía: ${es}`);
}
console.log('i18n OK');
