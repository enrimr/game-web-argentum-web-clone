// Iconos de objetos en estilo cozy (inventario, tienda y suelo)
// Ejecutar: node tests/cozyItems.test.mjs
import assert from 'assert';
import { ITEM_SHAPES, ITEM_ICONS, resolveItemIcon, buildItemGrid } from '../js/graphics/sprites/CozyItems.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';

// Formas de 16×16
for (const [name, rows] of Object.entries(ITEM_SHAPES)) {
    assert.strictEqual(rows.length, 16, `${name}: ${rows.length} filas`);
    rows.forEach((r, i) => assert.strictEqual(r.length, 16, `${name} fila ${i}: ${r.length} columnas`));
}

// Cada paleta cubre todas las letras de su forma
for (const [type, [shape, pal]] of Object.entries(ITEM_ICONS)) {
    assert(ITEM_SHAPES[shape], `${type}: forma ${shape} inexistente`);
    const letters = new Set(ITEM_SHAPES[shape].join('').replace(/\./g, ''));
    for (const ch of letters) assert(pal[ch], `${type}: falta el color '${ch}' en la paleta`);
}

// Todos los objetos del juego tienen icono, con contorno y sin píxeles sin color
for (const type of Object.keys(ITEM_TYPES)) {
    const def = resolveItemIcon(type);
    assert(def, `${type} sin icono cozy`);
    const grid = buildItemGrid(def[0], def[1]);
    const colors = grid.flat().filter(Boolean);
    assert(colors.length > 20, `${type}: icono casi vacío`);
    assert(colors.includes('#2b211d'), `${type}: sin contorno`);
}

// Variantes distinguibles: mismo dibujo, distinto color
const key = t => JSON.stringify(buildItemGrid(...resolveItemIcon(t)));
for (const [a, b] of [['AXE', 'AXE_IRON'], ['SPELLBOOK_FIREBALL', 'SPELLBOOK_PARALYZE'], ['IRON_ORE', 'GOLD_ORE'], ['HELMET_FULL', 'HELMET_GOLD']]) {
    assert.notStrictEqual(key(a), key(b), `${a} y ${b} se ven iguales`);
}

// Tipos desconocidos: sin icono (la interfaz usa el emoji)
assert.strictEqual(resolveItemIcon('NO_EXISTE'), null);

console.log('✅ cozyItems: OK');
