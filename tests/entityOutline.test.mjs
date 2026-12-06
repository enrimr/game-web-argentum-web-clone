// Contorno de personajes y texto con borde
// Ejecutar: node tests/entityOutline.test.mjs
import assert from 'assert';
import { OUTLINE_OFFSETS, drawOutlinedText, drawGroundShadow } from '../js/graphics/renderers/EntityOutline.js';

assert.strictEqual(OUTLINE_OFFSETS.length, 8);
assert(OUTLINE_OFFSETS.every(([dx, dy]) => Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx || dy)));

const calls = [];
const ctx = new Proxy({}, {
    get: (t, k) => k in t ? t[k] : (...a) => calls.push([k, ...a]),
    set: (t, k, v) => { t[k] = v; calls.push(['set', k, v]); return true; }
});
drawOutlinedText(ctx, 'Pepe', 10, 20);
const names = calls.map(c => c[0]);
assert(names.indexOf('strokeText') < names.indexOf('fillText'), 'el borde se dibuja antes del relleno');
assert(calls.some(c => c[0] === 'set' && c[1] === 'lineWidth' && c[2] >= 2));
calls.length = 0;
drawOutlinedText(ctx, '', 0, 0);
assert(!calls.some(c => c[0] === 'fillText'));
drawGroundShadow(ctx, 0, 0, 32);
assert(calls.some(c => c[0] === 'ellipse'));
console.log('entityOutline OK');
