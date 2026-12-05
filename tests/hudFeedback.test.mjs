// Feedback de vida del HUD web
// Ejecutar: node tests/hudFeedback.test.mjs
import assert from 'assert';
import fs from 'fs';
import { hpState, barPercent, applyHpFeedback } from '../js/ui/HudFeedback.js';

assert.strictEqual(hpState(100, 100), 'ok');
assert.strictEqual(hpState(50, 100), 'warn');
assert.strictEqual(hpState(25, 100), 'critical');
assert.strictEqual(hpState(0, 100), 'dead');
assert.strictEqual(hpState(5, 0), 'dead');
assert.strictEqual(barPercent(150, 100), 100);
assert.strictEqual(barPercent(-3, 100), 0);
assert.strictEqual(barPercent(5, 0), 0);

// Clases en el root y destello al bajar la vida
const cls = new Set();
const root = { classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)) }, offsetWidth: 0 };
applyHpFeedback(100, 100, false, root);
assert(cls.has('hp-ok') && !cls.has('hp-hit'));
applyHpFeedback(20, 100, false, root);
assert(cls.has('hp-critical') && cls.has('hp-hit') && !cls.has('hp-ok'));
applyHpFeedback(20, 100, true, root);
assert(cls.has('hp-dead'));

// Sin IDs duplicados en index.html (getElementById solo ve el primero)
const ids = [...fs.readFileSync('index.html', 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepStrictEqual(dup, [], 'IDs duplicados: ' + dup.join(', '));
console.log('hudFeedback OK');
