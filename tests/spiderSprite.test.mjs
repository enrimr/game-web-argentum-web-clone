// Araña: cuerpo en dos partes, ocho patas abiertas, ojos que brillan; centrada y apoyada en su casilla
// Ejecutar: node tests/spiderSprite.test.mjs
import assert from 'assert';

let rects = [];
const mkCtx = () => new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        if (k === 'fillRect') return (x, y, w, h) => rects.push({ x, y, w, h, c: t.fillStyle });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => { const ctx = mkCtx(); return { width: 0, height: 0, getContext: () => ctx }; } };

const { roundSprite } = await import('../js/graphics/sprites/RoundSprites.js');
const W = 36, H = 26, GROUND = H - 3;

for (const [anim, n] of [['idle', 4], ['walk', 6], ['act', 6]]) {
    for (let f = 0; f < n; f++) {
        rects = [];
        const sp = roundSprite('spider', 'right', 32, anim, f);
        assert.ok(sp && sp.round, `${anim}${f}: se genera`);
        assert.strictEqual(sp.width, W); assert.strictEqual(sp.height, H);
        const xs = rects.flatMap(r => [r.x, r.x + r.w]), ys = rects.flatMap(r => [r.y, r.y + r.h]);
        assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= W, `${anim}${f}: no se sale por los lados`);
        assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= H, `${anim}${f}: no se sale por arriba ni abajo`);
        // Patas abiertas a ambos lados del centro y apoyadas en el suelo
        assert.ok(Math.min(...xs) <= W / 2 - 12 && Math.max(...xs) >= W / 2 + 12, `${anim}${f}: patas abiertas`);
        assert.ok(Math.max(...ys) >= GROUND, `${anim}${f}: apoyada en el suelo`);
        // Ojos rojos y marca del abdomen
        assert.ok(rects.some(r => r.c === '#ff4458'), `${anim}${f}: tiene ojos`);
        assert.ok(rects.some(r => r.c === '#d8405a'), `${anim}${f}: marca de reloj de arena`);
    }
}
// Los ojos dan algo de luz de noche, en la cabeza (delante, a la derecha del centro)
const sp = roundSprite('spider', 'right', 32, 'idle', 0);
assert.ok(sp.lt && sp.lt.x > W / 2 && sp.lt.y < GROUND, 'luz de los ojos');
assert.ok(roundSprite('spider', 'left', 32, 'idle', 0).lt.x < W / 2, 'mirando a la izquierda la luz se voltea');
console.log('✓ spiderSprite');
