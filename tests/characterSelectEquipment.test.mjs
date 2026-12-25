// Selección de personaje: cada muñeco se pinta con el equipo guardado en el servidor
// Ejecutar: node tests/characterSelectEquipment.test.mjs
import assert from 'assert';
import { readFileSync } from 'fs';
import { equipmentFromServer } from '../js/systems/CharacterFormat.js';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) { if (k in t) return t[k]; if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }); if (k === 'createRadialGradient') return () => ({ addColorStop() {} }); return () => {}; },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const R = await import('../js/graphics/sprites/RoundSprites.js');

// Formato del servidor (helmet/armor) -> capas del juego (head/body)
const saved = { weapon: 'SWORD_IRON', shield: 'SHIELD_IRON', helmet: 'HELMET_FULL', armor: 'ARMOR_PLATE', ring: null };
const eq = equipmentFromServer(saved);
assert.deepStrictEqual([eq.weapon, eq.shield, eq.head, eq.body], ['SWORD_IRON', 'SHIELD_IRON', 'HELMET_FULL', 'ARMOR_PLATE']);

const look = { race: 'drago', class: 'warrior', skinColor: 'light', tunicColor: 'blue', hairStyle: 'long', hairColor: 'red' };
const naked = R.roundPlayerDef(look, equipmentFromServer({}));
const geared = R.roundPlayerDef(look, eq);
assert.strictEqual(geared.item, 'sword');
assert.strictEqual(geared.hat, 'helm');
assert.ok(geared.plate && geared.shield, 'armadura y escudo');
assert.ok(geared.leaf && geared.long, 'Drago con equipo conserva hojas y peinado');
assert.ok(!naked.hat && !naked.plate && !naked.shield, 'sin equipo igual que antes');
assert.deepStrictEqual(naked, R.roundPlayerDef(look), 'sin equipo = aspecto base');
// Elfo calvo por defecto sigue calvo con equipo
const elf = R.roundPlayerDef({ race: 'elf', class: 'warrior', hairStyle: 'bald' }, eq);
assert.ok(elf.bald && elf.hat === 'helm');

// La lista de personajes pasa el equipo guardado al muñeco
const src = readFileSync(new URL('../js/ui/LoginScreen.js', import.meta.url), 'utf8');
const render = src.slice(src.indexOf('renderCharactersList() {'), src.indexOf('showCreateCharacter() {'));
assert.ok(/drawRoundPreview\(canvas, appearance, equipmentFromServer\(char\.equipment\)/.test(render), 'selección con equipo');
assert.ok(/equipment: serverChar\.equipment/.test(src), 'el equipo del servidor se guarda en el personaje local');

console.log('characterSelectEquipment OK');
