/**
 * MobileControls.js
 * Controles táctiles para móvil, al estilo de los MMORPG móviles
 * (Tibia Mobile, Albion, Ragnarok M): cruceta a la izquierda, acciones a la
 * derecha y botones de menú/chat siempre a mano. Simulan las teclas que ya
 * lee GameLoop (flechas, ESPACIO, E, X), así no se duplica lógica de juego.
 */

import { keys } from '../core/Input.js';

export const MOBILE_BREAKPOINT = 768;

/** Botones de la cruceta y de acción → tecla simulada */
export const DPAD_KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
/** 'Action' = botón ACCIÓN: abre la puerta de delante o interactúa (GameLoop) */
export const ACTION_KEYS = { attack: ' ', action: 'Action', shoot: 'x' };

/** Joystick (como en Godot): zona muerta y tiempo mínimo de pulsación de un toque corto */
export const JOY_DEAD_ZONE = 0.25;
export const MIN_DIR_HOLD_MS = 120;

/**
 * Dirección de la rejilla según el desplazamiento del dedo respecto al centro
 * del joystick: gana el eje dominante; dentro de la zona muerta → null.
 */
export function directionFromVector(dx, dy, radius) {
    if (!radius) return null;
    const nx = dx / radius, ny = dy / radius;
    if (Math.hypot(nx, ny) < JOY_DEAD_ZONE) return null;
    if (Math.abs(nx) > Math.abs(ny)) return nx > 0 ? 'right' : 'left';
    return ny > 0 ? 'down' : 'up';
}

/** Posición del pomo limitada al radio de la base */
export function clampKnob(dx, dy, radius) {
    const len = Math.hypot(dx, dy);
    if (len <= radius || len === 0) return { x: dx, y: dy };
    return { x: dx / len * radius, y: dy / len * radius };
}

export function isMobileViewport(width = (typeof window !== 'undefined' ? window.innerWidth : 1024)) {
    return width <= MOBILE_BREAKPOINT;
}

/** Pulsa/suelta una tecla virtual (keyMap inyectable para tests) */
export function setVirtualKey(key, pressed, keyMap = keys) {
    keyMap[key] = !!pressed;
}

/** Suelta todas las teclas de la cruceta (al perder el foco o levantar el dedo fuera) */
export function releaseAllDirections(keyMap = keys) {
    Object.values(DPAD_KEYS).forEach(k => { keyMap[k] = false; });
}

const DPAD_HTML = `
    <div class="touch-joystick" role="application" aria-label="Joystick de movimiento: desliza el dedo para andar">
        <div class="joy-base">
            <span class="joy-mark joy-up"></span><span class="joy-mark joy-down"></span>
            <span class="joy-mark joy-left"></span><span class="joy-mark joy-right"></span>
            <span class="joy-knob"></span>
        </div>
    </div>
    <div class="touch-actions">
        <button type="button" class="touch-btn round-btn action-attack" data-action="attack" aria-label="Atacar"><span class="action-icon">⚔️</span><span class="action-label">Atacar</span></button>
        <button type="button" class="touch-btn round-btn action-action" data-action="action" aria-label="Acción: abrir puerta, hablar, recoger"><span class="action-icon">🚪</span><span class="action-label">Acción</span></button>
        <button type="button" class="touch-btn round-btn action-shoot" data-action="shoot" aria-label="Disparar"><span class="action-icon">🏹</span><span class="action-label">Disparar</span></button>
    </div>`;

/**
 * Joystick virtual: el dedo se apoya en cualquier punto de la base y, al
 * deslizarlo, el personaje anda hacia el eje dominante (4 direcciones).
 * Un toque corto se mantiene MIN_DIR_HOLD_MS para que el paso se dé.
 */
function setupJoystick(root, keyMap = keys) {
    const base = root.querySelector('.joy-base');
    const knob = root.querySelector('.joy-knob');
    if (!base || !knob) return;
    let pointerId = null;
    let center = { x: 0, y: 0 };
    let radius = 1;
    let current = null;
    let pressedAt = 0;
    let releaseTimer = null;

    const setDir = (dir, immediate = false) => {
        if (dir === current) { if (dir && releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; } return; }
        if (!dir && !immediate && Date.now() - pressedAt < MIN_DIR_HOLD_MS) {
            if (!releaseTimer) releaseTimer = setTimeout(() => { releaseTimer = null; setDir(null, true); }, MIN_DIR_HOLD_MS - (Date.now() - pressedAt));
            return;
        }
        if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
        releaseAllDirections(keyMap);
        current = dir;
        base.dataset.dir = dir || '';
        if (dir) { setVirtualKey(DPAD_KEYS[dir], true, keyMap); pressedAt = Date.now(); }
    };
    const moveKnob = (x, y) => { knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`; };
    const update = (e) => {
        const k = clampKnob(e.clientX - center.x, e.clientY - center.y, radius);
        moveKnob(k.x, k.y);
        setDir(directionFromVector(e.clientX - center.x, e.clientY - center.y, radius));
    };
    const end = (e) => {
        if (pointerId === null || (e && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
        pointerId = null;
        base.classList.remove('active');
        moveKnob(0, 0);
        setDir(null);
    };

    base.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const r = base.getBoundingClientRect();
        center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        radius = Math.max(1, r.width / 2);
        pointerId = e.pointerId;
        base.classList.add('active');
        if (base.setPointerCapture && e.pointerId !== undefined) {
            try { base.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
        }
        update(e);
    });
    base.addEventListener('pointermove', (e) => {
        if (pointerId === null || e.pointerId !== pointerId) return;
        e.preventDefault();
        update(e);
    });
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
    base.addEventListener('lostpointercapture', end);
    base.addEventListener('contextmenu', e => e.preventDefault());
}

/**
 * Crea la consola de control (joystick + 3 botones redondos) y los botones rápidos del HUD.
 * Usa los mismos paneles que la barra rápida: en vertical va acoplada bajo las
 * barras (sin tapar el mapa); en horizontal el CSS la superpone a los lados.
 * Idempotente: si ya existen no hace nada.
 */
export function initMobileControls(doc = document) {
    const container = doc.querySelector('.game-container');
    const mainGame = doc.querySelector('.main-game');
    if (!container || !mainGame || doc.querySelector('.touch-controls')) return;

    applyTouchControlsHidden(doc, loadTouchControlsHidden());

    const wrap = doc.createElement('div');
    wrap.className = 'touch-controls';
    wrap.innerHTML = DPAD_HTML;
    container.appendChild(wrap);

    // El minimapa vive en la barra lateral, oculta en móvil: llevarlo sobre el mapa
    // (Minimap.placeMinimap lo recoloca al mostrarlo/girar la pantalla)
    const minimap = doc.getElementById('minimapContainer');
    if (minimap && isMobileViewport()) mainGame.appendChild(minimap);

    // Joystick: desliza el dedo para andar (como la cruceta de Godot)
    setupJoystick(wrap);

    // Acciones: un toque = una pulsación (GameLoop limpia la tecla tras usarla)
    wrap.querySelectorAll('[data-action]').forEach(btn => {
        const key = ACTION_KEYS[btn.dataset.action];
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            setVirtualKey(key, true);
            btn.classList.add('pressed');
            if (navigator.vibrate) navigator.vibrate(10);
        });
        const up = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('contextmenu', e => e.preventDefault());
    });

    // Al cambiar de app o rotar, no dejar al personaje andando solo
    window.addEventListener('blur', () => releaseAllDirections());
    doc.addEventListener('visibilitychange', () => releaseAllDirections());

    // Botones rápidos en el HUD: menú y chat (la cabecera con ☰ está oculta en móvil)
    const hud = doc.getElementById('minimalistHUD');
    if (hud && !hud.querySelector('.hud-quick-buttons')) {
        const quick = doc.createElement('div');
        quick.className = 'hud-quick-buttons';
        quick.innerHTML = `
            <button type="button" class="hud-quick-btn" id="hudChatBtn" aria-label="Mostrar u ocultar chat">💬<span class="hud-badge" id="hudChatBadge" hidden></span></button>
            <button type="button" class="hud-quick-btn" id="hudMenuBtn" aria-label="Abrir menú">☰</button>`;
        hud.appendChild(quick);

        quick.querySelector('#hudMenuBtn').addEventListener('click', () => {
            const menu = doc.getElementById('mobileMenu');
            if (menu) menu.style.display = 'flex';
        });
        quick.querySelector('#hudChatBtn').addEventListener('click', () => toggleMobileChat(doc));
    }
}

/** Abre/cierra el chat en móvil (clase en body; el CSS decide el resto) */
export function toggleMobileChat(doc = document, force) {
    const open = force !== undefined ? !!force : !doc.body.classList.contains('mobile-chat-open');
    doc.body.classList.toggle('mobile-chat-open', open);
    const badge = doc.getElementById('hudChatBadge');
    if (open && badge) badge.hidden = true;
    if (open) {
        const log = doc.getElementById('chatLog');
        if (log) log.scrollTop = log.scrollHeight;
    }
    return open;
}

/** Marca mensajes sin leer en el botón de chat si está cerrado */
export function notifyMobileChat(doc = document) {
    if (doc.body.classList.contains('mobile-chat-open')) return false;
    const badge = doc.getElementById('hudChatBadge');
    if (badge) badge.hidden = false;
    return true;
}

/** Ajuste persistente: ocultar la consola táctil (cruceta + acciones) */
export const TOUCH_HIDDEN_KEY = 'touchControlsHidden';

function defaultStorage() {
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; }
}

export function loadTouchControlsHidden(storage = defaultStorage()) {
    try { return !!storage && storage.getItem(TOUCH_HIDDEN_KEY) === '1'; } catch (_) { return false; }
}

export function applyTouchControlsHidden(doc = document, hidden) {
    doc.body.classList.toggle('touch-controls-hidden', !!hidden);
    const label = doc.querySelector('#menuTouchControlsBtn .menu-touch-label');
    if (label) label.textContent = hidden ? 'Mostrar controles' : 'Ocultar controles';
    if (hidden) releaseAllDirections();
    return !!hidden;
}

/** Alterna (o fuerza) la visibilidad y la guarda */
export function toggleTouchControls(doc = document, force, storage = defaultStorage()) {
    const hidden = force !== undefined ? !!force : !doc.body.classList.contains('touch-controls-hidden');
    applyTouchControlsHidden(doc, hidden);
    try { if (storage) storage.setItem(TOUCH_HIDDEN_KEY, hidden ? '1' : '0'); } catch (_) { /* noop */ }
    return hidden;
}
