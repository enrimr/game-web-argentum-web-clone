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
const wolf = (o = {}) => ({ x: 5, y: 5, facing: 'right', shapeshift: 'animal', shapeshiftAnimal: 'wolf', ...o });

// Quieto: reposo del animal (primer fotograma, sin respirar aún)
const p = wolf();
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 0), R.roundSprite('wolf', 'right', 32, 'idle', 0));

// Se mueve: fotogramas de andar del animal
p.x = 6; p.facing = 'right';
const walking = A.shapeshiftAnimalSprite(p, base, 32, 1000);
const { f } = R.roundAnimState({ moving: true }, 1000);
assert.strictEqual(walking, R.roundSprite('wolf', 'right', 32, 'walk', f), 'anda con su animación');
assert.ok(A.shapeshiftAnimalAnim(p, 1000).moving);

// Las cuatro direcciones: el lobo tiene vista de frente y de espaldas
p.x = 5; p.facing = 'left';
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 1100), R.roundSprite('wolf', 'left', 32, 'walk', R.roundAnimState({ moving: true }, 1100).f));
p.y = 4; p.facing = 'up';
assert.strictEqual(A.animalFacing(p), 'up', 'hacia arriba: de espaldas');
assert.strictEqual(A.shapeshiftAnimalAnim(p, 1200).moving, true);
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 1200), R.roundSprite('wolf', 'up', 32, 'walk', R.roundAnimState({ moving: true }, 1200).f), 'anda hacia arriba');
p.y = 5; p.facing = 'down';
assert.strictEqual(A.animalFacing(p), 'down', 'hacia abajo: de frente');
assert.strictEqual(A.shapeshiftAnimalSprite(p, base, 32, 1250), R.roundSprite('wolf', 'down', 32, 'walk', R.roundAnimState({ moving: true }, 1250).f), 'anda hacia abajo');
assert.notStrictEqual(R.roundSprite('wolf', 'down', 32), R.roundSprite('wolf', 'right', 32));
// Animales que solo existen de perfil (pájaro): arriba/abajo mantienen el último lado
const bird = wolf({ shapeshiftAnimal: 'bird', facing: 'left' });
assert.strictEqual(A.animalFacing(bird), 'left');
bird.facing = 'up';
assert.strictEqual(A.animalFacing(bird), 'left', 'pájaro hacia arriba sigue de perfil');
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
// Animal sin fotogramas propios: animación procedural de los animales del mapa
const blob = wolf({ shapeshiftAnimal: 'not_an_animal' });
assert.strictEqual(A.hasRoundAnimalFrames('not_an_animal'), false);
A.animateShapeshiftPose(blob, 0);
blob.x = 6; blob.facing = 'right';
A.animateShapeshiftPose(blob, 100);
const moving = A.animateShapeshiftPose(blob, 240);
assert.ok(moving.moving, 'se anima al moverse');
assert.strictEqual(moving.facing, 1);
const still = A.animateShapeshiftPose(blob, 100 + 270);
assert.strictEqual(still.moving, false, 'parado: sin paso residual');
assert.strictEqual(still.offsetY, 0);

// Todos los animales del Trampantojo tienen fotogramas propios (camello, cabra majorera y lagarto incluidos)
assert.deepStrictEqual(SHAPESHIFT_ANIMALS.filter(a => !A.hasRoundAnimalFrames(a)), []);
for (const a of SHAPESHIFT_ANIMALS) {
    assert.ok(R.roundSprite(a, 'right', 32, 'walk', 3), `${a} tiene fotogramas de andar`);
    assert.ok(R.roundSprite(a, 'left', 32, 'idle', 2), `${a} tiene fotogramas de reposo`);
}
for (const a of ['camel', 'majorera_goat', 'giant_lizard']) {
    assert.ok(R.ROUND_MOBS.includes(a), `${a} usa el mismo dibujo como animal del mapa`);
    const c = wolf({ shapeshiftAnimal: a }), b = R.roundSprite(a, 'right', 32);
    assert.strictEqual(A.shapeshiftAnimalSprite(c, b, 32, 0), R.roundSprite(a, 'right', 32, 'idle', 0), `${a} quieto: reposo`);
    c.x = 6; c.facing = 'left';
    assert.strictEqual(A.shapeshiftAnimalSprite(c, b, 32, 5000), R.roundSprite(a, 'left', 32, 'walk', R.roundAnimState({ moving: true }, 5000).f), `${a} anda`);
    assert.strictEqual(A.shapeshiftAnimalSprite(c, b, 32, 5400), R.roundSprite(a, 'left', 32, 'idle', 0), `${a} al pararse: reposo enseguida`);
}

console.log('✅ shapeshiftAnim: OK');
