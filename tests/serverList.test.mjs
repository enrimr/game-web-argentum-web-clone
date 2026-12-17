// Multi-servidor y servidores no oficiales (js/core/ServerList.js)
// Ejecutar: node tests/serverList.test.mjs
import assert from 'assert';
import {
    normalizeServerUrl, getOfficialServers, listServers, getSelectedServer, selectServer,
    addCustomServer, removeCustomServer, resolveServerConfig, STORAGE_SELECTED, sessionKeys,
} from '../js/core/ServerList.js';

const mem = (init = {}) => {
    const m = new Map(Object.entries(init));
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
};

assert.strictEqual(normalizeServerUrl('my-server.com/'), 'https://my-server.com');
assert.strictEqual(normalizeServerUrl('https://My-Server.com/api/'), 'https://my-server.com');
assert.strictEqual(normalizeServerUrl('localhost:3000'), 'http://localhost:3000');
assert.strictEqual(normalizeServerUrl('javascript:alert(1)'), null);
assert.strictEqual(normalizeServerUrl('ftp://x.com'), null);
assert.strictEqual(normalizeServerUrl(''), null);

// Sin SERVERS: comportamiento antiguo (API_URL / WS_URL exactos)
const legacy = { API_URL: 'https://a.example/api', WS_URL: 'https://a.example' };
let cfg = resolveServerConfig(legacy, mem());
assert.strictEqual(cfg.API_URL, 'https://a.example/api');
assert.strictEqual(cfg.WS_URL, 'https://a.example');
assert.strictEqual(resolveServerConfig({}, null).API_URL, 'http://localhost:3000/api');

// Varios oficiales
const env = { SERVERS: [
    { id: 'eu', name: 'Europa', region: 'EU', url: 'https://eu.calima.example' },
    { id: 'us', name: 'América', url: 'https://us.calima.example/' },
    { name: 'roto', url: 'nota url ::' },
] };
assert.deepStrictEqual(getOfficialServers(env).map(s => s.id), ['eu', 'us']);
let st = mem({ authToken: 'jwt', user_data: '{}' });
assert.strictEqual(getSelectedServer(env, st).id, 'eu', 'por defecto el primero');
// La sesión antigua (una sola para todos) se migra al servidor seleccionado
cfg = resolveServerConfig(env, st);
assert.strictEqual(cfg.AUTH_TOKEN_KEY, sessionKeys(cfg.SERVER).token);
assert.strictEqual(st.getItem('authToken'), null, 'la clave global desaparece');
assert.strictEqual(st.getItem(cfg.AUTH_TOKEN_KEY), 'jwt');
assert.strictEqual(st.getItem(cfg.USER_DATA_KEY), '{}');
const euKey = cfg.AUTH_TOKEN_KEY;
assert.strictEqual(selectServer('eu', env, st), false, 'mismo servidor: no cambia');
assert.strictEqual(selectServer('us', env, st), true);
cfg = resolveServerConfig(env, st);
assert.notStrictEqual(cfg.AUTH_TOKEN_KEY, euKey, 'cada servidor tiene su propia sesión');
assert.strictEqual(st.getItem(cfg.AUTH_TOKEN_KEY), null, 'el token de eu no se usa en us');
assert.strictEqual(st.getItem(euKey), 'jwt', 'la sesión de eu se conserva');
assert.strictEqual(cfg.API_URL, 'https://us.calima.example/api');
assert.strictEqual(cfg.WS_URL, 'https://us.calima.example');
assert.strictEqual(selectServer('nope', env, st), false);

// No oficiales
const custom = addCustomServer('mi-server.net', 'Mi server', env, st);
assert.strictEqual(custom.official, false);
assert.strictEqual(custom.url, 'https://mi-server.net');
assert.strictEqual(addCustomServer('https://eu.calima.example', '', env, st).official, true, 'no duplica oficiales');
addCustomServer('https://mi-server.net/', 'Renombrado', env, st);
assert.strictEqual(listServers(env, st).filter(s => !s.official).length, 1, 'sin duplicados');
assert.strictEqual(addCustomServer('nota url ::', '', env, st), null);
selectServer(custom.id, env, st);
assert.strictEqual(resolveServerConfig(env, st).API_URL, 'https://mi-server.net/api');
st.setItem(sessionKeys(custom).token, 'jwt2');
assert.strictEqual(removeCustomServer(custom.id, env, st), true);
assert.strictEqual(st.getItem(STORAGE_SELECTED), null);
assert.strictEqual(st.getItem(sessionKeys(custom).token), null, 'quitar un servidor borra su sesión');
assert.strictEqual(st.getItem(euKey), 'jwt');
assert.strictEqual(getSelectedServer(env, st).id, 'eu');

// Enlace compartible ?server=: nunca cambia sin confirmación
const link = '?server=https%3A%2F%2Fotro.example%2Fapi';
st = mem();
cfg = resolveServerConfig(env, st, link);
assert.strictEqual(cfg.SERVER.id, 'eu', 'sin confirm no cambia de servidor');
assert.strictEqual(listServers(env, st).length, 2, 'ni lo añade');
let asked = null;
cfg = resolveServerConfig(env, st, link, (s) => { asked = s; return false; });
assert.strictEqual(asked.url, 'https://otro.example');
assert.strictEqual(asked.official, false);
assert.strictEqual(cfg.SERVER.id, 'eu', 'rechazado: no cambia');
assert.strictEqual(listServers(env, st).length, 2);
cfg = resolveServerConfig(env, st, link, () => { throw new Error('x'); });
assert.strictEqual(cfg.SERVER.id, 'eu');
st.setItem(sessionKeys(getSelectedServer(env, st)).token, 'jwt-eu');
cfg = resolveServerConfig(env, st, link, () => true);
assert.strictEqual(cfg.API_URL, 'https://otro.example/api');
assert.strictEqual(cfg.SERVER.official, false);
assert.strictEqual(st.getItem(cfg.AUTH_TOKEN_KEY), null, 'el servidor del enlace no recibe el token oficial');
asked = null;
cfg = resolveServerConfig(env, st, link, (s) => { asked = s; return true; });
assert.strictEqual(asked, null, 'ya seleccionado: no vuelve a preguntar');
cfg = resolveServerConfig(env, st, '?server=us', () => false);
assert.strictEqual(cfg.SERVER.id, 'custom:https://otro.example', 'también los oficiales piden confirmación');
cfg = resolveServerConfig(env, st, '?server=us', () => true);
assert.strictEqual(cfg.SERVER.id, 'us');

// SERVERS como cadena JSON (generado por docker-entrypoint.sh)
assert.strictEqual(getOfficialServers({ SERVERS: JSON.stringify(env.SERVERS) }).length, 2);
assert.strictEqual(getOfficialServers({ SERVERS: '', ...legacy })[0].apiUrl, 'https://a.example/api');
assert.strictEqual(getOfficialServers({ SERVERS: '{roto', ...legacy })[0].id, 'official');

// Storage corrupto no rompe
st = mem({ calima_custom_servers: '{no json', calima_server: 'x' });
assert.strictEqual(resolveServerConfig(env, st).SERVER.id, 'eu');

console.log('✅ serverList tests OK');
