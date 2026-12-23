// Online, el panel de depuración no debe subir skills en local (Magia 10, Meditación 5):
// el panel de skills mostraba ese nivel falso y, al gastar un punto, volvía al del servidor (2).
import assert from 'node:assert';
import fs from 'node:fs';

const src = fs.readFileSync('js/ui/DebugSkills.js', 'utf8');
const init = /export function initPlayerSkills\(\) \{([\s\S]*?)\n\}/.exec(src)[1];
const guard = init.indexOf('if (gameState.isOnline) return;');
assert(guard > -1, 'initPlayerSkills no toca las skills en el modo online');
assert(guard < init.indexOf('skills.MAGIC = 10'), 'el corte va antes de subir Magia');
assert(guard < init.indexOf('skills.MEDITATE = 5'), 'el corte va antes de subir Meditación');
const inc = /function increaseSkill\([\s\S]*?\n\}/.exec(src)[0];
assert(/if \(gameState\.isOnline\) \{[\s\S]*?return;/.test(inc), 'los +10/+50 de depuración no cambian skills online');
const chat = fs.readFileSync('js/i18n-chat.js', 'utf8');
assert(chat.includes("'En el modo online las habilidades las sube el servidor.'"), 'aviso traducido');
console.log('✅ debugSkillsOnline OK');
