// Interfaz móvil del web
// Ejecutar: node tests/mobileUi.test.mjs
import assert from 'assert';
import fs from 'fs';
import { canvasPointFromClient } from '../js/core/CanvasPoint.js';
import {
    isMobileViewport, setVirtualKey, releaseAllDirections, DPAD_KEYS, ACTION_KEYS,
    toggleTouchControls, loadTouchControlsHidden, TOUCH_HIDDEN_KEY
} from '../js/ui/MobileControls.js';

// --- Toque sobre canvas con object-fit: contain (franjas negras arriba/abajo) ---
// Canvas 640x416 mostrado en una caja de 320x400 → escala 0.5, contenido 320x208, franja de 96px
const rect = { left: 0, top: 0, width: 320, height: 400 };
let p = canvasPointFromClient(160, 96 + 104, rect, 640, 416);
assert.ok(p.inside);
assert.strictEqual(Math.round(p.x), 320);
assert.strictEqual(Math.round(p.y), 208); // centro real del mapa, no desplazado
p = canvasPointFromClient(160, 20, rect, 640, 416);
assert.strictEqual(p.inside, false, 'toque en la franja negra se ignora');
// Sin franjas: equivale al escalado simple
p = canvasPointFromClient(64, 41.6, { left: 0, top: 0, width: 640, height: 416 }, 640, 416);
assert.strictEqual(Math.round(p.x), 64);
assert.strictEqual(Math.round(p.y), 42);
assert.strictEqual(canvasPointFromClient(1, 1, { left: 0, top: 0, width: 0, height: 0 }, 640, 416).inside, false);

// --- Teclas virtuales: las mismas que lee GameLoop ---
assert.deepStrictEqual(Object.values(DPAD_KEYS), ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
assert.strictEqual(ACTION_KEYS.attack, ' ');
assert.strictEqual(ACTION_KEYS.door, 'e');
assert.strictEqual(ACTION_KEYS.shoot, 'x');
const keys = {};
setVirtualKey('ArrowUp', true, keys);
setVirtualKey('ArrowLeft', true, keys);
assert.strictEqual(keys.ArrowUp, true);
releaseAllDirections(keys);
assert.ok(!keys.ArrowUp && !keys.ArrowLeft, 'ninguna dirección queda pulsada');

// --- Ajuste: ocultar controles táctiles (persistente) ---
{
    const cls = new Set();
    const label = { textContent: '' };
    const fakeDoc = {
        body: { classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) } },
        querySelector: () => label
    };
    const store = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
    assert.strictEqual(loadTouchControlsHidden(store), false, 'visibles por defecto');
    assert.strictEqual(toggleTouchControls(fakeDoc, undefined, store), true);
    assert.ok(cls.has('touch-controls-hidden'));
    assert.strictEqual(store.d[TOUCH_HIDDEN_KEY], '1');
    assert.strictEqual(label.textContent, 'Mostrar controles');
    assert.strictEqual(loadTouchControlsHidden(store), true, 'se recuerda');
    assert.strictEqual(toggleTouchControls(fakeDoc, undefined, store), false);
    assert.ok(!cls.has('touch-controls-hidden'));
    assert.strictEqual(label.textContent, 'Ocultar controles');
}
const css0 = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
assert.ok(/body\.touch-controls-hidden \.touch-controls\s*\{\s*display: none/.test(css0));
assert.ok(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('id="menuTouchControlsBtn"'));

assert.ok(isMobileViewport(390));
assert.ok(!isMobileViewport(1280));

// --- HTML/CSS: lo esencial del layout móvil está presente ---
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
assert.ok(html.includes('initMobileControls()'), 'index.html inicializa los controles táctiles');
assert.ok(html.includes('viewport-fit=cover'), 'respeta el notch/zonas seguras');
assert.ok(/toggleMusic\(\); closeMobileMenu/.test(html), 'música accesible desde el menú móvil');
assert.ok(/Salir del juego/.test(html), 'salir accesible desde el menú móvil');
const mobileBlock = css.slice(css.lastIndexOf('Interfaz móvil (≤768px)'));
assert.ok(/#debug-toggle[^{]*\{\s*display: none !important/.test(mobileBlock), 'botón de depuración oculto en móvil');
assert.ok(/font-size: 16px/.test(mobileBlock), 'inputs a 16px para evitar el zoom de iOS');
assert.ok(/\.mobile-bottom-bars \{[^}]*position: static/.test(mobileBlock), 'barras inferiores en el flujo, sin solaparse');

// Controles integrados con el diseño: paneles dorados como la barra rápida, acoplados (no flotando sobre el mapa)
assert.ok(/\.touch-panel \{[^}]*border: 2px solid #ffd700/.test(mobileBlock), 'controles con el panel dorado del HUD');
assert.ok(/\.touch-controls \{[^}]*order: 4/.test(mobileBlock), 'en vertical la consola va acoplada bajo las barras');
const mc = fs.readFileSync(new URL('../js/ui/MobileControls.js', import.meta.url), 'utf8');
assert.ok(mc.includes('container.appendChild(wrap)'), 'la consola no se superpone al canvas');

console.log('✅ mobileUi.test.mjs OK');

// --- Vista del mapa: en móvil vertical menos casillas y más altas (mapa más grande) ---
{
    const { getViewportTiles, DESKTOP_VIEWPORT, MOBILE_PORTRAIT_COLUMNS } = await import('../js/config.js');
    const fakeWin = (matches, innerWidth = 390, innerHeight = 664) => ({ matchMedia: () => ({ matches }), innerWidth, innerHeight });
    // iPhone 13 en Safari (390x664 útiles): 11 columnas → 19 filas, proporción ≥ la de la pantalla
    const vp = getViewportTiles(fakeWin(true));
    assert.deepStrictEqual(vp, { width: MOBILE_PORTRAIT_COLUMNS, height: 19 });
    assert.ok(vp.height / vp.width >= 664 / 390, 'el canvas cubre toda la pantalla sin franjas laterales');
    assert.ok(getViewportTiles(fakeWin(true, 390, 300)).height >= 13, 'mínimo de filas');
    assert.ok(getViewportTiles(fakeWin(true, 200, 2000)).height <= 40, 'no más filas que el mapa');
    assert.deepStrictEqual(getViewportTiles(fakeWin(false)), DESKTOP_VIEWPORT);
    assert.deepStrictEqual(getViewportTiles(undefined), DESKTOP_VIEWPORT);
    assert.deepStrictEqual(DESKTOP_VIEWPORT, { width: 20, height: 13 }, 'escritorio no cambia');
    // Toque sobre el canvas vertical (416x480) recortado en altura: franjas laterales
    const q = canvasPointFromClient(195, 150, { left: 0, top: 0, width: 390, height: 300 }, 416, 480);
    assert.ok(q.inside);
    assert.strictEqual(Math.round(q.x), 208);
    assert.strictEqual(Math.round(q.y), 240);
    // object-fit: cover — canvas 352x608 a pantalla completa 390x664: escala 1.108, recorte vertical
    const c = canvasPointFromClient(195, 332, { left: 0, top: 0, width: 390, height: 664 }, 352, 608, 'cover');
    assert.ok(c.inside);
    assert.strictEqual(Math.round(c.x), 176);
    assert.strictEqual(Math.round(c.y), 304);
    const c0 = canvasPointFromClient(0, 0, { left: 0, top: 0, width: 390, height: 664 }, 352, 608, 'cover');
    assert.strictEqual(Math.round(c0.x), 0, 'cover: sin franjas laterales');
}
console.log('✓ vista de mapa móvil');
