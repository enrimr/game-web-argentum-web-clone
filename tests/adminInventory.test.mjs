// Admin: edición de inventario y hechizos de personajes
// Ejecutar: node tests/adminInventory.test.mjs
import assert from 'assert';
import fs from 'fs';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { SPELLS } from '../js/systems/SpellTypes.js';

const src = fs.readFileSync('admin/js/admin.js', 'utf8');
// El catálogo sale de los mismos módulos que usa el juego
assert.ok(src.includes("from '../../js/systems/ItemTypes.js'"));
assert.ok(src.includes("from '../../js/systems/SpellTypes.js'"));
assert.ok(Object.keys(ITEM_TYPES).length > 0 && Object.keys(SPELLS).length > 0);
// Ids compatibles con la validación del servidor (/^[A-Z0-9_]+$/)
for (const id of [...Object.keys(ITEM_TYPES), ...Object.keys(SPELLS)]) assert.match(id, /^[A-Z0-9_]{1,64}$/);
// El modal tiene los editores y el guardado envía inventario y hechizos
assert.ok(src.includes('id="adminInventoryEditor"') && src.includes('id="adminSpellsEditor"'));
assert.ok(/inventory: adminEdit\.inventory\.map/.test(src) && /spells: adminEdit\.spells\.map/.test(src));
assert.ok(src.includes('data.unequipped'), 'avisa de lo desequipado al quitarlo del inventario');
// Skills: editor con las 24 claves del modelo Character del servidor, enviadas al guardar
assert.ok(src.includes('id="adminSkillsEditor"') && /skills: collectSkills\(\)/.test(src));
const SERVER_SKILLS = ['sword', 'axe', 'mace', 'dagger', 'staff', 'bow', 'projectile', 'shield', 'meditation',
    'survival', 'taming', 'mining', 'woodcutting', 'fishing', 'blacksmithing', 'carpentry', 'navigation', 'tailoring', 'cooking', 'alchemy', 'trading', 'lockpicking', 'stealth', 'magic',
    'combat', 'defense', 'ranged', 'wrestling', 'tactics', 'leadership', 'stealing', 'stabbing'];
const groups = src.slice(src.indexOf('const SKILL_GROUPS'), src.indexOf('const MAX_SKILL ='));
const keys = [...groups.matchAll(/\['([a-z]+)', '/g)].map(m => m[1]);
assert.deepStrictEqual([...keys].sort(), [...SERVER_SKILLS].sort());
console.log('✅ adminInventory.test.mjs OK');
