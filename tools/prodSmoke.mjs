#!/usr/bin/env node
/**
 * Prueba rápida (smoke test) contra PRODUCCIÓN, grabada en vídeo para el panel de admin.
 *
 * - Comprueba /health del servidor, crea una cuenta de prueba y un personaje por la API REST.
 * - Abre el juego publicado en un Chromium headless, inicia sesión desde la pantalla de login,
 *   entra con el personaje, camina por la ciudad y escribe en el chat, GRABANDO la pantalla.
 * - Guarda el vídeo y un informe en admin/recordings/ y añade la entrada a manifest.json
 *   (sección «Grabaciones» del admin). No usa funciones de admin ni toca a otros jugadores.
 *
 * Uso: node tools/prodSmoke.mjs [--front https://calimaonline.enri.me] [--seconds 45] [--out admin/recordings]
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { front: 'https://calimaonline.enri.me', seconds: 45, out: path.join(ROOT, 'admin/recordings') };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--front') { args.front = v.replace(/\/$/, ''); i++; } else if (k === '--seconds') { args.seconds = +v; i++; }
    else if (k === '--out') { args.out = path.resolve(v); i++; }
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

async function main() {
    // Descubre el servidor a partir del env.js publicado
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
    const tag = Date.now().toString(36).slice(-6);
    const username = `smoke${tag}`, password = 'Smk-' + Math.random().toString(36).slice(2, 10) + '9a';
    const reg = await rest('POST', '/auth/register', { username, email: `${username}@example.com`, password });
    const token = reg.data?.token || reg.token;
    check('Registro de cuenta', token, username);
    const ch = await rest('POST', '/characters', { name: `Prueba${tag.slice(0, 4)}`, class: 'guerrero' }, token);
    const character = ch.data || ch.character;
    check('Creación de personaje', character?.name, character?.name);

    const browser = await pw.chromium.launch({ headless: true });
    const vdir = fs.mkdtempSync('/tmp/prod-smoke-video-');
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES', recordVideo: { dir: vdir, size: { width: 1280, height: 720 } } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const shotDir = process.env.SMOKE_SHOTS; let shotN = 0;
    const shot = async (n) => { if (shotDir) await page.screenshot({ path: path.join(shotDir, `${++shotN}-${n}.png`) }).catch(() => {}); };
    page.on('response', r => { if (/\/select$/.test(r.url())) log('red', `${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`); });
    page.on('console', m => { if (m.type() === 'error' && !/\.ogg|\.mp3|\.wav|play\(\)|favicon/.test(m.text())) errors.push(m.text()); });

    await page.goto(`${args.front}/`, { waitUntil: 'load' });
    log('navegador', `abre ${args.front}`);
    await page.waitForTimeout(1500);
    await page.locator('#playOnlineButton').click({ timeout: 20000 });
    await page.locator('#loginUsername').pressSequentially(username, { delay: 40 });
    await page.locator('#loginPassword').pressSequentially(password, { delay: 30 });
    await page.waitForTimeout(400);
    await shot('login');
    await page.locator('#loginSubmit').click();
    const listed = await page.locator('.play-button').first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
    check('Login y lista de personajes', listed, listed ? '' : await page.locator('#loginError').innerText().catch(() => ''));
    if (listed) {
        await page.waitForTimeout(1200);
        await shot('personajes');
        await page.locator('.play-button').first().click();
    }
    const st = (src) => page.evaluate(async (s) => { const { gameState } = await import('/js/state.js'); return eval(s)(gameState); }, src);
    const joined = listed && await page.waitForFunction(async () => { const { gameState } = await import('/js/state.js'); return gameState.isOnline && gameState.map?.length > 0; }, null, { timeout: 30000 }).then(() => true).catch(() => false);
    check('Entrada al mundo online', joined);

    if (joined) {
        const start = await st('s => ({ x: s.player.x, y: s.player.y, map: s.currentMap || s.mapName || s.player.map })');
        log('jugador', `aparece en ${JSON.stringify(start)}`);
        const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(60); };
        const until = Date.now() + args.seconds * 1000;
        const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
        let i = 0, chatted = false, moved = false;
        while (Date.now() < until) {
            if (!chatted && Date.now() - t0 > 8000) {
                const input = page.locator('#chatInput');
                if (!(await input.isVisible().catch(() => false))) { await page.keyboard.press('Enter'); await page.waitForTimeout(200); }
                if (await input.isVisible().catch(() => false)) {
                    await input.pressSequentially('¡Hola! Prueba automática de producción', { delay: 35 });
                    await input.press('Enter');
                    chatted = true; log('jugador', 'escribe en el chat'); await shot('chat');
                }
                await page.locator('#gameCanvas').click({ position: { x: 5, y: 5 } }).catch(() => {});
            }
            if (await page.locator('.dialogue-close').first().isVisible().catch(() => false)) await page.keyboard.press('Escape');
            const before = await st('s => `${s.player.x},${s.player.y}`');
            await hold(keys[Math.floor(i / 3) % 4], 450);
            const after = await st('s => `${s.player.x},${s.player.y}`');
            if (after !== before) moved = true; else i += 3 - (i % 3); // bloqueado: cambia de dirección
            i++;
        }
        await shot('final');
        check('Movimiento por el mapa', moved);
        check('Chat', chatted);
        const end = await st('s => ({ x: s.player.x, y: s.player.y, hp: `${s.player.hp}/${s.player.maxHp}`, others: Object.keys(s.otherPlayers || {}).length, npcs: s.syncedNPCs?.size ?? null })');
        log('jugador', `final ${JSON.stringify(end)}`);
    }
    await page.waitForTimeout(1000);
    const uniqErrors = [...new Set(errors)].slice(0, 10);
    check('Sin errores JS en consola', uniqErrors.length === 0, uniqErrors.length ? `${uniqErrors.length} distintos` : '');

    const video = page.video();
    await context.close();
    await browser.close();
    const runId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    fs.mkdirSync(args.out, { recursive: true });
    const file = `${runId}-produccion.webm`;
    fs.copyFileSync(await video.path(), path.join(args.out, file));
    fs.rmSync(vdir, { recursive: true, force: true });

    const passed = checks.filter(c => c.ok).length;
    const host = new URL(args.front).host;
    const report = {
        id: runId, date: new Date().toISOString(), seconds: args.seconds, players: 1,
        title: `Prueba en producción (${host}): ${passed}/${checks.length} OK`,
        description: `Un jugador real en navegador contra ${host}: registro, login, entrada al mundo, paseo y chat. ` +
            checks.map(c => `${c.ok ? '✔' : '✘'} ${c.name}${c.detail ? ` (${c.detail})` : ''}`).join(' · '),
        roster: [{ name: character?.name, class: 'guerrero', kind: 'navegador (grabado)' }],
        videos: [{ file, player: character?.name, consoleErrors: uniqErrors, bytes: fs.statSync(path.join(args.out, file)).size }],
        checks, stats: { joined: checks.find(c => c.name === 'Entrada al mundo online')?.ok ? 1 : 0 },
        health: [{ t: 0, onlinePlayers: health.onlinePlayers }], timeline,
    };
    fs.writeFileSync(path.join(args.out, `${runId}.json`), JSON.stringify(report, null, 2));
    const manifestPath = path.join(args.out, 'manifest.json');
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { recordings: [] };
    manifest.recordings = [{ id: runId, date: report.date, title: report.title, description: report.description, players: 1, seconds: args.seconds,
        report: `${runId}.json`, videos: [{ file, player: character?.name }] }, ...manifest.recordings.filter(r => r.id !== runId)];
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(JSON.stringify({ file, bytes: report.videos[0].bytes, checks, errors: uniqErrors }, null, 1));
    if (passed !== checks.length) process.exitCode = 2;
}
main().catch(e => { console.error(e); process.exit(1); });
