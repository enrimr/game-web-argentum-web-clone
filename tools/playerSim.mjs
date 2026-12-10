#!/usr/bin/env node
/**
 * Simulador de jugador (front): juega a Calima Online en un navegador headless
 * como lo haría una persona, usando SOLO los controles que ve el jugador
 * (joystick táctil / teclado, botones ATACAR, ACCIÓN, chat, menú, barras rápidas)
 * y comprobando el resultado en la pantalla y en el estado del juego.
 *
 * Uso:
 *   node tools/playerSim.mjs [--desktop] [--out DIR] [--url URL] [--only a,b] [--headed]
 *
 *   --desktop   emula un escritorio (teclado) en vez de un iPhone (táctil)
 *   --both      ejecuta móvil y escritorio
 *   --url       usa un front ya servido (por defecto sirve este repo en un puerto libre)
 *   --out       carpeta de capturas e informe (por defecto /tmp/player-sim)
 *   --only      ejecuta solo esos escenarios (ids separados por comas)
 *
 * Requiere Playwright (`npm i playwright` o PLAYWRIGHT_PATH=/ruta/node_modules/playwright).
 * Sale con código 1 si algún escenario falla.
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import { SCENARIOS } from './playerSim/scenarios.mjs';
import { auditLayout, auditNpcLabels } from './playerSim/audits.mjs';
import { installFakeServer } from './playerSim/fakeServer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
    const a = { desktop: false, both: false, out: '/tmp/player-sim', url: null, only: null, headed: false };
    for (let i = 0; i < argv.length; i++) {
        const k = argv[i];
        if (k === '--desktop') a.desktop = true;
        else if (k === '--both') a.both = true;
        else if (k === '--headed') a.headed = true;
        else if (k === '--out') a.out = argv[++i];
        else if (k === '--url') a.url = argv[++i];
        else if (k === '--only') a.only = argv[++i].split(',');
    }
    return a;
}

async function loadPlaywright() {
    const candidates = [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/runner/node_modules/playwright'].filter(Boolean);
    const req = createRequire(import.meta.url);
    for (const c of candidates) {
        try { return req(c); } catch (_) { /* siguiente */ }
        try { return await import(pathToFileURL(path.join(c, 'index.js')).href); } catch (_) { /* siguiente */ }
    }
    throw new Error('Playwright no encontrado. Instala con `npm i playwright && npx playwright install chromium` o define PLAYWRIGHT_PATH.');
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
    '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

/** Servidor estático mínimo del repo (como nginx: /manual -> manual/index.html, env.js vacío). */
export function startStaticServer(root = ROOT) {
    const server = http.createServer((req, res) => {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p === '/env.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end('// player-sim\n'); }
        let file = path.join(root, p);
        if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

/** Ruido conocido que no es un fallo del juego (servidor online apagado, audio en headless...). */
const IGNORED = [/localhost:3000/, /ERR_CONNECTION_REFUSED/, /Failed to fetch/, /estado del servidor/, /\.ogg|\.mp3|\.wav/,
    /socket\.io/, /cdn\./, /play\(\) failed|NotAllowedError|NotSupportedError/, /ERR_ABORTED/];
const isIgnored = (t) => IGNORED.some(r => r.test(t));

async function runDevice(pw, args, baseUrl, device) {
    const outDir = path.join(args.out, device);
    fs.mkdirSync(outDir, { recursive: true });
    const browser = await pw.chromium.launch({ headless: !args.headed });
    const ctxOpts = device === 'mobile'
        ? { ...pw.devices['iPhone 13'], locale: 'es-ES' }
        : { viewport: { width: 1366, height: 820 }, locale: 'es-ES' };
    const results = [];

    for (const sc of SCENARIOS) {
        if (args.only && !args.only.includes(sc.id)) continue;
        const context = await browser.newContext(ctxOpts);
        // Escenarios online: servidor simulado (API REST + Socket.IO) para no depender del real
        const fake = sc.fakeServer ? await installFakeServer(context, sc.fakeServer) : null;
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !isIgnored(m.text())) errors.push(`console: ${m.text()}`); });
        page.on('requestfailed', r => { if (!isIgnored(r.url() + ' ' + (r.failure()?.errorText || ''))) errors.push(`request: ${r.url()}`); });
        page.on('response', r => { if (r.status() >= 400 && !isIgnored(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });

        const shots = [], warnings = [], log = [];
        let n = 0;
        const sim = makeSim(page, { device, baseUrl, log });
        sim.warn = (m) => warnings.push(m);
        sim.server = fake && {
            http: fake.http,
            received: (ev) => page.evaluate(ev => (window.__FAKE_SERVER__?.received || []).filter(m => !ev || m.ev === ev), ev),
            sent: (ev) => page.evaluate(ev => (window.__FAKE_SERVER__?.sent || []).filter(m => !ev || m.ev === ev), ev),
            spawnNpc: (npc) => page.evaluate(n => window.__FAKE_SERVER__.spawnNpc(n), npc),
        };
        sim.shot = async (name) => {
            const file = path.join(outDir, `${sc.id}-${String(++n).padStart(2, '0')}-${name}.png`);
            await page.screenshot({ path: file });
            shots.push(file);
            for (const w of await auditLayout(page)) warnings.push(`[${name}] ${w}`);
            for (const w of await auditNpcLabels(page)) warnings.push(w); // del mapa: una vez por escenario
        };

        const t0 = Date.now();
        let ok = true, error = null;
        try {
            await sc.run(sim);
        } catch (e) {
            ok = false; error = e.message.split('\n')[0];
            try { await sim.shot('fallo'); } catch (_) { /* página rota */ }
        }
        if (errors.length) ok = false;
        results.push({ device, id: sc.id, title: sc.title, ok, error, errors: [...new Set(errors)],
            warnings: [...new Set(warnings)], log, shots, ms: Date.now() - t0 });
        console.log(`${ok ? '✔' : '✘'} [${device}] ${sc.title}${error ? ` — ${error}` : ''}${errors.length ? ` — ${errors.length} error(es) de consola` : ''}`);
        await context.close();
    }
    await browser.close();
    return results;
}

/** Acciones "humanas" sobre la página. Todo pasa por la interfaz; el estado solo se LEE para decidir y comprobar. */
function makeSim(page, { device, baseUrl, log }) {
    const mobile = device === 'mobile';
    const sim = {
        page, mobile, device, baseUrl,
        note: (m) => log.push(m),
        state: (fn = 's => s') => page.evaluate(async (src) => {
            const { gameState } = await import('/js/state.js');
            return eval(src)(gameState);
        }, fn),
        wait: (ms) => page.waitForTimeout(ms),
        expect(cond, msg) { if (!cond) throw new Error(msg); },
        async open() {
            await page.goto(baseUrl, { waitUntil: 'load' });
            await page.locator('#playLocalButton').waitFor({ state: 'visible', timeout: 15000 });
        },
        async startLocal() {
            await sim.open();
            await sim.tap('#playLocalButton');
            await page.waitForFunction(async () => {
                const { gameState } = await import('/js/state.js');
                return gameState.map && gameState.map.length > 0 && document.querySelector('#gameCanvas')?.offsetParent !== null;
            }, null, { timeout: 20000 });
            await sim.wait(800);
        },
        /** Toque (móvil) o clic (escritorio) sobre un elemento visible. */
        async tap(selector) {
            const el = page.locator(selector).first();
            await el.waitFor({ state: 'visible', timeout: 5000 });
            if (mobile) await el.tap(); else await el.click();
        },
        /** Pulsa un botón de acción táctil (pointerdown) o su tecla en escritorio. */
        async action(name) {
            if (mobile) {
                const btn = page.locator(`.touch-controls [data-action="${name}"]`);
                await btn.waitFor({ state: 'visible', timeout: 3000 });
                const b = await btn.boundingBox();
                await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
                await page.mouse.down(); await sim.wait(60); await page.mouse.up();
            } else {
                // Pulsación humana (~80 ms): el bucle del juego lee la tecla en el siguiente frame
                const key = { attack: ' ', action: ' ', shoot: 'x' }[name];
                await page.keyboard.down(key); await sim.wait(80); await page.keyboard.up(key);
            }
            await sim.wait(120);
        },
        /** Anda en una dirección durante ms (joystick arrastrando el dedo / flechas). */
        async hold(dir, ms) {
            if (mobile) {
                const base = page.locator('.touch-controls .joy-base');
                const b = await base.boundingBox();
                const cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = b.width * 0.42;
                const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
                await page.mouse.move(cx, cy); await page.mouse.down();
                await page.mouse.move(cx + dx * r, cy + dy * r, { steps: 4 });
                await sim.wait(ms);
                await page.mouse.up();
            } else {
                const key = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir];
                await page.keyboard.down(key); await sim.wait(ms); await page.keyboard.up(key);
            }
            await sim.wait(60);
        },
        pos: () => sim.state('s => ({ x: s.player.x, y: s.player.y, facing: s.player.facing, map: s.currentMap })'),
        /** Camina hasta (tx,ty) como un humano: paso a paso, rodeando si se atasca. */
        async walkTo(tx, ty, { maxSteps = 80, until = null } = {}) {
            let stuck = 0, last = null;
            for (let i = 0; i < maxSteps; i++) {
                const p = await sim.pos();
                if (until ? await until(p) : (p.x === tx && p.y === ty)) return true;
                const dx = tx - p.x, dy = ty - p.y;
                let dirs = Math.abs(dx) >= Math.abs(dy)
                    ? [dx > 0 ? 'right' : 'left', dy > 0 ? 'down' : dy < 0 ? 'up' : null]
                    : [dy > 0 ? 'down' : 'up', dx > 0 ? 'right' : dx < 0 ? 'left' : null];
                dirs = dirs.filter(Boolean);
                if (stuck >= 2) dirs = [['up', 'down', 'left', 'right'][(i + stuck) % 4], ...dirs];
                await sim.hold(dirs[0], 170);
                const q = await sim.pos();
                stuck = (last && q.x === last.x && q.y === last.y) || (q.x === p.x && q.y === p.y) ? stuck + 1 : 0;
                last = q;
                if (stuck > 8) return false;
            }
            return false;
        },
        /** Gira hacia una casilla adyacente con un toque corto del joystick. */
        async face(tx, ty) {
            const p = await sim.pos();
            const dir = tx > p.x ? 'right' : tx < p.x ? 'left' : ty > p.y ? 'down' : 'up';
            if (p.facing !== dir) await sim.hold(dir, 40);
            return dir;
        },
        /** Punto de pantalla donde se ve la casilla (x,y), usando la misma conversión que los clics del juego. */
        tileToClient: (tx, ty) => page.evaluate(async ([tx, ty]) => {
            const { canvasPointFromClient } = await import('/js/core/CanvasPoint.js');
            const { screenToWorld } = await import('/js/core/CoordinateUtils.js');
            const c = document.getElementById('gameCanvas'), r = c.getBoundingClientRect(), fit = getComputedStyle(c).objectFit;
            let sx = 0, sy = 0, n = 0;
            for (let y = r.top + 2; y < r.bottom; y += 6) for (let x = r.left + 2; x < r.right; x += 6) {
                const p = canvasPointFromClient(x, y, r, c.width, c.height, fit);
                if (!p.inside) continue;
                const w = screenToWorld(p.x, p.y);
                if (w.x === tx && w.y === ty && document.elementFromPoint(x, y) === c) { sx += x; sy += y; n++; }
            }
            return n ? { x: sx / n, y: sy / n } : null;
        }, [tx, ty]),
        /** Toca la casilla (x,y) del mapa. */
        async tapTile(tx, ty) {
            const pt = await sim.tileToClient(tx, ty);
            if (!pt) return false;
            if (mobile) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
            return true;
        },
        visible: (selector) => page.locator(selector).first().isVisible().catch(() => false),
    };
    return sim;
}

function writeReport(results, outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(results, null, 2));
    const lines = ['# Informe del simulador de jugador', '', `Fecha: ${new Date().toISOString()}`, '',
        '| Dispositivo | Escenario | Resultado | Avisos | Tiempo |', '|---|---|---|---|---|'];
    for (const r of results) lines.push(`| ${r.device} | ${r.title} | ${r.ok ? 'OK' : 'FALLO'} | ${r.warnings.length} | ${(r.ms / 1000).toFixed(1)}s |`);
    const all = [...new Set(results.flatMap(r => [...r.errors, ...r.warnings.map(w => w.replace(/^\[[^\]]+\] /, ''))]))];
    if (all.length) lines.push('', '## Problemas detectados (sin repetir)', '', ...all.map(w => `- ${w}`));
    for (const r of results) {
        lines.push('', `## [${r.device}] ${r.title}`, '');
        if (r.error) lines.push(`**Fallo:** ${r.error}`, '');
        for (const l of r.log) lines.push(`- ${l}`);
        for (const e of r.errors) lines.push(`- ❌ ${e}`);
        for (const w of r.warnings) lines.push(`- ⚠️ ${w}`);
        for (const s of r.shots) lines.push(`- 📸 ${path.relative(outDir, s)}`);
    }
    fs.writeFileSync(path.join(outDir, 'report.md'), lines.join('\n') + '\n');
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const pw = await loadPlaywright();
    let srv = null, baseUrl = args.url;
    if (!baseUrl) { srv = await startStaticServer(); baseUrl = srv.url; }
    const devices = args.both ? ['mobile', 'desktop'] : [args.desktop ? 'desktop' : 'mobile'];
    const results = [];
    try {
        for (const d of devices) results.push(...await runDevice(pw, args, baseUrl, d));
    } finally {
        if (srv) srv.server.close();
    }
    writeReport(results, args.out);
    const failed = results.filter(r => !r.ok).length;
    const warns = results.reduce((a, r) => a + r.warnings.length, 0);
    console.log(`\n${results.length - failed}/${results.length} escenarios OK, ${warns} aviso(s). Informe: ${path.join(args.out, 'report.md')}`);
    process.exit(failed ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch(e => { console.error(e.message); process.exit(2); });
}
