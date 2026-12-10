// Panel de admin mobile-first
// Ejecutar: node tests/adminMobile.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../admin/css/admin.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../admin/js/admin.js', import.meta.url), 'utf8');

// Viewport con safe-area (notch / home indicator)
assert.match(html, /viewport-fit=cover/);

// Cada pestaña tiene etiqueta corta para la barra inferior
const navItems = html.match(/class="nav-item[^"]*"/g) || [];
const shorts = html.match(/class="nav-short"/g) || [];
assert.strictEqual(navItems.length, 6);
assert.strictEqual(shorts.length, navItems.length, 'cada nav-item necesita nav-short');

// Las tablas se pintan como tarjetas: cada celda lleva su data-label
for (const fn of ['displayUsers', 'displayCharacters']) {
    const start = js.indexOf(".map(", js.indexOf(`function ${fn}(`));
    const body = js.slice(start, js.indexOf('.join(\'\')', start));
    const cells = body.match(/<td\b[^>]*>/g) || [];
    assert.ok(cells.length >= 6, `${fn} debe tener celdas`);
    for (const td of cells) assert.match(td, /data-label="[^"]+"/, `${fn}: ${td} sin data-label`);
}

// Reglas móviles clave
const mobile = css.slice(css.indexOf('@media (max-width: 768px)'));
assert.match(mobile, /\.sidebar-nav\s*{[^}]*position:\s*fixed/);
assert.match(mobile, /\.data-table thead\s*{\s*display:\s*none/);
assert.match(mobile, /content:\s*attr\(data-label\)/);
assert.match(mobile, /env\(safe-area-inset-bottom\)/);
assert.match(mobile, /font-size:\s*16px/, 'inputs a 16px para evitar zoom en iOS');

console.log('✅ adminMobile: OK');
