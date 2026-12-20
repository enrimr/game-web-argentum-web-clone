// Sprites sin túnica (desnudo): opción de apariencia aún sin uso en el juego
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

assert.deepStrictEqual(BODY_OUTFITS, ['tunic', 'nude']);
assert.strictEqual(normalizeOutfit('NUDE'), 'nude');
assert.strictEqual(normalizeOutfit('underwear'), 'tunic', 'la ropa interior ya no existe');
assert.strictEqual(normalizeOutfit(undefined), 'tunic');

const colors = (appearance) => { calls.length = 0; generateCustomCharacterSprites(appearance, 32); return new Set(calls.map(c => c[0])); };
const base = { race: 'human', skinColor: 'LIGHT', tunicColor: 'RED' };
const tunic = colors(base);
const nude = colors({ ...base, outfit: 'nude' });
const tunicHex = [...tunic].find(c => !nude.has(c));
assert.ok(tunicHex, 'la túnica tiene un color que no aparece desnudo');
assert.deepStrictEqual([...colors({ ...base, outfit: 'underwear' })], [...tunic], "'underwear' se pinta como la túnica de siempre");

console.log('bareBodySprites OK');
