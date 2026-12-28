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
// Luz nocturna: igual que setMedLv() de la propuesta 5
const lsrc = html.slice(html.indexOf('function setMedLv'), html.indexOf('function vid('));
for (const lv of [0, 30, 50, 75, 100]) {
    const STS = { med: { li: {} } }, ST = {};
    new Function('medTier', 'STS', 'ST', lsrc + '; setMedLv(' + lv + ');')(medTier, STS, ST);
    const L = getMeditationTier(lv).light;
    for (const k of ['r', 'i', 'c']) assert.deepEqual(L[k], STS.med.li[k], `luz ${k} a nivel ${lv}`);
}
assert.ok(t100.light.r > t0.light.r && t100.light.i > t0.light.i, 'la luz crece con el nivel');
assert.equal(t100.light.r, 68); assert.equal(t0.light.r, 28); assert.deepEqual(t100.light.c, t100.pal[2]);
const fx = fs.readFileSync(new URL('../js/graphics/renderers/EffectRenderers.js', import.meta.url), 'utf8');
assert.match(fx, /export function addMeditationLight[\s\S]*?addLight\(/);
// La luz del jugador se registra antes de la capa de noche; la de los demás también
assert.ok(core.indexOf("layer('meditationLight'") < core.indexOf("layer('renderNightLight'"));
assert.match(core, /addMeditationLight\(screenPos, player\.meditation\.level\)/);
console.log('meditationTiers OK');
// Visibilidad a nivel bajo: refuerzo máximo a nivel 0, decrece con el nivel y desaparece desde 40
assert.equal(t0.vis, 1); assert.ok(getMeditationTier(20).vis > 0 && getMeditationTier(20).vis < 1);
for (const lv of [40, 50, 70, 100]) assert.equal(getMeditationTier(lv).vis, 0, `sin refuerzo a nivel ${lv}`);
assert.match(fx, /const P = V \? M\.pal\.map/, 'el refuerzo aclara la paleta solo si vis > 0');
console.log('meditationTiers vis OK');
