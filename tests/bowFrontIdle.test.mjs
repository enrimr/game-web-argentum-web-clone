// Arcos de frente en reposo: se sostienen en vertical al costado y se ven (antes, cruzados delante del pecho, no se distinguían)
// Ejecutar: node tests/bowFrontIdle.test.mjs
import assert from 'assert';

let rects = [];
const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        if (k === 'fillRect') return (x, y, w, h) => rects.push({ c: t.fillStyle, x, y, w, h });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const R = await import('../js/graphics/sprites/RoundSprites.js');
const { BASE_ITEM_TYPES } = await import('../js/systems/ItemTypes.js');

const bows = Object.keys(BASE_ITEM_TYPES).filter(k => BASE_ITEM_TYPES[k].sprite === 'bow' || /^BOW|ARCO/.test(k));
assert.ok(bows.includes('ARCO_TEJO_BRETON') && bows.includes('BOW'), 'incluye el arco bretón y el arco básico');
let n = 0;
for (const w of bows) {
    const D = R.roundPlayerDef({ class: 'ARCHER' }, { weapon: w });
    if (D.item !== 'bow') continue;
    n++;
    const wood = (D.bowCol || '#8b5a2b').toLowerCase();
    for (const [anim, f] of [['idle', 0], ['idle', 2], ['walk', 1]]) {
        rects = [];
        R.roundSprite(D, 'down', 32, anim, f);
        const px = rects.filter(r => String(r.c).toLowerCase() === wood);
        assert.ok(px.length >= 10, `${w} ${anim}${f}: el arco se pinta de frente`);
        const ys = px.map(r => r.y), xs = px.map(r => r.x);
        const h = Math.max(...ys) - Math.min(...ys), wd = Math.max(...xs) - Math.min(...xs);
        assert.ok(h > wd * 2, `${w} ${anim}${f}: arco en vertical (alto ${h}, ancho ${wd})`);
    }
}
assert.ok(n >= 4, `arcos comprobados: ${n}`);
console.log(`✅ bowFrontIdle: ${n} arcos visibles de frente en reposo`);
