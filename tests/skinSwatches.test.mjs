// Muestras de piel del creador = color real del muñeco según la raza
import assert from 'node:assert';
const { roundSkinHex, roundPlayerDef } = await import('../js/graphics/sprites/RoundSprites.js');
const { SKIN_COLORS, RACES } = await import('../js/systems/CharacterManager.js');

for (const race of Object.values(RACES).map(r => r.id)) {
    for (const { id } of Object.values(SKIN_COLORS)) {
        assert.strictEqual(roundSkinHex(race, id), roundPlayerDef({ race, skinColor: id }).skin, `${race}/${id}`);
    }
}
assert.notStrictEqual(roundSkinHex('human', 'light'), roundSkinHex('triton', 'light'), 'cada raza tiene sus tonos');
console.log('skinSwatches OK');
for (const { id } of Object.values(SKIN_COLORS)) {
    assert.strictEqual(roundSkinHex('dwarf', id), roundSkinHex('human', id), `enano = humano (${id})`);
}
assert.notStrictEqual(roundSkinHex('dwarf', 'dark'), roundSkinHex('dwarf', 'tan'), 'el enano tiene tono oscuro');
