// El equipo que se ve puesto usa el mismo dibujo/paleta que el icono del objeto
// Ejecutar: node tests/equippedItems.test.mjs
import assert from 'assert';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { resolveItemIcon } from '../js/graphics/sprites/CozyItems.js';
import { resolveWornItem, buildWornGrid, buildWornShape, getBodyGeometry } from '../js/graphics/sprites/EquippedItemSprites.js';
import { RACES } from '../js/systems/CharacterManager.js';
import { getPlayerVisualEquipment, ITEM_PREFIX } from '../js/systems/EquipmentSystem.js';

const SLOT_LAYER = { weapon: 'weapon', shield: 'shield', body: 'armor', head: 'helmet' };

for (const [type, def] of Object.entries(ITEM_TYPES)) {
    if (!SLOT_LAYER[def.slot]) continue;
    const [shape, palette] = resolveItemIcon(type);
    assert(resolveWornItem(type, def.slot), `${type} no se ve equipado`);
    const visual = getPlayerVisualEquipment({ equipped: { [def.slot]: type } });
    assert.strictEqual(visual[SLOT_LAYER[def.slot]], ITEM_PREFIX + type);
    // Con rareza: mismo aspecto que el objeto base
    assert.strictEqual(getPlayerVisualEquipment({ equipped: { [def.slot]: `${type}~rare` } })[SLOT_LAYER[def.slot]], `${ITEM_PREFIX}${type}~rare`);
    // Solo colores de la paleta del icono + contorno
    const colors = new Set(buildWornGrid(shape, palette).flat().filter(Boolean));
    const allowed = new Set([...Object.values(palette), '#2b211d']);
    assert(colors.size > 3, `${type}: pieza casi vacía`);
    for (const c of colors) assert(allowed.has(c), `${type}: color ${c} fuera de la paleta del icono`);
    // Se ve en todas las razas y direcciones
    for (const race of Object.values(RACES).map(r => r.id)) for (const facing of ['down', 'up', 'left', 'right']) {
        const n = buildWornShape(shape, race, facing).flat().filter(Boolean).length;
        assert(n > 10, `${type}: casi vacío en ${race}/${facing}`);
    }
}

// Humano: misma geometría que el sprite base de siempre
assert.deepStrictEqual(getBodyGeometry('human'), { head: { cx: 16, cy: 8, r: 8 }, body: { x0: 8, x1: 23, y0: 11, y1: 26 } });

const PAD = 8;
const cells = (g, ch) => g.flatMap((row, y) => row.map((c, x) => (c === ch || (!ch && c) ? [x - PAD, y - PAD] : null))).filter(Boolean);
for (const race of Object.values(RACES).map(r => r.id)) {
    const geo = getBodyGeometry(race);
    // La armadura cubre el ancho del cuerpo de esa raza (enano y criatura son más anchos)
    const armor = cells(buildWornShape('armor', race));
    const xs = armor.filter(([, y]) => y >= geo.body.y0 + 5).map(([x]) => x);
    assert(Math.min(...xs) <= geo.body.x0 && Math.max(...xs) >= geo.body.x1, `${race}: armadura más estrecha que el cuerpo`);
    // El casco envuelve la cabeza aunque sea más grande
    const helm = cells(buildWornShape('helmet', race));
    assert(Math.min(...helm.map(([x]) => x)) <= geo.head.cx - geo.head.r, `${race}: casco más pequeño que la cabeza`);
    // De espaldas: casco sin visera y capucha sin hueco de cara
    assert.strictEqual(cells(buildWornShape('helmet', race, 'up'), 'v').length, 0, `${race}: visera vista de espaldas`);
    assert.strictEqual(cells(buildWornShape('hood', race, 'up'), 's').length, 0, `${race}: cara vista de espaldas`);
    // El arma cambia de mano al mirar a la derecha o de espaldas
    const cx = g => { const c = cells(g); return c.reduce((a, [x]) => a + x, 0) / c.length; };
    assert(cx(buildWornShape('sword', race, 'down')) < 16 && cx(buildWornShape('sword', race, 'right')) > 16, `${race}: espada no cambia de lado`);
}

// Un objeto en un hueco que no le toca no se pinta
assert.strictEqual(resolveWornItem('SWORD', 'head'), null);
assert.deepStrictEqual(getPlayerVisualEquipment({}), { armor: null, helmet: null, weapon: null, shield: null });

console.log('✅ equippedItems: OK');

// Peinado: vale el id o el número que guarda el servidor
const { normalizeHairStyle } = await import('../js/graphics/sprites/CustomCharacterSprites.js');
assert.strictEqual(normalizeHairStyle(3), 'bald');
assert.strictEqual(normalizeHairStyle('braids'), 'braids');
assert.strictEqual(normalizeHairStyle('buzz'), 'buzz');
assert.strictEqual(normalizeHairStyle(6), 'buzz');
assert.strictEqual(normalizeHairStyle(7), 'crest');
assert.strictEqual(normalizeHairStyle(undefined), 'short');
