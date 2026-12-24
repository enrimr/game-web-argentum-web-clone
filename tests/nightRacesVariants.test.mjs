// Luz de noche, razas tritón/gallotia, variantes redondas y vista previa de personaje
// Ejecutar: node tests/nightRacesVariants.test.mjs
import assert from 'assert';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => { const d = new Uint8ClampedArray(w * h * 4); d[(Math.floor(h / 2) * w + Math.floor(w / 2)) * 4 + 3] = 255; return { data: d }; };
        if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const N = await import('../js/graphics/renderers/NightLight.js');
const R = await import('../js/graphics/sprites/RoundSprites.js');
const { RACES } = await import('../js/systems/CharacterManager.js');

// Ciclo: de día no oscurece, de noche sí, y el atardecer queda en medio
const D = N.DAY_MS;
assert.strictEqual(N.getDaylight(0, null), 1);
assert.strictEqual(N.getDaylight(D * 0.75, null), 0);
const dusk = N.getDaylight(D * 0.6, null);
assert.ok(dusk > 0 && dusk < 1);
assert.deepStrictEqual(N.ambientFor(1), [255, 255, 255]);
assert.deepStrictEqual(N.ambientFor(0), N.NIGHT_AMBIENT);

// Lo que brilla registra su luz: hoguera, gólem, mago con bastón; un goblin no
N.beginLights();
const fire = R.roundSprite('bonfire', 'down', 32);
assert.ok(fire.lt && fire.lt.r > 40, 'la hoguera tiene luz');
N.addSpriteLight(fire, 100, 50);
assert.strictEqual(N.getLights().length, 1);
assert.ok(Math.abs(N.getLights()[0].x - (100 + fire.lt.x)) < 1e-9);
assert.ok(R.roundSprite('cave_golem', 'down', 32).lt);
assert.ok(!R.roundSprite('goblin', 'down', 32).lt, 'el goblin no brilla');
const mage = R.roundPlayerDef({ class: 'mage' }, { weapon: 'STAFF_MAGE' });
assert.ok(mage.light, 'el bastón de mago ilumina');
assert.ok(!R.roundPlayerDef({ class: 'warrior' }).light, 'un humano sin orbe no ilumina');
assert.ok(R.roundPlayerDef({ class: 'warrior', race: 'creature' }).light, 'la criatura brilla');
// Volteado: la luz cambia de lado
N.beginLights(); N.addSpriteLight({ width: 40, lt: { x: 30, y: 5, r: 10, i: 1, c: [1, 2, 3] } }, 0, 0, true);
assert.strictEqual(N.getLights()[0].x, 10);

// Razas nuevas en el juego y en el muñeco
assert.strictEqual(RACES.TRITON.id, 'triton');
assert.strictEqual(RACES.GALLOTIA.id, 'gallotia');
const tri = R.roundPlayerDef({ race: 'triton', class: 'warrior' });
assert.strictEqual(tri.race, 'triton');
assert.ok(tri.fin && tri.light, 'tritón con aletas y brillo');
const gal = R.roundPlayerDef({ race: 'gallotia', class: 'archer', hairStyle: 'long' });
assert.strictEqual(gal.race, 'lizard');
assert.ok(gal.scale && gal.bald && !gal.long, 'gallotia con escamas y sin pelo');

// Variantes del servidor en el estilo redondo
assert.strictEqual(R.roundVariantId('horse', 1), 'horse#1');
assert.strictEqual(R.SP['horse#1'].fur, '#2a2420');
assert.strictEqual(R.roundVariantId('bird', 8), 'bird#1');
assert.strictEqual(R.SP['bird#1'].col, '#c02828');
assert.strictEqual(R.roundVariantId('goblin', 2), 'goblin');
const hv = R.roundVariantSprite('horse', 3, 32);
assert.ok(hv && hv.round && hv !== R.roundVariantSprite('horse', 0, 32));

// Vista previa: césped del juego de fondo y muñeco a escala fija (no ajustada a su tamaño)
const previewDraws = (race, cls, size = 96) => {
    const draws = [];
    const pc = { width: size, height: size, getContext: () => ({ clearRect() {}, drawImage: (...a) => draws.push(a), set imageSmoothingEnabled(v) {}, set globalAlpha(v) {}, set filter(v) {} }) };
    assert.ok(R.drawRoundPreview(pc, { race, class: cls }));
    return draws;
};
const draws = previewDraws('triton', 'mage');
assert.ok(draws.length > 1, 'césped + muñeco');
assert.strictEqual(draws[0][3], 64, 'casilla de césped a escala 2');
const scaleOf = d => { const [sp, , , w] = d[d.length - 1]; return w / sp.width; };
assert.strictEqual(scaleOf(draws), 2, 'escala fija ×2 en 96px');
for (const [race, cls] of [['human', 'warrior'], ['dwarf', 'cleric'], ['creature', 'archer']]) assert.strictEqual(scaleOf(previewDraws(race, cls)), 2);
assert.strictEqual(scaleOf(previewDraws('human', 'mage', 48)), 1, 'escala ×1 en 48px');

console.log('✅ nightRacesVariants OK');
