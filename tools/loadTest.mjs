#!/usr/bin/env node
/**
 * Prueba de rendimiento: cuánto aguantan el servidor (Socket.IO + API) y el front.
 *
 * Servidor (--mode server): sube por escalones el número de jugadores conectados a la vez
 *   (cuentas y personajes reales creados por la API). Todos entran en el mismo mapa y caminan
 *   (player_move cada --move-ms), que es el peor caso: cada paso se reenvía a todos los demás.
 *   En cada escalón mide: tiempo de entrada (connect → game_joined), latencia de reparto de
 *   movimientos (emit → player_moved en otro cliente), % de movimientos entregados, latencia de
 *   /health durante la carga, desconexiones y, con --pid, CPU y memoria del proceso del servidor.
 *   Para en cuanto un escalón no cumple los límites (salvo con --keep-going); la capacidad es el
 *   último que aguantó.
 * Front (--mode front): sube por escalones las peticiones concurrentes al front estático
 *   (index.html y lo que carga) y mide peticiones/s, latencia p95 y errores.
 *   Con --browser, además, en cada escalón del servidor un Chromium headless juega con una cuenta
 *   y mide los FPS del juego y la memoria JS con todos esos jugadores en pantalla.
 *
 * Uso:
 *   node tools/loadTest.mjs [--mode all|server|front] [--api http://localhost:3000]
 *        [--front http://localhost:8080 | --serve-front 8080] [--steps 25,50,100,200,400]
 *        [--front-steps 10,50,100,200,500] [--hold 20] [--move-ms 450] [--pid <pid servidor>]
 *        [--browser] [--keep-going] [--max-move-p95 250] [--out /tmp/load-report.json]
 * Requisitos:
 *   - socket.io-client (y playwright con --browser) resolubles desde este repo, /opt/runner o SIM_DEPS.
 *   - Servidor con los límites de peticiones subidos (si no, el registro masivo choca con ellos):
 *     RATE_LIMIT_MAX_REQUESTS=100000 AUTH_RATE_LIMIT_MAX=100000 y CORS_ORIGIN con el origen del front.
 *   - NO lanzar contra producción: crea cuentas reales y la carga afecta a los jugadores.
 *   El generador de carga comparte máquina con lo que mide si se lanza en local: los números son
 *   orientativos (una cota inferior) y conviene repetir en una máquina parecida a la de producción.
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { monitorEventLoopDelay } from 'perf_hooks';
import { fileURLToPath } from 'url';
import { summarize, serverStepProblems, frontStepProblems, capacity, extractAssets, DEFAULT_SERVER_LIMITS } from './loadTest/metrics.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = (v) => v.split(',').map(Number).filter(n => n > 0);
const args = { mode: 'all', api: 'http://localhost:3000', front: null, serveFront: null, steps: [25, 50, 100, 200, 400], frontSteps: [10, 50, 100, 200, 500],
    hold: 20, moveMs: 450, pid: null, browser: false, maxMoveP95: DEFAULT_SERVER_LIMITS.moveP95, out: '/tmp/load-report.json' };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    const take = () => { i++; return v; };
    if (k === '--mode') args.mode = take(); else if (k === '--api') args.api = take().replace(/\/$/, '');
    else if (k === '--front') args.front = take().replace(/\/$/, ''); else if (k === '--serve-front') args.serveFront = +take();
    else if (k === '--steps') args.steps = list(take()); else if (k === '--front-steps') args.frontSteps = list(take());
    else if (k === '--hold') args.hold = +take(); else if (k === '--move-ms') args.moveMs = +take();
    else if (k === '--pid') args.pid = +take(); else if (k === '--browser') args.browser = true; else if (k === '--keep-going') args.keepGoing = true;
    else if (k === '--max-move-p95') args.maxMoveP95 = +take(); else if (k === '--out') args.out = path.resolve(take());
    else { console.error(`Opción desconocida: ${k}`); process.exit(2); }
}
const LIMITS = { ...DEFAULT_SERVER_LIMITS, moveP95: args.maxMoveP95 };
const API = `${args.api}/api`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => performance.now();
const log = (msg) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);

function load(name) {
    for (const b of [process.env.SIM_DEPS, ROOT, '/opt/runner'].filter(Boolean)) {
        try { return createRequire(path.join(b, 'package.json'))(name); } catch (_) { /* siguiente */ }
    }
    throw new Error(`No encuentro ${name}; instálalo o define SIM_DEPS`);
}

// ---------- front estático local (como nginx), con env.js apuntando al servidor ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
function serveFront(port) {
    const srv = http.createServer((req, res) => {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p === '/env.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.ENV=${JSON.stringify({ API_URL: API, WS_URL: args.api })};`); }
        let file = path.join(ROOT, path.normalize(p));
        if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(r => srv.listen(port, 'localhost', () => r(srv)));
}

// ---------- recursos del servidor medido (Linux /proc, solo si se lanza en la misma máquina) ----------
function procSample(pid) {
    try {
        const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ');
        const rss = +(fs.readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)?.[1] || 0);
        return { cpuTicks: +stat[11] + +stat[12], rssMb: Math.round(rss / 1024), t: now() };
    } catch { return null; }
}
const TICKS = 100; // USER_HZ habitual en Linux

// ---------- API REST ----------
const ORIGIN = () => args.front || `http://localhost:${args.serveFront || 8080}`;
async function rest(method, p, body, token) {
    const res = await fetch(`${API}${p}`, { method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN(), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) throw new Error(`${method} ${p}: ${res.status} ${data.message || ''}`);
    return data;
}
const TAG = Date.now().toString(36).slice(-5);
const CLASSES = ['guerrero', 'mago', 'arquero', 'clerigo', 'asesino', 'paladin', 'bardo', 'ladron', 'cazador', 'druida'];
async function account(i) {
    const username = `lt${TAG}${i}`, password = 'Load-' + Math.random().toString(36).slice(2, 10) + '9a';
    const reg = await rest('POST', '/auth/register', { username, email: `${username}@load.local`, password });
    const token = reg.data?.token || reg.token;
    const ch = await rest('POST', '/characters', { name: `Carga${TAG.slice(0, 3)}${i}`, class: CLASSES[(Number(i) || 0) % CLASSES.length] }, token);
    return { username, password, token, character: ch.data || ch.character };
}
async function pool(n, conc, fn) {
    const out = new Array(n); let next = 0;
    await Promise.all(Array.from({ length: Math.min(conc, n) }, async () => { while (next < n) { const i = next++; out[i] = await fn(i); } }));
    return out;
}

// ---------- servidor: jugadores Socket.IO ----------
async function serverTest() {
    const { io } = load('socket.io-client');
    const accounts = [], players = [], steps = [];
    const pending = new Map(); // `${socketId}:${x},${y}` → instante del emit
    let m = null; // métricas del escalón en curso
    const resetMetrics = () => { m = { move: [], health: [], sent: 0, delivered: 0, expected: 0, disconnects: 0, rejected: 0, errors: 0 }; };
    resetMetrics();
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    function connect(acc) {
        return new Promise((resolve) => {
            const t0 = now();
            const p = { acc, pos: null, map: null, dir: DIRS[Math.floor(Math.random() * 4)], alive: true, closing: false };
            const s = io(args.api, { auth: { token: acc.token }, transports: ['websocket'], reconnection: false, timeout: 20000, extraHeaders: { Origin: ORIGIN() } });
            p.socket = s;
            const done = (ok, extra) => { clearTimeout(timer); resolve({ p, ok, ms: now() - t0, ...extra }); };
            const timer = setTimeout(() => done(false, { reason: 'sin game_joined en 30 s' }), 30000);
            s.on('connect', () => s.emit('join_game', { characterId: acc.character._id || acc.character.id }));
            s.on('connect_error', e => done(false, { reason: e.message }));
            s.on('game_joined', d => {
                const c = d.characterData || d.character || {};
                p.pos = { x: c.position?.x, y: c.position?.y }; p.map = c.position?.map;
                done(true);
            });
            s.on('player_moved', d => {
                const key = `${d.socketId}:${d.position?.x},${d.position?.y}`;
                const t = pending.get(key);
                if (t != null) { m.move.push(now() - t); m.delivered++; }
            });
            // Un paso rechazado no se reparte a nadie: no cuenta como «no entregado»
            s.on('movement_rejected', d => { m.expected -= p.lastExpected || 0; p.lastExpected = 0; if (d.correctPosition) p.pos = { x: d.correctPosition.x, y: d.correctPosition.y }; p.dir = DIRS[Math.floor(Math.random() * 4)]; m.rejected++; });
            s.on('player_attacked', d => { if (d.died) p.alive = false; });
            s.on('disconnect', () => { if (!p.closing) m.disconnects++; });
        });
    }

    // Caminar: cada jugador emite un paso cada --move-ms (con algo de variación)
    let walking = true;
    async function walk(p) {
        await sleep(Math.random() * args.moveMs);
        while (walking && !p.closing) {
            await sleep(args.moveMs * (0.9 + Math.random() * 0.2));
            if (!p.pos || p.pos.x == null || !p.alive || !p.socket.connected) continue;
            if (Math.random() < 0.15) p.dir = DIRS[Math.floor(Math.random() * 4)];
            const [dx, dy] = p.dir;
            p.pos = { x: p.pos.x + dx, y: p.pos.y + dy };
            const key = `${p.socket.id}:${p.pos.x},${p.pos.y}`;
            pending.set(key, now());
            setTimeout(() => pending.delete(key), 5000).unref?.();
            m.sent++;
            p.lastExpected = players.filter(o => o !== p && o.map === p.map && o.socket.connected).length;
            m.expected += p.lastExpected;
            p.socket.emit('player_move', { x: p.pos.x, y: p.pos.y, map: p.map, direction: dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up' });
        }
    }
    async function probeHealth(until) {
        while (now() < until) {
            const t = now();
            try { const r = await fetch(`${args.api}/health`); await r.text(); if (r.ok) m.health.push(now() - t); else m.errors++; } catch { m.errors++; }
            await sleep(1000);
        }
    }

    const browser = args.browser ? await startBrowserPlayer() : null;
    try {
        for (const target of args.steps) {
            log(`Servidor: escalón de ${target} jugadores`);
            const tAcc = now();
            const newAcc = await pool(target - accounts.length, 8, (i) => account(accounts.length + i).catch(e => ({ error: e.message })));
            const accErr = newAcc.filter(a => a.error);
            accounts.push(...newAcc.filter(a => !a.error));
            if (accErr.length) log(`  ${accErr.length} cuentas no se pudieron crear: ${accErr[0].error}`);
            const accMs = now() - tAcc;

            resetMetrics();
            const joins = await pool(accounts.length - players.length, 20, (i) => connect(accounts[players.length + i]));
            const joinMs = [];
            let joinFailed = accErr.length; const joinErr = {};
            for (const j of joins) {
                if (j.ok) { players.push(j.p); joinMs.push(j.ms); walk(j.p); } else { joinFailed++; joinErr[j.reason] = (joinErr[j.reason] || 0) + 1; j.p.closing = true; j.p.socket.close(); }
            }
            // Medición limpia: solo durante la fase de mantenimiento
            await sleep(2000);
            resetMetrics();
            // Retraso del propio generador: si es alto, las latencias medidas incluyen su atasco
            const lag = monitorEventLoopDelay({ resolution: 10 }); lag.enable();
            const cpu0 = args.pid ? procSample(args.pid) : null;
            const until = now() + args.hold * 1000;
            const fpsP = browser ? sleep(Math.max(0, args.hold * 1000 - 6000) / 2).then(() => browser.measure(5000)) : null;
            await probeHealth(until);
            const cpu1 = args.pid ? procSample(args.pid) : null;
            lag.disable();
            const fps = fpsP ? await fpsP.catch(e => ({ error: e.message })) : null;

            const step = {
                load: target, players: players.filter(p => p.socket.connected).length, joined: joinMs.length, joinFailed, joinErrors: joinErr,
                accountsMs: Math.round(accMs), join: summarize(joinMs), move: summarize(m.move), health: summarize(m.health),
                movesPerSec: Math.round(m.sent / args.hold), deliveriesPerSec: Math.round(m.delivered / args.hold),
                delivery: m.expected ? Math.min(1, Math.round((m.delivered / m.expected) * 1000) / 1000) : null,
                generatorLagP99Ms: Math.round(lag.percentile(99) / 1e6),
                rejected: m.rejected, disconnects: m.disconnects, healthErrors: m.errors,
                server: cpu0 && cpu1 ? { cpuPct: Math.round(((cpu1.cpuTicks - cpu0.cpuTicks) / TICKS) / ((cpu1.t - cpu0.t) / 1000) * 100), rssMb: cpu1.rssMb } : null,
                browser: fps
            };
            step.problems = serverStepProblems(step, LIMITS);
            if (m.errors) step.problems.push(`${m.errors} fallos de /health`);
            steps.push(step);
            log(`  conectados ${step.players}, entrada p95 ${step.join.p95} ms, movimiento p50/p95/p99 ${step.move.p50}/${step.move.p95}/${step.move.p99} ms, ` +
                `entregados ${Math.round((step.delivery ?? 0) * 100)}% (${step.deliveriesPerSec}/s), /health p95 ${step.health.p95} ms` +
                (step.server ? `, CPU servidor ${step.server.cpuPct}% RAM ${step.server.rssMb} MB` : '') +
                (fps ? (fps.error ? `, navegador: ${fps.error}` : `, navegador ${fps.fps} FPS con ${fps.others} jugadores en su mapa`) : ''));
            if (step.generatorLagP99Ms > 100) log(`  ⚠️ el generador de carga va atascado (retraso p99 ${step.generatorLagP99Ms} ms): las latencias de este escalón están infladas; lánzalo desde otra máquina`);
            if (step.problems.length) { log(`  ✗ no aguanta: ${step.problems.join('; ')}`); if (!args.keepGoing) break; continue; }
            log('  ✓ aguanta');
        }
    } finally {
        walking = false;
        for (const p of players) { p.closing = true; p.socket.close(); }
        if (browser) await browser.close();
    }
    return { limits: LIMITS, capacity: capacity(steps), steps };
}

// ---------- navegador: FPS del juego con muchos jugadores en pantalla ----------
async function startBrowserPlayer() {
    const pw = load('playwright');
    const acc = await account('nav'); // cuenta propia del navegador
    const browser = await pw.chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route(/cdn\.socket\.io\//, r => r.fulfill({ status: 302, headers: { location: `${args.api}/socket.io/socket.io.min.js` } }));
    await page.goto(`${ORIGIN()}/`, { waitUntil: 'load' });
    await page.locator('#playOnlineButton').click({ timeout: 15000 });
    await page.locator('#loginUsername').fill(acc.username);
    await page.locator('#loginPassword').fill(acc.password);
    await page.locator('#loginSubmit').click();
    await page.locator('.play-button').first().click({ timeout: 60000 });
    await page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 });
    log('Navegador: dentro del juego (mide FPS en cada escalón)');
    return {
        // Con la página atascada requestAnimationFrame puede no volver: se corta a los ms + 15 s
        measure: (ms) => Promise.race([sleep(ms + 15000).then(() => ({ error: `la página no pinta en ${ms / 1000 + 15} s` })), page.evaluate(async (ms) => {
            const { gameState } = await import('/js/state.js');
            let frames = 0, worst = 0, last = performance.now();
            const t0 = last;
            await new Promise(res => { const f = (t) => { frames++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
            return { fps: Math.round(frames / (ms / 1000)), worstFrameMs: Math.round(worst), others: gameState.onlinePlayers?.size ?? 0,
                heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
        }, ms)]),
        close: () => browser.close()
    };
}

// ---------- front: peticiones concurrentes al servidor estático ----------
async function frontTest() {
    const base = ORIGIN();
    const html = await (await fetch(`${base}/`)).text();
    const assets = extractAssets(html);
    log(`Front: ${base} (${assets.length} recursos de index.html)`);
    const steps = [];
    for (const conc of args.frontSteps) {
        const lat = []; let errors = 0, bytes = 0, requests = 0;
        const until = now() + args.hold * 1000;
        await Promise.all(Array.from({ length: conc }, async (_, w) => {
            let i = w;
            while (now() < until) {
                const url = base + assets[i++ % assets.length];
                const t = now();
                try {
                    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
                    const b = await r.arrayBuffer(); bytes += b.byteLength;
                    if (r.ok) lat.push(now() - t); else errors++;
                } catch { errors++; }
                requests++;
            }
        }));
        const step = { load: conc, requests, errors, rps: Math.round(requests / args.hold), mbPerSec: Math.round(bytes / args.hold / 1048576 * 10) / 10, latency: summarize(lat) };
        step.problems = frontStepProblems(step);
        steps.push(step);
        log(`  ${conc} concurrentes: ${step.rps} pet/s, ${step.mbPerSec} MB/s, p50/p95/p99 ${step.latency.p50}/${step.latency.p95}/${step.latency.p99} ms, errores ${errors}`);
        if (step.problems.length) { log(`  ✗ no aguanta: ${step.problems.join('; ')}`); break; }
    }
    return { url: base, assets: assets.length, capacity: capacity(steps), steps };
}

// ---------- principal ----------
async function main() {
    const srv = args.serveFront && !args.front ? await serveFront(args.serveFront) : null;
    if (srv) log(`Front local servido en http://localhost:${args.serveFront}`);
    const report = { date: new Date().toISOString(), api: args.api, hold: args.hold, moveMs: args.moveMs };
    try {
        if (args.mode === 'all' || args.mode === 'server') report.server = await serverTest();
        if (args.mode === 'all' || args.mode === 'front') report.front = await frontTest();
    } finally { srv?.close(); }
    fs.writeFileSync(args.out, JSON.stringify(report, null, 2));
    const firstFail = (r) => r.steps.find(st => st.problems.length);
    console.log('\n===== RESULTADO =====');
    if (report.server) console.log((report.server.capacity != null ? `Servidor: aguanta ${report.server.capacity} jugadores a la vez en el mismo mapa` : 'Servidor: no aguanta ni el primer escalón') +
        (firstFail(report.server) ? ` (falla con ${firstFail(report.server).load}: ${firstFail(report.server).problems.join('; ')})` : ' (no se llegó al límite; sube --steps)'));
    if (report.front) console.log((report.front.capacity != null ? `Front: aguanta ${report.front.capacity} peticiones concurrentes` : 'Front: no aguanta ni el primer escalón') +
        (firstFail(report.front) ? ` (falla con ${firstFail(report.front).load}: ${firstFail(report.front).problems.join('; ')})` : ' (no se llegó al límite; sube --front-steps)'));
    console.log(`Informe: ${args.out}`);
}

main().then(() => process.exit(0)).catch(e => { console.error('Error en la prueba de carga:', e.message); process.exit(1); });
