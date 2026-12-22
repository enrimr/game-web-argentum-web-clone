// Móvil con controles de HUD: tocar el suelo no mueve al personaje
// Ejecutar: node tests/tapToMoveHud.test.mjs
import assert from 'assert';
import fs from 'fs';
import { isTapToMoveDisabled, toggleTouchControls } from '../js/ui/MobileControls.js';

function fakeDoc({ withControls = true, hidden = false } = {}) {
    const classes = new Set(hidden ? ['touch-controls-hidden'] : []);
    return {
        body: { classList: {
            contains: c => classes.has(c),
            toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); return on; }
        } },
        querySelector: sel => (sel === '.touch-controls' && withControls ? {} : null)
    };
}

// Móvil + controles de HUD visibles → sin movimiento por toque
assert.strictEqual(isTapToMoveDisabled(fakeDoc(), 390), true);
// Móvil con controles ocultos → el toque sigue moviendo
assert.strictEqual(isTapToMoveDisabled(fakeDoc({ hidden: true }), 390), false);
// Escritorio → nada cambia (aunque exista la consola en el DOM)
assert.strictEqual(isTapToMoveDisabled(fakeDoc(), 1280), false);
// Sin consola táctil creada → el toque mueve
assert.strictEqual(isTapToMoveDisabled(fakeDoc({ withControls: false }), 390), false);

// Cambiar de modo en partida se aplica al momento
const doc = fakeDoc();
const mem = new Map(); const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
toggleTouchControls(doc, true, storage);
assert.strictEqual(isTapToMoveDisabled(doc, 390), false);
toggleTouchControls(doc, false, storage);
assert.strictEqual(isTapToMoveDisabled(doc, 390), true);

// ClickHandler consulta el modo antes de mover a suelo/agua, pero no en entidades
const src = fs.readFileSync(new URL('../js/core/ClickHandler.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export function handleCanvasClick'), src.indexOf('function handleEntityClick'));
const walk = body.slice(body.indexOf('isWalkable(gameState.map'));
assert.ok(walk.indexOf('isTapToMoveDisabled()') < walk.indexOf("setAutoMoveTarget(worldCoords.x, worldCoords.y, 'position'"), 'suelo bloqueado');
const swim = walk.slice(walk.indexOf('wantsToSwim'));
assert.ok(swim.indexOf('isTapToMoveDisabled()') < swim.indexOf('setAutoMoveTarget'), 'nado bloqueado');
assert.ok(body.indexOf('handleEntityClick(clickedEntity') < body.indexOf('isTapToMoveDisabled()'), 'entidades siguen igual');

console.log('✅ tapToMoveHud: OK');
