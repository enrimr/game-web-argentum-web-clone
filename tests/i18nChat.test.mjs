// Traducción de los mensajes del sistema del chat (js/i18n-chat.js)
// Ejecutar: node tests/i18nChat.test.mjs
import assert from 'assert';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const I18N = require('../js/i18n-chat.js');
const tc = I18N.translateChat;

assert.strictEqual(tc('⚔️ ¡Has derrotado al Goblin! +5 oro, +10 EXP'), '⚔️ You defeated the Goblin! +5 gold, +10 EXP');
assert.strictEqual(tc('¡Un Araña Gigante te ataca causando 7 de daño!'), 'A Giant Spider attacks you for 7 damage!');
assert.strictEqual(tc('❌ NPC ya no existe'), '❌ NPC no longer exists');
assert.strictEqual(tc('🎉 ¡HAS SUBIDO AL NIVEL 4!'), '🎉 YOU REACHED LEVEL 4!');
assert.strictEqual(tc('⚖️ Criminalidad: Ciudadano → Criminal'), '⚖️ Criminality: Citizen → Criminal');
assert.strictEqual(tc('💀 Pepe ha muerto a manos de Lobo Salvaje'), '💀 Pepe was killed by Wild Wolf');
assert.strictEqual(tc('🪓 Comenzaste a talar el Árbol...'), '🪓 You started to chop the Tree...');
assert.strictEqual(tc('🔒 Has cerrado la puerta.'), '🔒 You closed the door.');
assert.strictEqual(tc('No estás en ningún grupo. Invita con /party nombre'), 'You are not in a party. Invite with /party name');
assert.strictEqual(tc('⭐ ¡Tu Herrería ha subido a nivel 3!'), '⭐ Your Blacksmithing rose to level 3!');
assert.strictEqual(tc('👋 Ana se ha unido al juego'), '👋 Ana joined the game');
assert.strictEqual(tc('Sistema'), 'System', 'usa también el diccionario general');
assert.strictEqual(tc('hola qué tal'), 'hola qué tal', 'texto desconocido sin cambios');
assert.strictEqual(tc('  ❌ Recolección cancelada. '), '  ❌ Gathering cancelled. ');

for (const [es, en] of I18N.chatTemplates) {
    assert.strictEqual(es.split('{}').length, en.replace(/\{\d\}/g, '{}').split('{}').length, `placeholders distintos: ${es}`);
}

// Re-render al cambiar idioma: el original en español se conserva
const el = { attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } };
I18N.lang = 'es';
I18N.renderChat(el, '❌ Enemigo ya no existe');
assert.strictEqual(el.textContent, '❌ Enemigo ya no existe');
I18N.lang = 'en';
I18N.refreshChat({ querySelectorAll: () => [el] });
assert.strictEqual(el.textContent, '❌ Enemy no longer exists');
I18N.lang = 'es';
I18N.refreshChat({ querySelectorAll: () => [el] });
assert.strictEqual(el.textContent, '❌ Enemigo ya no existe');
console.log('i18nChat OK');
