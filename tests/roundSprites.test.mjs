// Propuesta 5 en el juego: muñecos redondeados para jugadores, PNJ y enemigos
// Ejecutar: node tests/roundSprites.test.mjs
import assert from 'assert';

const fills = [];
const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        if (k === 'fillRect') return () => fills.push(t.fillStyle);
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const R = await import('../js/graphics/sprites/RoundSprites.js');
const { generateVersionedCharacterSprites, SPRITE_VERSIONS } = await import('../js/graphics/sprites/versions/index.js');

// La versión actual es la de la propuesta 5; la anterior queda como v3
const cur = generateVersionedCharacterSprites({ race: 'human' }, 32, '');
for (const k of ['player', 'playerUp', 'playerLeft', 'playerRight']) {
    assert.ok(cur[k].round, `${k} es redondeado`);
    assert.ok(cur[k].width >= 32 && cur[k].height >= 32, 'desborda la casilla (armas, sombreros)');
    // Anclaje: el dibujo queda centrado en la casilla con los pies abajo
    assert.strictEqual(cur[k].ay, cur[k].height - 32);
}
assert.ok(SPRITE_VERSIONS.v3, 'los sprites de píxeles siguen como v3');
assert.ok(!generateVersionedCharacterSprites({ race: 'human' }, 32, 'v3').player.round);

// El equipo se dibuja en el muñeco: objetos con rareza (~R~) incluidos
const eq = R.roundPlayerDef({ class: 'WARRIOR' }, { head: 'HELMET_GOLD', body: 'ARMOR_PLATE~R~def2', weapon: 'SWORD_IRON', shield: 'SHIELD' });
assert.strictEqual(eq.hat, 'helm'); assert.strictEqual(eq.plate, 1); assert.strictEqual(eq.item, 'sword'); assert.strictEqual(eq.shield, 1);
const bare = R.roundPlayerDef({ class: 'WARRIOR', tunicColor: 'RED' }, {});
assert.strictEqual(bare.hat, null); assert.strictEqual(bare.item, null); assert.strictEqual(bare.body, '#a63d40', 'camisa del color de la túnica');
// Raza, género y peinado
const dw = R.roundPlayerDef({ race: 'dwarf', gender: 'female', hairStyle: 5, hairColor: 'RED' });
assert.strictEqual(dw.race, 'dwarf'); assert.strictEqual(dw.fem, 1); assert.strictEqual(dw.braids, 1); assert.strictEqual(dw.beard, null);
assert.strictEqual(R.roundPlayerDef({ class: 'mage' }, { weapon: 'STAFF_MAGE' }).act, 'cast');
assert.strictEqual(R.roundPlayerDef({ hairStyle: 7 }).mohawk, 1);
// Misma combinación = mismo canvas (caché)
assert.strictEqual(R.roundPlayerSprite({}, { weapon: 'SWORD' }, 'left'), R.roundPlayerSprite({}, { weapon: 'SWORD' }, 'left'));

// PNJ y enemigos del juego
const world = R.generateRoundWorldSprites(32);
for (const k of ['npc_merchant', 'npc_guard', 'goblin', 'wolf', 'dragon', 'monoloco', 'slime']) assert.ok(world[k]?.round, k);
fills.length = 0; R.roundSprite('bonfire', 'down');
console.log('✅ roundSprites OK');
