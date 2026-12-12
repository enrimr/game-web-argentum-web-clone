// Records the landing "full interface" clips: the whole game UI (HUD, chat, inventory,
// skills, touch controls…) on desktop and on a phone. Local mode, no server needed.
// Usage: serve the repo on :8080, then:
//   FFMPEG=/path/to/ffmpeg node tools/landing-capture-ui.mjs landing/media [desktop|mobile|all]
// Requires playwright (npm i playwright) and an ffmpeg with libvpx-vp9 (Playwright's bundled one works).
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const OUT = process.argv[2] || 'landing/media'; fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.argv[3] || 'all';
const FF = process.env.FFMPEG || 'ffmpeg';
const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const p = await ctx.newPage();
  await p.route('**/env.js', r => r.fulfill({ body: 'window.ENV={API_URL:"http://127.0.0.1:1/api",WS_URL:"http://127.0.0.1:1"}', contentType: 'text/javascript' }));
  await p.route('**/*.ogg', r => r.abort());
  await p.goto(BASE);
  await p.waitForTimeout(2500);
  await p.click('#playLocalButton');
  await p.waitForTimeout(3000);
  await p.evaluate(async () => {
    const S = await import('/js/state.js'); const s = S.gameState;
    window.__god = setInterval(() => { s.player.hp = s.player.maxHp; s.player.isAlive = true; s.player.isGhost = false; }, 200);
  });
  return p;
}

// Screencast → constant-fps VP9 webm. `script` runs while recording; returns when done.
async function record(p, name, { maxW, maxH, scale, poster }, script) {
  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, d: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: maxW, maxHeight: maxH, everyNthFrame: 1 });
  const t0w = Date.now();
  await script();
  const seconds = (Date.now() - t0w) / 1000;
  await cdp.send('Page.stopScreencast');
  const fps = 24, t0 = frames[0].t, n = Math.floor(seconds * fps);
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-vf', `scale=${scale}`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1', '-an', `${OUT}/${name}.webm`]);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i / fps;
    while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
    if (!ff.stdin.write(frames[j].d)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  if (poster) fs.writeFileSync(`${OUT}/${name}.jpg`, frames[Math.floor(frames.length * poster)].d);
  console.log('video', name, frames.length, 'frames', seconds.toFixed(1) + 's');
}

const wait = (p, ms) => p.waitForTimeout(ms);
const hold = async (p, key, ms) => { await p.keyboard.down(key); await wait(p, ms); await p.keyboard.up(key); };
// Move next to the closest enemy and hit it for `ms`.
async function fight(p, ms, press) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await p.evaluate(async () => { const S = await import('/js/state.js'); const s = S.gameState; return { x: s.player.x, y: s.player.y, en: s.enemies.filter(e => (e.hp ?? 1) > 0 && !e.dead).map(e => [e.x, e.y]) }; });
    if (!s.en.length) { await press('ArrowRight'); continue; }
    s.en.sort((a, b) => (Math.abs(a[0] - s.x) + Math.abs(a[1] - s.y)) - (Math.abs(b[0] - s.x) + Math.abs(b[1] - s.y)));
    const [ex, ey] = s.en[0]; const dx = ex - s.x, dy = ey - s.y;
    const key = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    await press(key);
    if (Math.abs(dx) + Math.abs(dy) <= 1) { await press('Space'); await wait(p, 300); } else await wait(p, 140);
  }
}
async function teleportNear(p, map, type) {
  await p.evaluate(async ([map, type]) => {
    const G = await import('/js/core/Game.js'); const S = await import('/js/state.js');
    G.changeMap(map, 20, 15); await new Promise(r => setTimeout(r, 400));
    const e = S.gameState.enemies.find(e => e.type === type) || S.gameState.enemies[0];
    if (e) G.changeMap(map, e.x - 3, e.y);
    await new Promise(r => setTimeout(r, 600));
  }, [map, type]);
}

if (ONLY !== 'mobile') {
  const p = await open({ viewport: { width: 1440, height: 900 } });
  await record(p, 'ui-desktop', { maxW: 1440, maxH: 900, scale: '1280:-2', poster: 0.55 }, async () => {
    await wait(p, 800);
    await hold(p, 'ArrowDown', 900); await hold(p, 'ArrowRight', 1400); await hold(p, 'ArrowDown', 700);
    await p.click('#chatInput'); await p.keyboard.type('¡Hola, Ullathorpe!', { delay: 60 }); await p.keyboard.press('Enter');
    await p.click('#gameCanvas', { position: { x: 10, y: 10 } }).catch(() => {});
    await wait(p, 600);
    await p.click('#toggleSkillsBtn'); await wait(p, 2600);
    await p.keyboard.press('Escape'); await p.click('text=✕', { timeout: 1000 }).catch(() => {});
    await wait(p, 500);
    await teleportNear(p, 'training_fields', 'slime');
    await fight(p, 7000, k => p.keyboard.press(k));
  });
  await p.context().close();
}

if (ONLY !== 'desktop') {
  const dev = devices['iPhone 15'];
  const p = await open({ ...dev });
  const cdp = await p.context().newCDPSession(p);
  const joy = await (await p.$('.joy-base')).boundingBox();
  const c = { x: joy.x + joy.width / 2, y: joy.y + joy.height / 2 }, r = joy.width / 2 * 0.8;
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const vec = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  // Drive with the on-screen joystick so the knob is visible moving in the clip.
  const joystick = async (key, ms) => {
    const [vx, vy] = vec[key];
    await touch('touchStart', c.x, c.y);
    for (let i = 1; i <= 4; i++) { await touch('touchMove', c.x + vx * r * i / 4, c.y + vy * r * i / 4); await wait(p, 25); }
    await wait(p, ms); await touch('touchEnd');
  };
  const tap = async (sel) => { const b = await (await p.$(sel)).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const press = async (k) => (k === 'Space' ? tap('.action-attack') : joystick(k, 160));
  await record(p, 'ui-mobile', { maxW: dev.viewport.width * 2, maxH: dev.viewport.height * 2, scale: '540:-2', poster: 0.7 }, async () => {
    await wait(p, 800);
    await joystick('ArrowDown', 900); await joystick('ArrowRight', 1400); await joystick('ArrowDown', 600);
    await tap('#hudMenuBtn'); await wait(p, 1800);
    await p.locator('#mobileMenu >> text=Habilidades').tap(); await wait(p, 2600);
    await p.keyboard.press('Escape'); await p.locator('text=✕').first().tap({ timeout: 1000 }).catch(() => {});
    await wait(p, 500);
    await teleportNear(p, 'training_fields', 'slime');
    await fight(p, 7000, press);
  });
  await p.context().close();
}
await browser.close();
