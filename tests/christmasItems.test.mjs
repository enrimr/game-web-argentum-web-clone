/**
 * Objetos de Navidad: definidos, con icono y visibles puestos (cozy y redondeados).
 * Ejecutar con: node tests/christmasItems.test.mjs
 */
import assert from 'assert';
const { BASE_ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const { resolveItemIcon } = await import('../js/graphics/sprites/CozyItems.js');
const { resolveWornItem, buildWornShape } = await import('../js/graphics/sprites/EquippedItemSprites.js');

const IDS = ['SANTA_SUIT', 'SANTA_HAT', 'ELF_TUNIC', 'ELF_HAT', 'CANDY_CANE'];
for (const id of IDS) {
    const d = BASE_ITEM_TYPES[id];
    assert(d, `falta ${id}`);
    assert.equal(d.seasonal, 'christmas');
    assert(resolveItemIcon(id), `${id} sin icono`);
    assert(resolveWornItem(id, d.slot), `${id} no se ve puesto`);
    for (const f of ['down', 'up', 'left', 'right']) assert(buildWornShape(resolveItemIcon(id)[0], 'human', f), `${id} ${f}`);
}
// Los gorros tienen punta por encima del gorro normal
const top = g => g.findIndex(r => r.some(Boolean));
assert(top(buildWornShape('santaHat')) < top(buildWornShape('cap')));
assert(top(buildWornShape('elfHat')) < top(buildWornShape('santaHat')));
console.log('✓ objetos de Navidad:', IDS.length);
