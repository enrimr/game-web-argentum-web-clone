// Aviso antes de pegar a animales en la ciudad + indicación de la zona de entrenamiento
// + mensajes que faltaban en inglés.
// Ejecutar: node tests/cityAnimalGuard.test.mjs
import assert from 'assert';
import fs from 'fs';
import { createRequire } from 'module';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const G = await import('../js/systems/CityAnimalGuard.js');
const { zoneBannerInfo } = await import('../js/ui/ZoneBanner.js');
const { gameState } = await import('../js/state.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');

const maps = {
    newbie_city: { name: '🏘️ Ciudad de Ullathorpe', safeZone: true,
        adjacentMaps: { east: 'training_fields', north: 'fields_north', west: 'dark' } },
    training_fields: { name: '🏞️ Campos de Entrenamiento', description: 'Praderas al este. Niveles 1-4.', safeZone: false },
    fields_north: { name: 'Campos del Norte', description: 'Niveles 3-6.', safeZone: false },
    dark: { name: 'Bosque', description: 'Niveles 9-12.', safeZone: false },
    forest: { name: 'Bosque', description: 'Niveles 1-4.', safeZone: false }
};
const getMap = (id) => maps[id] || null;
const chicken = { name: 'Gallina', behavior: { animal: true, attackable: true, hostile: false } };
const wolf = { name: 'Lobo', behavior: { hostile: true, attackable: true } };

// Solo los animales dentro de una ciudad piden confirmación
assert.ok(G.needsCityAnimalConfirm(chicken, 'newbie_city', getMap, new Set()));
assert.ok(!G.needsCityAnimalConfirm(chicken, 'forest', getMap, new Set()), 'fuera de la ciudad no hay delito');
assert.ok(!G.needsCityAnimalConfirm(wolf, 'newbie_city', getMap, new Set()));
assert.ok(!G.needsCityAnimalConfirm(chicken, 'newbie_city', getMap, new Set(['newbie_city'])), 'una vez aceptado no se repite');

// Zona de entrenamiento: el vecino con niveles más bajos
const z = G.trainingZoneHint(maps.newbie_city, getMap);
assert.deepStrictEqual(z, { mapId: 'training_fields', name: 'Campos de Entrenamiento', direction: 'este', min: 1, max: 4 });
const w = G.cityAnimalWarning(chicken, 'newbie_city', 6, getMap);
assert.strictEqual(w.title, '⚠️ ¿Atacar a Gallina?');
assert.ok(w.lines.some(l => l.includes('2 puntos criminales') && l.includes('5 más')), 'muestra la penalización');
assert.ok(w.lines.includes('Tienes 6 puntos criminales.'));
assert.strictEqual(w.training, 'Para entrenar ve a Campos de Entrenamiento (niveles 1-4): sal de la ciudad por el este.');

// Cartel al entrar en la ciudad (solo novatos)
const banner = zoneBannerInfo(maps.newbie_city, 2, getMap);
assert.strictEqual(banner.title, 'Zona segura');
assert.strictEqual(banner.hint, '🏞️ Para entrenar: Campos de Entrenamiento, salida este');
assert.strictEqual(zoneBannerInfo(maps.newbie_city, 20, getMap), null);
assert.strictEqual(zoneBannerInfo(maps.training_fields, 1, getMap).title, 'Zona nivel 1–4', 'los mapas con niveles siguen igual');

// Mismas penalizaciones que el servidor
const serverSpawns = new URL('../../related/calima-online-server/src/data/onlineSpawns.js', import.meta.url);
if (fs.existsSync(serverSpawns)) {
    const { ANIMAL_CRIME } = await import(serverSpawns.href);
    assert.strictEqual(G.CITY_ANIMAL_CRIME.perHit, ANIMAL_CRIME.perHit);
    assert.strictEqual(G.CITY_ANIMAL_CRIME.perKill, ANIMAL_CRIME.perKill);
}

// SocketClient: el primer golpe a una gallina en la ciudad no se envía hasta confirmar
const sent = [];
socketClient.socket = { connected: true, emit: (ev, data) => sent.push({ ev, data }) };
Object.assign(gameState, { currentMap: 'newbie_city', syncedNPCs: new Map([['c1', chicken], ['w1', wolf]]) });
const realMaps = await import('../js/world/StaticWorldMaps.js');
assert.ok(realMaps.getStaticMap('newbie_city').safeZone);
G.resetCityAnimalConfirm();
socketClient.attackNPC('c1', 'melee', { x: 1, y: 1 });
assert.strictEqual(sent.length, 0, 'el ataque espera confirmación');
socketClient.attackNPC('w1', 'melee', { x: 1, y: 1 });
assert.strictEqual(sent.length, 1, 'los monstruos se atacan sin aviso');
G.confirmCityAnimals('newbie_city');
socketClient.attackNPC('c1', 'melee', { x: 1, y: 1 });
assert.strictEqual(sent.length, 2, 'tras aceptar ya se ataca');
console.log('cityAnimalGuard OK');

// Interfaz en inglés: textos del aviso, errores de creación de personaje y mensajes del servidor
const require = createRequire(import.meta.url);
const I18N = require('../js/i18n.js');
require('../js/i18n-chat.js');
const tr = I18N.translateString;
for (const line of [w.title, ...w.lines, banner.hint, banner.title, 'No atacar', 'Atacar igualmente']) {
    assert.notStrictEqual(tr(line), line, `sin traducir: ${line}`);
}
const login = fs.readFileSync(new URL('../js/ui/LoginScreen.js', import.meta.url), 'utf8');
for (const [, msg] of login.matchAll(/showError\('[A-Za-z]+',\s*'([^']+)'\)/g)) {
    assert.notStrictEqual(tr(msg), msg, `error sin traducir: ${msg}`);
}
assert.strictEqual(tr('Debes seleccionar una raza'), 'You must choose a race');
assert.strictEqual(tr('Servidor online - 0 jugadores conectados'), 'Server online - 0 players connected');
assert.strictEqual(tr('Servidor online - Conectado'), 'Server online - Connected');
assert.strictEqual(tr('❌ Credenciales inválidas'), '❌ Invalid credentials');
assert.strictEqual(tr('⚖️ +2 puntos criminales (4/100)'), '⚖️ +2 criminal points (4/100)');
assert.strictEqual(tr('Has lanzado Bola de Fuego a Lobo causando 12 de daño.'), 'You cast Fireball at Lobo, dealing 12 damage.');
console.log('cityAnimalGuard i18n OK');
