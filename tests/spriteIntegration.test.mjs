// Sprites del mapa sobre su suelo real (pino canario, drago, árboles en pómez/ceniza/camino) y
// monstruos con vista propia de frente y de espaldas (lagarto, cuadrúpedos, araña, escorpión)
// Ejecutar: node tests/spriteIntegration.test.mjs
import assert from 'assert';

let rects = [];
const mkCtx = () => new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        if (k === 'fillRect') return (x, y, w, h) => rects.push({ x, y, w, h, c: t.fillStyle });
        if (k === 'drawImage') return (img) => rects.push({ img });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => { const ctx = mkCtx(); return { width: 32, height: 32, getContext: () => ctx }; } };

const { getCozyNatureSprite } = await import('../js/graphics/sprites/CozyNature.js');
const { TILES } = await import('../js/world/TileTypes.js');
const { roundSprite, roundMobSprite } = await import('../js/graphics/sprites/RoundSprites.js');
const { getEnemyPose, directionOf } = await import('../js/graphics/renderers/EnemyAnimator.js');

// ── Suelo bajo la flora: el de alrededor, no un cuadro de hierba ──
const tag = name => Object.assign({ width: 32, height: 32 }, { name });
const sprites = {
    cozyStones: [], bigTrees: [tag('big')], canaryPine: tag('pine'), drago: tag('drago'), cardon: tag('cardon'), tabaiba: tag('tabaiba'),
    grassVariants: [tag('grass')], pumiceVariants: [tag('pumice')], pathVariants: [tag('path')], sandVariants: [tag('sand')], ashVariants: [tag('ash')],
};
const { PUMICE: U, GRASS: G, PATH: P, ASH: A, CANARY_PINE: C, TREE: T, CARDON: D } = TILES;
const layers = f => { rects = []; return f(); };
const drawn = () => rects.filter(r => r.img).map(r => r.img.name);
layers(() => getCozyNatureSprite(sprites, [[U, U, U], [U, C, U], [U, U, U]], C, 1, 1, 32));
assert.deepStrictEqual(drawn(), ['pumice', 'pine'], 'pino canario en la pómez: sobre pómez');
layers(() => getCozyNatureSprite(sprites, [[G, G, G], [G, C, P], [G, G, G]], C, 1, 1, 32));
assert.deepStrictEqual(drawn(), ['grass', 'pine'], 'pino canario en el prado: sobre hierba');
layers(() => getCozyNatureSprite(sprites, [[A, A, A], [A, D, A], [A, A, A]], D, 1, 1, 32));
assert.deepStrictEqual(drawn(), ['ash', 'cardon'], 'cardón en la ceniza: sobre ceniza');
assert.strictEqual(getCozyNatureSprite(sprites, [[U, U, U], [U, T, U], [U, U, U]], T, 1, 1, 32).name, 'pumice', 'árbol grande en la pómez');
assert.strictEqual(getCozyNatureSprite(sprites, [[P, P, P], [T, T, T], [P, P, P]], T, 1, 1, 32).name, 'path', 'hilera de árboles junto al camino');
assert.strictEqual(getCozyNatureSprite(sprites, [[T, T, T], [T, T, T], [T, T, T]], T, 1, 1, 32).name, 'grass', 'bosque cerrado: hierba');

// ── Monstruos en las cuatro direcciones ──
const draw = (id, dir) => { rects = []; const sp = roundSprite(id, dir, 32); return { sp, sig: rects.filter(r => !r.img).map(r => `${r.x},${r.y},${r.w},${r.h},${r.c}`).join('|') }; };
for (const id of ['giant_lizard', 'wolf', 'bear', 'lion', 'horse', 'cow', 'sheep', 'camel', 'majorera_goat', 'mountain_goat', 'spider', 'scorpion', 'wyrmling', 'dragon', 'magma_dragon', 'great_dragon']) {
    const views = Object.fromEntries(['right', 'down', 'up'].map(d => [d, draw(id, d)]));
    for (const [d, { sp, sig }] of Object.entries(views)) {
        assert.ok(sp && sp.round, `${id} ${d}: se genera`);
        const fills = sig.split('|').filter(Boolean).map(s => s.split(',').map(Number));
        assert.ok(fills.length > 20, `${id} ${d}: tiene dibujo`);
        const xs = fills.flatMap(([x, , w]) => [x, x + w]), ys = fills.flatMap(([, y, , h]) => [y, y + h]);
        assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= sp.width, `${id} ${d}: no se sale por los lados`);
        assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= sp.height, `${id} ${d}: no se sale por arriba ni abajo`);
        // Apoyado en el suelo (las patas llegan a la línea de los pies, 3 px sobre el borde)
        assert.ok(Math.max(...ys) >= sp.height - 5, `${id} ${d}: apoyado en el suelo`);
        // Centrado en la casilla: el dibujo de frente/espaldas es simétrico respecto al ancla
        if (d !== 'right') {
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
            assert.ok(Math.abs(cx - sp.width / 2) <= 3, `${id} ${d}: centrado (${cx} vs ${sp.width / 2})`);
        }
    }
    assert.notStrictEqual(views.down.sig, views.right.sig, `${id}: de frente no es el perfil`);
    assert.notStrictEqual(views.up.sig, views.right.sig, `${id}: de espaldas no es el perfil`);
    assert.notStrictEqual(views.up.sig, views.down.sig, `${id}: de frente y de espaldas son distintos`);
}

// Los que solo existen de perfil (murciélago, slime...) siguen de lado al ir arriba/abajo, mirando a su lado
assert.strictEqual(roundMobSprite('bat', undefined, 'up', -1, 32), roundSprite('bat', 'left', 32));
assert.strictEqual(roundMobSprite('bat', undefined, 'down', 1, 32), roundSprite('bat', 'right', 32));
// Humanoides: de espaldas al subir; sin moverse aún, de frente
assert.strictEqual(roundMobSprite('goblin', undefined, 'up', 1, 32), roundSprite('goblin', 'up', 32));
assert.strictEqual(roundMobSprite('goblin', undefined, null, 1, 32), roundSprite('goblin', 'down', 32));
assert.strictEqual(roundMobSprite('giant_lizard', undefined, 'down', 1, 32), roundSprite('giant_lizard', 'down', 32));
// Dragones: de frente al bajar y de espaldas al subir; sin moverse aún, de perfil
assert.strictEqual(roundMobSprite('dragon', undefined, 'down', -1, 32), roundSprite('dragon', 'down', 32));
assert.strictEqual(roundMobSprite('great_dragon', undefined, 'up', 1, 32), roundSprite('great_dragon', 'up', 32));
assert.strictEqual(roundMobSprite('dragon', undefined, null, -1, 32), roundSprite('dragon', 'left', 32));
assert.strictEqual(roundMobSprite('magma_dragon', undefined, 'right', 1, 32), roundSprite('magma_dragon', 'right', 32));
assert.strictEqual(roundMobSprite('giant_lizard', undefined, null, -1, 32), roundSprite('giant_lizard', 'left', 32));

// ── El animador recuerda hacia dónde camina ──
assert.strictEqual(directionOf(0, -1), 'up'); assert.strictEqual(directionOf(0, 1), 'down');
assert.strictEqual(directionOf(-1, 0), 'left'); assert.strictEqual(directionOf(1, 1), 'right');
const key = 'lizard-test';
assert.strictEqual(getEnemyPose(key, 5, 5, 10, 0, 'giant_lizard').dir, null);
assert.strictEqual(getEnemyPose(key, 5, 4, 10, 1000, 'giant_lizard').dir, 'up');
assert.strictEqual(getEnemyPose(key, 5, 5, 10, 2000, 'giant_lizard').dir, 'down');
assert.strictEqual(getEnemyPose(key, 4, 5, 10, 3000, 'giant_lizard').dir, 'left');
assert.strictEqual(getEnemyPose(key, 4, 5, 10, 4000, 'giant_lizard').dir, 'left', 'quieto: conserva la dirección');

console.log('✅ spriteIntegration tests OK');
