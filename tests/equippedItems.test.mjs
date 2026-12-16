// El equipo que se ve puesto usa el mismo dibujo/paleta que el icono del objeto
// Ejecutar: node tests/equippedItems.test.mjs
import assert from 'assert';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { resolveItemIcon } from '../js/graphics/sprites/CozyItems.js';
import { resolveWornItem, buildWornGrid } from '../js/graphics/sprites/EquippedItemSprites.js';
import { getPlayerVisualEquipment, ITEM_PREFIX } from '../js/systems/EquipmentSystem.js';

const SLOT_LAYER = { weapon: 'weapon', shield: 'shield', body: 'armor', head: 'helmet' };
const TOOLS = new Set(['axe', 'pickaxe', 'fishingRod']);

for (const [type, def] of Object.entries(ITEM_TYPES)) {
    if (!SLOT_LAYER[def.slot]) continue;
    const [shape, palette] = resolveItemIcon(type);
    if (TOOLS.has(shape)) { assert.strictEqual(resolveWornItem(type, def.slot), null, `${type}: herramienta no se pinta como arma`); continue; }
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
}

// Un objeto en un hueco que no le toca no se pinta
assert.strictEqual(resolveWornItem('SWORD', 'head'), null);
assert.deepStrictEqual(getPlayerVisualEquipment({}), { armor: null, helmet: null, weapon: null, shield: null });

console.log('✅ equippedItems: OK');
