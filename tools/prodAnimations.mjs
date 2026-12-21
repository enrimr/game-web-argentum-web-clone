#!/usr/bin/env node
/**
 * Prueba de ANIMACIONES contra PRODUCCIÓN (juego web + servidor desplegados), con dos navegadores reales:
 * un «actor» (escritorio) y un «observador» (iPhone) que está a su lado.
 *
 * Comprueba en los dos lados (lo que dibuja el actor de sí mismo y lo que dibuja el observador del actor):
 *   · andar: animación 'walk' mientras camina y 'idle' al parar;
 *   · /dormir y /tocar: la pose llega al observador por el servidor (pose_state → player_pose) y se quita al andar;
 *   · /cabalgar sin caballo: el cliente lo rechaza y el observador no lo ve a caballo;
 *   · /cabalgar forzado sin caballo (pose_state 'ride' a mano): el servidor lo rechaza (reason no_horse);
 *   · atacar: fuera de la ciudad golpea a un monstruo; el actor hace 'act' y el observador recibe player_swing y lo ve en 'act';
 *   · navegar: solo si el personaje tiene barca (una cuenta nueva no la tiene: se informa como no probado).
 * Guarda capturas (actor y observador en cada paso) e informe JSON en --out. No usa funciones de admin.
 *
 * Uso: node tools/prodAnimations.mjs [--front https://calimaonline.enri.me] [--out /tmp/prod-anim] [--local-js]
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { front: 'https://calimaonline.enri.me', out: '/tmp/prod-anim' };
for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (k === '--front') { args.front = v.replace(/\/$/, ''); i++; } else if (k === '--out') { args.out = path.resolve(v); i++; }
    else if (k === '--local-js') args.localJs = true;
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
const timeline = [], checks = [];
const log = (who, msg) => { const line = { t: +((Date.now() - t0) / 1000).toFixed(1), who, msg }; timeline.push(line); console.log(`[${line.t}s] ${who}: ${msg}`); };
const check = (name, ok, detail = '') => { checks.push({ name, ok: ok === null ? null : !!ok, detail }); log('check', `${ok === null ? 'NO PROBADO' : ok ? 'OK' : 'FALLO'} ${name}${detail ? ` (${detail})` : ''}`); };

// Graba en la página, cada 50 ms, la animación que se dibuja del jugador local ('me') y de los demás (por nombre)
const ANIM_REC = `async () => { if (window.__anim) return; window.__anim = [];
  const { gameState: s } = await import('/js/state.js'); const R = await import('/js/graphics/renderers/RoundAnim.js');
  const { isSailingAt } = await import('/js/graphics/renderers/EntityRenderers.js');
  setInterval(() => { const now = Date.now(); const p = s.player; if (!p) return;
    const meSail = !!p.hasBoat && isSailingAt(p.x, p.y);
    const row = { t: now, me: { anim: R.roundAnimState(R.localPlayerAnim(p, meSail, now), now).anim, pose: p.pose || null, x: p.x, y: p.y, map: s.currentMap }, others: {} };
    for (const o of (s.onlinePlayers || new Map()).values()) {
      const sail = !o.isGhost && isSailingAt(o.x, o.y);
      row.others[o.username] = { anim: R.roundAnimState(R.onlinePlayerAnim(o, sail, now), now).anim, pose: o.pose || null, swingAt: o.swingAt || 0, x: o.x, y: o.y };
    }
    window.__anim.push(row); if (window.__anim.length > 4000) window.__anim.splice(0, 1000); }, 50); }`;
const SIM_EVENTS = ['player_pose', 'player_swing', 'attack_npc_result', 'map_changed', 'movement_rejected'];
const RECORDER = `async (names) => { if (window.__sim) return; window.__sim = { ev: [] };
  const { default: sc } = await import('/js/api/SocketClient.js');
  for (const e of names) sc.on(e, (d) => window.__sim.ev.push({ e, t: Date.now(), d: JSON.parse(JSON.stringify(d || {}, (k, v) => (k === 'npcs' || k === 'playersInMap') ? (v?.length ?? 0) : v)) })); }`;
const STATE = `async () => { const { gameState: s } = await import('/js/state.js'); const { isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const { canAttackSyncedNPC } = await import('/js/entities/MonsterLook.js'); const { canSail, hasBoatItem } = await import('/js/systems/Boat.js'); const { hasHorse } = await import('/js/systems/PoseSync.js');
  return { map: s.currentMap, x: s.player.x, y: s.player.y, hp: s.player.hp, ghost: !!s.player.isGhost, moving: isPlayerAutoMoving(), pose: s.player.pose || null,
    boat: { has: !!s.player.hasBoat, item: hasBoatItem(), canSail: canSail() }, horse: hasHorse(s.player), gold: s.player.gold,
    monsters: [...(s.syncedNPCs || new Map()).values()].filter(n => n.map === s.currentMap && n.isAlive && canAttackSyncedNPC(n))
      .map(n => ({ id: n.instanceId, name: n.name, x: n.x, y: n.y })) }; }`;
const MAP_GRAPH = `async () => { const { WORLD_MAP_LAYOUT } = await import('/js/world/MapTransitions.js'); const { gameState: s } = await import('/js/state.js');
  const pre = window.__PRELOADED_MAPS__ || {}; const id = s.currentMap; const adj = pre[id]?.adjacentMaps || WORLD_MAP_LAYOUT[id]?.adjacentMaps || {};
  return Object.fromEntries(Object.entries(adj).filter(([, v]) => v)); }`;
const GO_EDGE = `async (dir) => { const { gameState: s } = await import('/js/state.js'); const { CONFIG } = await import('/js/config.js');
  const { isWalkable } = await import('/js/world/generators/BaseGenerator.js'); const { findPath } = await import('/js/core/Pathfinding.js');
  const { setAutoMoveTarget } = await import('/js/core/AutoMovement.js'); const W = CONFIG.MAP_WIDTH, H = CONFIG.MAP_HEIGHT;
  const edge = { north: (x, y) => y === 0, south: (x, y) => y === H - 1, east: (x, y) => x === W - 1, west: (x, y) => x === 0 }[dir];
  const border = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  const corner = (x, y) => (x === 0 || x === W - 1) && (y === 0 || y === H - 1);
  const ok = (x, y) => isWalkable(s.map, x, y) && (!border(x, y) || (edge(x, y) && !corner(x, y)));
  const path = findPath({ x: s.player.x, y: s.player.y }, (x, y) => edge(x, y) && !corner(x, y), ok, { width: W, height: H });
  if (!path || !path.length) return null; const g = path[path.length - 1]; setAutoMoveTarget(g.x, g.y, 'position'); return { len: path.length }; }`;
const GO_TO = `async ([x, y]) => { const { setAutoMoveTarget } = await import('/js/core/AutoMovement.js'); setAutoMoveTarget(x, y, 'position'); return true; }`;
const TAP_NPC = `async (id) => { const { gameState: s } = await import('/js/state.js'); const { setAutoMoveTarget, isPlayerAutoMoving } = await import('/js/core/AutoMovement.js');
  const npc = s.syncedNPCs?.get(id); if (!npc || !npc.isAlive) return false; if (!isPlayerAutoMoving()) setAutoMoveTarget(npc.x, npc.y, 'syncedNPC', { npc, instanceId: id }); return true; }`;

async function main() {
    fs.mkdirSync(args.out, { recursive: true });
    const envJs = await fetch(`${args.front}/env.js`).then(r => r.text());
    const env = JSON.parse(envJs.slice(envJs.indexOf('{'), envJs.lastIndexOf('}') + 1));
    const API = env.API_URL, SERVER = env.WS_URL || API.replace(/\/api$/, '');
    const health = await fetch(`${SERVER}/health`).then(r => r.json()).catch(() => ({}));
    check('Servidor /health', health.success && health.database === 'connected', `BD ${health.database}`);
    const rest = async (method, p, body, token) => {
        const res = await fetch(`${API}${p}`, { method, headers: { 'Content-Type': 'application/json', Origin: args.front, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(`${method} ${p}: ${res.status} ${data.message || ''}`);
        return data;
    };
    const tag = Date.now().toString(36).slice(-5);
    const P = [];
    for (const [i, role] of ['actor', 'observador'].entries()) {
        const username = `an${tag}${i}`, password = 'An-' + Math.random().toString(36).slice(2, 10) + '9a';
        const reg = await rest('POST', '/auth/register', { username, email: `${username}@example.com`, password });
        const token = reg.data?.token || reg.token;
        const ch = await rest('POST', '/characters', { name: `An${tag.slice(0, 3)}${'AB'[i]}`, class: 'guerrero' }, token);
        P.push({ i, role, username, password, name: (ch.data || ch.character).name, mobile: role === 'observador', shotN: 0, errors: [] });
    }
    const [A, O] = P;
    log('cuentas', `actor ${A.name}, observador ${O.name} (iPhone)`);

    const browser = await pw.chromium.launch({ headless: true });
    const shot = async (p, n) => { const f = path.join(args.out, `${String(++p.shotN).padStart(2, '0')}-${p.role}-${n}.png`); await p.page.screenshot({ path: f }).catch(() => {}); return f; };
    const shotBoth = (n) => Promise.all([shot(A, n), shot(O, n)]);
    async function open(p) {
        p.context = await browser.newContext(p.mobile ? { ...pw.devices['iPhone 13'], locale: 'es-ES' } : { viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
        if (args.localJs) await p.context.route(`${args.front}/js/**`, (route) => {
            const file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
            if (!file.startsWith(path.join(ROOT, 'js')) || !fs.existsSync(file)) return route.continue();
            return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
        });
        p.page = await p.context.newPage();
        p.page.on('pageerror', e => p.errors.push(e.message));
        p.page.on('console', m => { if (m.type() === 'error' && !/\.ogg|\.mp3|\.wav|play\(\)|favicon|ERR_|Failed to load resource/.test(m.text())) p.errors.push(m.text()); });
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
        p.events = (name, since = 0) => p.page.evaluate(([n, s]) => (window.__sim?.ev || []).filter(x => (!n || x.e === n) && x.t >= s), [name, since]);
        p.anims = (since) => p.page.evaluate((s) => (window.__anim || []).filter(r => r.t >= s), since);
        await p.page.evaluate(`(${RECORDER})(${JSON.stringify(SIM_EVENTS)})`);
        await p.page.evaluate(`(${ANIM_REC})()`);
    }
    for (const p of P) { await open(p); log(p.role, `entra: ${JSON.stringify(await p.state().then(s => ({ map: s.map, x: s.x, y: s.y })))}`); }

    // Animaciones vistas desde `since`: del actor por sí mismo y del actor visto por el observador
    const seenAnims = async (since) => {
        const a = await A.anims(since), o = await O.anims(since);
        return { self: a.map(r => r.me.anim), other: o.map(r => r.others[A.name]?.anim).filter(Boolean), poseOther: o.map(r => r.others[A.name]?.pose ?? null), oRows: o };
    };
    const count = (arr) => Object.entries(arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {})).map(([k, v]) => `${k}×${v}`).join(' ');
    const chat = async (p, text) => {
        const input = p.page.locator('#chatInput');
        if (!(await input.isVisible().catch(() => false))) { await p.page.keyboard.press('Enter'); await p.page.waitForTimeout(200); }
        await input.fill(text); await input.press('Enter');
        await p.page.evaluate(() => document.activeElement?.blur());
    };
    const chatHas = (p, text) => p.page.evaluate((m) => (document.getElementById('chatLog')?.textContent || '').includes(m), text);
    const waitOther = async (pred, ms = 5000) => { const s = Date.now(); while (Date.now() - s < ms) { const o = (await O.anims(Date.now() - 200)).at(-1)?.others[A.name]; if (o && pred(o)) return Date.now() - s; await sleep(60); } return null; };
    async function together() {
        for (let k = 0; k < 4; k++) {
            const a = await A.state(), o = await O.state();
            if (a.map === o.map && Math.abs(a.x - o.x) + Math.abs(a.y - o.y) <= 3) return true;
            await O.page.evaluate(`(${GO_TO})(${JSON.stringify([a.x, a.y + 1])})`);
            for (let t = 0; t < 40 && (await O.state()).moving; t++) await sleep(250);
        }
        return false;
    }
    const sees = async () => !!(await O.anims(Date.now() - 300)).at(-1)?.others[A.name];
    check('El observador está junto al actor y lo ve', (await together()) && (await sees()));
    await sleep(1500);
    await shotBoth('juntos');

    // ---------- 1. andar ----------
    {
        const since = Date.now();
        const keys = ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft'];
        await A.page.keyboard.down(keys[0]); await sleep(900);
        await shotBoth('andando');
        await A.page.keyboard.up(keys[0]);
        for (const k of keys.slice(3)) { await A.page.keyboard.down(k); await sleep(300); await A.page.keyboard.up(k); await sleep(60); }
        await sleep(1500);
        const s = await seenAnims(since);
        const stopped = await seenAnims(Date.now() - 300);
        check('Andar: el actor se dibuja andando', s.self.includes('walk'), count(s.self));
        check('Andar: el observador lo ve andando', s.other.includes('walk'), count(s.other));
        check('Andar: al parar los dos vuelven a quieto', stopped.self.at(-1) === 'idle' && stopped.other.at(-1) === 'idle', `actor ${stopped.self.at(-1)}, observador ${stopped.other.at(-1)}`);
        await shotBoth('parado');
    }

    // ---------- 2. /dormir y /tocar ----------
    for (const [cmd, pose, msg] of [['/dormir', 'sleep', 'Te echas a dormir'], ['/tocar', 'play', 'Tocas el laúd']]) {
        const since = Date.now();
        await chat(A, cmd);
        await sleep(300);
        const st = await A.state();
        const lat = await waitOther(o => o.pose === pose && o.anim === pose);
        const self = (await A.anims(Date.now() - 200)).at(-1)?.me;
        check(`${cmd}: el actor se pone en pose ${pose}`, st.pose === pose && self?.anim === pose && await chatHas(A, msg), `pose ${st.pose}, dibujo ${self?.anim}`);
        check(`${cmd}: el observador lo ve en pose ${pose}`, lat != null, lat != null ? `${lat} ms` : `ve ${JSON.stringify((await O.anims(since)).at(-1)?.others[A.name] || null)}`);
        const ev = (await O.events('player_pose', since)).filter(e => e.d.pose === pose);
        check(`${cmd}: el servidor reenvía player_pose al observador`, ev.length > 0, `${ev.length} eventos`);
        await sleep(800);
        await shotBoth(pose);
        // Al andar se levanta (en los dos lados)
        await A.page.keyboard.down('ArrowDown'); await sleep(300); await A.page.keyboard.up('ArrowDown');
        const latUp = await waitOther(o => o.pose == null);
        await sleep(400);
        check(`${cmd}: al andar deja la pose (actor y observador)`, (await A.state()).pose == null && latUp != null, `observador ${latUp != null ? `${latUp} ms` : 'sigue viéndolo en pose'}`);
        await A.page.keyboard.down('ArrowUp'); await sleep(300); await A.page.keyboard.up('ArrowUp');
        await sleep(600);
    }

    // ---------- 3. /cabalgar ----------
    {
        const since = Date.now();
        const st0 = await A.state();
        await chat(A, '/cabalgar');
        await sleep(1200);
        const st = await A.state();
        if (st0.horse) {
            const lat = await waitOther(o => o.pose === 'ride');
            check('/cabalgar: con caballo monta y el observador lo ve', st.pose === 'ride' && lat != null, `${lat} ms`);
        } else {
            const o = (await O.anims(since)).map(r => r.others[A.name]?.pose);
            check('/cabalgar sin caballo: se rechaza con mensaje y nadie lo ve montado', st.pose == null && await chatHas(A, 'No tienes caballo') && !o.includes('ride'), `oro ${st.gold}`);
            // Cliente modificado que lo fuerza: el servidor tiene que rechazarlo
            const s2 = Date.now();
            // (cliente desincronizado o modificado: se monta sin caballo y el bucle del juego envía pose_state 'ride')
            await A.page.evaluate(async () => { const { gameState } = await import('/js/state.js'); gameState.player.pose = 'ride'; });
            await sleep(1500);
            const rej = (await A.events('player_pose', s2)).filter(e => e.d.reason === 'no_horse');
            const o2 = (await O.anims(s2)).map(r => r.others[A.name]?.pose);
            check('/cabalgar forzado sin caballo: el servidor lo rechaza y nadie lo ve montado', !o2.includes('ride'), `observador: ${count(o2.map(String))}`);
            check('/cabalgar forzado sin caballo: el aviso no_horse llega al actor y lo baja del caballo', rej.length > 0 && (await A.state()).pose == null, `${rej.length} avisos, pose ${(await A.state()).pose}`);
            await A.page.evaluate(async () => { const { gameState } = await import('/js/state.js'); gameState.player.pose = null; });
            check('/cabalgar con caballo (más rápido, visto por otros)', null, 'una cuenta nueva no tiene caballo ni 1500 de oro para comprarlo');
        }
        await shotBoth('cabalgar');
    }

    // ---------- 4. navegar ----------
    {
        const st = await A.state();
        if (!st.boat.canSail) check('Navegar (pose de barca vista por los dos)', null, `una cuenta nueva no tiene barca (hace falta 10000 de madera y Carpintería 10): ${JSON.stringify(st.boat)}`);
        else check('Navegar', null, 'tiene barca pero esta prueba aún no busca agua');
    }

    // ---------- 5. atacar: salir de la ciudad y golpear a un monstruo ----------
    {
        const adj = await A.page.evaluate(`(${MAP_GRAPH})()`);
        const town = (await A.state()).map;
        // Ir andando al borde (reintenta si se para, p. ej. bloqueado por otro jugador)
        const travel = async (p, dir) => {
            const from = (await p.state()).map;
            for (let k = 0; k < 5; k++) {
                const r = await p.page.evaluate(`(${GO_EDGE})(${JSON.stringify(dir)})`);
                if (!r) return from;
                const end = Date.now() + Math.max(20000, r.len * 500);
                await sleep(600);
                while (Date.now() < end) { const st = await p.state(); if (st.map !== from) { await sleep(1500); return (await p.state()).map; } if (!st.moving) break; await sleep(300); }
            }
            return (await p.state()).map;
        };
        let field = null, fieldDir = null;
        for (const [dir, target] of Object.entries(adj)) {
            const now = await travel(A, dir);
            if (now !== town) { await sleep(1500); if ((await A.state()).monsters.length) { field = now; fieldDir = dir; } else log('actor', `${now}: sin monstruos visibles`); break; }
            log('actor', `no llega al borde ${dir} (${target})`);
        }
        // El observador le sigue para verlo
        if (field) {
            const om = await travel(O, fieldDir);
            check(`Los dos salen de ${town} a ${field}`, om === field, `observador en ${om}`);
            await together(); await sleep(1000);
        } else check('Hay un mapa con monstruos junto a la ciudad', false, JSON.stringify(adj));

        const since = Date.now();
        let hits = 0, cur = null, curSince = 0;
        const banned = new Set();
        const deadline = Date.now() + 60000;
        while (Date.now() < deadline) {
            const st = await A.state();
            if (st.ghost) break;
            const res = (await A.events('attack_npc_result', since)).filter(e => e.d.success);
            hits = res.length;
            if (hits >= 3) break;
            // 8 s persiguiéndolo sin respuesta del servidor: inalcanzable, a por otro
            if (cur && Date.now() - curSince > 8000 && !(await A.events('attack_npc_result', curSince)).length) { banned.add(cur); cur = null; }
            if (!cur || !st.monsters.some(m => m.id === cur)) {
                const m = st.monsters.filter(m => !banned.has(m.id)).sort((a, b) => (Math.abs(a.x - st.x) + Math.abs(a.y - st.y)) - (Math.abs(b.x - st.x) + Math.abs(b.y - st.y)))[0];
                if (!m) { await sleep(800); continue; }
                cur = m.id; curSince = Date.now(); log('actor', `ataca a ${m.name} en ${m.x},${m.y}`);
                // Que el observador se acerque al monstruo para tenerlo a la vista
                await O.page.evaluate(`(${GO_TO})(${JSON.stringify([m.x + 1, m.y + 1])})`);
            }
            await A.page.evaluate(`(${TAP_NPC})(${JSON.stringify(cur)})`);
            if (hits === 1 && !A.attackShot) { A.attackShot = true; await shotBoth('atacando'); }
            await sleep(400);
        }
        await sleep(800);
        const s = await seenAnims(since);
        const swings = await O.events('player_swing', since);
        const aSock = await A.page.evaluate(async () => { const { default: sc } = await import('/js/api/SocketClient.js'); return sc.mySocketId || sc.socket?.id; });
        const mine = swings.filter(e => e.d.socketId === aSock);
        check('Atacar: el servidor acepta los golpes', hits > 0, `${hits} ataques aceptados`);
        check('Atacar: el actor se dibuja con la animación de ataque', s.self.includes('act'), count(s.self));
        check('Atacar: el observador recibe player_swing', mine.length > 0, `${mine.length} eventos`);
        check('Atacar: el observador lo ve con la animación de ataque', s.other.includes('act'), count(s.other));
        await shotBoth('tras-atacar');
    }

    for (const p of P) check(`Sin errores de JS en ${p.role}`, p.errors.length === 0, [...new Set(p.errors)].slice(0, 5).join(' | '));
    await browser.close();
    const report = { front: args.front, actor: A.name, observer: O.name, checks, timeline, errors: Object.fromEntries(P.map(p => [p.role, [...new Set(p.errors)]])) };
    fs.writeFileSync(path.join(args.out, 'report.json'), JSON.stringify(report, null, 2));
    const failed = checks.filter(c => c.ok === false), untested = checks.filter(c => c.ok === null);
    console.log(`\n${checks.length - failed.length - untested.length} OK, ${failed.length} FALLO, ${untested.length} NO PROBADO. Informe y capturas en ${args.out}`);
    process.exit(failed.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
