// Interfaz móvil del web
// Ejecutar: node tests/mobileUi.test.mjs
import assert from 'assert';
import fs from 'fs';
import { canvasPointFromClient } from '../js/core/CanvasPoint.js';
import {
    isMobileViewport, setVirtualKey, releaseAllDirections, DPAD_KEYS, ACTION_KEYS,
    toggleTouchControls, loadTouchControlsHidden, TOUCH_HIDDEN_KEY,
    directionFromVector, clampKnob, JOY_DIR_KEYS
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
assert.strictEqual(ACTION_KEYS.action, 'Action');
assert.deepStrictEqual(Object.keys(ACTION_KEYS).sort(), ['action', 'attack', 'hide', 'shapeshift', 'shoot'], 'cuatro botones redondos (+ Forma solo para Trampantojos)');
assert.strictEqual(ACTION_KEYS.shapeshift, 't');
assert.strictEqual(ACTION_KEYS.hide, 'h', 'el botón Ocultar pulsa la tecla H');
const gl = fs.readFileSync(new URL('../js/core/GameLoop.js', import.meta.url), 'utf8');
assert.ok(/isKeyPressed\('Action'\)[\s\S]{0,200}getDoorInFrontOfPlayer[\s\S]{0,200}handleDoorToggle\(\)[\s\S]{0,120}handleInteractions\(\)/.test(gl), 'ACCIÓN abre la puerta o interactúa');

// --- Joystick: eje dominante y zona muerta ---
assert.strictEqual(directionFromVector(0, 0, 60), null);
assert.strictEqual(directionFromVector(10, 5, 60), null, 'dentro de la zona muerta');
assert.strictEqual(directionFromVector(40, 10, 60), 'right');
assert.strictEqual(directionFromVector(-40, 10, 60), 'left');
assert.strictEqual(directionFromVector(-40, 30, 60), 'down-left', 'inclinado ~37° → diagonal');
assert.strictEqual(directionFromVector(10, -50, 60), 'up');
assert.strictEqual(directionFromVector(-20, 45, 60), 'down');
assert.strictEqual(directionFromVector(500, 0, 60), 'right', 'fuera de la base sigue andando');
// Diagonales: 8 sectores y teclas dobles
assert.strictEqual(directionFromVector(40, -40, 60), 'up-right');
assert.strictEqual(directionFromVector(-40, -40, 60), 'up-left');
assert.strictEqual(directionFromVector(40, 40, 60), 'down-right');
assert.deepStrictEqual(JOY_DIR_KEYS['up-right'], ['ArrowUp', 'ArrowRight']);
// Histéresis: en la frontera recta/diagonal (~27,5°) no salta con un temblor
const at = deg => [50 * Math.cos(deg * Math.PI / 180), 50 * Math.sin(deg * Math.PI / 180)];
assert.strictEqual(directionFromVector(...at(25), 60), 'right');
assert.strictEqual(directionFromVector(...at(30), 60), 'down-right');
assert.strictEqual(directionFromVector(...at(31), 60, 'right'), 'right', 'mantiene la dirección activa cerca del borde');
assert.strictEqual(directionFromVector(...at(24), 60, 'down-right'), 'down-right');
assert.strictEqual(directionFromVector(...at(45), 60, 'right'), 'down-right', 'un cambio claro sí cambia');
assert.strictEqual(directionFromVector(...at(-90), 60, 'down'), 'up', 'cambio de sentido sin levantar el dedo');
assert.strictEqual(directionFromVector(12, 0, 60, 'right'), 'right', 'zona muerta menor al estar andando');
assert.strictEqual(directionFromVector(8, 0, 60, 'right'), null);
assert.deepStrictEqual(clampKnob(10, 0, 60), { x: 10, y: 0 });
const ck = clampKnob(300, 400, 50);
assert.ok(Math.abs(ck.x - 30) < 1e-9 && Math.abs(ck.y - 40) < 1e-9, 'el pomo no sale de la base');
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
assert.ok(/\.joy-base \{[^}]*border-radius: 50%/.test(mobileBlock), 'joystick redondo');
assert.ok(/\.round-btn \{[^}]*border-radius: 50%/.test(mobileBlock), 'botones de acción redondos');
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
    // Horizontal (743x402 útiles): 11 filas y columnas según la proporción → cubre toda la pantalla
    const landWin = (w, h) => ({ matchMedia: (q) => ({ matches: !q.includes('portrait') }), innerWidth: w, innerHeight: h });
    const land = getViewportTiles(landWin(743, 402));
    assert.deepStrictEqual(land, { width: 21, height: 11 });
    assert.ok(land.width / land.height >= 743 / 402, 'horizontal sin franjas laterales');
    assert.ok(getViewportTiles(landWin(5000, 300)).width <= 60, 'no más columnas que el mapa');
    // Al girar se recalcula la vista sin recargar
    const { CONFIG, updateViewportTiles } = await import('../js/config.js');
    assert.strictEqual(updateViewportTiles(landWin(743, 402)), true);
    assert.deepStrictEqual([CONFIG.VIEWPORT_WIDTH, CONFIG.VIEWPORT_HEIGHT], [21, 11]);
    assert.strictEqual(updateViewportTiles(landWin(743, 402)), false);
    updateViewportTiles(fakeWin(false));
    const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    assert.ok(/@media \(orientation: landscape\) \{\s*#gameCanvas \{[^}]*position: fixed;[^}]*object-fit: cover/.test(css), 'en horizontal el mapa ocupa toda la pantalla');
    const land_css = css.slice(css.indexOf('@media (orientation: landscape) {'));
    assert.ok(/\.minimalist-hud \{[^}]*justify-content: space-between;[^}]*pointer-events: none;/.test(land_css), 'horizontal: menú y chat en la esquina superior derecha');
    assert.ok(/\.mobile-bottom-bars \{[^}]*position: fixed;[^}]*flex-wrap: nowrap;/.test(land_css), 'horizontal: inventario y hechizos en una fila abajo');
    assert.ok(css.includes('@media (orientation: portrait), (orientation: landscape) {'), 'casillas con --bar-slot en ambas orientaciones');
    const core = fs.readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
    assert.ok(core.includes("addEventListener('resize', syncViewportToScreen)"), 'se recalcula al girar');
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

// --- Iconos de los controles: SVG propios, sin emojis ---
{
    const src = fs.readFileSync(new URL('../js/ui/MobileControls.js', import.meta.url), 'utf8');
    const html = src.slice(src.indexOf('const ICONS'), src.indexOf('function setupJoystick'));
    assert.ok(!/\p{Extended_Pictographic}/u.test(html), 'sin emojis en los botones de acción');
    for (const k of ['attack', 'action', 'shoot']) assert.ok(src.includes('${ICONS.' + k + '}'), 'icono svg ' + k);
    assert.ok(src.includes('${ICONS.chat}') && src.includes('${ICONS.menu}'), 'iconos svg en chat y menú');
}
console.log('✓ iconos svg');

// Menú móvil centrado en el área visible (no cortado por la barra de Safari)
{
    const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    const tail = css.slice(css.indexOf('/* Menú: ventana centrada'));
    assert.ok(/\.mobile-menu \{[^}]*height: 100dvh;[^}]*align-items: center;[^}]*justify-content: center;/.test(tail), 'menú centrado con dvh');
    assert.ok(/\.menu-content \{[^}]*position: relative;[^}]*max-height: 100%;/.test(tail), 'contenido del menú cabe en pantalla');
}
console.log('✓ menú centrado');

// --- Botón Meditar en la barra móvil y ficha de descripción de objetos ---
{
    const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const spells = html.slice(html.indexOf('class="mobile-spells-container"'), html.indexOf('<!-- Mobile menu modal -->'));
    assert.ok(spells.includes('id="mobileMeditateBtn"'), 'botón Meditar dentro de la barra de hechizos móvil');
    const spellsUi = fs.readFileSync(new URL('../js/ui/SpellsUI.js', import.meta.url), 'utf8');
    assert.ok(/getElementById\('mobileMeditateBtn'\)[\s\S]*toggleMeditation\(\)/.test(spellsUi), 'el botón móvil alterna la meditación');
    assert.ok(/setInterval\([^\n]*syncMeditateButtons/.test(spellsUi), 'el botón refleja cuando la meditación se corta al moverse');
    // 💤 🎵 🐎 junto a 🧘: tocar y cabalgar ocultos hasta tener laúd o caballo
    const mc = fs.readFileSync(new URL('../js/ui/MobileControls.js', import.meta.url), 'utf8');
    const poses = mc.slice(mc.indexOf('class="touch-poses"'));
    for (const pose of ['sleep', 'play', 'ride']) assert.ok(poses.includes(`data-pose="${pose}"`), `botón de pose ${pose}`);
    assert.ok(/data-pose="play"[^>]*hidden/.test(poses) && /data-pose="ride"[^>]*hidden/.test(poses), 'tocar/cabalgar ocultos al empezar');
    assert.ok(/setInterval\([^\n]*syncPoseButtons/.test(spellsUi), 'los botones de pose se actualizan con el inventario');
    const ui = fs.readFileSync(new URL('../js/ui/UI.js', import.meta.url), 'utf8');
    const touch = ui.slice(ui.indexOf("addEventListener('touchstart'"), ui.indexOf("addEventListener('touchcancel'"));
    assert.ok(touch.includes('showItemInfo(item, actualIndex)'), 'pulsación larga muestra la descripción');
    assert.ok(ui.includes('class="item-info-drop">Tirar</button>'), 'la ficha de la pulsación larga tiene botón Tirar');
    assert.ok(/item-info-drop[\s\S]*requestDropItem\(index, current\)/.test(ui), 'el botón Tirar suelta el objeto de esa casilla');
    assert.ok(!touch.includes('toggleEquipItem'), 'pulsación larga ya no equipa (lo hacía también el click → doble cambio)');
    assert.ok(ui.includes('Ver descripción'), 'menú contextual de escritorio con "Ver descripción"');
    const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    assert.ok(css.includes('calc((100vw - 112px) / 8)'), 'las casillas dejan sitio al botón Meditar');
}
console.log('✓ botón Meditar móvil y descripción de objetos');

// --- En partida no se puede seleccionar texto (interfiere con los controles) ---
{
    const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    const block = css.match(/\n\.game-container \{[^}]*\}/)[0];
    assert.ok(/user-select:\s*none/.test(block), '.game-container bloquea la selección');
    assert.ok(/-webkit-touch-callout:\s*none/.test(block), 'sin menú de pulsación larga en iOS');
    assert.ok(/\.game-container input,[^{]*\{[^}]*user-select:\s*text/.test(css), 'los inputs siguen siendo seleccionables');
}

// --- Escritorio: el mapa encoge para caber y las barras móviles no ocupan sitio ---
{
    const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    const base = css.match(/\n#gameCanvas \{[^}]*\}/)[0];
    assert.ok(/min-height:\s*0/.test(base), 'el canvas puede encoger por debajo de su alto intrínseco');
    const desk = css.slice(css.indexOf('@media (min-width: 769px)')).slice(0, 200);
    assert.ok(/\.mobile-bottom-bars\s*\{\s*display:\s*none/.test(desk), 'barras móviles ocultas en escritorio');
}
console.log('✓ layout de escritorio cabe en pantalla');
