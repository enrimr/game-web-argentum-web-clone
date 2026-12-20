// 🎭 Trampantojo: clase frágil que se transforma en un animal al azar, árbol o piedra
// Ejecutar: node tests/shapeshift.test.mjs
import assert from 'assert';
import { CHARACTER_CLASSES, AVAILABLE_CLASSES, calculateMaxHP } from '../js/systems/Classes.js';
import {
    toggleShapeshift, breakStillForm, nextForm, isShapeshifterClass, getShapeshiftSprite,
    shapeshiftPayload, syncShapeshiftState, resetShapeshiftSync,
    pickShapeshiftAnimal, applyShapeshiftResult, SHAPESHIFT_ANIMALS, ANIMAL_INFO, updateShapeshiftButton
} from '../js/systems/Shapeshift.js';
import { OnlinePlayer } from '../js/entities/OnlinePlayer.js';
import { GODOT_ENEMY_TYPES } from '../js/graphics/sprites/GodotEnemySprites.js';

// La clase existe, se puede elegir y es la más frágil
const T = CHARACTER_CLASSES.SHAPESHIFTER;
assert.strictEqual(T.name, 'Trampantojo');
assert.strictEqual(T.id, 'shapeshifter');
assert.ok(AVAILABLE_CLASSES.includes('SHAPESHIFTER'));
assert.ok(T.canShapeshift && T.damageTakenMultiplier > 1);
for (const [key, c] of Object.entries(CHARACTER_CLASSES)) {
    if (key === 'SHAPESHIFTER') continue;
    assert.ok(T.stats.hpMultiplier < c.stats.hpMultiplier, `menos vida que ${key}`);
    assert.ok(T.stats.constitutionBonus < c.stats.constitutionBonus, `menos constitución que ${key}`);
    assert.ok(calculateMaxHP('shapeshifter', 10, 15) < calculateMaxHP(c.id, 10, 15));
    assert.ok(!c.canShapeshift, `${key} no se transforma`);
}

// Ciclo de formas: normal → animal → árbol → piedra → normal
assert.deepStrictEqual([nextForm(null), nextForm('animal'), nextForm('tree'), nextForm('rock')], ['animal', 'tree', 'rock', null]);
assert.strictEqual(nextForm('wolf'), 'tree', 'wolf antiguo = animal');
const p = { class: 'shapeshifter' };
assert.ok(isShapeshifterClass(p) && isShapeshifterClass({ characterClass: 'trampantojo' }));
assert.match(toggleShapeshift(p, { rng: () => 0 }), /caballo/); assert.strictEqual(p.shapeshift, 'animal'); assert.strictEqual(p.shapeshiftAnimal, 'horse');
assert.strictEqual(breakStillForm(p), null, 'el animal anda'); assert.strictEqual(p.shapeshift, 'animal');
assert.match(toggleShapeshift(p), /árbol/); assert.strictEqual(p.shapeshift, 'tree'); assert.strictEqual(p.shapeshiftAnimal, null);
assert.match(toggleShapeshift(p), /piedra/); assert.strictEqual(p.shapeshift, 'rock');
assert.match(toggleShapeshift(p), /forma normal/); assert.strictEqual(p.shapeshift, null);
p.shapeshift = 'tree';
assert.match(breakStillForm(p), /árbol/); assert.strictEqual(p.shapeshift, null, 'al moverse deja de ser árbol');

// Mismo catálogo y orden que el servidor (calima-online-server/src/systems/ShapeshiftState.js)
assert.deepStrictEqual(SHAPESHIFT_ANIMALS, ['horse', 'chicken', 'bird', 'worm', 'cow', 'sheep', 'wolf', 'bear', 'mountain_goat', 'lion', 'crab', 'scorpion', 'spider', 'bat']);
// Animal al azar (generador inyectado): distintos animales, solo los del juego, no repite el anterior
for (const a of SHAPESHIFT_ANIMALS) assert.ok(GODOT_ENEMY_TYPES.includes(a), `${a} tiene sprite`);
assert.ok(['horse', 'chicken', 'bird', 'worm', 'cow', 'sheep', 'wolf', 'bear'].every(a => SHAPESHIFT_ANIMALS.includes(a)));
assert.strictEqual(pickShapeshiftAnimal(() => 0), SHAPESHIFT_ANIMALS[0]);
assert.strictEqual(pickShapeshiftAnimal(() => 0.9999), SHAPESHIFT_ANIMALS.at(-1));
assert.notStrictEqual(pickShapeshiftAnimal(() => 0, 'horse'), 'horse');
const local = { class: 'shapeshifter' };
const rolls = [0.1, 0.4, 0.7, 0.95];
const seen = rolls.map(r => {
    toggleShapeshift(local, { rng: () => r }); const a = local.shapeshiftAnimal;
    toggleShapeshift(local); toggleShapeshift(local); toggleShapeshift(local); // árbol, piedra, normal
    return a;
});
assert.ok(seen.every(a => SHAPESHIFT_ANIMALS.includes(a)) && new Set(seen).size === rolls.length, 'no siempre lobo');
const rnd = new Set(Array.from({ length: 200 }, () => pickShapeshiftAnimal()));
assert.ok(rnd.size > 3 && [...rnd].every(a => SHAPESHIFT_ANIMALS.includes(a)), 'Math.random también varía');

// Online: el animal lo elige el servidor (shapeshift_result)
const on = { class: 'shapeshifter' };
assert.strictEqual(toggleShapeshift(on, { online: true }), ''); assert.strictEqual(on.shapeshift, 'animal'); assert.strictEqual(on.shapeshiftAnimal, null);
assert.strictEqual(getShapeshiftSprite({ wolf: 'W' }, on.shapeshift, on.shapeshiftAnimal), null, 'esperando al servidor: aspecto normal');
assert.match(applyShapeshiftResult(on, { active: true, form: 'animal', animal: 'cow' }), /una vaca/);
assert.strictEqual(on.shapeshiftAnimal, 'cow');
assert.strictEqual(applyShapeshiftResult(on, { active: true, form: 'animal', animal: 'cow' }), null, 'sin repetir mensaje');
assert.strictEqual(applyShapeshiftResult(on, { active: true, form: 'animal', animal: 'dragon' }), null, 'animal que no existe');
assert.strictEqual(on.shapeshiftAnimal, 'cow');
const doc = { querySelector: () => btn };
const label = { textContent: '' };
const btn = { hidden: true, classList: { toggle() {} }, setAttribute() {}, querySelector: () => label };
updateShapeshiftButton(doc, on); assert.strictEqual(label.textContent, 'Vaca');
assert.ok(Object.values(ANIMAL_INFO).every(i => i.name && i.emoji && /^una?$/.test(i.article)));

// Otras clases y fantasmas no
const w = { class: 'warrior' };
assert.match(toggleShapeshift(w), /Solo los Trampantojos/); assert.ok(!w.shapeshift);
const g = { class: 'shapeshifter', isGhost: true };
assert.match(toggleShapeshift(g), /fantasma/); assert.ok(!g.shapeshift);

// Sprites de las formas
const sprites = { wolf: 'W', horse: 'H', cozyTree: 'T', cozyRocks: ['R'] };
assert.deepStrictEqual([['animal', 'horse'], ['animal', 'wolf'], ['wolf'], ['tree'], ['rock'], [null], ['animal', 'dragon']].map(([f, a]) => getShapeshiftSprite(sprites, f, a)),
    ['H', 'W', 'W', 'T', 'R', null, null]);
assert.strictEqual(getShapeshiftSprite({ tree: 't', rock: 'r' }, 'rock'), 'r');

// Sincronización: solo al cambiar; al morir vuelve a su forma
assert.deepStrictEqual(shapeshiftPayload({ class: 'shapeshifter', shapeshift: 'rock' }), { form: 'rock' });
assert.strictEqual(shapeshiftPayload({ class: 'warrior', shapeshift: 'rock' }), null);
resetShapeshiftSync();
const sent = [];
const client = { socket: { connected: true, id: 'a' }, mySocketId: 'a', sendShapeshiftState: m => sent.push(m) };
const me = { class: 'shapeshifter', shapeshift: null };
assert.strictEqual(syncShapeshiftState(client, me), false);
me.shapeshift = 'animal';
assert.strictEqual(syncShapeshiftState(client, me), true);
me.shapeshiftAnimal = 'cow';
assert.strictEqual(syncShapeshiftState(client, me), false, 'el animal del servidor no se reenvía');
assert.strictEqual(syncShapeshiftState(client, me), false, 'no repite cada frame');
me.shapeshift = 'tree'; syncShapeshiftState(client, me);
syncShapeshiftState(client, me, false);
assert.strictEqual(me.shapeshift, null, 'muerto: forma normal');
assert.deepStrictEqual(sent, [{ form: 'animal' }, { form: 'tree' }, null]);
assert.strictEqual(syncShapeshiftState(null, me), false, 'offline no manda');

// Jugador online transformado
const base = { socketId: 's', username: 'x', position: { x: 5, y: 5, map: 'm' } };
const op = new OnlinePlayer({ ...base, shapeshift: { active: true, form: 'tree' } });
assert.strictEqual(op.shapeshift, 'tree', 'al entrar en el mapa ya se ve como árbol');
assert.strictEqual(new OnlinePlayer(base).shapeshift, null);
op.setShapeshift({ active: true, form: 'dragon' }); assert.strictEqual(op.shapeshift, null, 'forma no válida');
op.setShapeshift({ active: true, form: 'animal', animal: 'sheep' }); op.updatePosition(6, 5);
assert.strictEqual(op.shapeshift, 'animal', 'el animal anda'); assert.strictEqual(op.shapeshiftAnimal, 'sheep');
op.setShapeshift({ active: true, form: 'wolf' }); assert.strictEqual(op.shapeshiftAnimal, 'wolf', 'servidor antiguo');
op.setShapeshift({ active: true, form: 'animal', animal: 'dragon' }); assert.strictEqual(op.shapeshift, null, 'animal no válido');
op.setShapeshift({ active: true, form: 'rock' }); op.updatePosition(7, 5);
assert.strictEqual(op.shapeshift, null, 'la piedra al moverse vuelve a su forma');
op.setShapeshift({ active: false }); assert.strictEqual(op.shapeshift, null);

console.log('✅ shapeshift OK');
