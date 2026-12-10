// La ciudad inicial no debe tener NPC repetidos ni en la misma casilla, y los
// textos de ayuda deben tener versión táctil (sin teclas) para móvil.
import assert from 'assert';
import { readFileSync } from 'fs';
import { npcLabelIssues } from '../tools/playerSim/audits.mjs';
import { inputHint, isTouchUI } from '../js/ui/inputHints.js';

const city = JSON.parse(readFileSync(new URL('../js/world/maps/newbie_city.json', import.meta.url)));
assert.deepStrictEqual(npcLabelIssues(city.npcs.map(n => ({ name: n.name, x: n.x, y: n.y }))), [], 'NPC de newbie_city bien colocados');

const win = touch => ({ matchMedia: () => ({ matches: touch }) });
assert.strictEqual(isTouchUI(win(true)), true);
assert.strictEqual(inputHint('ESPACIO', 'ACCIÓN', win(true)), 'ACCIÓN');
assert.strictEqual(inputHint('ESPACIO', 'ACCIÓN', win(false)), 'ESPACIO');

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const p of html.match(/<p[^>]*>.*?Presiona.*?<\/p>/g) || []) assert.ok(p.includes('hint-desktop'), `ayuda de teclado solo en escritorio: ${p}`);
assert.ok(/class="hint-touch"/.test(html), 'hay ayuda táctil en el chat');
assert.ok(/<span class="hint-desktop"> \(ESC o Q\)<\/span>/.test(readFileSync(new URL('../js/ui/Dialogue.js', import.meta.url), 'utf8')), 'ESC/Q del diálogo solo en escritorio');
console.log('npcPlacement OK');
