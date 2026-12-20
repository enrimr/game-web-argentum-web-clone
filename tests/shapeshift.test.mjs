// 🎭 Trampantojo: clase frágil que se transforma en lobo, árbol o piedra
// Ejecutar: node tests/shapeshift.test.mjs
import assert from 'assert';
import { CHARACTER_CLASSES, AVAILABLE_CLASSES, calculateMaxHP } from '../js/systems/Classes.js';
import {
    toggleShapeshift, breakStillForm, nextForm, isShapeshifterClass, getShapeshiftSprite,
    shapeshiftPayload, syncShapeshiftState, resetShapeshiftSync
} from '../js/systems/Shapeshift.js';
import { OnlinePlayer } from '../js/entities/OnlinePlayer.js';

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

// Ciclo de formas: normal → lobo → árbol → piedra → normal
assert.deepStrictEqual([nextForm(null), nextForm('wolf'), nextForm('tree'), nextForm('rock')], ['wolf', 'tree', 'rock', null]);
const p = { class: 'shapeshifter' };
assert.ok(isShapeshifterClass(p) && isShapeshifterClass({ characterClass: 'trampantojo' }));
assert.match(toggleShapeshift(p), /lobo/); assert.strictEqual(p.shapeshift, 'wolf');
assert.strictEqual(breakStillForm(p), null, 'el lobo anda'); assert.strictEqual(p.shapeshift, 'wolf');
assert.match(toggleShapeshift(p), /árbol/); assert.strictEqual(p.shapeshift, 'tree');
assert.match(toggleShapeshift(p), /piedra/); assert.strictEqual(p.shapeshift, 'rock');
assert.match(toggleShapeshift(p), /forma normal/); assert.strictEqual(p.shapeshift, null);
p.shapeshift = 'tree';
assert.match(breakStillForm(p), /árbol/); assert.strictEqual(p.shapeshift, null, 'al moverse deja de ser árbol');

// Otras clases y fantasmas no
const w = { class: 'warrior' };
assert.match(toggleShapeshift(w), /Solo los Trampantojos/); assert.ok(!w.shapeshift);
const g = { class: 'shapeshifter', isGhost: true };
assert.match(toggleShapeshift(g), /fantasma/); assert.ok(!g.shapeshift);

// Sprites de las formas
const sprites = { wolf: 'W', cozyTree: 'T', cozyRocks: ['R'] };
assert.deepStrictEqual(['wolf', 'tree', 'rock', null].map(f => getShapeshiftSprite(sprites, f)), ['W', 'T', 'R', null]);
assert.strictEqual(getShapeshiftSprite({ tree: 't', rock: 'r' }, 'rock'), 'r');

// Sincronización: solo al cambiar; al morir vuelve a su forma
assert.deepStrictEqual(shapeshiftPayload({ class: 'shapeshifter', shapeshift: 'rock' }), { form: 'rock' });
assert.strictEqual(shapeshiftPayload({ class: 'warrior', shapeshift: 'rock' }), null);
resetShapeshiftSync();
const sent = [];
const client = { socket: { connected: true, id: 'a' }, mySocketId: 'a', sendShapeshiftState: m => sent.push(m) };
const me = { class: 'shapeshifter', shapeshift: null };
assert.strictEqual(syncShapeshiftState(client, me), false);
me.shapeshift = 'wolf';
assert.strictEqual(syncShapeshiftState(client, me), true);
assert.strictEqual(syncShapeshiftState(client, me), false, 'no repite cada frame');
me.shapeshift = 'tree'; syncShapeshiftState(client, me);
syncShapeshiftState(client, me, false);
assert.strictEqual(me.shapeshift, null, 'muerto: forma normal');
assert.deepStrictEqual(sent, [{ form: 'wolf' }, { form: 'tree' }, null]);
assert.strictEqual(syncShapeshiftState(null, me), false, 'offline no manda');

// Jugador online transformado
const base = { socketId: 's', username: 'x', position: { x: 5, y: 5, map: 'm' } };
const op = new OnlinePlayer({ ...base, shapeshift: { active: true, form: 'tree' } });
assert.strictEqual(op.shapeshift, 'tree', 'al entrar en el mapa ya se ve como árbol');
assert.strictEqual(new OnlinePlayer(base).shapeshift, null);
op.setShapeshift({ active: true, form: 'dragon' }); assert.strictEqual(op.shapeshift, null, 'forma no válida');
op.setShapeshift({ active: true, form: 'wolf' }); op.updatePosition(6, 5);
assert.strictEqual(op.shapeshift, 'wolf', 'el lobo anda');
op.setShapeshift({ active: true, form: 'rock' }); op.updatePosition(7, 5);
assert.strictEqual(op.shapeshift, null, 'la piedra al moverse vuelve a su forma');
op.setShapeshift({ active: false }); assert.strictEqual(op.shapeshift, null);

console.log('✅ shapeshift OK');
