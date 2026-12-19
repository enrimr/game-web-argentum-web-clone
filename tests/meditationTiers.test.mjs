import assert from 'assert';
import fs from 'fs';
import { getMeditationTier } from '../js/graphics/renderers/MeditationTiers.js';

const t0 = getMeditationTier(0), t50 = getMeditationTier(50), t100 = getMeditationTier(100);
// Crece de forma monótona con el nivel
for (const k of ['spirals', 'spiralHeight', 'spiralRadius', 'auraRadius', 'sparkles']) {
    assert.ok(t0[k] <= t50[k] && t50[k] <= t100[k], `${k} debe crecer con el nivel`);
    assert.ok(t0[k] < t100[k], `${k} debe ser mayor a nivel 100`);
}
// Efectos extra que se desbloquean
assert.equal(t0.groundRing, false); assert.equal(getMeditationTier(20).groundRing, true);
assert.equal(t0.sparkles, 0); assert.ok(getMeditationTier(40).sparkles > 0);
assert.equal(getMeditationTier(69).lightning, false); assert.equal(getMeditationTier(70).lightning, true);
assert.equal(getMeditationTier(89).shockwave, false); assert.equal(t100.shockwave, true);
// Recorta valores fuera de rango
assert.deepEqual(getMeditationTier(-5), t0);
assert.deepEqual(getMeditationTier(250), t100);
assert.deepEqual(getMeditationTier(undefined), t0);
// El render usa el nivel de la skill MEDITATE del jugador
const core = fs.readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
assert.match(core, /drawDBZMeditationEffects\(playerScreenPos, ctx, gameState\.player\.skills\?\.MEDITATE/);
console.log('meditationTiers OK');
