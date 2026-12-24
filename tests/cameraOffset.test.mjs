// Cámara en el móvil vertical: el jugador se centra en la zona que no tapan el HUD
// ni el joystick/botones. Ejecutar: node tests/cameraOffset.test.mjs
import assert from 'assert';
import { computeCameraOffsetRows, cameraTopY, cameraLeftX } from '../js/graphics/CameraOffset.js';

// iPhone 390x844, 11x24 casillas (canvas 352x768) a pantalla completa
const base = {
    canvasRect: { top: 0, height: 844 }, rectWidth: 390,
    canvasWidth: 352, canvasHeight: 768, tileSize: 32, viewportRows: 24
};

// Sin interfaz: no se mueve
assert.strictEqual(computeCameraOffsetRows({ ...base, freeTop: 0, freeBottom: 844 }), 0);
// HUD hasta 100 px y controles desde 600 px: centro libre 72 px más arriba = 2 casillas
const rows = computeCameraOffsetRows({ ...base, freeTop: 100, freeBottom: 600 });
assert.strictEqual(rows, 2);
// Datos inválidos o controles ocultos -> 0
assert.strictEqual(computeCameraOffsetRows({ ...base, canvasRect: { top: 0, height: 0 }, freeTop: 0, freeBottom: 600 }), 0);
assert.strictEqual(computeCameraOffsetRows({ ...base, freeTop: 500, freeBottom: 400 }), 0);
// Nunca más de media vista
assert.ok(computeCameraOffsetRows({ ...base, freeTop: 0, freeBottom: 30 }) <= 11);

// cameraTopY/cameraLeftX: la cámara sigue al jugador también en los bordes del mapa
// (fuera del mapa se pinta negro), sin quedarse fija
assert.strictEqual(cameraTopY(20, 24, 40, 0), 8);
assert.strictEqual(cameraTopY(2, 24, 40, 0), -10);
assert.strictEqual(cameraTopY(39, 24, 40, 0), 27);
assert.strictEqual(cameraTopY(20, 24, 40, 4), 12);
assert.strictEqual(cameraTopY(39, 24, 40, 4), 31);
assert.strictEqual(cameraTopY(2, 24, 40, 4), -6);
assert.strictEqual(cameraLeftX(0, 11), -5);
assert.strictEqual(cameraLeftX(20, 11), 15);

console.log('✅ cameraOffset: OK');
