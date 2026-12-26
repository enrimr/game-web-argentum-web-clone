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
 *        [--out /tmp/prod-perf] [--local-js] [--profile] [--cpu-throttle 4]
 *   --local-js: sirve /js/** desde este repo (mide los cambios del cliente contra el servidor real).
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
        await me.page.evaluate(() => { const P = window.__perf; P.frames = []; P.cur = null; P.lt = 0; P.on = true; Object.assign(window.__net, { msgs: 0, bytes: 0, byEv: {} }); });
        if (args.profile) await cdp.send('Profiler.start');
        const w0 = Date.now(); const pings = [];
        while (Date.now() - w0 < args.secs * 1000) {
            if (driver) await driver().catch(() => {});
            const a = Date.now(); await fetch(`${SERVER}/health`).then(r => r.text()).catch(() => {}); pings.push(Date.now() - a);
            await sleep(700);
        }
        const wall = (Date.now() - w0) / 1000;
        const data = await me.page.evaluate(() => { const P = window.__perf; P.on = false; return { frames: P.frames, lt: P.lt, net: window.__net, heap: performance.memory?.usedJSHeapSize || 0 }; });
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
            hot
        };
        log(`${name}: ${res.fpsAvg} FPS (mín ${res.fpsMin}), frame p95 ${res.frameMs.p95} ms máx ${res.frameMs.max}, JS/frame ${res.jsMsPerFrame.avg} ms (p95 ${res.jsMsPerFrame.p95}), draw calls ${res.drawCalls.mainAvg} (+${res.drawCalls.auxAvg} aux), CPU ${res.cpuPct}%, heap ${res.heapMB} MB, red ${res.net.msgsPerSec} msg/s, RTT ${res.healthRttMs.p50} ms, vecino ${JSON.stringify(res.neighborView)}`);
        await me.page.screenshot({ path: path.join(args.out, `${name}.png`) }).catch(() => {});
        return res;
    }
    const waitStop = async (p, ms = 60000) => { const a = Date.now(); while (Date.now() - a < ms) { const s = await p.state(); if (!s.moving) return s; await sleep(400); } return p.state(); };
    const report = { front: args.front, localJs: !!args.localJs, throttle: args.throttle, secs: args.secs, at: new Date().toISOString(), scenarios: [] };

    report.scenarios.push(await measure('ciudad-parado'));
    report.scenarios.push(await measure('ciudad-caminando', () => me.page.evaluate(`(${WANDER})()`)));
    // Borde: el que mide se para a 2 casillas del borde; los acompañantes cruzan y esperan al otro lado
    const s0 = await me.state();
    const dir = ['north', 'east', 'south', 'west'].find(d => s0.adj[d]) || 'north';
    for (const c of comp.filter(c => c.page)) { await c.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`); }
    await me.page.evaluate(() => { window.__stopShort = 2; });
    await me.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`);
    await waitStop(me);
    for (const c of comp.filter(c => c.page)) await waitStop(c, 30000);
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
    report.errors = me.errors.slice(0, 20);
    const file = path.join(args.out, `report${args.localJs ? '-local' : ''}.json`);
    fs.writeFileSync(file, JSON.stringify(report, null, 2));
    log(`Informe: ${file}`);
    await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
