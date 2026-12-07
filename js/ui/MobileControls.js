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
export const ACTION_KEYS = { attack: ' ', door: 'e', shoot: 'x' };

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
    <div class="touch-panel touch-dpad" aria-label="Cruceta de movimiento">
        <button type="button" class="touch-btn dpad-up" data-dir="up" aria-label="Arriba"><span class="dpad-arrow"></span></button>
        <button type="button" class="touch-btn dpad-left" data-dir="left" aria-label="Izquierda"><span class="dpad-arrow"></span></button>
        <span class="dpad-center" aria-hidden="true"></span>
        <button type="button" class="touch-btn dpad-right" data-dir="right" aria-label="Derecha"><span class="dpad-arrow"></span></button>
        <button type="button" class="touch-btn dpad-down" data-dir="down" aria-label="Abajo"><span class="dpad-arrow"></span></button>
    </div>
    <div class="touch-panel touch-actions">
        <button type="button" class="touch-btn action-door" data-action="door" aria-label="Abrir o cerrar puerta"><span class="action-icon">🚪</span><span class="action-label">Puerta</span><span class="action-key">E</span></button>
        <button type="button" class="touch-btn action-shoot" data-action="shoot" aria-label="Disparar"><span class="action-icon">🏹</span><span class="action-label">Disparar</span><span class="action-key">X</span></button>
        <button type="button" class="touch-btn action-attack" data-action="attack" aria-label="Atacar / interactuar"><span class="action-icon">⚔️</span><span class="action-label">Atacar</span><span class="action-key">ESP</span></button>
    </div>`;

/**
 * Crea la consola de control (cruceta + acciones) y los botones rápidos del HUD.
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

    // Cruceta: mantener pulsado = andar (como mantener la flecha)
    wrap.querySelectorAll('[data-dir]').forEach(btn => {
        const key = DPAD_KEYS[btn.dataset.dir];
        const press = (e) => {
            e.preventDefault();
            releaseAllDirections();
            setVirtualKey(key, true);
            btn.classList.add('pressed');
            if (btn.setPointerCapture && e.pointerId !== undefined) {
                try { btn.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
            }
        };
        const release = (e) => {
            if (e) e.preventDefault();
            setVirtualKey(key, false);
            btn.classList.remove('pressed');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('lostpointercapture', release);
        btn.addEventListener('contextmenu', e => e.preventDefault());
    });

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
