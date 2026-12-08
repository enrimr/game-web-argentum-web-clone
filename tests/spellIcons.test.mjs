// Iconos pixel-art de los hechizos (sin emojis)
// Ejecutar: node tests/spellIcons.test.mjs
import assert from 'assert';
import { SPELL_SHAPES, SPELL_ICONS, buildSpellGrid } from '../js/graphics/sprites/SpellIcons.js';
import { SPELLS } from '../js/systems/SpellTypes.js';

for (const [name, rows] of Object.entries(SPELL_SHAPES)) {
    assert.strictEqual(rows.length, 16, `${name}: ${rows.length} filas`);
    rows.forEach((r, i) => assert.strictEqual(r.length, 16, `${name} fila ${i}: ${r.length} columnas`));
}

for (const [key, [shape, pal]] of Object.entries(SPELL_ICONS)) {
    assert(SPELL_SHAPES[shape], `${key}: forma ${shape} inexistente`);
    const letters = new Set(SPELL_SHAPES[shape].join('').replace(/\./g, ''));
    for (const ch of letters) assert(pal[ch], `${key}: falta el color '${ch}' en la paleta`);
}

// Todos los hechizos tienen icono propio, con contorno
const shapes = new Set();
for (const key of Object.keys(SPELLS)) {
    const grid = buildSpellGrid(key);
    assert(grid, `${key} sin icono`);
    const colors = grid.flat().filter(Boolean);
    assert(colors.length > 30, `${key}: icono casi vacío`);
    assert(colors.includes('#2b211d'), `${key}: sin contorno`);
    shapes.add(SPELL_ICONS[key][0]);
}
assert.strictEqual(shapes.size, Object.keys(SPELLS).length, 'cada hechizo debe tener un dibujo distinto');

// La interfaz de hechizos ya no pinta emojis
import { readFileSync } from 'fs';
const ui = readFileSync(new URL('../js/ui/SpellsUI.js', import.meta.url), 'utf8');
assert(!/textContent = spell\.icon/.test(ui), 'SpellsUI sigue usando el emoji del hechizo');
for (const spell of Object.values(SPELLS)) assert(!ui.includes(spell.icon), `SpellsUI contiene el emoji ${spell.icon}`);
assert(!ui.includes('🔵'), 'SpellsUI usa el emoji de maná');

console.log('✓ spellIcons: iconos de hechizos OK');
