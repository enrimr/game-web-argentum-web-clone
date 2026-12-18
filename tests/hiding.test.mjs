// 🥷 Ocultarse: petición, respuesta del servidor y avisos de otros jugadores
import assert from 'assert';
import fs from 'fs';
import { requestHide, applyHideResult, applyPlayerHidden, isPlayerHidden, updateHideButton } from '../js/systems/Hiding.js';

// Petición: solo online y vivo
let sent = 0;
const socket = { isConnected: true, requestHide: () => { sent++; } };
assert.match(requestHide({ socket, player: { isGhost: true }, online: true }), /fantasma/);
assert.match(requestHide({ socket, player: {}, online: false }), /online/);
assert.match(requestHide({ socket: { isConnected: false }, player: {}, online: true }), /online/);
assert.strictEqual(requestHide({ socket, player: {}, online: true }), null);
assert.strictEqual(sent, 1);

// Respuesta del servidor
const now = 1000;
const me = {};
assert.match(applyHideResult({ success: false, hidden: false, reason: 'failed' }, me, now), /No consigues/);
assert.ok(!isPlayerHidden(me, now));
assert.match(applyHideResult({ success: true, hidden: true, durationMs: 15000 }, me, now), /15 s/);
assert.ok(isPlayerHidden(me, now + 100));
assert.ok(!isPlayerHidden(me, now + 15000), 'caduca aunque no llegue el aviso');
assert.match(applyHideResult({ success: true, hidden: false, reason: 'manual' }, me, now), /Sales/);
assert.ok(!isPlayerHidden(me, now));

// Avisos: yo me descubro al moverme; otro jugador se oculta
applyHideResult({ success: true, hidden: true, durationMs: 15000 }, me, Date.now());
const other = { isHidden: false };
const onlinePlayers = new Map([['b', other]]);
assert.match(applyPlayerHidden({ socketId: 'a', hidden: false, reason: 'move' }, { mySocketId: 'a', player: me, onlinePlayers }), /moverte/);
assert.ok(!isPlayerHidden(me));
assert.strictEqual(applyPlayerHidden({ socketId: 'b', hidden: true }, { mySocketId: 'a', player: me, onlinePlayers }), null);
assert.strictEqual(other.isHidden, true);
applyPlayerHidden({ socketId: 'b', hidden: false }, { mySocketId: 'a', player: me, onlinePlayers });
assert.strictEqual(other.isHidden, false);

// Botón del móvil
const label = { textContent: 'Ocultar' };
const classes = new Set();
const attrs = {};
const btn = { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) }, setAttribute: (k, v) => { attrs[k] = v; }, querySelector: () => label };
const doc = { querySelector: () => btn };
updateHideButton(doc, true);
assert.ok(classes.has('active'));
assert.strictEqual(attrs['aria-pressed'], 'true');
assert.strictEqual(label.textContent, 'Visible');
updateHideButton(doc, false);
assert.strictEqual(label.textContent, 'Ocultar');

// Integración: botón en la consola táctil, tecla H y jugadores ocultos sin dibujar ni seleccionar
const mobile = fs.readFileSync(new URL('../js/ui/MobileControls.js', import.meta.url), 'utf8');
assert.ok(/data-action="hide"/.test(mobile), 'botón Ocultar en el móvil');
const loop = fs.readFileSync(new URL('../js/core/GameLoop.js', import.meta.url), 'utf8');
assert.ok(/isKeyPressed\('h'\)/.test(loop) && /requestHide\(/.test(loop), 'tecla H');
const renderer = fs.readFileSync(new URL('../js/graphics/renderers/RendererCore.js', import.meta.url), 'utf8');
const sync = fs.readFileSync(new URL('../js/core/OnlinePlayerSync.js', import.meta.url), 'utf8');
assert.ok(/getVisibleOnlinePlayers\(/.test(renderer) && /player\.isHidden\) continue;/.test(sync), 'no se dibuja a los ocultos');
const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
assert.ok(/\.action-hide \{ grid-area: 1 \/ 1;/.test(css), 'el botón ocupa el hueco libre');

console.log('✅ hiding.test OK');
