// Drago: peinado y color de pelo elegibles, con la copa de hojas siempre presente; otras razas igual
// Ejecutar: node tests/dragoHair.test.mjs
import assert from 'assert';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) { if (k in t) return t[k]; if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }); if (k === 'createRadialGradient') return () => ({ addColorStop() {} }); return () => {}; },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const R = await import('../js/graphics/sprites/RoundSprites.js');

const base = { race: 'drago', class: 'warrior', skinColor: 'light', tunicColor: 'blue' };
const flags = ['long', 'ponytail', 'braids', 'bald', 'buzz', 'mohawk'];
for (const [style, flag] of [['short', null], ['long', 'long'], ['bald', 'bald'], ['ponytail', 'ponytail'], ['braids', 'braids'], ['buzz', 'buzz'], ['crest', 'mohawk']]) {
    const D = R.roundPlayerDef({ ...base, hairStyle: style, hairColor: 'red' });
    assert.strictEqual(D.race, 'drago');
    assert.ok(D.leaf, `drago ${style} sin hojas`);
    for (const f of flags) assert.strictEqual(!!D[f], f === flag, `drago ${style}: ${f}`);
    for (const dir of ['down', 'up', 'left', 'right']) assert.ok(R.roundSprite(D, dir, 32));
}
const red = R.roundPlayerDef({ ...base, hairStyle: 'short', hairColor: 'red' }).hair;
const blond = R.roundPlayerDef({ ...base, hairStyle: 'short', hairColor: 'blonde' }).hair;
assert.notStrictEqual(red, blond, 'el color de pelo del drago debe cambiar');

// Gallotia sigue sin pelo
const L = R.roundPlayerDef({ race: 'gallotia', class: 'warrior', hairStyle: 'long' });
assert.ok(L.bald && !L.long);
console.log('✅ dragoHair.test OK');
