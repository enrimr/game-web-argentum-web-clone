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
 *     · al cerrar uno, los demás lo quitan; al recargar otro, reaparece sin duplicarse.
 * - Guarda capturas de cada vista e informe JSON en --out. No usa funciones de admin.
 *
 * Uso: node tools/prodMultiplayer.mjs [--front https://calimaonline.enri.me] [--players 3] [--out /tmp/prod-mp] [--local-js]
 *   --local-js: sirve /js/** desde este repo en vez del publicado (prueba cambios del cliente contra el servidor real).
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { front: 'https://calimaonline.enri.me', players: 3, out: '/tmp/prod-mp' };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--front') { args.front = v.replace(/\/$/, ''); i++; } else if (k === '--players') { args.players = Math.max(2, +v); i++; }
    else if (k === '--out') { args.out = path.resolve(v); i++; } else if (k === '--local-js') args.localJs = true;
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
                if (qv.me.map !== v.me.map) continue; // en otro mapa no tiene por qué verlo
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
        await re.page.reload({ waitUntil: 'load' });
        await re.page.waitForTimeout(1000);
        try {
            if (await re.page.locator('.play-button').first().isVisible().catch(() => false)) await re.page.locator('.play-button').first().click();
            else { await re.context.close(); await openPlayer(re); }
            await re.page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 });
            log(re.name, 'recarga y vuelve a entrar');
        } catch (e) { log(re.name, `no vuelve a entrar: ${e.message}`); }
        await sleep(3000);
        await visibility(`tras recargar ${re.name}`);
        for (const p of live()) await shot(p, 'reconexion');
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
        convergenceMs: { n: latencies.length, p50: pct(0.5), p95: pct(0.95), max: latencies.at(-1) ?? null }, checks, timeline };
    fs.writeFileSync(path.join(args.out, 'report.json'), JSON.stringify(report, null, 2));
    const passed = checks.filter(c => c.ok).length;
    console.log(`\n${passed}/${checks.length} OK · convergencia tras parar: ${JSON.stringify(report.convergenceMs)} · informe en ${args.out}/report.json`);
    if (passed !== checks.length) process.exitCode = 2;
}
main().catch(e => { console.error(e); process.exit(1); });
