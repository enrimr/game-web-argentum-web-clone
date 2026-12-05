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
    <div class="touch-dpad" aria-label="Cruceta de movimiento">
        <button type="button" class="touch-btn dpad-up" data-dir="up" aria-label="Arriba">▲</button>
        <button type="button" class="touch-btn dpad-left" data-dir="left" aria-label="Izquierda">◀</button>
        <button type="button" class="touch-btn dpad-right" data-dir="right" aria-label="Derecha">▶</button>
        <button type="button" class="touch-btn dpad-down" data-dir="down" aria-label="Abajo">▼</button>
    </div>
    <div class="touch-actions">
        <button type="button" class="touch-btn action-attack" data-action="attack" aria-label="Atacar / interactuar">⚔️</button>
        <button type="button" class="touch-btn action-door" data-action="door" aria-label="Abrir o cerrar puerta">🚪</button>
        <button type="button" class="touch-btn action-shoot" data-action="shoot" aria-label="Disparar">🏹</button>
    </div>`;

/**
 * Crea los controles táctiles sobre el canvas y los botones rápidos del HUD.
 * Idempotente: si ya existen no hace nada.
 */
export function initMobileControls(doc = document) {
    const mainGame = doc.querySelector('.main-game');
    if (!mainGame || doc.querySelector('.touch-controls')) return;

    const wrap = doc.createElement('div');
    wrap.className = 'touch-controls';
    wrap.innerHTML = DPAD_HTML;
    mainGame.appendChild(wrap);

    // El minimapa vive en la barra lateral, oculta en móvil: llevarlo sobre el mapa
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
