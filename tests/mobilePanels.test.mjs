// Móvil: el panel de habilidades se puede cerrar y el minimapa se ve sobre el mapa
// Ejecutar: node tests/mobilePanels.test.mjs
import assert from 'assert';
import fs from 'fs';

const skillsCss = fs.readFileSync('styles/skills.css', 'utf8');
const skillsJs = fs.readFileSync('js/ui/SkillsPanel.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

// Habilidades: sin 100vh (la ✕ quedaba bajo la barra del navegador), altura visible (dvh)
assert(!/max-height:\s*100vh/.test(skillsCss), 'el panel no debe medir 100vh');
assert(/max-height:\s*calc\(100dvh/.test(skillsCss), 'en móvil el panel usa la altura visible');
// Por encima del menú móvil (10000) y de las ventanas (10001)
const z = Number(/\.skills-panel \{[\s\S]*?z-index: (\d+)/.exec(skillsCss)[1]);
assert(z > 10001, 'el panel de habilidades debe quedar encima del menú');
// ✕, fondo y Escape cierran
assert(/export function closeSkillsPanel/.test(skillsJs));
assert(/skills-panel-close'\)\.addEventListener\('click'/.test(skillsJs));
assert(/e\.key === 'Escape'/.test(skillsJs));
assert(/toggleSkillsPanel\(force\)/.test(skillsJs));

// Minimapa superpuesto fuera de media queries (vale también en horizontal)
assert(/\n\.main-game > \.minimap-container \{[\s\S]*?position: absolute/.test(css));

// placeMinimap con un DOM mínimo
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 1280, innerHeight: 800 };
const { placeMinimap, shouldOverlayMinimap } = await import('../js/ui/Minimap.js');
assert.equal(shouldOverlayMinimap({ innerWidth: 390, innerHeight: 844 }), true);
assert.equal(shouldOverlayMinimap({ innerWidth: 844, innerHeight: 390 }), true);
assert.equal(shouldOverlayMinimap({ innerWidth: 1280, innerHeight: 800 }), false);

function node(cls) {
    return { className: cls, parentElement: null, children: [],
        appendChild(c) { c.parentElement = this; this.children.push(c); },
        closest(sel) { let n = this; while (n) { if (sel === '.sidebar' && n.className === 'sidebar') return n; n = n.parentElement; } return null; },
        insertAdjacentElement(_, c) { this.parentElement.appendChild(c); } };
}
const sidebar = node('sidebar'); const panel = node('panel'); sidebar.appendChild(panel);
const button = node('minimap-toggle'); panel.appendChild(button);
const container = node('minimap-container'); panel.appendChild(container);
const mainGame = node('main-game');
const doc = { querySelector: () => mainGame };
const win = (w, h, hidden) => ({ innerWidth: w, innerHeight: h, getComputedStyle: () => ({ display: hidden ? 'none' : 'block' }) });

placeMinimap(container, button, doc, win(844, 390, false));
assert.equal(container.parentElement, mainGame, 'en horizontal móvil va sobre el mapa');
placeMinimap(container, button, doc, win(1280, 800, false));
assert.equal(container.parentElement, panel, 'en escritorio vuelve a la barra lateral');
placeMinimap(container, button, doc, win(1280, 800, true));
assert.equal(container.parentElement, mainGame, 'con la barra lateral oculta va sobre el mapa');

console.log('mobilePanels OK');
