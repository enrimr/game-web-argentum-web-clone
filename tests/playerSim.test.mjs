// Simulador de jugador: comprobaciones visuales puras y estructura de escenarios
// Ejecutar: node tests/playerSim.test.mjs  (el simulador completo: node tools/playerSim.mjs --both)
import assert from 'assert';
import http from 'http';
import { npcLabelIssues } from '../tools/playerSim/audits.mjs';
import { SCENARIOS } from '../tools/playerSim/scenarios.mjs';
import { startStaticServer } from '../tools/playerSim.mjs';
import { installFakeServer, FAKE_API } from '../tools/playerSim/fakeServer.mjs';

// NPC en la misma casilla
let issues = npcLabelIssues([{ name: 'Mercader Andrés', x: 29, y: 9 }, { name: 'Almirante Silva', x: 29, y: 9 }]);
assert.ok(issues.some(i => i.includes('misma casilla')), 'detecta NPC en la misma casilla');

// Nombres solapados en la misma fila (como Alquimista Morgana junto a Mercader Andrés)
issues = npcLabelIssues([{ name: 'Alquimista Morgana', x: 19, y: 19 }, { name: 'Mercader Andrés', x: 20, y: 19 }]);
assert.ok(issues.some(i => i.includes('solapados')), 'detecta nombres que se pisan');

// Separados lo suficiente o en filas distintas: sin avisos
assert.deepStrictEqual(npcLabelIssues([{ name: 'Ana', x: 1, y: 1 }, { name: 'Luis', x: 5, y: 1 }, { name: 'Eva', x: 1, y: 2 }]), []);

// Nombres repetidos
issues = npcLabelIssues([{ name: 'Guardia', x: 1, y: 1 }, { name: 'Guardia', x: 10, y: 10 }]);
assert.ok(issues.some(i => i.includes('repetido')), 'detecta NPC repetidos');

// Escenarios: ids únicos y ejecutables
const ids = SCENARIOS.map(s => s.id);
assert.strictEqual(new Set(ids).size, ids.length, 'ids de escenario únicos');
for (const s of SCENARIOS) assert.ok(s.title && typeof s.run === 'function', `escenario ${s.id} válido`);
for (const id of ['home', 'enter', 'walk', 'chat', 'npc', 'potion', 'combat', 'online']) assert.ok(ids.includes(id), `existe el escenario ${id}`);
assert.ok(SCENARIOS.find(s => s.id === 'online').fakeServer, 'el escenario online usa el servidor simulado');

// Servidor simulado: API REST (login, crear personaje, seleccionar) e io() falso que responde a join_game y attack_npc
{
    const routes = [];
    const ctx = { route: async (pattern, handler) => routes.push({ pattern, handler }) };
    const win = {};
    const fake = await installFakeServer(ctx, { position: { map: 'newbie_city', x: 18, y: 15 } });
    const call = async (method, url, body) => {
        let out = null;
        const r = routes.find(x => (x.pattern instanceof RegExp ? x.pattern.test(url) : url.startsWith(x.pattern.replace('/**', ''))));
        const page = { evaluate: async (fn, arg) => { globalThis.window = win; return fn(arg); } };
        await r.handler({
            request: () => ({ url: () => url, method: () => method, postDataJSON: () => body, frame: () => ({ page: () => page }) }),
            fulfill: (o) => { out = { status: o.status, body: o.contentType === 'application/json' ? JSON.parse(o.body) : o.body }; },
        });
        return out;
    };
    assert.strictEqual((await call('GET', `${FAKE_API}/health`)).body.success, true);
    assert.strictEqual((await call('POST', `${FAKE_API}/api/auth/login`, { username: 'a', password: 'b' })).body.data.token, 'fake-token');
    const ch = (await call('POST', `${FAKE_API}/api/characters`, { name: 'Simulina', class: 'mago', appearance: {} })).body.data;
    assert.strictEqual(ch.name, 'Simulina');
    assert.strictEqual((await call('GET', `${FAKE_API}/api/characters`)).body.data.length, 1);
    assert.strictEqual((await call('GET', `${FAKE_API}/api/characters/check-name/Simulina`)).body.available, false);
    assert.strictEqual(fake.http.length, 5, 'registra las peticiones REST');

    // io() falso: se ejecuta el script del CDN simulado con un window mínimo
    const script = (await call('GET', 'https://cdn.socket.io/4.6.1/socket.io.min.js')).body;
    new Function('window', 'setTimeout', script)(win, (fn) => fn());
    await call('POST', `${FAKE_API}/api/characters/${ch._id}/select`); // fija window.__FAKE_SERVER__.character
    delete globalThis.window;
    assert.strictEqual(win.__FAKE_SERVER__.character.name, 'Simulina');
    const sock = win.io('http://localhost:3000', {});
    const got = {};
    for (const ev of ['game_joined', 'npc_hp_changed', 'attack_npc_result', 'npc_died', 'npc_reward', 'stats_update']) sock.on(ev, d => { got[ev] = d; });
    sock.emit('join_game', { characterId: ch._id });
    assert.deepStrictEqual(got.game_joined.startPosition, { map: 'newbie_city', x: 18, y: 15 });
    const id = win.__FAKE_SERVER__.spawnNpc({ map: 'newbie_city', x: 21, y: 15, hp: 10 });
    sock.emit('attack_npc', { instanceId: id, weaponType: 'melee', position: { x: 25, y: 15 } });
    assert.strictEqual(got.attack_npc_result.success, false, 'lejos: ataque rechazado');
    sock.emit('attack_npc', { instanceId: id, weaponType: 'magic', spellId: 'MAGIC_ARROW', position: { x: 18, y: 15 } });
    assert.strictEqual(got.attack_npc_result.success, true);
    assert.strictEqual(got.npc_hp_changed.hp, 0);
    assert.ok(got.npc_died && got.npc_reward.experience > 0 && got.stats_update.gold > 0, 'muerte y recompensa');
    assert.ok(win.__FAKE_SERVER__.received.some(m => m.ev === 'attack_npc' && m.data.spellId === 'MAGIC_ARROW'), 'registra lo que envía el cliente');
}

// Servidor estático: sirve index.html, env.js vacío y no sale del repo
const { server, url } = await startStaticServer();
const get = (p) => new Promise((res, rej) => http.get(url + p, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, body: b })); }).on('error', rej));
assert.strictEqual((await get('')).status, 200);
assert.ok((await get('')).body.includes('gameCanvas'));
assert.strictEqual((await get('env.js')).status, 200);
assert.strictEqual((await get('no-existe.js')).status, 404);
server.close();

console.log('✅ playerSim: todos los tests pasan');
