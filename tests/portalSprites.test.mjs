// Portales: dibujados en 3/4, centrados y apoyados en su casilla, con luz de noche
// Ejecutar: node tests/portalSprites.test.mjs
import assert from 'assert';

// Contexto falso que registra las coordenadas que se dibujan
const xs = [], ys = [];
const track = (x, y) => { if (Number.isFinite(x)) xs.push(x); if (Number.isFinite(y)) ys.push(y); };
const ctx = new Proxy({ fillStyle: '', strokeStyle: '', lineWidth: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
        if (k === 'fillRect') return (x, y, w, h) => { track(x, y); track(x + w, y + h); };
        if (k === 'moveTo' || k === 'lineTo') return (x, y) => track(x, y);
        if (k === 'ellipse') return (x, y, rx, ry) => { track(x - rx, y - ry); track(x + rx, y + ry); };
        if (k === 'arc') return (x, y, r) => { track(x - r, y - r); track(x + r, y + r); };
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});

const N = await import('../js/graphics/renderers/NightLight.js');
const P = await import('../js/graphics/renderers/PortalRenderer.js');

const S = 32, X = 320, Y = 160;
assert.strictEqual(P.portalStyle({ targetMap: 'dungeon' }), 'dungeon');
assert.strictEqual(P.portalStyle({ targetMap: 'deep_dungeon' }), 'dungeon');
assert.strictEqual(P.portalStyle({ targetMap: 'city' }), 'portal');
assert.strictEqual(P.portalStyle({ targetMap: 'forest' }), 'portal');

for (const targetMap of ['city', 'dungeon']) {
    xs.length = 0; ys.length = 0;
    N.beginLights();
    P.drawPortal(ctx, { type: 'portal', x: 10, y: 5, targetMap }, X, Y, S, 1000, 0);
    // De día no añade luz
    assert.strictEqual(N.getLights().length, 0);
    const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys), minY = Math.min(...ys);
    // Centrado en su casilla (simétrico respecto al centro, con margen para la sombra lateral)
    const mid = (minX + maxX) / 2;
    assert(Math.abs(mid - (X + S / 2)) <= S * 0.06, `${targetMap}: descentrado (${mid})`);
    assert(minX >= X - 1 && maxX <= X + S + 1, `${targetMap}: se sale de la casilla en horizontal`);
    // Apoyado en el suelo de la casilla: no baja de ella y llega cerca del borde inferior
    assert(maxY <= Y + S + 0.5, `${targetMap}: baja de la casilla`);
    assert(maxY >= Y + S * 0.9, `${targetMap}: flota sobre la casilla`);
    // Alzado en 3/4: crece hacia arriba como farolas o faros, sin pasar de ~1/3 de casilla
    assert(minY < Y + S * 0.2 && minY >= Y - S * 0.4, `${targetMap}: altura inesperada (${minY - Y})`);

    // De noche ilumina su entorno, centrado en el portal
    N.beginLights();
    P.drawPortal(ctx, { type: 'portal', x: 10, y: 5, targetMap }, X, Y, S, 1000, 1);
    const L = N.getLights();
    assert.strictEqual(L.length, 1, `${targetMap}: debe dar luz de noche`);
    assert.strictEqual(L[0].x, X + S / 2);
    assert(L[0].y > Y - S && L[0].y < Y + S && L[0].r > S);
}

console.log('✅ portalSprites: portales centrados, anclados y con luz de noche');
