#!/usr/bin/env node
/**
 * Perfil de rendimiento del cliente web jugando contra PRODUCCIÓN (o otro front).
 *
 * - Crea cuentas de prueba (prefijo «pf») por la API: un jugador que mide y --companions acompañantes.
 * - Inicia sesión desde la pantalla de login y entra al mundo con todos (Chromium headless).
 * - Escenarios del jugador que mide: parado en la ciudad, caminando, parado junto a un borde (se pintan
 *   el mapa vecino y lo que hay en él: los acompañantes cruzan antes y esperan al otro lado), cruzando el
 *   borde y combatiendo con monstruos.
 * - En cada escenario mide: FPS medio y mínimo (por segundo), tiempo entre fotogramas (p50/p95/p99/máx),
 *   tiempo de JS por fotograma (lo que tarda el bucle del juego, independiente del tope de 60 Hz),
 *   fotogramas largos (> 50 ms), draw calls por fotograma en el canvas del juego y en canvas auxiliares
 *   (cachés de sprites que se regeneran), CPU (TaskDuration de Chromium / tiempo real), heap JS,
 *   mensajes y bytes por segundo del socket y latencia HTTP de /health.
 * - Con --profile guarda las funciones con más tiempo propio (perfil de CPU de DevTools) por escenario.
 *
 * Uso: node tools/prodPerf.mjs [--front https://calimaonline.enri.me] [--companions 2] [--secs 8]
 *        [--out /tmp/prod-perf] [--local-js] [--profile] [--cpu-throttle 4] [--season christmas|off] [--time day|night] [--walk-only] [--bench 200]
 *   --local-js: sirve /js/** desde este repo (mide los cambios del cliente contra el servidor real).
 *   --bench N: solo banco de render: N fotogramas render() seguidos con temporada christmas/off y de día/noche.
 *     Fuerza el rasterizado tras cada capa (ms reales de pintar, no solo de encolar) y compara la luz de noche
 *     con la forma anterior (window.__nlLegacy) en el mismo fotograma: píxeles distintos y capturas night-*.png.
 *     BENCH_AB='[["night","off","legacy"],["night","off"]]' elige los casos (legacy: luces fijas una a una).
 *   --smooth-check: camina unos segundos y mide cuánto se mueve la cámara entre fotogramas (px) con capturas a mitad de paso.
 *   --season: fuerza la temporada (?season=); --walk-only: solo los escenarios de ciudad (parado y caminando).
 *   --cpu-throttle N: ralentiza la CPU N veces (aproxima un móvil; el tope de 60 Hz oculta mejoras si no).
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { front: 'https://calimaonline.enri.me', companions: 2, secs: 8, out: '/tmp/prod-perf', throttle: 1 };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--front') { args.front = v.replace(/\/$/, ''); i++; } else if (k === '--companions') { args.companions = Math.max(0, +v); i++; }
    else if (k === '--secs') { args.secs = Math.max(2, +v); i++; } else if (k === '--out') { args.out = path.resolve(v); i++; }
    else if (k === '--local-js') args.localJs = true; else if (k === '--profile') args.profile = true;
    else if (k === '--cpu-throttle') { args.throttle = Math.max(1, +v); i++; }
    else if (k === '--season') { args.season = v; i++; } else if (k === '--walk-only') args.walkOnly = true; else if (k === '--smooth-check') args.smoothCheck = true; else if (k === '--time') { args.time = v; i++; }
    else if (k === '--bench') { args.bench = +v; i++; }
}
function load(name) {
    for (const b of [process.env.SIM_DEPS, ROOT, '/opt/runner'].filter(Boolean)) {
        try { return createRequire(path.join(b, 'package.json'))(name); } catch (_) { /* siguiente */ }
    }
    throw new Error(`No encuentro ${name}; instálalo o define SIM_DEPS`);
}
const pw = load('playwright');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

// Se inyecta antes de cargar la página: cronometra los callbacks de requestAnimationFrame y cuenta draw calls
const PROBE = `(() => {
  const P = window.__perf = { frames: [], cur: null, on: false };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (!P.on) return cb(t);
    const a = performance.now();
    if (!P.cur || P.cur.t !== t) { if (P.cur) P.frames.push(P.cur); P.cur = { t, js: 0, main: 0, aux: 0 }; }
    try { cb(t); } finally { P.cur.js += performance.now() - a; }
  });
  const C = CanvasRenderingContext2D.prototype;
  for (const m of ['drawImage', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'fill', 'stroke', 'putImageData', 'clearRect']) {
    const o = C[m]; C[m] = function (...a) { if (P.on && P.cur) { if (this.canvas && this.canvas.id === 'gameCanvas') P.cur.main++; else P.cur.aux++; } return o.apply(this, a); };
  }
  P.lt = 0; try { new PerformanceObserver(l => { if (P.on) P.lt += l.getEntries().length; }).observe({ entryTypes: ['longtask'] }); } catch (_) {}
})();`;

const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const r1 = (x) => Math.round(x * 10) / 10;

const GO_EDGE = `async (dir) => { const { gameState: s } = await import('/js/state.js'); const { CONFIG } = await import('/js/config.js');
  const { isWalkable } = await import('/js/world/generators/BaseGenerator.js'); const { findPath } = await import('/js/core/Pathfinding.js');
  const { setAutoMoveTarget } = await import('/js/core/AutoMovement.js'); const W = CONFIG.MAP_WIDTH, H = CONFIG.MAP_HEIGHT;
  const edge = { north: (x, y) => y === 0, south: (x, y) => y === H - 1, east: (x, y) => x === W - 1, west: (x, y) => x === 0 }[dir];
  const off = window.__stopShort || 0; const border = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  const corner = (x, y) => (x === 0 || x === W - 1) && (y === 0 || y === H - 1);
  const ok = (x, y) => isWalkable(s.map, x, y) && (!border(x, y) || (edge(x, y) && !corner(x, y)));
  const path = findPath({ x: s.player.x, y: s.player.y }, (x, y) => edge(x, y) && !corner(x, y), ok, { width: W, height: H });
  if (!path || !path.length) return null; const g = path[Math.max(0, path.length - 1 - off)]; setAutoMoveTarget(g.x, g.y, 'position'); return { goal: g, len: path.length }; }`;
const STATE = `async () => { const { gameState: s } = await import('/js/state.js'); const { isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const nb = await import('/js/world/NeighborMaps.js'); const v = nb.currentNeighborView(s.currentMap);
  return { map: s.currentMap, x: s.player.x, y: s.player.y, moving: isPlayerAutoMoving(), adj: (window.__PRELOADED_MAPS__?.[s.currentMap]?.adjacentMaps) || {},
    others: s.onlinePlayers?.size || 0, npcs: s.syncedNPCs?.size || 0, objects: s.objects?.length || 0,
    nb: v ? { players: v.players.length, npcs: v.npcs.length, items: v.items.length } : null,
    monsters: [...(s.syncedNPCs || new Map()).values()].filter(n => n.map === s.currentMap && n.isAlive && n.behavior?.hostile !== false && n.type !== 'friendly' && n.type !== 'merchant' && n.type !== 'priest')
      .map(n => ({ id: n.instanceId, x: n.x, y: n.y })) }; }`;
const TAP_NPC = `async (id) => { const { gameState: s } = await import('/js/state.js'); const { setAutoMoveTarget, isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const npc = s.syncedNPCs?.get(id); if (!npc || !npc.isAlive) return false; if (!isPlayerAutoMoving()) setAutoMoveTarget(npc.x, npc.y, 'syncedNPC', { npc, instanceId: id }); return true; }`;
// Banco de render: mismo sitio y misma sesión, solo cambia la temporada y la hora (sin ruido del juego en red)
const BENCH = async ({ season, time, n, ab }) => {
    window.__nlLegacy = ab === 'legacy'; // legacy: capa de luz estirada entera (como antes)
    localStorage.setItem('calima_season', season); localStorage.setItem('calima_time', time);
    (await import('/js/systems/Seasons.js')).resetSeasonCache();
    await new Promise(r => setTimeout(r, 700)); // caché de ?time (500 ms)
    const { render } = await import('/js/graphics/renderers/RendererCore.js');
    const P = window.__perf; const ts = []; let draws = 0;
    for (let i = 0; i < 20; i++) render();
    P.layers = {}; P.on = true; P.flush = true; P.cur = { t: -1, js: 0, main: 0, aux: 0 };
    for (let i = 0; i < n; i++) { const a = performance.now(); render(); ts.push(performance.now() - a); }
    draws = P.cur.main; P.on = false; P.flush = false; P.cur = null;
    // Luz de noche: mismo fotograma y mismas luces, como antes (__nlLegacy) y ahora; píxeles distintos y capturas
    const night = await (async () => {
        window.__nlLegacy = false; render();
        const NL = await import('/js/graphics/renderers/NightLight.js');
        const cv = document.getElementById('gameCanvas'); const w = cv.width, h = cv.height; const now = 1e6;
        const scene = document.createElement('canvas'); scene.width = w; scene.height = h; scene.getContext('2d').drawImage(cv, 0, 0);
        const run = (legacy) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(scene, 0, 0);
            window.__nlLegacy = legacy; const on = NL.renderNightLight(x, w, h, { now }); window.__nlLegacy = false; return { c, on, d: x.getImageData(0, 0, w, h).data }; };
        const A = run(true), B = run(false); if (!A.on) return null;
        let px = 0, max = 0, sum = 0; for (let i = 0; i < A.d.length; i += 4) { const d = Math.max(Math.abs(A.d[i] - B.d[i]), Math.abs(A.d[i + 1] - B.d[i + 1]), Math.abs(A.d[i + 2] - B.d[i + 2])); if (d) { px++; sum += d; if (d > max) max = d; } }
        return { diff: { pixels: px, pct: Math.round(px / (w * h) * 1000) / 10, maxDelta: max, avgDelta: px ? Math.round(sum / px * 100) / 100 : 0 }, before: A.c.toDataURL('image/png'), after: B.c.toDataURL('image/png') };
    })().catch(e => ({ diff: { error: String(e) } }));
    const nightDiff = night?.diff || null;
    render(); const shot = document.getElementById('gameCanvas')?.toDataURL('image/png');
    const lights = (await import('/js/graphics/renderers/NightLight.js')).getLights().length;
    // Mismo suelo con y sin caché (window.__noGroundCache): píxeles distintos de renderMap
    const mapDiff = await (async () => {
        const { renderMap } = await import('/js/graphics/renderers/LayerRenderers.js');
        const { getCameraPosition } = await import('/js/graphics/renderers/RendererCore.js');
        const { gameState: gs } = await import('/js/state.js');
        const cv = document.getElementById('gameCanvas'); const c = cv.getContext('2d');
        const grab = (off) => { window.__noGroundCache = off; c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); renderMap(getCameraPosition(), c); window.__noGroundCache = false; return c.getImageData(0, 0, cv.width, cv.height).data; };
        const p0 = { x: gs.player.x, y: gs.player.y }; const out = {};
        // En el sitio y en los cuatro bordes (se ve el suelo del mapa contiguo)
        for (const [k, x, y] of [['aqui', p0.x, p0.y], ['oeste', 0, 20], ['este', 59, 20], ['norte', 30, 0], ['sur', 30, 39]]) {
            gs.player.x = x; gs.player.y = y;
            const a = grab(false), b = grab(true); let d = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) d++;
            out[k] = d;
        }
        gs.player.x = p0.x; gs.player.y = p0.y;
        return out;
    })().catch(e => ({ error: String(e) }));
    ts.sort((a, b) => a - b); const r1 = (x) => Math.round(x * 100) / 100;
    localStorage.removeItem('calima_season'); localStorage.removeItem('calima_time');
    return { shot, nightShots: night && night.before ? [night.before, night.after] : null, lights, mapDiff, nightDiff, avg: r1(ts.reduce((a, b) => a + b, 0) / n), p95: r1(ts[Math.floor(n * 0.95)]), draws: Math.round(draws / n),
        layers: Object.fromEntries(Object.entries(P.layers).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => [k.replace(/^render/, ''), r1(v / n)])) };
};
const WANDER = `async () => { const { gameState: s } = await import('/js/state.js'); const { setAutoMoveTarget, isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const { isWalkable } = await import('/js/world/generators/BaseGenerator.js'); if (isPlayerAutoMoving()) return;
  for (let i = 0; i < 40; i++) { const x = s.player.x + Math.round(Math.random() * 12 - 6), y = s.player.y + Math.round(Math.random() * 10 - 5);
    if (x > 2 && y > 2 && x < s.map[0].length - 3 && y < s.map.length - 3 && isWalkable(s.map, x, y)) { setAutoMoveTarget(x, y, 'position'); return; } } }`;

async function main() {
    fs.mkdirSync(args.out, { recursive: true });
    const envJs = await fetch(`${args.front}/env.js`).then(r => r.text());
    const env = JSON.parse(envJs.slice(envJs.indexOf('{'), envJs.lastIndexOf('}') + 1));
    const API = env.API_URL, SERVER = env.WS_URL || API.replace(/\/api$/, '');
    const rest = async (method, p, body, token) => {
        const res = await fetch(`${API}${p}`, { method, headers: { 'Content-Type': 'application/json', Origin: args.front, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(`${method} ${p}: ${res.status} ${data.message || ''}`);
        return data;
    };
    const tag = Date.now().toString(36).slice(-5);
    const players = [];
    for (let i = 0; i <= args.companions; i++) {
        const username = `pf${tag}${i}`, password = 'Pf-' + Math.random().toString(36).slice(2, 10) + '9a';
        const reg = await rest('POST', '/auth/register', { username, email: `${username}@example.com`, password });
        const token = reg.data?.token || reg.token;
        const ch = await rest('POST', '/characters', { name: `Pf${tag.slice(0, 3)}${'ABCDEFGHIJ'[i]}`, class: ['guerrero', 'mago', 'cazador'][i % 3] }, token);
        players.push({ i, username, password, name: (ch.data || ch.character).name });
    }
    log(`Cuentas: ${players.map(p => p.name).join(', ')}`);

    const browser = await pw.chromium.launch({ headless: true });
    async function open(p, measure) {
        p.ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
        if (args.localJs) await p.ctx.route(`${args.front}/js/**`, (route) => {
            const file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
            if (!file.startsWith(path.join(ROOT, 'js')) || !fs.existsSync(file)) return route.continue();
            return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
        });
        if (measure) await p.ctx.addInitScript(PROBE);
        p.page = await p.ctx.newPage();
        p.errors = [];
        p.page.on('pageerror', e => p.errors.push(e.message));
        const q = new URLSearchParams(Object.entries({ season: args.season, time: args.time }).filter(([, v]) => v)).toString();
        await p.page.goto(`${args.front}/${q ? `?${q}` : ''}`, { waitUntil: 'load' });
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
        if (await p.page.locator('.dialogue-close').first().isVisible().catch(() => false)) await p.page.keyboard.press('Escape');
        p.state = () => p.page.evaluate(`(${STATE})()`);
    }
    const [me, ...comp] = players;
    await open(me, true);
    for (const c of comp) await open(c, false).catch(e => log(`${c.name} no entra: ${e.message}`));
    const cdp = await me.ctx.newCDPSession(me.page);
    await cdp.send('Performance.enable');
    if (args.throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: args.throttle });
    if (args.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
    // Mensajes del socket
    await me.page.evaluate(async () => {
        const { default: sc } = await import('/js/api/SocketClient.js');
        window.__net = { msgs: 0, bytes: 0, byEv: {} };
        const eng = sc.socket?.io?.engine;
        eng?.on('packet', (pk) => { if (pk.type !== 'message') return; window.__net.msgs++; const d = typeof pk.data === 'string' ? pk.data : ''; window.__net.bytes += d.length;
            const m = /^\d*\["([^"]+)"/.exec(d); if (m) window.__net.byEv[m[1]] = (window.__net.byEv[m[1]] || 0) + 1; });
    });
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));

    async function measure(name, driver) {
        const st0 = await me.state();
        const m0 = await metrics();
        await me.page.evaluate(() => { const P = window.__perf; P.frames = []; P.cur = null; P.lt = 0; P.layers = {}; P.on = true; Object.assign(window.__net, { msgs: 0, bytes: 0, byEv: {} }); });
        if (args.profile) await cdp.send('Profiler.start');
        const w0 = Date.now(); const pings = [];
        while (Date.now() - w0 < args.secs * 1000) {
            if (driver) await driver().catch(() => {});
            const a = Date.now(); await fetch(`${SERVER}/health`).then(r => r.text()).catch(() => {}); pings.push(Date.now() - a);
            await sleep(700);
        }
        const wall = (Date.now() - w0) / 1000;
        const data = await me.page.evaluate(() => { const P = window.__perf; P.on = false; return { frames: P.frames, lt: P.lt, layers: P.layers || {}, net: window.__net, heap: performance.memory?.usedJSHeapSize || 0 }; });
        const m1 = await metrics();
        let hot = null;
        if (args.profile) {
            const { profile } = await cdp.send('Profiler.stop');
            const self = {}; const dt = {};
            profile.timeDeltas.forEach((d, i) => { const id = profile.samples[i]; dt[id] = (dt[id] || 0) + d; });
            for (const n of profile.nodes) { const f = n.callFrame; const k = `${f.functionName || '(anon)'} ${(f.url || '').split('/').slice(-1)[0]}:${f.lineNumber + 1}`; self[k] = (self[k] || 0) + (dt[n.id] || 0) / 1000; }
            hot = Object.entries(self).filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${r1(v)} ms ${k}`);
        }
        const fr = data.frames;
        const dts = fr.slice(1).map((f, i) => f.t - fr[i].t);
        const js = fr.map(f => f.js);
        // FPS por ventanas de 1 s
        const perSec = []; if (fr.length) { let s = fr[0].t, n = 0; for (const f of fr) { if (f.t - s >= 1000) { perSec.push(n); s = f.t; n = 0; } n++; } }
        const st1 = await me.state();
        const res = {
            scenario: name, map: `${st0.map}→${st1.map}`, pos: `(${st0.x},${st0.y})→(${st1.x},${st1.y})`,
            others: st1.others, npcs: st1.npcs, objects: st1.objects, neighborView: st1.nb,
            fpsAvg: r1(fr.length / wall), fpsMin: perSec.length ? Math.min(...perSec) : 0,
            frameMs: { p50: r1(pct(dts, 50)), p95: r1(pct(dts, 95)), p99: r1(pct(dts, 99)), max: r1(Math.max(0, ...dts)) },
            stutters: { over33: dts.filter(d => d > 33.4).length, over50: dts.filter(d => d > 50).length, longTasks: data.lt },
            jsMsPerFrame: { avg: r1(js.reduce((a, b) => a + b, 0) / (js.length || 1)), p95: r1(pct(js, 95)), max: r1(Math.max(0, ...js)) },
            drawCalls: { mainAvg: Math.round(fr.reduce((a, f) => a + f.main, 0) / (fr.length || 1)), mainMax: Math.max(0, ...fr.map(f => f.main)), auxAvg: r1(fr.reduce((a, f) => a + f.aux, 0) / (fr.length || 1)), auxMax: Math.max(0, ...fr.map(f => f.aux)) },
            cpuPct: Math.round((m1.TaskDuration - m0.TaskDuration) / wall * 100), scriptPct: Math.round((m1.ScriptDuration - m0.ScriptDuration) / wall * 100),
            heapMB: r1(data.heap / 1048576), nodes: m1.Nodes,
            net: { msgsPerSec: r1(data.net.msgs / wall), kbPerSec: r1(data.net.bytes / 1024 / wall), top: Object.entries(data.net.byEv).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([e, n]) => `${e}:${n}`) },
            healthRttMs: { p50: pct(pings, 50), p95: pct(pings, 95) },
            // ms por fotograma de cada capa de render (las 8 más caras)
            layersMsPerFrame: Object.fromEntries(Object.entries(data.layers).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, r1(v / (fr.length || 1))])),
            hot,
            groundCache: Object.fromEntries(Object.entries(data.layers).filter(([k]) => /^ground/.test(k)))
        };
        log(`${name}: ${res.fpsAvg} FPS (mín ${res.fpsMin}), frame p95 ${res.frameMs.p95} ms máx ${res.frameMs.max}, JS/frame ${res.jsMsPerFrame.avg} ms (p95 ${res.jsMsPerFrame.p95}), draw calls ${res.drawCalls.mainAvg} (+${res.drawCalls.auxAvg} aux), CPU ${res.cpuPct}%, heap ${res.heapMB} MB, red ${res.net.msgsPerSec} msg/s, RTT ${res.healthRttMs.p50} ms, vecino ${JSON.stringify(res.neighborView)}, capas ${JSON.stringify(res.layersMsPerFrame)}`);
        await me.page.screenshot({ path: path.join(args.out, `${name}.png`) }).catch(() => {});
        return res;
    }
    const waitStop = async (p, ms = 60000) => { const a = Date.now(); while (Date.now() - a < ms) { const s = await p.state(); if (!s.moving) return s; await sleep(400); } return p.state(); };
    const report = { front: args.front, localJs: !!args.localJs, throttle: args.throttle, secs: args.secs, at: new Date().toISOString(), scenarios: [] };

    if (args.bench) {
        report.bench = [];
        for (const [time, season, ab] of (process.env.BENCH_AB ? JSON.parse(process.env.BENCH_AB) : [['day','christmas'],['day','off'],['night','christmas'],['night','off']])) {
            const r = await me.page.evaluate(BENCH, { season, time, n: args.bench, ab });
            const { shot, nightShots, ...rest } = r;
            if (nightShots) nightShots.forEach((d, j) => fs.writeFileSync(path.join(args.out, `night-${season}-${['antes', 'despues'][j]}.png`), Buffer.from(d.split(',')[1], 'base64')));
            if (shot) fs.writeFileSync(path.join(args.out, `bench-${season}-${time}${ab ? '-' + ab : ''}.png`), Buffer.from(shot.split(',')[1], 'base64'));
            report.bench.push({ season, time, ...rest });
            log(`bench ${season}/${time}${ab ? '/' + ab : ''}: suelo con/sin caché ${JSON.stringify(r.mapDiff)}, luz noche antes/después ${JSON.stringify(r.nightDiff)}, render ${r.avg} ms (p95 ${r.p95}), draw calls ${r.draws}, luces ${r.lights}, capas ${JSON.stringify(r.layers)}`);
        }
        return finish();
    }
    if (args.smoothCheck) {
        await sleep(5000); // que cargue el mapa
        // SMOOTH_OFF=1: cámara por casillas como antes (para comparar)
        await me.page.evaluate(off => { window.__camTrace = []; window.__noSmoothCamera = off; }, !!process.env.SMOOTH_OFF);
        for (let i = 0; i < 6; i++) { await me.page.evaluate(`(${WANDER})()`); await sleep(700); await me.page.screenshot({ path: path.join(args.out, `smooth-${i}.png`) }).catch(() => {}); }
        const tr = await me.page.evaluate(() => { const t = window.__camTrace; window.__camTrace = null; return t; });
        const d = [];
        for (let i = 1; i < tr.length; i++) if (tr[i].map === tr[i - 1].map) d.push(Math.max(Math.abs(tr[i].x - tr[i - 1].x), Math.abs(tr[i].y - tr[i - 1].y)));
        const moving = d.filter(v => v > 0);
        const hist = {}; for (const v of moving) hist[v] = (hist[v] || 0) + 1;
        report.smooth = { frames: d.length, movingFrames: moving.length, maxPx: Math.max(0, ...d), p95Px: pct(moving, 95), jumpsOverHalfTile: d.filter(v => v >= 16).length, hist };
        log(`smooth-check: ${JSON.stringify(report.smooth)}`);
        return finish();
    }
    report.scenarios.push(await measure('ciudad-parado'));
    report.scenarios.push(await measure('ciudad-caminando', () => me.page.evaluate(`(${WANDER})()`)));
    if (args.walkOnly) return finish();
    // Borde: el que mide se para a 2 casillas del borde; los acompañantes cruzan y esperan al otro lado
    const s0 = await me.state();
    const dir = ['north', 'east', 'south', 'west'].find(d => s0.adj[d]) || 'north';
    for (const c of comp.filter(c => c.state)) { await c.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`); }
    await me.page.evaluate(() => { window.__stopShort = 2; });
    await me.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`);
    await waitStop(me);
    for (const c of comp.filter(c => c.state)) await waitStop(c, 30000);
    await sleep(2500);
    report.edgeDir = dir;
    report.scenarios.push(await measure('junto-al-borde'));
    await me.page.evaluate(() => { window.__stopShort = 0; });
    report.scenarios.push(await measure('cruzando-borde', async () => { const s = await me.state(); if (!s.moving && s.map === s0.map) await me.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`); }));
    report.scenarios.push(await measure('combate', async () => {
        const s = await me.state(); if (s.moving || !s.monsters.length) return;
        const t = s.monsters.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
        await me.page.evaluate(`(${TAP_NPC})(${JSON.stringify(t.id)})`);
    }));
    return finish();
    async function finish() {
        report.errors = me.errors.slice(0, 20);
        const file = path.join(args.out, `report${args.localJs ? '-local' : ''}${args.season ? `-${args.season}` : ''}${args.time ? `-${args.time}` : ''}.json`);
        fs.writeFileSync(file, JSON.stringify(report, null, 2));
        log(`Informe: ${file}`);
        await browser.close();
    }
}
main().catch(e => { console.error(e); process.exit(1); });
