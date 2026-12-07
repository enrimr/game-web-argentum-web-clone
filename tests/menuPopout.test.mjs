// Opciones del menú ☰ (móvil): mapa del mundo, misiones, hechizos y estadísticas visibles
// Ejecutar: node tests/menuPopout.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const worldMap = fs.readFileSync('js/ui/WorldMap.js', 'utf8');
const spells = fs.readFileSync('js/ui/SpellsUI.js', 'utf8');
const game = fs.readFileSync('js/core/Game.js', 'utf8');

// El mapa del mundo vive en la barra lateral (oculta en móvil): debe sacarse a <body>
assert(/<div class="sidebar">[\s\S]*id="worldMapContainer"/.test(html));
assert(/document\.body\.appendChild\(container\)/.test(worldMap), 'el mapa del mundo debe colgarse de body');
// Misiones ya no depende de #questList (no existe)
assert(!html.includes('id="questList"'));
assert(!/getElementById\('questList'\)/.test(game), 'toggleQuests no debe depender de #questList');
assert(/openPopout\(body, \{ title: '📜 Misiones' \}\)/.test(game));
// Hechizos en ventana cuando la barra lateral está oculta
assert(/isInHiddenSidebar\(panel\)/.test(spells));
// Estadísticas sin alert()
assert(!/alert\('Estadísticas/.test(html));
assert(/\.ui-popout\s*\{[\s\S]*?position: fixed/.test(css));

// Comportamiento de Popout con un DOM mínimo
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.parentNode = null; this.style = {}; this.listeners = {}; this.id = ''; this.className = ''; this.textContent = ''; }
  get nextSibling() { const p = this.parentNode; if (!p) return null; return p.children[p.children.indexOf(this) + 1] || null; }
  appendChild(c) { return this.insertBefore(c, null); }
  insertBefore(c, ref) { if (c.parentNode) c.remove(); const i = ref ? this.children.indexOf(ref) : -1; i < 0 ? this.children.push(c) : this.children.splice(i, 0, c); c.parentNode = this; return c; }
  remove() { const p = this.parentNode; if (p) { p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; } }
  addEventListener(t, f) { this.listeners[t] = f; }
  set innerHTML(_) { this.title = new El('h3'); this.close = new El('button'); this.body = new El('div'); }
  querySelector(sel) { return { '.ui-popout-title': this.title, '.ui-popout-close': this.close, '.ui-popout-body': this.body }[sel]; }
  closest(sel) { let n = this; while (n) { if (n.className === sel.slice(1)) return n; n = n.parentNode; } return null; }
}
const body = new El('body');
const doc = { body, createElement: t => new El(t), getElementById: id => body.children.find(c => c.id === id) || null };
globalThis.document = doc;
const { openPopout, closePopout, isPopoutOpen, isInHiddenSidebar } = await import('../js/ui/Popout.js');

const sidebar = new El('div'); sidebar.className = 'sidebar'; body.appendChild(sidebar);
const panel = new El('div'); panel.className = 'panel'; sidebar.appendChild(panel);
const after = new El('div'); sidebar.appendChild(after);
assert.strictEqual(isInHiddenSidebar(panel, { getComputedStyle: () => ({ display: 'none' }) }), true);
assert.strictEqual(isInHiddenSidebar(panel, { getComputedStyle: () => ({ display: 'flex' }) }), false);

let closed = 0;
openPopout(panel, { title: 'Hechizos', onClose: () => closed++ }, doc);
const overlay = doc.getElementById('uiPopout');
assert.strictEqual(overlay.style.display, 'flex');
assert.strictEqual(panel.parentNode, overlay.body);
assert(isPopoutOpen(panel));
closePopout(doc);
assert.strictEqual(panel.parentNode, sidebar, 'el panel vuelve a la barra lateral');
assert.strictEqual(sidebar.children.indexOf(panel), 0, 'en su posición original');
assert.strictEqual(overlay.style.display, 'none');
assert.strictEqual(closed, 1);
assert(!isPopoutOpen());
console.log('✅ menuPopout');
