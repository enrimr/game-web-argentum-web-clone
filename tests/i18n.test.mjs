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
assert.strictEqual(tr('Hace 5 minutos'), '5 minutes ago');
assert.strictEqual(tr('Hace 1 hora'), '1 hour ago');
assert.strictEqual(tr('Última vez:'), 'Last played:');
assert.strictEqual(tr('Servidor online - 1 jugador conectado'), 'Server online - 1 player connected');
assert.strictEqual(tr('Servidor online - 3 jugadores conectados'), 'Server online - 3 players connected');
assert.strictEqual(tr('← Volver'), '← Back');
assert.strictEqual(tr('Libro: Bola de Fuego'), 'Book: Fireball');
assert.strictEqual(tr('hola qué tal'), 'hola qué tal', 'texto desconocido sin cambios');
assert.strictEqual(tr('42'), '42');
for (const [es, en] of Object.entries(I18N.dictionary)) {
    assert.ok(typeof en === 'string' && en.length > 0, `traducción vacía: ${es}`);
}
console.log('i18n OK');

// Mensajes del sistema en el chat (js/i18n-chat.js)
require('../js/i18n-chat.js');
assert.strictEqual(tr(' 👋 Ana se ha unido al juego'), ' 👋 Ana has joined the game');
assert.strictEqual(tr('⚔️ ¡Atacas a Pepe causando 12 de daño!'), '⚔️ You hit Pepe for 12 damage!');
assert.strictEqual(tr('💚 Has usado Poción! +30 HP'), '💚 You used Poción! +30 HP', 'elige la plantilla más específica');
assert.strictEqual(tr('💀 Ana ha muerto a manos de Pepe'), '💀 Ana was killed by Pepe');
assert.strictEqual(tr('🎒 Botín de el monstruo: 3 oro'), '🎒 Loot from the monster: 3 gold', 'traduce los valores conocidos');
assert.strictEqual(tr('🔓 Has abierto la puerta.'), '🔓 You opened the door.');
assert.strictEqual(tr('Sistema:'), 'System:');
assert.strictEqual(tr('🎉 ¡HAS SUBIDO AL NIVEL 7!'), '🎉 YOU REACHED LEVEL 7!');
assert.strictEqual(tr('❌ No tienes suficiente maná'), '❌ Not enough mana', 'motivo del servidor');
console.log('i18n chat OK');
