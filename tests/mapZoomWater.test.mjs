// Zoom del mapa del mundo y agua animada (funciones puras)
// Ejecutar: node tests/mapZoomWater.test.mjs
import assert from 'assert';
import { clampView, zoomViewAt, MIN_ZOOM, MAX_ZOOM } from '../js/ui/WorldMap.js';
import { waveValue, waveShade, waveFrameAt, sparkleFor, sparkleStage, WAVE_FRAMES, WAVE_FRAME_MS, SPARKLE_FRAMES, SPARKLE_FRAME_MS } from '../js/graphics/sprites/WaterAnimation.js';

const W = 1000, H = 2000;
// Zoom límites y la vista nunca se sale del mapa
let v = clampView({ zoom: 10, x: -50, y: 99999 }, W, H);
assert.strictEqual(v.zoom, MAX_ZOOM);
assert.strictEqual(v.x, 0);
assert.strictEqual(v.y, H - H / MAX_ZOOM);
v = clampView({ zoom: 0.2, x: 30, y: 30 }, W, H);
assert.deepStrictEqual(v, { zoom: MIN_ZOOM, x: 0, y: 0 });

// El punto bajo el cursor se queda fijo al ampliar
v = { zoom: 1, x: 0, y: 0 };
const cx = 400, cy = 900;
zoomViewAt(v, 2, cx, cy, W, H);
assert.strictEqual(v.zoom, 2);
assert.strictEqual(v.x + cx / v.zoom, 400);
assert.strictEqual(v.y + cy / v.zoom, 900);
// Y volver a 1 deja el mapa completo
zoomViewAt(v, 1, cx, cy, W, H);
assert.deepStrictEqual(v, { zoom: 1, x: 0, y: 0 });

// Oleaje: periódico en el espacio (2 casillas = 32 px artísticos) → sin costuras
const close = (a, b) => Math.abs(a - b) < 1e-9;
for (let f = 0; f < WAVE_FRAMES; f++) {
  for (let g = 0; g < 32; g += 5) {
    assert(close(waveValue(g, 7, f), waveValue(g + 32, 7, f)));
    assert(close(waveValue(7, g, f), waveValue(7, g + 32, f)));
  }
  // y en el tiempo: el ciclo vuelve a empezar
  assert(close(waveValue(3, 9, f), waveValue(3, 9, f + WAVE_FRAMES)));
}
// Se mueve: el patrón cambia entre fotogramas
let diff = 0;
for (let g = 0; g < 32; g++) if (waveShade(waveValue(g, g, 0)) !== waveShade(waveValue(g, g, 4))) diff++;
assert(diff > 0, 'el oleaje no cambia entre fotogramas');
// Hay crestas y valles, pero el agua sigue siendo mayoritariamente lisa
let crest = 0, trough = 0;
for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
  const s = waveShade(waveValue(x, y, 0));
  if (s === 'crest') crest++; else if (s === 'trough') trough++;
}
assert(crest > 0 && trough > 0 && crest + trough < 32 * 32 * 0.4);

assert.strictEqual(waveFrameAt(0), 0);
assert.strictEqual(waveFrameAt(WAVE_FRAME_MS * WAVE_FRAMES), 0);
assert.strictEqual(waveFrameAt(WAVE_FRAME_MS * 3 + 1), 3);

// Destellos: deterministas, dentro de la casilla y con apagado/encendido
let count = 0;
for (let i = 0; i < 400; i++) {
  const s = sparkleFor(i % 20, Math.floor(i / 20));
  assert.deepStrictEqual(s, sparkleFor(i % 20, Math.floor(i / 20)));
  if (!s) continue;
  count++;
  assert(s.cx - 3 >= 0 && s.cx + 4 <= 16 && s.cy - 1 >= 0 && s.cy + 2 <= 16);
}
assert(count > 60 && count < 220, `destellos: ${count}`);
const stages = new Set();
for (let t = 0; t < SPARKLE_FRAMES * 2; t++) stages.add(sparkleStage(0, t * SPARKLE_FRAME_MS));
assert(stages.has(0) && stages.has(4));

console.log('✅ mapZoomWater OK');
