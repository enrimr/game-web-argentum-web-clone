// 🪶 Alas (ALAS): cualquier clase se transforma en pardela; y las razas nuevas (elfo, orco, drago)
// Ejecutar: node tests/wingsPardela.test.mjs
import assert from 'assert';
import {
    useTransformItem, shapeshiftPayload, syncShapeshiftState, resetShapeshiftSync, applyShapeshiftResult,
    toggleShapeshift, normalizeAnimal, SHAPESHIFT_ANIMALS, pickShapeshiftAnimal
} from '../js/systems/Shapeshift.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';
import { RACES } from '../js/systems/CharacterManager.js';
import { roundPlayerDef, roundSprite } from '../js/graphics/sprites/RoundSprites.js';
import { raceIcon } from '../js/ui/CharacterIcons.js';

// Objeto
const alas = ITEM_TYPES.ALAS;
assert.ok(alas && alas.type === 'consumable' && alas.effect === 'transform' && alas.reusable, 'existe el objeto Alas');
assert.ok(NPC_DEFINITIONS.merchant_general.inventory.some(i => i.itemType === 'ALAS'), 'se compran al mercader');

// Transformación
const p = { class: 'warrior' };
assert.match(useTransformItem(p, 'ALAS'), /pardela/);
assert.deepStrictEqual([p.shapeshift, p.shapeshiftAnimal, p.shapeshiftItem], ['animal', 'pardela', 'ALAS']);
assert.strictEqual(normalizeAnimal('pardela'), 'pardela');
assert.ok(!SHAPESHIFT_ANIMALS.includes('pardela'), 'no sale al azar a los Trampantojos');
for (let i = 0; i < 20; i++) assert.notStrictEqual(pickShapeshiftAnimal(() => i / 20), 'pardela');
assert.deepStrictEqual(shapeshiftPayload(p), { form: 'animal', item: 'ALAS' }, 'un guerrero con alas también se sincroniza');
// Sync con el servidor
resetShapeshiftSync();
const sent = [];
const client = { socket: { connected: true, id: 's1' }, sendShapeshiftState: (x) => sent.push(x) };
assert.ok(syncShapeshiftState(client, p, true));
assert.deepStrictEqual(sent[0], { form: 'animal', item: 'ALAS' });
assert.ok(!syncShapeshiftState(client, p, true), 'solo al cambiar');
// El servidor confirma la pardela: sin mensaje repetido
assert.strictEqual(applyShapeshiftResult(p, { active: true, form: 'animal', animal: 'pardela', item: 'ALAS' }), null);
// Usarlas otra vez: vuelve
assert.match(useTransformItem(p, 'ALAS'), /forma normal/);
assert.strictEqual(p.shapeshift, null);
assert.ok(syncShapeshiftState(client, p, true));
assert.strictEqual(sent[1], null);
// El servidor no ve las alas: vuelve a su forma
useTransformItem(p, 'ALAS');
assert.match(applyShapeshiftResult(p, { active: false, item: 'ALAS', reason: 'no_item' }), /No llevas/);
assert.strictEqual(p.shapeshift, null);
// Fantasma no; morir quita la forma
assert.match(useTransformItem({ isGhost: true }, 'ALAS'), /fantasma/);
useTransformItem(p, 'ALAS'); syncShapeshiftState(null, p, false);
assert.strictEqual(p.shapeshiftItem, null);
// Trampantojo con alas: su botón vuelve a empezar el ciclo (y pierde las alas)
const t = { class: 'shapeshifter' };
useTransformItem(t, 'ALAS');
toggleShapeshift(t, { rng: () => 0 });
assert.strictEqual(t.shapeshiftItem, null);
assert.strictEqual(t.shapeshift, 'animal');

// Razas nuevas
for (const id of ['elf', 'orc', 'drago']) {
    const r = Object.values(RACES).find(x => x.id === id);
    assert.ok(r && r.name && r.stats, `raza ${id}`);
    const D = roundPlayerDef({ race: id, skinColor: 'medium', gender: 'male', class: 'warrior' });
    assert.strictEqual(D.race, id);
    assert.ok(raceIcon(id).includes('<svg'), `icono de ${id}`);
}
assert.ok(roundPlayerDef({ race: 'orc' }).tusks, 'el orco tiene colmillos');
assert.ok(roundPlayerDef({ race: 'drago' }).leaf && roundPlayerDef({ race: 'drago', hairStyle: 'long' }).long, 'el drago tiene copa de hojas y puede llevar pelo');
assert.strictEqual(roundPlayerDef({ race: 'dwarf' }).race, 'dwarf', 'las de siempre siguen igual');
assert.strictEqual(typeof roundSprite, 'function');
console.log('wingsPardela OK');

// 🪶 Gráfico propio de las Alas (no el de la lana)
{
    const { resolveItemIcon, ITEM_SHAPES } = await import('../js/graphics/sprites/CozyItems.js');
    const [shape] = resolveItemIcon('ALAS');
    assert.strictEqual(shape, 'wings', 'las Alas usan su propia forma');
    assert.strictEqual(alas.sprite, 'wings');
    assert.notDeepStrictEqual(resolveItemIcon('ALAS'), resolveItemIcon('WOOL'));
    assert.strictEqual(resolveItemIcon('WOOL')[0], 'wool', 'la lana no cambia');
    assert.strictEqual(ITEM_SHAPES.wings.length, 16);
    assert.ok(ITEM_SHAPES.wings.every(r => r.length === 16), 'rejilla 16×16');
}
console.log('✅ gráfico de las Alas');
