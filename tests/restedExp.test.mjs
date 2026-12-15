// Experiencia de descanso (idea de World of Warcraft): el servidor guarda la bolsa
// (calima-online-server/src/systems/RestedExp.js) y la web la muestra en la barra de EXP.
// Ejecutar: node tests/restedExp.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes('id="miniRestBar"'), 'tramo de descanso en la mini barra de EXP');
assert.ok(html.includes('id="restBar"') && html.includes('id="restLabel"'), 'tramo y etiqueta en la barra grande');
// El tramo de descanso va antes (debajo) de la barra de EXP
assert.ok(html.indexOf('id="miniRestBar"') < html.indexOf('id="miniExpBar"'));

const sock = fs.readFileSync(new URL('../js/api/SocketClient.js', import.meta.url), 'utf8');
assert.ok(/lastRestUpdate = data/.test(sock), 'rest_update se guarda (llega antes que los listeners de Game.js)');

const game = fs.readFileSync(new URL('../js/core/Game.js', import.meta.url), 'utf8');
assert.ok(game.includes("socketClient.on('rest_update'"), 'Game.js escucha rest_update');
assert.ok(game.includes('socketClient.lastRestUpdate'), 'Game.js reproduce el rest_update recibido antes');
assert.ok(/data\.restExp !== undefined/.test(game), 'stats_update actualiza la bolsa');

const ui = fs.readFileSync(new URL('../js/ui/UI.js', import.meta.url), 'utf8');
assert.ok(ui.includes('function updateRestUI'), 'UI pinta el descanso');

console.log('✅ restedExp.test OK');
