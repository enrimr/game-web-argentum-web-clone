// Interfaz móvil del web
// Ejecutar: node tests/mobileUi.test.mjs
import assert from 'assert';
import fs from 'fs';
import { canvasPointFromClient } from '../js/core/CanvasPoint.js';
import {
    isMobileViewport, setVirtualKey, releaseAllDirections, DPAD_KEYS, ACTION_KEYS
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
    const { getViewportTiles, DESKTOP_VIEWPORT, MOBILE_PORTRAIT_VIEWPORT } = await import('../js/config.js');
    const fakeWin = matches => ({ matchMedia: () => ({ matches }) });
    assert.deepStrictEqual(getViewportTiles(fakeWin(true)), MOBILE_PORTRAIT_VIEWPORT);
    assert.deepStrictEqual(getViewportTiles(fakeWin(false)), DESKTOP_VIEWPORT);
    assert.deepStrictEqual(getViewportTiles(undefined), DESKTOP_VIEWPORT);
    assert.ok(MOBILE_PORTRAIT_VIEWPORT.height > MOBILE_PORTRAIT_VIEWPORT.width, 'en vertical el canvas es más alto que ancho');
    assert.deepStrictEqual(DESKTOP_VIEWPORT, { width: 20, height: 13 }, 'escritorio no cambia');
    // Toque sobre el canvas vertical (416x480) recortado en altura: franjas laterales
    const q = canvasPointFromClient(195, 150, { left: 0, top: 0, width: 390, height: 300 }, 416, 480);
    assert.ok(q.inside);
    assert.strictEqual(Math.round(q.x), 208);
    assert.strictEqual(Math.round(q.y), 240);
}
console.log('✓ vista de mapa móvil');
