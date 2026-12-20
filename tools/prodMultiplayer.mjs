#!/usr/bin/env node
/**
 * Prueba MULTIJUGADOR contra PRODUCCIÓN con varios navegadores reales a la vez.
 *
 * - Crea N cuentas de prueba (prefijo «mp») y un personaje por cuenta mediante la API REST.
 * - Abre N Chromium headless (el último emula un iPhone, el resto escritorio), inicia sesión
 *   desde la pantalla de login y entra al mundo con cada uno.
 * - Comprueba la sincronización entre ellos:
 *     · todos se ven entre sí (mismo mapa, sin duplicados, sin verse a sí mismos);
 *     · cada jugador camina y los demás ven su posición final (latencia hasta converger);
 *     · el chat llega a los demás;
 *     · al cerrar uno, los demás lo quitan; al recargar otro, reaparece sin duplicarse;
 *     · salen de la ciudad cruzando un borde (cambio de mapa validado por el servidor) y se siguen viendo;
 *     · combaten contra monstruos del servidor (daño, muertes, experiencia, sincronía de muertes entre jugadores);
 *     · PvP fuera de la ciudad (golpe aceptado, el defensor lo recibe, un tercero lo ve);
 *     · cada uno explora un mapa distinto del mundo (hasta --explore-depth bordes) y vuelve a combatir allí.
 * - Guarda capturas de cada vista e informe JSON en --out. No usa funciones de admin.
 *
 * Uso: node tools/prodMultiplayer.mjs [--front https://calimaonline.enri.me] [--players 3] [--out /tmp/prod-mp] [--local-js] [--explore-depth 3] [--fight-secs 45]
 *   --local-js: sirve /js/** desde este repo en vez del publicado (prueba cambios del cliente contra el servidor real).
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { front: 'https://calimaonline.enri.me', players: 3, out: '/tmp/prod-mp', exploreDepth: 3, fightSecs: 45 };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--front') { args.front = v.replace(/\/$/, ''); i++; } else if (k === '--players') { args.players = Math.max(2, +v); i++; }
    else if (k === '--out') { args.out = path.resolve(v); i++; } else if (k === '--local-js') args.localJs = true;
    else if (k === '--explore-depth') { args.exploreDepth = Math.max(1, +v); i++; } else if (k === '--fight-secs') { args.fightSecs = Math.max(5, +v); i++; }
}
function load(name) {
    for (const b of [process.env.SIM_DEPS, ROOT, '/opt/runner'].filter(Boolean)) {
        try { return createRequire(path.join(b, 'package.json'))(name); } catch (_) { /* siguiente */ }
    }
    throw new Error(`No encuentro ${name}; instálalo o define SIM_DEPS`);
}
const pw = load('playwright');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const t0 = Date.now();
const timeline = [];
const log = (who, msg) => { const line = { t: +((Date.now() - t0) / 1000).toFixed(1), who, msg }; timeline.push(line); console.log(`[${line.t}s] ${who}: ${msg}`); };
const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); log('check', `${ok ? 'OK' : 'FALLO'} ${name}${detail ? ` (${detail})` : ''}`); };
const CLASSES = ['guerrero', 'mago', 'clerigo', 'paladin', 'cazador'];

// Lo que un jugador ve de los demás
const VIEW = `async () => { const { gameState: s } = await import('/js/state.js');
  return { me: { x: s.player.x, y: s.player.y, map: s.currentMap }, online: s.isOnline,
    others: [...(s.onlinePlayers || new Map()).values()].map(p => ({ id: p.socketId, name: p.username, map: p.map,
      x: p.x, y: p.y, tx: p.targetX ?? p.x, ty: p.targetY ?? p.y, hidden: !!p.isHidden })) }; }`;

// Graba en window.__sim los eventos del servidor que interesan (combate, monstruos, mapas)
const SIM_EVENTS = ['map_changed', 'movement_rejected', 'attack_npc_result', 'npc_hp_changed', 'npc_died', 'npc_attacked_player',
    'npc_reward', 'level_up', 'player_attack_result', 'player_attacked', 'combat_action', 'player_state_changed'];
const RECORDER = `async (names) => { if (window.__sim) return; window.__sim = { ev: [] };
  const { default: sc } = await import('/js/api/SocketClient.js');
  for (const e of names) sc.on(e, (d) => window.__sim.ev.push({ e, t: Date.now(), d: JSON.parse(JSON.stringify(d || {}, (k, v) => (k === 'npcs' || k === 'playersInMap') ? (v?.length ?? 0) : v)) })); }`;
// Estado propio + monstruos del mapa
const STATE = `async () => { const { gameState: s } = await import('/js/state.js'); const { isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const { canAttackSyncedNPC } = await import('/js/entities/MonsterLook.js');
  return { map: s.currentMap, x: s.player.x, y: s.player.y, hp: s.player.hp, maxHp: s.player.maxHp, level: s.player.level, exp: s.player.exp,
    ghost: !!s.player.isGhost, moving: isPlayerAutoMoving(),
    monsters: [...(s.syncedNPCs || new Map()).values()].filter(n => n.map === s.currentMap && n.isAlive && canAttackSyncedNPC(n))
      .map(n => ({ id: n.instanceId, name: n.name, x: n.x, y: n.y, hp: n.hp, maxHp: n.maxHp, level: n.level })) }; }`;
// Grafo de mapas contiguos (mismas conexiones que usa el juego para cruzar bordes) y si se permite PvP
const MAP_GRAPH = `async () => { const { WORLD_MAP_LAYOUT } = await import('/js/world/MapTransitions.js'); const { canAttackPlayersHere } = await import('/js/systems/Combat.js');
  const pre = window.__PRELOADED_MAPS__ || {}; const ids = new Set([...Object.keys(WORLD_MAP_LAYOUT), ...Object.keys(pre)]); const g = {}, pvp = {};
  for (const id of ids) { const adj = pre[id]?.adjacentMaps || WORLD_MAP_LAYOUT[id]?.adjacentMaps || {};
    g[id] = Object.fromEntries(Object.entries(adj).filter(([, v]) => v)); try { pvp[id] = canAttackPlayersHere(id); } catch { pvp[id] = null; } }
  return { g, pvp }; }`;
// Ir andando (pathfinding del juego) a la casilla transitable más cercana del borde `dir`; al pisarla el juego cambia de mapa
const GO_EDGE = `async (dir) => { const { gameState: s } = await import('/js/state.js'); const { CONFIG } = await import('/js/config.js');
  const { isWalkable } = await import('/js/world/generators/BaseGenerator.js'); const { findPath } = await import('/js/core/Pathfinding.js');
  const { setAutoMoveTarget } = await import('/js/core/AutoMovement.js'); const W = CONFIG.MAP_WIDTH, H = CONFIG.MAP_HEIGHT;
  const edge = { north: (x, y) => y === 0, south: (x, y) => y === H - 1, east: (x, y) => x === W - 1, west: (x, y) => x === 0 }[dir];
  // Las casillas de los OTROS bordes (y esquinas) no se pisan: al pisarlas el juego cambiaría a otro mapa
  const border = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  const corner = (x, y) => (x === 0 || x === W - 1) && (y === 0 || y === H - 1);
  const ok = (x, y) => isWalkable(s.map, x, y) && (!border(x, y) || (edge(x, y) && !corner(x, y)));
  const path = findPath({ x: s.player.x, y: s.player.y }, (x, y) => edge(x, y) && !corner(x, y), ok, { width: W, height: H });
  if (!path || !path.length) return null; const g = path[path.length - 1]; setAutoMoveTarget(g.x, g.y, 'position'); return { goal: g, len: path.length }; }`;
// Tocar un monstruo / jugador: el juego va hasta él y ataca al llegar (como un toque en pantalla)
const TAP_NPC = `async (id) => { const { gameState: s } = await import('/js/state.js'); const { setAutoMoveTarget, isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const npc = s.syncedNPCs?.get(id); if (!npc || !npc.isAlive) return false; if (!isPlayerAutoMoving()) setAutoMoveTarget(npc.x, npc.y, 'syncedNPC', { npc, instanceId: id }); return true; }`;
const TAP_PLAYER = `async (name) => { const { gameState: s } = await import('/js/state.js'); const { setAutoMoveTarget, isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const e = [...s.onlinePlayers.entries()].find(([, p]) => p.username === name); if (!e) return false;
  if (!isPlayerAutoMoving()) setAutoMoveTarget(Math.round(e[1].x), Math.round(e[1].y), 'onlinePlayer', { player: e[1], socketId: e[0] }); return true; }`;

async function main() {
    fs.mkdirSync(args.out, { recursive: true });
    const envJs = await fetch(`${args.front}/env.js`).then(r => r.text());
    const env = JSON.parse(envJs.slice(envJs.indexOf('{'), envJs.lastIndexOf('}') + 1));
    const API = env.API_URL, SERVER = env.WS_URL || API.replace(/\/api$/, '');
    const health = await fetch(`${SERVER}/health`).then(r => r.json()).catch(() => ({}));
    check('Servidor /health', health.success && health.database === 'connected', `BD ${health.database}, ${health.onlinePlayers} en línea`);

    const rest = async (method, p, body, token) => {
        const res = await fetch(`${API}${p}`, { method, headers: { 'Content-Type': 'application/json', Origin: args.front, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(`${method} ${p}: ${res.status} ${data.message || ''}`);
        return data;
    };

    // ---------- cuentas y personajes ----------
    const tag = Date.now().toString(36).slice(-5);
    const players = [];
    for (let i = 0; i < args.players; i++) {
        const username = `mp${tag}${i}`, password = 'Mp-' + Math.random().toString(36).slice(2, 10) + '9a';
        const reg = await rest('POST', '/auth/register', { username, email: `${username}@example.com`, password });
        const token = reg.data?.token || reg.token;
        const cls = CLASSES[i % CLASSES.length];
        const ch = await rest('POST', '/characters', { name: `Mp${tag.slice(0, 3)}${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i]}`, class: cls }, token);
        players.push({ i, username, password, token, cls, name: (ch.data || ch.character).name, mobile: i === args.players - 1 && args.players > 1 });
    }
    check('Cuentas y personajes creados', players.length === args.players, players.map(p => `${p.name} (${p.cls})`).join(', '));

    // ---------- navegadores ----------
    const browser = await pw.chromium.launch({ headless: true });
    const shot = async (p, n) => { const f = path.join(args.out, `${String(++p.shotN).padStart(2, '0')}-${p.name}-${n}.png`); await p.page.screenshot({ path: f }).catch(() => {}); return f; };
    async function openPlayer(p) {
        p.context = await browser.newContext(p.mobile ? { ...pw.devices['iPhone 13'], locale: 'es-ES' } : { viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
        if (args.localJs) await p.context.route(`${args.front}/js/**`, (route) => {
            const file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
            if (!file.startsWith(path.join(ROOT, 'js')) || !fs.existsSync(file)) return route.continue();
            return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
        });
        p.page = await p.context.newPage();
        p.errors = p.errors || []; p.shotN = p.shotN || 0;
        p.page.on('pageerror', e => p.errors.push(e.message));
        p.page.on('console', m => { if (m.type() === 'error' && !/\.ogg|\.mp3|\.wav|play\(\)|favicon|ERR_|Failed to load resource/.test(m.text())) p.errors.push(m.text()); });
        p.view = () => p.page.evaluate(`(${VIEW})()`);
        await p.page.goto(`${args.front}/`, { waitUntil: 'load' });
        await p.page.waitForTimeout(1200);
        await p.page.locator('#playOnlineButton').click({ timeout: 20000 });
        await p.page.locator('#loginUsername').fill(p.username);
        await p.page.locator('#loginPassword').fill(p.password);
        await p.page.locator('#loginSubmit').click();
        await p.page.locator('.play-button').first().waitFor({ timeout: 30000 });
        await p.page.waitForTimeout(600);
        await p.page.locator('.play-button').first().click();
        await p.page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 });
        await p.page.waitForTimeout(800);
        // Cierra diálogos de bienvenida si los hay
        if (await p.page.locator('.dialogue-close').first().isVisible().catch(() => false)) await p.page.keyboard.press('Escape');
        await installRecorder(p);
    }
    async function installRecorder(p) {
        p.state = () => p.page.evaluate(`(${STATE})()`);
        p.events = (name, since = 0) => p.page.evaluate(([n, s]) => (window.__sim?.ev || []).filter(x => (!n || x.e === n) && x.t >= s), [name, since]);
        await p.page.evaluate(`(${RECORDER})(${JSON.stringify(SIM_EVENTS)})`);
    }
    for (const p of players) {
        const ts = Date.now();
        try { await openPlayer(p); log(p.name, `entra al mundo en ${((Date.now() - ts) / 1000).toFixed(1)} s ${JSON.stringify((await p.view()).me)}${p.mobile ? ' [iPhone]' : ''}`); }
        catch (e) { p.failed = e.message; log(p.name, `NO entra: ${e.message}`); }
    }
    const live = () => players.filter(p => !p.failed && !p.closed);
    check('Todos entran al mundo', live().length === players.length, players.filter(p => p.failed).map(p => p.name).join(', '));
    await sleep(2500);

    // ---------- 1. se ven entre sí ----------
    async function visibility(tagName) {
        const problems = [];
        for (const p of live()) {
            const v = await p.view();
            for (const q of live()) {
                if (q === p) continue;
                const seen = v.others.filter(o => o.name === q.name);
                const qv = await q.view();
                if (qv.me.map !== v.me.map) { if (seen.length) problems.push(`${p.name} (${v.me.map}) ve a ${q.name} que está en ${qv.me.map}`); continue; }
                if (seen.length === 0) problems.push(`${p.name} no ve a ${q.name}`);
                if (seen.length > 1) problems.push(`${p.name} ve ${seen.length} copias de ${q.name}`);
            }
            if (v.others.some(o => o.name === p.name)) problems.push(`${p.name} se ve a sí mismo como otro jugador`);
        }
        check(`Todos se ven entre sí (${tagName})`, problems.length === 0, problems.join('; '));
        return problems;
    }
    const maps = await Promise.all(live().map(async p => (await p.view()).me.map));
    check('Todos aparecen en el mismo mapa', new Set(maps).size === 1, [...new Set(maps)].join(', '));
    await visibility('al entrar');
    for (const p of live()) await shot(p, 'entrada');

    // ---------- 2. movimiento: cada uno camina y los demás convergen ----------
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    const latencies = [];
    async function walk(p, steps, dirIdx) {
        // Escritorio: teclado. iPhone: el joystick táctil también acepta teclado en Chromium, se usa igual.
        let d = dirIdx;
        for (let s = 0; s < steps; s++) {
            const before = (await p.view()).me;
            await p.page.keyboard.down(keys[d % 4]); await p.page.waitForTimeout(260); await p.page.keyboard.up(keys[d % 4]);
            await p.page.waitForTimeout(120);
            const after = (await p.view()).me;
            if (after.x === before.x && after.y === before.y) d++; // bloqueado: gira
        }
        await p.page.waitForTimeout(400);
        return (await p.view()).me;
    }
    async function convergence(mover, final, timeout = 5000) {
        const res = {};
        const start = Date.now();
        const pending = new Set(live().filter(q => q !== mover));
        while (pending.size && Date.now() - start < timeout) {
            for (const q of [...pending]) {
                const v = await q.view();
                if (v.me.map !== final.map) { pending.delete(q); res[q.name] = 'otro mapa'; continue; }
                const o = v.others.find(o => o.name === mover.name);
                if (o && o.tx === final.x && o.ty === final.y) { pending.delete(q); res[q.name] = Date.now() - start; }
            }
            if (pending.size) await sleep(50);
        }
        for (const q of pending) {
            const o = (await q.view()).others.find(o => o.name === mover.name);
            res[q.name] = `NO converge (ve ${o ? `${o.tx},${o.ty}` : 'nada'} y es ${final.x},${final.y})`;
        }
        return res;
    }
    for (const [k, p] of live().entries()) {
        const from = (await p.view()).me;
        const final = await walk(p, 6, k);
        const res = await convergence(p, final);
        const bad = Object.entries(res).filter(([, v]) => typeof v === 'string' && v.startsWith('NO'));
        Object.values(res).forEach(v => typeof v === 'number' && latencies.push(v));
        check(`Los demás ven a ${p.name} donde está tras caminar`, bad.length === 0,
            `(${from.x},${from.y})→(${final.x},${final.y}); ${Object.entries(res).map(([n, v]) => `${n}: ${typeof v === 'number' ? `${v} ms tras parar` : v}`).join(', ')}`);
    }
    // Movimiento simultáneo de todos
    const finals = await Promise.all(live().map((p, k) => walk(p, 5, k + 2)));
    await sleep(300);
    const simBad = [];
    for (const [k, p] of live().entries()) {
        const res = await convergence(p, finals[k], 3000);
        for (const [n, v] of Object.entries(res)) if (typeof v === 'string' && v.startsWith('NO')) simBad.push(`${n} → ${p.name}: ${v}`);
    }
    check('Movimiento simultáneo: todos convergen', simBad.length === 0, simBad.join('; '));
    // Comprueba también la posición DIBUJADA (interpolada) tras un segundo
    await sleep(1000);
    const drawBad = [];
    for (const q of live()) {
        const v = await q.view();
        for (const o of v.others) if (Math.abs(o.x - o.tx) > 0.05 || Math.abs(o.y - o.ty) > 0.05) drawBad.push(`${q.name} dibuja a ${o.name} en ${o.x.toFixed(2)},${o.y.toFixed(2)} (destino ${o.tx},${o.ty})`);
    }
    check('La animación llega al destino (sin quedarse a medias)', drawBad.length === 0, drawBad.join('; '));
    for (const p of live()) await shot(p, 'tras-moverse');

    // ---------- 3. juntarse: todos van hacia el primero y se capturan juntos ----------
    const leader = live()[0];
    for (const p of live().slice(1)) {
        for (let s = 0; s < 25; s++) {
            const me = (await p.view()).me, L = (await leader.view()).me;
            const dx = L.x - me.x, dy = L.y - me.y;
            if (Math.abs(dx) + Math.abs(dy) <= 2) break;
            const key = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
            await p.page.keyboard.down(key); await p.page.waitForTimeout(240); await p.page.keyboard.up(key); await p.page.waitForTimeout(80);
        }
    }
    await sleep(1200);
    for (const p of live()) await shot(p, 'juntos');

    // ---------- 4. chat ----------
    const sender = live().find(p => !p.mobile);
    const msg = `Hola desde ${sender.name} ${tag}`;
    const input = sender.page.locator('#chatInput');
    if (!(await input.isVisible().catch(() => false))) { await sender.page.keyboard.press('Enter'); await sender.page.waitForTimeout(200); }
    await input.fill(msg); await input.press('Enter');
    const cs = Date.now();
    const chatRes = {};
    for (const q of live().filter(q => q !== sender)) {
        const ok = await q.page.waitForFunction((m) => (document.getElementById('chatLog')?.textContent || '').includes(m), msg, { timeout: 6000 }).then(() => true).catch(() => false);
        chatRes[q.name] = ok ? `${Date.now() - cs} ms` : 'NO llega';
    }
    const ownChat = await sender.page.evaluate((m) => (document.getElementById('chatLog')?.textContent || '').split(m).length - 1, msg);
    check('El chat llega a los demás', Object.values(chatRes).every(v => v !== 'NO llega'), Object.entries(chatRes).map(([n, v]) => `${n}: ${v}`).join(', '));
    check('El emisor ve su mensaje una sola vez', ownChat === 1, `aparece ${ownChat} veces`);
    await sender.page.evaluate(() => document.activeElement?.blur()); // sin clicar el canvas (moverías al jugador)
    for (const p of live()) await shot(p, 'chat');

    // ---------- 5. desconexión y reconexión ----------
    const leaving = live()[live().length - 1];
    await leaving.context.close(); leaving.closed = true;
    const ls = Date.now();
    const goneRes = {};
    for (const q of live()) {
        const ok = await q.page.waitForFunction(async (n) => { const { gameState } = await import('/js/state.js'); return ![...gameState.onlinePlayers.values()].some(p => p.username === n); }, leaving.name, { timeout: 15000, polling: 200 }).then(() => true).catch(() => false);
        goneRes[q.name] = ok ? `${Date.now() - ls} ms` : 'sigue viéndolo';
    }
    check(`Al cerrar ${leaving.name}, los demás dejan de verlo`, Object.values(goneRes).every(v => !v.startsWith('sigue')), Object.entries(goneRes).map(([n, v]) => `${n}: ${v}`).join(', '));

    if (live().length >= 2) {
        const re = live()[1];
        const beforeReload = await re.state();
        await re.page.reload({ waitUntil: 'load' });
        await re.page.waitForTimeout(1000);
        try {
            if (await re.page.locator('.play-button').first().isVisible().catch(() => false)) await re.page.locator('.play-button').first().click();
            else { await re.context.close(); await openPlayer(re); }
            await re.page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 });
            await installRecorder(re);
            log(re.name, 'recarga y vuelve a entrar');
        } catch (e) { log(re.name, `no vuelve a entrar: ${e.message}`); }
        await sleep(3000);
        const afterReload = await re.state().catch(() => ({}));
        check(`${re.name} vuelve vivo y en el mismo mapa tras recargar`, !afterReload.ghost && afterReload.hp > 0 && afterReload.map === beforeReload.map,
            `antes ${beforeReload.map} HP ${beforeReload.hp}/${beforeReload.maxHp}; después ${afterReload.map} HP ${afterReload.hp}/${afterReload.maxHp}${afterReload.ghost ? ' (fantasma)' : ''}`);
        await visibility(`tras recargar ${re.name}`);
        for (const p of live()) await shot(p, 'reconexion');
    }

    // ---------- 6. salir de la ciudad: cambio de mapa en grupo ----------
    const { g: graph, pvp: pvpMaps } = await live()[0].page.evaluate(`(${MAP_GRAPH})()`);
    const startMap = (await live()[0].view()).me.map;
    // Rutas más cortas (lista de direcciones) desde el mapa inicial a cada mapa del mundo contiguo
    const routes = { [startMap]: [] };
    for (const q = [startMap]; q.length;) {
        const m = q.shift();
        for (const [dir, n] of Object.entries(graph[m] || {})) if (!(n in routes)) { routes[n] = [...routes[m], [dir, n]]; q.push(n); }
    }
    log('mundo', `${Object.keys(routes).length} mapas alcanzables por bordes desde ${startMap}`);
    const mapEvents = { changes: 0, rejected: [] };
    async function travel(p, dir, target) {
        const from = (await p.state()).map, since = Date.now();
        for (let attempt = 0; attempt < 4; attempt++) {
            const r = await p.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`);
            if (!r) return { ok: false, why: `sin camino al borde ${dir} de ${from}` };
            const deadline = Date.now() + Math.max(15000, r.len * 450);
            while (Date.now() < deadline) {
                await sleep(300);
                const st = await p.state();
                if (st.map !== from) {
                    const conf = await p.page.waitForFunction((m) => (window.__sim?.ev || []).some(e => e.e === 'map_changed' && e.d.newMap === m), st.map, { timeout: 3000, polling: 100 }).then(() => true).catch(() => false);
                    const rej = await p.events('movement_rejected', since);
                    rej.filter(e => e.d.mapChangeRejected).forEach(e => mapEvents.rejected.push(`${p.name} ${from}→${target}: ${e.d.reason || e.d.message || 'rechazado'}`));
                    if (st.map !== target) return { ok: false, why: `acaba en ${st.map} en vez de ${target}` };
                    await sleep(400);
                    const back = (await p.state()).map; // si el servidor rechaza, el cliente vuelve al mapa anterior
                    if (back !== target) return { ok: false, why: `el servidor lo devuelve a ${back}` };
                    mapEvents.changes++;
                    return { ok: true, ms: Date.now() - since, confirmed: conf };
                }
                if (!st.moving) break; // se paró (bloqueado por alguien): recalcula
            }
        }
        return { ok: false, why: `no llega al borde ${dir} de ${from}` };
    }
    async function followRoute(p, route) {
        const hops = [];
        for (const [dir, target] of route) {
            const r = await travel(p, dir, target);
            hops.push(`${target}${r.ok ? ` ${(r.ms / 1000).toFixed(1)}s${r.confirmed ? '' : ' (sin map_changed)'}` : ` ✗ ${r.why}`}`);
            if (!r.ok) return { ok: false, hops, why: r.why };
            await sleep(500);
        }
        return { ok: true, hops };
    }
    // Primer mapa fuera de la ciudad con PvP permitido (si no hay, el primero vecino)
    const near = Object.keys(routes).filter(m => routes[m].length === 1);
    const fieldMap = near.find(m => pvpMaps[m]) || near[0];
    let fieldPlayers = [];
    if (!fieldMap) check('Hay mapas vecinos a la ciudad', false, `${startMap} no tiene bordes conectados`);
    else {
        const res = await Promise.all(live().map(p => followRoute(p, routes[fieldMap])));
        live().forEach((p, k) => log(p.name, `→ ${res[k].hops.join(' → ')}`));
        fieldPlayers = live().filter((p, k) => res[k].ok);
        check(`Todos cruzan el borde de ${startMap} a ${fieldMap}`, fieldPlayers.length === live().length,
            live().map((p, k) => res[k].ok ? null : `${p.name}: ${res[k].why}`).filter(Boolean).join('; '));
        await sleep(2000);
        await visibility(`en ${fieldMap}`);
        for (const p of fieldPlayers) await shot(p, `en-${fieldMap}`);
    }

    // ---------- 7. combate contra monstruos ----------
    const fightStats = {};
    async function fight(p, secs) {
        const since = Date.now(), end = since + secs * 1000;
        const st0 = await p.state();
        const s = { map: st0.map, targets: new Set(), lvl0: st0.level, exp0: st0.exp };
        let cur = null, curSince = 0, banned = new Set(), stuck = [];
        while (Date.now() < end) {
            const st = await p.state();
            if (st.ghost || st.hp <= 0) { s.died = true; break; }
            // 8 s persiguiendo sin que el servidor responda a ningún ataque: inalcanzable, se busca otro
            const curM = cur && st.monsters.find(m => m.id === cur);
            if (curM && Date.now() - curSince > 8000 && !(await p.events('attack_npc_result', curSince)).length) {
                stuck.push(`${curM.name} en ${curM.x},${curM.y} (yo en ${st.x},${st.y})`); banned.add(cur); cur = null;
            }
            if (!cur || !st.monsters.some(m => m.id === cur)) {
                // Cada jugador va a por uno distinto de los más cercanos (si no, los 10 persiguen al mismo)
                const near = st.monsters.filter(m => !banned.has(m.id)).sort((a, b) => (Math.abs(a.x - st.x) + Math.abs(a.y - st.y)) - (Math.abs(b.x - st.x) + Math.abs(b.y - st.y)));
                const m = near[p.i % Math.min(near.length, 4)];
                if (!m) { s.noMonsters = (s.noMonsters || 0) + 1; await sleep(1000); if (s.noMonsters > 8) break; continue; }
                cur = m.id; curSince = Date.now(); s.targets.add(`${m.name} (nv ${m.level ?? '?'})`);
            }
            await p.page.evaluate(`(${TAP_NPC})(${JSON.stringify(cur)})`);
            await sleep(650);
        }
        const ev = await p.events(null, since);
        const res = ev.filter(e => e.e === 'attack_npc_result');
        const st1 = await p.state();
        Object.assign(s, {
            attacks: res.length, hits: res.filter(e => e.d.success && !e.d.missed).length, misses: res.filter(e => e.d.success && e.d.missed).length,
            rejected: [...new Set(res.filter(e => !e.d.success).map(e => e.d.reason || e.d.message || '?'))],
            rejectedN: res.filter(e => !e.d.success).length,
            damage: res.reduce((a, e) => a + (e.d.success && !e.d.missed ? +e.d.damage || 0 : 0), 0),
            kills: res.filter(e => e.d.npcDied).map(e => e.d.instanceId),
            hitsTaken: ev.filter(e => e.e === 'npc_attacked_player').length,
            exp: ev.filter(e => e.e === 'npc_reward').reduce((a, e) => a + (+e.d.exp || +e.d.experience || 0), 0),
            rewarded: ev.filter(e => e.e === 'npc_reward').map(e => e.d.instanceId),
            levelUps: ev.filter(e => e.e === 'level_up').length, stuck, hp: `${st1.hp}/${st1.maxHp}`, died: s.died || st1.ghost,
        });
        s.targets = [...s.targets];
        return s;
    }
    // Rechazos por carrera (otro lo mató antes, o se movió justo) son normales con varios jugadores; se exige que sean pocos
    const rejectOk = (stats) => { const a = stats.reduce((x, s) => x + s.attacks, 0), r = stats.reduce((x, s) => x + s.rejectedN, 0);
        return { ok: a > 0 && r / a <= 0.25, detail: `${r}/${a} rechazados${r ? `: ${[...new Set(stats.flatMap(s => s.rejected))].join(' / ')}` : ''}` }; };
    async function fightRound(group, label) {
        const since = Date.now();
        const stats = await Promise.all(group.map(p => fight(p, args.fightSecs)));
        group.forEach((p, k) => {
            const s = stats[k]; fightStats[`${p.name}@${s.map}`] = s;
            log(p.name, `${label} en ${s.map}: ${s.attacks} ataques (${s.hits} golpes, ${s.misses} fallos, ${s.damage} daño), ${s.kills.length} muertes, recibe ${s.hitsTaken} golpes, +${s.exp} exp, HP ${s.hp}${s.died ? ' MUERTO' : ''}${s.rejected.length ? `, rechazos: ${s.rejected.join(' / ')}` : ''}${s.noMonsters > 8 ? ', sin monstruos' : ''}${s.stuck.length ? `, no alcanza: ${s.stuck.join('; ')}` : ''} · ${s.targets.join(', ')}`);
        });
        // Sincronización: los demás jugadores del mismo mapa ven morir a los monstruos que se matan
        const syncBad = [];
        for (const [k, p] of group.entries()) for (const id of stats[k].kills) for (const q of group) {
            if (q === p || stats[group.indexOf(q)].map !== stats[k].map) continue;
            if (!(await q.events('npc_died', since)).some(e => e.d.instanceId === id)) syncBad.push(`${q.name} no ve morir ${id} (matado por ${p.name})`);
        }
        return { stats, syncBad };
    }
    if (fieldPlayers.length) {
        const { stats, syncBad } = await fightRound(fieldPlayers, 'combate');
        const withMonsters = stats.filter(s => s.attacks > 0 || !(s.noMonsters > 8));
        check(`Hay monstruos atacables en ${fieldMap}`, withMonsters.length > 0);
        check('Cada jugador llega a atacar a un monstruo', stats.every(s => s.attacks > 0),
            fieldPlayers.filter((p, k) => !stats[k].attacks).map(p => p.name).join(', '));
        { const r = rejectOk(stats); check('El servidor acepta los ataques (≤25 % rechazos por carrera)', r.ok, r.detail); }
        check('Los golpes hacen daño', stats.some(s => s.damage > 0), `daño total ${stats.reduce((a, s) => a + s.damage, 0)}`);
        check('Se matan monstruos', stats.some(s => s.kills.length), `${stats.reduce((a, s) => a + s.kills.length, 0)} muertes`);
        // Algunos animales dan 0 exp: lo que se exige es que el servidor reparta la recompensa de cada muerte
        const noReward = fieldPlayers.flatMap((p, k) => stats[k].kills.filter(id => !stats[k].rewarded.includes(id)).map(id => `${p.name}: ${id}`));
        check('Cada muerte da recompensa (npc_reward)', noReward.length === 0, noReward.slice(0, 5).join('; '));
        check('Matar da experiencia', stats.some(s => s.exp > 0), `${stats.reduce((a, s) => a + s.exp, 0)} exp en total`);
        check('Los demás ven morir a los monstruos', syncBad.length === 0, syncBad.slice(0, 5).join('; '));
        const dead = fieldPlayers.filter((p, k) => stats[k].died).map(p => p.name);
        log('combate', `monstruos que contraatacan: ${stats.reduce((a, s) => a + s.hitsTaken, 0)} golpes recibidos; muertos: ${dead.join(', ') || 'ninguno'}`);
        for (const p of fieldPlayers) await shot(p, 'combate');
    }

    // ---------- 8. PvP fuera de la ciudad ----------
    const alive = [];
    for (const p of fieldPlayers) { const st = await p.state(); if (!st.ghost && st.hp > 0 && st.map === fieldMap) alive.push(p); }
    if (fieldMap && alive.length >= 2) {
        const [atk, def, obs] = alive;
        const since = Date.now();
        if (!pvpMaps[fieldMap]) log('pvp', `${fieldMap} es zona segura: se espera rechazo`);
        for (let n = 0; n < 12; n++) {
            await atk.page.evaluate(`(${TAP_PLAYER})(${JSON.stringify(def.name)})`);
            await sleep(700);
            if ((await atk.events('player_attack_result', since)).filter(e => e.d.success).length >= 3) break;
        }
        const results = await atk.events('player_attack_result', since);
        const got = await def.events('player_attacked', since);
        const seen = obs ? await obs.events('combat_action', since) : [];
        const ok = results.filter(e => e.d.success);
        const reasons = [...new Set(results.filter(e => !e.d.success).map(e => e.d.reason))];
        log('pvp', `${atk.name} → ${def.name}: ${results.length} respuestas (${ok.length} ok${reasons.length ? `; rechazos: ${reasons.join(' / ')}` : ''}), ${def.name} recibe ${got.length} (daño ${got.reduce((a, e) => a + (+e.d.damage || 0), 0)}, HP ${got.at(-1)?.d.newHp ?? '?'})${obs ? `, ${obs.name} ve ${seen.length}` : ''}`);
        if (pvpMaps[fieldMap]) {
            check(`PvP en ${fieldMap}: el servidor acepta el ataque`, ok.length > 0, reasons.join(' / ') || (results.length ? '' : 'sin respuesta del servidor'));
            check('PvP: el defensor recibe el golpe', got.length > 0 && got.length >= ok.length - 1, `${got.length} de ${ok.length}`);
            if (obs) check('PvP: un tercero ve el combate', seen.length > 0, `${seen.length} combat_action`);
        } else check(`PvP en zona segura ${fieldMap} rechazado`, ok.length === 0);
        for (const p of [atk, def, obs].filter(Boolean)) await shot(p, 'pvp');
    } else if (fieldMap) log('pvp', `no hay 2 jugadores vivos en ${fieldMap}: se omite`);

    // ---------- 9. exploración: cada uno se va por su lado ----------
    const far = Object.keys(routes).filter(m => routes[m].length >= 2 && routes[m].length <= args.exploreDepth)
        .sort((a, b) => routes[a].length - routes[b].length || a.localeCompare(b));
    const explorers = [];
    for (const p of live()) { const st = await p.state(); if (!st.ghost && st.hp > 0) explorers.push(p); }
    if (!far.length) check('Hay mapas más allá del primero para explorar', false, `profundidad ${args.exploreDepth}`);
    else if (explorers.length) {
        // Reparte destinos distintos; el camino se calcula desde donde esté cada uno (los que siguen en la ciudad empiezan de cero)
        const plans = explorers.map((p, k) => ({ p, dest: far[(k * Math.max(1, Math.floor(far.length / explorers.length))) % far.length] }));
        const res = await Promise.all(plans.map(async ({ p, dest }) => {
            const here = (await p.state()).map;
            const full = routes[dest];
            const idx = full.findIndex(([, m]) => m === here);
            const route = here === startMap ? full : idx >= 0 ? full.slice(idx + 1) : null;
            if (!route) { // no pasa por aquí: vuelve a la ciudad por el camino inverso y sigue
                const back = [...routes[here]].reverse().map(([, m], i, arr) => {
                    const prev = i + 1 < arr.length ? arr[i + 1][1] : startMap;
                    return [Object.entries(graph[m] || {}).find(([, n]) => n === prev)?.[0], prev];
                });
                const r1 = await followRoute(p, back);
                if (!r1.ok) return r1;
                const r2 = await followRoute(p, full);
                return { ...r2, hops: [...r1.hops, ...r2.hops] };
            }
            return followRoute(p, route);
        }));
        const visited = new Set([startMap, fieldMap].filter(Boolean));
        plans.forEach(({ p, dest }, k) => { log(p.name, `explora → ${dest}: ${res[k].hops.join(' → ')}`); res[k].hops.forEach(h => !h.includes('✗') && visited.add(h.split(' ')[0])); });
        const failed = plans.filter((x, k) => !res[k].ok);
        check('Exploración: cada jugador llega a su destino', failed.length === 0, failed.map(({ p, dest }) => `${p.name} → ${dest}: ${res[plans.findIndex(x => x.p === p)].why}`).join('; '));
        check('Exploración: el servidor no rechaza cambios de mapa', mapEvents.rejected.length === 0, mapEvents.rejected.slice(0, 5).join('; '));
        log('mundo', `${mapEvents.changes} cambios de mapa; mapas visitados (${visited.size}): ${[...visited].join(', ')}`);
        await sleep(2000);
        await visibility('repartidos por el mundo');
        for (const p of explorers) await shot(p, 'explorando');
        // Combate corto donde haya llegado cada uno (monstruos de otros mapas)
        const arrived = explorers.filter((p, k) => res[k].ok);
        if (arrived.length) {
            const { stats, syncBad } = await fightRound(arrived, 'combate lejano');
            log('combate', `lejos de la ciudad: ${stats.filter(s => s.attacks).length}/${arrived.length} encuentran monstruos, ${stats.reduce((a, s) => a + s.kills.length, 0)} muertes, ${stats.filter(s => s.died).length} jugadores muertos`);
            { const r = rejectOk(stats.filter(s => s.attacks)); check('Combate lejano: el servidor acepta los ataques (≤25 % rechazos)', r.ok || !stats.some(s => s.attacks), r.detail); }
            const hurtNoHit = arrived.filter((p, k) => stats[k].hitsTaken > 0 && !stats[k].attacks).map((p, k) => p.name);
            check('Combate lejano: quien recibe golpes puede devolverlos', hurtNoHit.length === 0, hurtNoHit.join(', '));
            check('Combate lejano: los demás ven morir a los monstruos', syncBad.length === 0, syncBad.slice(0, 5).join('; '));
            for (const p of arrived) await shot(p, 'combate-lejano');
        }
    }

    // ---------- errores y cierre ----------
    for (const p of players) {
        const u = [...new Set(p.errors || [])];
        check(`Sin errores JS (${p.name}${p.mobile ? ', iPhone' : ''})`, u.length === 0, u.slice(0, 3).join(' | ').slice(0, 300));
    }
    for (const p of live()) {
        // Salir limpio: desconexión desde el juego si existe; si no, cerrar el contexto
        await p.context.close().catch(() => {});
    }
    await browser.close();
    latencies.sort((a, b) => a - b);
    const pct = (q) => latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))] : null;
    const report = { date: new Date().toISOString(), front: args.front, server: SERVER, players: players.map(p => ({ name: p.name, username: p.username, class: p.cls, mobile: p.mobile })),
        convergenceMs: { n: latencies.length, p50: pct(0.5), p95: pct(0.95), max: latencies.at(-1) ?? null }, fights: fightStats, checks, timeline };
    fs.writeFileSync(path.join(args.out, 'report.json'), JSON.stringify(report, null, 2));
    const passed = checks.filter(c => c.ok).length;
    console.log(`\n${passed}/${checks.length} OK · convergencia tras parar: ${JSON.stringify(report.convergenceMs)} · informe en ${args.out}/report.json`);
    if (passed !== checks.length) process.exitCode = 2;
}
main().catch(e => { console.error(e); process.exit(1); });
