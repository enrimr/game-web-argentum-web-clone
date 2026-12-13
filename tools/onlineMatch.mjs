#!/usr/bin/env node
/**
 * Partida online simulada contra el servidor REAL (calima-online-server + MongoDB).
 *
 * - N jugadores en total (por defecto 10): 2 juegan en un navegador real (Chromium headless,
 *   con teclado, como una persona) y se GRABA su pantalla en vídeo; el resto son clientes
 *   Socket.IO que hablan el mismo protocolo que el juego (join_game, player_move, chat_message,
 *   player_attack, attack_npc).
 * - Fase 1: todos aparecen en la ciudad, charlan y se buscan (la ciudad es zona segura).
 * - Fase 2: un admin abre el evento «todos contra todos» y empiezan las peleas (y contra monstruos).
 * - Al terminar copia los vídeos y un informe a admin/recordings/ y actualiza manifest.json,
 *   que la sección «Grabaciones» del panel de admin muestra.
 *
 * Uso:
 *   node tools/onlineMatch.mjs [--players 10] [--seconds 120] [--api http://localhost:3000]
 *                              [--mongo-container mongo] [--out admin/recordings]
 * Requisitos: servidor arrancado con CORS para http://localhost:8080, Playwright y socket.io-client
 * (resolubles desde este repo, /opt/runner o SIM_DEPS=/ruta/con/node_modules).
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { players: 10, seconds: 120, api: 'http://localhost:3000', mongo: 'mongo', out: path.join(ROOT, 'admin/recordings'), front: 8080 };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--players') { args.players = +v; i++; } else if (k === '--seconds') { args.seconds = +v; i++; }
    else if (k === '--api') { args.api = v; i++; } else if (k === '--mongo-container') { args.mongo = v; i++; }
    else if (k === '--out') { args.out = path.resolve(v); i++; } else if (k === '--front-port') { args.front = +v; i++; }
}

function load(name) {
    const bases = [process.env.SIM_DEPS, ROOT, '/opt/runner'].filter(Boolean);
    for (const b of bases) { try { return createRequire(path.join(b, 'package.json'))(name); } catch (_) { /* siguiente */ } }
    throw new Error(`No encuentro ${name}; instálalo o define SIM_DEPS`);
}
const pw = load('playwright');
const { io } = load('socket.io-client');

const API = `${args.api}/api`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const t0 = Date.now();
const elapsed = () => ((Date.now() - t0) / 1000).toFixed(1);
const timeline = [];
const log = (who, msg) => { const line = { t: +elapsed(), who, msg }; timeline.push(line); console.log(`[${line.t}s] ${who}: ${msg}`); };

// ---------- front estático (como nginx) con env.js apuntando al servidor local ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
function startFront() {
    const srv = http.createServer((req, res) => {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p === '/env.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.ENV=${JSON.stringify({ API_URL: API, WS_URL: args.api })};`); }
        let file = path.join(ROOT, p);
        if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(r => srv.listen(args.front, 'localhost', () => r(srv)));
}

// ---------- API REST ----------
async function rest(method, p, body, token) {
    const res = await fetch(`${API}${p}`, { method, headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${args.front}`, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) throw new Error(`${method} ${p}: ${res.status} ${data.message || ''}`);
    return data;
}
async function account(username, charName, cls) {
    const password = 'Sim-' + Math.random().toString(36).slice(2, 10) + '9a';
    const email = `${username}@sim.local`;
    const reg = await rest('POST', '/auth/register', { username, email, password });
    const token = reg.data?.token || reg.token;
    const ch = await rest('POST', '/characters', { name: charName, class: cls }, token);
    return { username, password, token, character: ch.data || ch.character };
}

// ---------- jugadores Socket.IO ----------
const PHRASES = ['¡Hola a todos!', '¿Alguien viene a cazar?', 'Nos vemos en la plaza', 'jaja', '¿Dónde se compran pociones?', 'Cuidado con los lobos', 'gg', '¡A por ellos!', 'Necesito maná', '¿Grupo?'];
function socketPlayer(acc, stats) {
    const me = { name: acc.character.name, pos: null, map: null, hp: null, alive: true, others: new Map(), npcs: new Map(), ghosts: new Set(), lastAttack: 0, lastTarget: null, dir: rnd([[1, 0], [-1, 0], [0, 1], [0, -1]]) };
    const s = io(args.api, { auth: { token: acc.token }, transports: ['websocket'], extraHeaders: { Origin: `http://localhost:${args.front}` } });
    s.on('connect', () => s.emit('join_game', { characterId: acc.character._id || acc.character.id }));
    s.on('connect_error', e => log(me.name, `connect_error ${e.message}`));
    s.on('game_joined', d => {
        const c = d.characterData || d.character || {};
        me.pos = { x: c.position?.x, y: c.position?.y }; me.map = c.position?.map; me.hp = c.hp;
        for (const p of d.onlinePlayers || []) me.others.set(p.socketId, { ...p.position, name: p.username });
        for (const n of d.npcs || []) if (n.position) me.npcs.set(n.instanceId, { ...n.position, hostile: n.isHostile ?? n.hostile ?? true });
        stats.joined++; log(me.name, `entra en ${me.map} (${me.pos.x},${me.pos.y})`);
    });
    s.on('player_joined', p => me.others.set(p.socketId, { ...p.position, name: p.username }));
    s.on('player_moved', p => { const o = me.others.get(p.socketId); if (o) Object.assign(o, p.position); else me.others.set(p.socketId, { ...p.position }); });
    s.on('player_left', p => me.others.delete(p.socketId));
    s.on('npc_moved', n => { const o = me.npcs.get(n.instanceId) || {}; me.npcs.set(n.instanceId, { ...o, ...n.position }); });
    s.on('npc_spawned', n => n.position && me.npcs.set(n.instanceId, { ...n.position, hostile: true }));
    s.on('npc_died', n => me.npcs.delete(n.instanceId));
    s.on('movement_rejected', d => { if (d.correctPosition) me.pos = { x: d.correctPosition.x, y: d.correctPosition.y }; me.dir = rnd([[1, 0], [-1, 0], [0, 1], [0, -1]]); stats.rejected++; });
    s.on('chat_message', () => stats.chatReceived++);
    s.on('player_attack_result', d => { if (d.success) stats.hits++; else if (/fantasma/.test(d.reason || '') && me.lastTarget) me.ghosts.add(me.lastTarget); if (d.success) return; stats.attackRejections[d.reason || '?'] = (stats.attackRejections[d.reason || '?'] || 0) + 1; });
    s.on('player_attacked', d => { me.hp = d.newHp; if (d.died) { me.alive = false; stats.deaths++; log(me.name, `muere a manos de ${d.attackerUsername}`); } });
    s.on('npc_attack_result', d => { if (d?.success) stats.npcHits++; });
    me.socket = s;
    return me;
}
async function socketBrain(me, until, pvp) {
    let nextChat = Date.now() + 3000 + Math.random() * 12000;
    while (Date.now() < until) {
        await sleep(380 + Math.random() * 120);
        if (!me.pos || me.pos.x == null || !me.alive) continue;
        const s = me.socket;
        if (Date.now() > nextChat) { s.emit('chat_message', { message: rnd(PHRASES), type: 'global' }); nextChat = Date.now() + 10000 + Math.random() * 15000; }
        // objetivo: en el evento, el jugador más cercano; si no, a veces un monstruo, o pasear hacia los demás
        const near = (m) => [...m.entries()].map(([id, p]) => ({ id, ...p, d: Math.abs(p.x - me.pos.x) + Math.abs(p.y - me.pos.y) })).sort((a, b) => a.d - b.d)[0];
        const alive = new Map([...me.others].filter(([id]) => !me.ghosts.has(id)));
        const pl = near(alive), npc = near(me.npcs);
        let target = pvp.on ? pl : (npc && npc.d < 8 ? npc : pl);
        if (target && target.d === 1) {
            const isPlayer = me.others.has(target.id);
            if (Date.now() - me.lastAttack < 1500) continue; // misma cadencia que el cliente (ATTACK_COOLDOWN)
            me.lastAttack = Date.now(); me.lastTarget = target.id;
            if (isPlayer && pvp.on) s.emit('player_attack', { targetSocketId: target.id, weaponType: 'melee', position: me.pos });
            else if (!isPlayer) s.emit('attack_npc', { instanceId: target.id, weaponType: 'melee', position: me.pos });
            continue;
        }
        let [dx, dy] = me.dir;
        if (target && Math.random() < 0.75) {
            const ex = target.x - me.pos.x, ey = target.y - me.pos.y;
            [dx, dy] = Math.abs(ex) >= Math.abs(ey) ? [Math.sign(ex), 0] : [0, Math.sign(ey)];
        } else if (Math.random() < 0.2) me.dir = rnd([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        me.pos = { x: me.pos.x + dx, y: me.pos.y + dy };
        s.emit('player_move', { x: me.pos.x, y: me.pos.y, map: me.map, direction: dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up' });
    }
}

// ---------- jugadores con navegador (grabados) ----------
async function browserPlayer(browser, acc, label, stats) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES', recordVideo: { dir: '/tmp/online-match-video', size: { width: 1280, height: 720 } } });
    await context.route(/cdn\.socket\.io\//, r => r.fulfill({ status: 302, headers: { location: `${args.api}/socket.io/socket.io.min.js` } }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/\.ogg|\.mp3|\.wav|play\(\)|favicon/.test(m.text())) errors.push(m.text()); });
    await page.goto(`http://localhost:${args.front}/`, { waitUntil: 'load' });
    await page.locator('#playOnlineButton').click({ timeout: 15000 });
    await page.locator('#loginUsername').fill(acc.username);
    await page.locator('#loginPassword').fill(acc.password);
    await page.locator('#loginSubmit').click();
    await page.locator('.play-button').first().click({ timeout: 60000 }).catch(async (e) => {
        await page.screenshot({ path: `/tmp/online-match-${label}-fallo.png` });
        throw new Error(`${label}: no aparece la lista de personajes (${await page.locator('#loginError').innerText().catch(() => '')})`);
    });
    await page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 });
    stats.joined++; log(label, 'entra en el juego (navegador)');
    const st = (fn) => page.evaluate(async (src) => { const { gameState } = await import('/js/state.js'); return eval(src)(gameState); }, fn);
    const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(40); };
    return { page, context, errors, label, st, hold, video: page.video() };
}
async function browserBrain(bp, until, pvp, stats) {
    const { page, st, hold, label } = bp;
    let nextChat = Date.now() + 4000;
    while (Date.now() < until) {
        try {
            if (Date.now() > nextChat) {
                const input = page.locator('#chatInput');
                if (!(await input.isVisible().catch(() => false))) { await page.keyboard.press('Enter'); await page.waitForTimeout(150); }
                if (await input.isVisible().catch(() => false)) { await input.fill(rnd(PHRASES)); await input.press('Enter'); stats.chatSent++; }
                await page.locator('#gameCanvas').click({ position: { x: 5, y: 5 } }).catch(() => {});
                nextChat = Date.now() + 15000 + Math.random() * 10000;
            }
            const s = await st(`s => ({ x: s.player.x, y: s.player.y, hp: s.player.hp, others: Object.values(s.otherPlayers || {}).map(o => ({ x: o.x ?? o.position?.x, y: o.y ?? o.position?.y })),
                npcs: [...(s.syncedNPCs?.values?.() || [])].filter(n => n.isAlive !== false).map(n => ({ x: n.x ?? n.position?.x, y: n.y ?? n.position?.y, hostile: n.isHostile ?? n.hostile })) })`);
            const near = (arr) => arr.filter(p => p.x != null).map(p => ({ ...p, d: Math.abs(p.x - s.x) + Math.abs(p.y - s.y) })).sort((a, b) => a.d - b.d)[0];
            const pl = near(s.others), npc = near(s.npcs.filter(n => n.hostile !== false));
            // En la ciudad solo se acercan a los demás (Espacio junto a un NPC abre su diálogo); con el evento, a pelear
            const target = pl || (pvp.on ? npc : null);
            if (!target) { await hold(rnd(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), 300); continue; }
            const ex = target.x - s.x, ey = target.y - s.y;
            const key = Math.abs(ex) >= Math.abs(ey) ? (ex > 0 ? 'ArrowRight' : 'ArrowLeft') : (ey > 0 ? 'ArrowDown' : 'ArrowUp');
            if (await page.locator('.dialogue-close').first().isVisible().catch(() => false)) await page.keyboard.press('Escape');
            if (target.d <= 1 && pvp.on) {
                await hold(key, 40); // mirar hacia el objetivo
                for (let i = 0; i < 3; i++) { await hold(' ', 80); await page.waitForTimeout(250); }
                stats.attacks++;
            } else if (target.d > 1) {
                const before = `${s.x},${s.y}`;
                await hold(Math.random() < 0.8 ? key : rnd(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), 200);
                const after = await st('s => `${s.player.x},${s.player.y}`');
                if (after === before) await hold(rnd(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), 350);
            }
        } catch (e) { stats.errors.push(`${label}: ${e.message.split('\n')[0]}`); await page.waitForTimeout(500); }
    }
}

// ---------- partida ----------
async function main() {
    const front = await startFront();
    const runId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const tag = Date.now().toString(36).slice(-5);
    const classes = ['guerrero', 'mago', 'arquero', 'clerigo', 'asesino', 'paladin', 'bardo', 'ladron', 'cazador', 'druida'];
    const names = ['Aitana', 'Bruno', 'Carmela', 'Dario', 'Elba', 'Fermin', 'Gara', 'Hector', 'Iratxe', 'Jonay', 'Kilian', 'Luzma'];

    // Admin que abrirá el evento PvP
    const admin = await account(`simadmin${tag}`, `Juez${tag}`, 'paladin');
    execFileSync('docker', ['exec', args.mongo, 'mongosh', '--quiet', 'calima', '--eval', `db.users.updateOne({username:'${admin.username}'},{$set:{role:'admin'}})`]);
    const adminLogin = await rest('POST', '/auth/login', { username: admin.username, password: admin.password });
    const adminToken = adminLogin.data?.token || adminLogin.token;

    const accounts = [];
    for (let i = 0; i < args.players; i++) {
        accounts.push(await account(`sim${tag}${i}`, `${names[i % names.length]}${tag.slice(0, 3)}${i}`, classes[i % classes.length]));
    }
    log('sim', `${accounts.length} cuentas creadas`);

    const stats = { joined: 0, rejected: 0, chatReceived: 0, chatSent: 0, hits: 0, npcHits: 0, deaths: 0, attacks: 0, attackRejections: {}, errors: [] };
    const browser = await pw.chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
    const [a1, a2, ...rest_] = accounts;
    const bps = [];
    for (const [acc, label] of [[a1, a1.character.name], [a2, a2.character.name]]) bps.push(await browserPlayer(browser, acc, label, stats));
    const bots = rest_.map(acc => socketPlayer(acc, stats));
    await sleep(2500);

    const pvp = { on: false };
    const until = Date.now() + args.seconds * 1000;
    const pvpAt = Date.now() + Math.round(args.seconds * 0.35) * 1000;
    const brains = [...bots.map(b => socketBrain(b, until, pvp)), ...bps.map(bp => browserBrain(bp, until, pvp, stats))];
    const health = [];
    const watcher = (async () => {
        while (Date.now() < until) {
            await sleep(5000);
            const h = await fetch(`${API.replace(/\/api$/, '')}/health`).then(r => r.json()).catch(() => ({}));
            health.push({ t: +elapsed(), onlinePlayers: h.onlinePlayers });
            if (!pvp.on && Date.now() > pvpAt) {
                await rest('POST', '/admin/pvp-event', { minutes: 10 }, adminToken);
                pvp.on = true; log('admin', 'abre el evento «todos contra todos»');
            }
        }
    })();
    await Promise.all([...brains, watcher]);
    await rest('DELETE', '/admin/pvp-event', null, adminToken).catch(() => {});
    log('admin', 'cierra el evento');

    // Capturas finales y cierre (cerrar el contexto termina de escribir el vídeo)
    fs.mkdirSync(args.out, { recursive: true });
    const videos = [];
    for (const bp of bps) {
        const hp = await bp.st('s => `${s.player.hp}/${s.player.maxHp}`').catch(() => '?');
        await bp.context.close();
        const src = await bp.video.path();
        const file = `${runId}-${bp.label}.webm`;
        fs.copyFileSync(src, path.join(args.out, file));
        videos.push({ file, player: bp.label, finalHp: hp, consoleErrors: [...new Set(bp.errors)].slice(0, 10), bytes: fs.statSync(path.join(args.out, file)).size });
    }
    bots.forEach(b => b.socket.close());
    await browser.close();
    front.close();

    const report = {
        id: runId, date: new Date().toISOString(), seconds: args.seconds, players: accounts.length,
        title: `Partida online con ${accounts.length} jugadores`,
        description: `${accounts.length} jugadores en ${'newbie_city'}: ${bps.length} en navegador (grabados) y ${bots.length} clientes Socket.IO. ` +
            `Fase 1 en ciudad segura (charla y caza); a los ${Math.round(args.seconds * 0.35)} s un admin abre el evento «todos contra todos».`,
        roster: accounts.map((a, i) => ({ name: a.character.name, class: a.character.class, kind: i < 2 ? 'navegador (grabado)' : 'socket' })),
        videos, stats: { ...stats, errors: stats.errors.slice(0, 20) }, health, timeline: timeline.slice(-60)
    };
    fs.writeFileSync(path.join(args.out, `${runId}.json`), JSON.stringify(report, null, 2));
    const manifestPath = path.join(args.out, 'manifest.json');
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { recordings: [] };
    manifest.recordings = [{ id: runId, date: report.date, title: report.title, description: report.description, players: report.players, seconds: report.seconds,
        report: `${runId}.json`, videos: videos.map(v => ({ file: v.file, player: v.player })) }, ...manifest.recordings.filter(r => r.id !== runId)];
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(JSON.stringify({ videos: videos.map(v => [v.file, v.bytes, v.finalHp, v.consoleErrors.length]), stats: report.stats, health }, null, 1));
}

main().catch(e => { console.error(e); process.exit(1); });
