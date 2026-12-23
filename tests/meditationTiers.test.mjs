import assert from 'assert';
import fs from 'fs';
import { getMeditationTier } from '../js/graphics/renderers/MeditationTiers.js';

const t0 = getMeditationTier(0), t50 = getMeditationTier(50), t100 = getMeditationTier(100);
// Crece de forma monótona con el nivel (escalado de la propuesta 5)
for (const k of ['ring', 'h', 'sr', 'parts', 'spirals', 'sp']) {
    assert.ok(t0[k] <= t50[k] && t50[k] <= t100[k], `${k} debe crecer con el nivel`);
    assert.ok(t0[k] < t100[k], `${k} debe ser mayor a nivel 100`);
}
// Efectos que se desbloquean por nivel: runas 20, destellos 40, halo 50, rayos 70, ondas 90
assert.equal(getMeditationTier(19).runes, 0); assert.ok(getMeditationTier(20).runes > 0);
assert.equal(getMeditationTier(39).sparks, 0); assert.ok(getMeditationTier(40).sparks > 0);
assert.equal(getMeditationTier(49).halo, false); assert.equal(getMeditationTier(50).halo, true);
assert.equal(getMeditationTier(69).bolts, false); assert.equal(getMeditationTier(70).bolts, true);
assert.equal(getMeditationTier(89).shock, false); assert.equal(t100.shock, true);
// Paleta violeta → azul → dorado
assert.deepEqual(t0.pal[0], [138, 43, 226]); assert.deepEqual(t50.pal[0], [90, 140, 255]); assert.deepEqual(t100.pal[0], [255, 210, 90]);
// Mismo escalado que medTier() de propuesta-sprites-5.html
const html = fs.readFileSync(new URL('../propuesta-sprites-5.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('const MED_PAL'), html.indexOf('function setMedLv'));
const medTier = new Function(src + '; return medTier;')();
for (const lv of [0, 15, 20, 40, 50, 64, 70, 90, 100]) {
    const p = medTier(lv), g = getMeditationTier(lv);
    for (const k of ['pal', 'ring', 'h', 'sr', 'parts', 'spirals', 'sp', 'runes', 'sparks', 'halo', 'bolts', 'shock']) assert.deepEqual(g[k], p[k], `${k} a nivel ${lv}`);
}
// Recorta valores fuera de rango
assert.deepEqual(getMeditationTier(-5), t0);
assert.deepEqual(getMeditationTier(250), t100);
assert.deepEqual(getMeditationTier(undefined), t0);
// El render usa el nivel de la skill MEDITATE del jugador
const core = fs.readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
assert.match(core, /drawDBZMeditationEffects\(playerScreenPos, ctx, gameState\.player\.skills\?\.MEDITATE/);
console.log('meditationTiers OK');
