// 🎭 Trampantojo transformado en animal: anda y reposa con la animación de ese animal
// Ejecutar: node tests/shapeshiftAnim.test.mjs
import assert from 'assert';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const R = await import('../js/graphics/sprites/RoundSprites.js');
const A = await import('../js/graphics/renderers/ShapeshiftAnim.js');
const { SHAPESHIFT_ANIMALS } = await import('../js/systems/Shapeshift.js');

const base = R.roundSprite('wolf', 'right', 32);
const wolf = (o = {}) => ({ x: 5, y: 5, facing: 'down', shapeshift: 'animal', shapeshiftAnimal: 'wolf', ...o });

// Quieto: reposo del animal (primer fotograma, sin respirar aún)
const p = wolf();
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 0), R.roundSprite('wolf', 'right', 32, 'idle', 0));

// Se mueve: fotogramas de andar del animal
p.x = 6; p.facing = 'right';
const walking = A.shapeshiftAnimalSprite(p, base, 32, 1000);
const { f } = R.roundAnimState({ moving: true }, 1000);
assert.strictEqual(walking, R.roundSprite('wolf', 'right', 32, 'walk', f), 'anda con su animación');
assert.ok(A.shapeshiftAnimalAnim(p, 1000).moving);

// Las cuatro direcciones: izquierda y derecha giran; arriba y abajo mantienen el último lado
p.x = 5; p.facing = 'left';
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 1100), R.roundSprite('wolf', 'left', 32, 'walk', R.roundAnimState({ moving: true }, 1100).f));
p.y = 4; p.facing = 'up';
assert.strictEqual(A.animalFacing(p), 'left', 'hacia arriba sigue mirando a la izquierda');
assert.strictEqual(A.shapeshiftAnimalAnim(p, 1200).moving, true);
p.y = 5; p.facing = 'down';
assert.strictEqual(A.animalFacing(p), 'left');
p.x = 6; p.facing = 'right';
assert.strictEqual(A.animalFacing(p), 'right');
const moveAt = 1300;
assert.ok(A.shapeshiftAnimalAnim(p, moveAt).moving);

// Al pararse: reposo enseguida, en su primer fotograma (sin paso residual)
const st = A.shapeshiftAnimalAnim(p, moveAt + 400);
assert.strictEqual(st.moving, false);
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, moveAt + 400), R.roundSprite('wolf', 'right', 32, 'idle', 0));

// Otro jugador (online): mismo resultado a partir de su posición
const other = wolf({ facing: 'left', isMoving: () => true });
assert.strictEqual(A.shapeshiftAnimalSprite(other, base, 32, 2000), R.roundSprite('wolf', 'left', 32, 'walk', R.roundAnimState({ moving: true }, 2000).f));

// Sprites antiguos o animal sin fotogramas propios: animación procedural de los animales del mapa
assert.strictEqual(A.shapeshiftAnimalSprite(wolf(), { width: 32, height: 32 }, 32, 0), null);
const camel = wolf({ shapeshiftAnimal: 'camel' });
assert.strictEqual(A.hasRoundAnimalFrames('camel'), false);
A.animateShapeshiftPose(camel, 0);
camel.x = 6; camel.facing = 'right';
A.animateShapeshiftPose(camel, 100);
const moving = A.animateShapeshiftPose(camel, 240);
assert.ok(moving.moving && moving.offsetY < 0, 'galopa al moverse');
assert.strictEqual(moving.facing, 1);
const still = A.animateShapeshiftPose(camel, 100 + 270);
assert.strictEqual(still.moving, false, 'parado: sin galope residual');
assert.strictEqual(still.offsetY, 0);

// Qué animales tienen fotogramas propios (los demás reutilizan la animación procedural)
const missing = SHAPESHIFT_ANIMALS.filter(a => !A.hasRoundAnimalFrames(a));
assert.deepStrictEqual(missing, ['giant_lizard', 'majorera_goat', 'camel']);
for (const a of SHAPESHIFT_ANIMALS.filter(A.hasRoundAnimalFrames)) {
    assert.ok(R.roundSprite(a, 'right', 32, 'walk', 3), `${a} tiene fotogramas de andar`);
}

console.log('✅ shapeshiftAnim: OK');
