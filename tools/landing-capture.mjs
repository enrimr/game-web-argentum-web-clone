// Regenerates the landing gameplay clips and screenshots (local mode, no server needed).
// Usage: serve the repo on :8080, then: FFMPEG=/path/to/ffmpeg node tools/landing-capture.mjs landing/media
// Requires playwright (npm i playwright) and an ffmpeg with libvpx-vp9 (Playwright's bundled one works).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const FF = process.env.FFMPEG || 'ffmpeg';
const W = 1280, H = 832;
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.route('**/env.js', r => r.fulfill({ body: 'window.ENV={API_URL:"http://127.0.0.1:1/api",WS_URL:"http://127.0.0.1:1"}', contentType: 'text/javascript' }));
await p.route('**/*.ogg', r => r.abort());
await p.goto((process.env.BASE_URL || 'http://localhost:8080/'));
await p.waitForTimeout(2500);
await p.click('#playLocalButton');
await p.waitForTimeout(3000);
await p.addStyleTag({ content: `#gameCanvas{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999!important;border:0!important;margin:0!important;image-rendering:pixelated} body{overflow:hidden}` });
const cdp = await p.context().newCDPSession(p);

async function record(name, seconds, action) {
  const frames = [];
  const onFrame = async (f) => { frames.push({ t: f.metadata.timestamp, d: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); };
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  const end = Date.now() + seconds * 1000;
  await action(end);
  while (Date.now() < end) await p.waitForTimeout(100);
  await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', onFrame);
  const fps = 24, t0 = frames[0].t, n = Math.floor(seconds * fps);
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-vf', 'scale=960:-2', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1', '-an', `${OUT}/${name}.webm`]);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i / fps;
    while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
    if (!ff.stdin.write(frames[j].d)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('video', name, frames.length, 'frames');
}

async function goto(map, pick) {
  return p.evaluate(async ([map, pick]) => {
    const G = await import('/js/core/Game.js'); const S = await import('/js/state.js');
    G.changeMap(map, 20, 15); await new Promise(r => setTimeout(r, 400));
    const s = S.gameState;
    if (pick) { const e = s.enemies.find(e => e.type === pick) || s.enemies[0]; if (e) { G.changeMap(map, e.x - 3, e.y); } }
    Object.assign(s.player, { level: 27, hp: 9999, maxHp: 9999, mana: 999, maxMana: 999 });
    window.__god = window.__god || setInterval(() => { s.player.hp = s.player.maxHp; s.player.isAlive = true; s.player.isGhost = false; }, 200);
    await new Promise(r => setTimeout(r, 800));
    return [s.currentMap, s.player.x, s.player.y];
  }, [map, pick]);
}
const state = () => p.evaluate(async () => { const S = await import('/js/state.js'); const s = S.gameState; return { x: s.player.x, y: s.player.y, en: s.enemies.filter(e => (e.hp ?? 1) > 0 && !e.dead).map(e => [e.x, e.y]) }; });
async function fight(end) {
  while (Date.now() < end - 200) {
    const s = await state();
    if (!s.en.length) { await p.keyboard.press('ArrowRight'); continue; }
    s.en.sort((a, b) => (Math.abs(a[0] - s.x) + Math.abs(a[1] - s.y)) - (Math.abs(b[0] - s.x) + Math.abs(b[1] - s.y)));
    const [ex, ey] = s.en[0]; const dx = ex - s.x, dy = ey - s.y;
    const key = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    await p.keyboard.press(key);
    if (Math.abs(dx) + Math.abs(dy) <= 1) { await p.keyboard.press('Space'); await p.waitForTimeout(250); }
    else await p.waitForTimeout(120);
  }
}
async function walk(keys) { return async (end) => { for (const [k, ms] of keys) { if (Date.now() > end) break; await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); } }; }

const shots = [
  ['ciudad', 'newbie_city', null], ['campos', 'training_fields', 'slime'], ['bosque', 'dark_forest_center', 'wolf'],
  ['cueva', 'forest_cave', 'spider'], ['montana', 'mountain_pass_middle', 'mountain_goat'], ['cumbre', 'mountain_peak', 'ancient_guardian'],
];
const mode = process.argv[3] || 'all';
for (const [name, map, pick] of shots) {
  console.log(name, await goto(map, pick));
  if (mode !== 'video') { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82 }); }
  if (mode !== 'shots') await record(name, 8, pick ? fight : await walk([['ArrowRight', 1800], ['ArrowDown', 1500], ['ArrowLeft', 2000], ['ArrowUp', 1500]]));
  if (mode !== 'video' && pick) await p.screenshot({ path: `${OUT}/${name}-accion.jpg`, type: 'jpeg', quality: 82 });
}
await b.close();
