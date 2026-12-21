// Versiones de sprites de personaje (un admin fija una a un jugador para vídeos comparativos)
// Ejecutar: node tests/spriteVersions.test.mjs
import assert from 'assert';

// Canvas falso: registra las llamadas de dibujo para comparar versiones
globalThis.document = {
    createElement() {
        const ops = [];
        const ctx = new Proxy({}, {
            get: (t, k) => (k in t ? t[k] : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w * h * 4) || 0) }) : (...a) => { ops.push([k, ...a]); }),
            set: (t, k, v) => { ops.push(['=' + String(k), v]); t[k] = v; return true; },
        });
        return { ops, width: 0, height: 0, getContext: () => ctx };
    },
};

const { SPRITE_VERSIONS, resolveSpriteVersion, generateVersionedCharacterSprites, CURRENT_SPRITE_VERSION } =
    await import('../js/graphics/sprites/versions/index.js');
const { updatePlayerSprites } = await import('../js/graphics/SpriteGenerator.js');

assert.deepStrictEqual(Object.keys(SPRITE_VERSIONS).sort(), ['current', 'v1', 'v2', 'v3']);
assert.strictEqual(resolveSpriteVersion('v1'), 'v1');
assert.strictEqual(resolveSpriteVersion(''), CURRENT_SPRITE_VERSION);
assert.strictEqual(resolveSpriteVersion(undefined), CURRENT_SPRITE_VERSION);
assert.strictEqual(resolveSpriteVersion('v99'), CURRENT_SPRITE_VERSION);
assert.strictEqual(resolveSpriteVersion('toString'), CURRENT_SPRITE_VERSION);

const look = { race: 'human', skinColor: 'light', tunicColor: 'red', hairColor: 'blonde', hairStyle: 2 };
const sig = v => JSON.stringify(generateVersionedCharacterSprites(look, 32, v).player.ops);
const byVersion = Object.fromEntries(Object.keys(SPRITE_VERSIONS).map(v => [v, generateVersionedCharacterSprites(look, 32, v)]));
for (const [v, set] of Object.entries(byVersion)) {
    for (const k of ['player', 'playerUp', 'playerLeft', 'playerRight']) assert.ok(set[k]?.ops?.length, `${v}.${k}`);
}
// Cada versión dibuja distinto y desconocida = actual
assert.notStrictEqual(sig('v1'), sig('v2'));
assert.notStrictEqual(sig('v2'), sig('current'));
assert.strictEqual(sig('v99'), sig('current'));

// El propio jugador también respeta la versión asignada
const own = updatePlayerSprites({ other: 1 }, { ...look, spriteVersion: 'v2' }, 32);
assert.strictEqual(JSON.stringify(own.player.ops), sig('v2'));
assert.strictEqual(own.other, 1);

console.log('✅ spriteVersions OK');
