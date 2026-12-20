// Sprites sin túnica (ropa interior / desnudo): opción de apariencia aún sin uso en el juego
// Ejecutar: node tests/bareBodySprites.test.mjs
import assert from 'assert';

// Canvas mínimo que registra los fillRect con su color
const calls = [];
const ctx = new Proxy({ fillStyle: '' }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'fillRect') return (...a) => calls.push([t.fillStyle, ...a]);
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const { generateCustomCharacterSprites, normalizeOutfit, BODY_OUTFITS } = await import('../js/graphics/sprites/CustomCharacterSprites.js');

assert.deepStrictEqual(BODY_OUTFITS, ['tunic', 'underwear', 'nude']);
assert.strictEqual(normalizeOutfit('NUDE'), 'nude');
assert.strictEqual(normalizeOutfit('underwear'), 'underwear');
assert.strictEqual(normalizeOutfit(undefined), 'tunic');
assert.strictEqual(normalizeOutfit('bikini'), 'tunic');

const colors = (appearance) => { calls.length = 0; generateCustomCharacterSprites(appearance, 32); return new Set(calls.map(c => c[0])); };
const base = { race: 'human', skinColor: 'LIGHT', tunicColor: 'RED' };
const tunic = colors(base);
const nude = colors({ ...base, outfit: 'nude' });
const under = colors({ ...base, outfit: 'underwear' });
const tunicHex = [...tunic].find(c => !nude.has(c));
assert.ok(tunicHex, 'la túnica tiene un color que no aparece desnudo');
assert.ok(!under.has(tunicHex), 'en ropa interior no se pinta la túnica');
assert.ok(under.has('#e8e0cc'), 'la ropa interior se pinta');
assert.ok(!nude.has('#e8e0cc'), 'desnudo no lleva ropa interior');

// Mujer en ropa interior: calzón + banda de pecho (dos franjas por dirección)
const count = (appearance) => { calls.length = 0; generateCustomCharacterSprites(appearance, 32); return calls.filter(c => c[0] === '#e8e0cc').length; };
assert.strictEqual(count({ ...base, outfit: 'underwear' }), 4);
assert.strictEqual(count({ ...base, outfit: 'underwear', gender: 'female' }), 8);
assert.strictEqual(count({ ...base, outfit: 'underwear', gender: 2 }), 8);

console.log('bareBodySprites OK');
