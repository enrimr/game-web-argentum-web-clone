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
/** 'Action' = botón ACCIÓN: abre la puerta de delante o interactúa (GameLoop); 'h' = ocultarse */
export const ACTION_KEYS = { attack: ' ', action: 'Action', shoot: 'x', hide: 'h', shapeshift: 't' };

/** Joystick (como en Godot): zona muerta y tiempo mínimo de pulsación de un toque corto */
export const JOY_DEAD_ZONE = 0.25;
export const MIN_DIR_HOLD_MS = 120;

/**
 * 8 sectores: los cardinales ocupan ±27,5° y las diagonales ±17,5° (se apunta
 * recto más a menudo). La histéresis evita que un temblor del dedo en la frontera
 * entre dos sectores haga saltar la dirección en cada pointermove.
 */
export const DIAG_HALF_ANGLE = 17.5;
export const DIR_HYSTERESIS_DEG = 8;
/** Al soltar hacia el centro, la zona muerta es algo menor (histéresis) */
export const JOY_RELEASE_ZONE = 0.18;
const DIR_ANGLES = {
    right: 0, 'down-right': 45, down: 90, 'down-left': 135,
    left: 180, 'up-left': -135, up: -90, 'up-right': -45,
};
/** Dirección del joystick → teclas simuladas (las diagonales pulsan dos) */
export const JOY_DIR_KEYS = {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    'up-left': ['ArrowUp', 'ArrowLeft'], 'up-right': ['ArrowUp', 'ArrowRight'],
    'down-left': ['ArrowDown', 'ArrowLeft'], 'down-right': ['ArrowDown', 'ArrowRight'],
};
const halfAngle = dir => dir.includes('-') ? DIAG_HALF_ANGLE : 45 - DIAG_HALF_ANGLE;
const angleDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/**
 * Dirección según el desplazamiento del dedo respecto al centro del joystick
 * (8 direcciones; dentro de la zona muerta → null). `current` es la dirección
 * activa: se mantiene mientras el dedo no salga claramente de su sector.
 */
export function directionFromVector(dx, dy, radius, current = null) {
    if (!radius) return null;
    const nx = dx / radius, ny = dy / radius;
    const active = current && DIR_ANGLES[current] !== undefined;
    if (Math.hypot(nx, ny) < (active ? JOY_RELEASE_ZONE : JOY_DEAD_ZONE)) return null;
    const ang = Math.atan2(ny, nx) * 180 / Math.PI;
    if (active && angleDiff(ang, DIR_ANGLES[current]) <= halfAngle(current) + DIR_HYSTERESIS_DEG) return current;
    for (const [dir, a] of Object.entries(DIR_ANGLES)) {
        if (angleDiff(ang, a) <= halfAngle(dir)) return dir;
    }
    return null;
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

/* Iconos SVG propios (sin emojis): trazo en currentColor */
const svg = (body, extra = '') => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${body}</svg>`;
const ICONS = {
    // Espada: hoja diagonal, guarda y pomo
    attack: svg('<path d="M20 4 L9.5 14.5"/><path d="M20 4 L19.5 8 L11 16.5"/><path d="M20 4 L16 4.5 L7.5 13"/><path d="M6 12 L12 18"/><path d="M8.5 15.5 L4.5 19.5"/><circle cx="3.8" cy="20.2" r="1.2"/>'),
    // Puerta entreabierta con pomo
    action: svg('<path d="M4 21 H20"/><path d="M6 21 V3 H16 V21"/><path d="M6 3 L13 5.5 V21.5 L6 21"/><circle cx="11" cy="13" r="0.9" fill="currentColor"/>'),
    // Arco tensado con flecha
    shoot: svg('<path d="M5 3 Q21 3 21 19"/><path d="M5 3 L21 19" stroke-width="1"/><path d="M4 20 L17 7"/><path d="M17 7 L13 7.5 M17 7 L16.5 11"/><path d="M4 20 L4 16.5 M4 20 L7.5 20"/>'),
    // Bocadillo de chat con tres puntos
    chat: svg('<path d="M4 5 H20 V16 H10 L5 20 V16 H4 Z"/><circle cx="8.5" cy="10.5" r="0.6" fill="currentColor"/><circle cx="12" cy="10.5" r="0.6" fill="currentColor"/><circle cx="15.5" cy="10.5" r="0.6" fill="currentColor"/>'),
    // Dormir: luna creciente y zetas
    sleep: svg('<path d="M14 4 A8 8 0 1 0 20 15 A6.5 6.5 0 0 1 14 4 Z"/><path d="M15 3 H19 L15 8 H19" stroke-width="1.5"/>'),
    // Tocar: laúd (caja redonda, boca y mástil)
    play: svg('<circle cx="9" cy="15" r="6"/><circle cx="9" cy="15" r="1.6"/><path d="M13.2 10.8 L20 4"/><path d="M18.5 3 L21 5.5"/>'),
    // Cabalgar: cabeza de caballo con crin
    ride: svg('<path d="M7 21 L9 13 L5 11 L6 8 L11 5 L13 2 L14 5 C18 6 20 10 19 14 L18 21"/><path d="M11 5 C13 7 15 9 15 13" stroke-width="1.5"/><circle cx="9" cy="8.5" r="0.7" fill="currentColor"/>'),
    // Ocultarse: ojo tachado
    shapeshift: svg('<path d="M12 3 L19 10 L12 21 L5 10 Z"/><path d="M5 10 H19"/><path d="M9 10 L12 21 L15 10"/>'),
    hide: svg('<path d="M2 12 C5 6.5 8.5 4.5 12 4.5 C15.5 4.5 19 6.5 22 12 C19 17.5 15.5 19.5 12 19.5 C8.5 19.5 5 17.5 2 12 Z"/><circle cx="12" cy="12" r="3"/><path d="M4 20 L20 4"/>'),
    // Menú: tres líneas
    menu: svg('<path d="M4 6 H20"/><path d="M4 12 H20"/><path d="M4 18 H20"/>'),
};

const DPAD_HTML = `
    <div class="touch-joystick" role="application" aria-label="Joystick de movimiento: desliza el dedo para andar">
        <div class="joy-base">
            <span class="joy-mark joy-up"></span><span class="joy-mark joy-down"></span>
            <span class="joy-mark joy-left"></span><span class="joy-mark joy-right"></span>
            <span class="joy-knob"></span>
        </div>
    </div>
    <div class="touch-actions">
        <!-- Dormir siempre; tocar y cabalgar solo si llevas laúd o caballo (syncPoseButtons en js/ui/SpellsUI.js) -->
        <div class="touch-poses">
            <button type="button" class="round-btn pose-btn mobile-pose-btn" data-pose="ride" aria-label="Cabalgar" aria-pressed="false" hidden>${ICONS.ride}</button>
            <button type="button" class="round-btn pose-btn mobile-pose-btn" data-pose="play" aria-label="Tocar el laúd" aria-pressed="false" hidden>${ICONS.play}</button>
            <button type="button" class="round-btn pose-btn mobile-pose-btn" data-pose="sleep" aria-label="Dormir" aria-pressed="false">${ICONS.sleep}</button>
        </div>
        <button type="button" class="touch-btn round-btn action-shapeshift" data-action="shapeshift" aria-label="Trampantojo: cambiar de forma" aria-pressed="false" hidden><span class="action-icon">${ICONS.shapeshift}</span><span class="action-label">Forma</span></button>
        <button type="button" class="touch-btn round-btn action-hide" data-action="hide" aria-label="Ocultarse" aria-pressed="false"><span class="action-icon">${ICONS.hide}</span><span class="action-label">Ocultar</span></button>
        <button type="button" class="touch-btn round-btn action-attack" data-action="attack" aria-label="Atacar"><span class="action-icon">${ICONS.attack}</span><span class="action-label">Atacar</span></button>
        <button type="button" class="touch-btn round-btn action-action" data-action="action" aria-label="Acción: abrir puerta, hablar, recoger"><span class="action-icon">${ICONS.action}</span><span class="action-label">Acción</span></button>
        <button type="button" class="touch-btn round-btn action-shoot" data-action="shoot" aria-label="Disparar"><span class="action-icon">${ICONS.shoot}</span><span class="action-label">Disparar</span></button>
    </div>`;

/**
 * Joystick virtual: el dedo se apoya en cualquier punto de la base y, al
 * deslizarlo, el personaje anda en 8 direcciones (las diagonales en escalera,
 * ver core/StepDirection.js).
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
        if (dir) { JOY_DIR_KEYS[dir].forEach(k => setVirtualKey(k, true, keyMap)); pressedAt = Date.now(); }
    };
    const moveKnob = (x, y) => { knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`; };
    const update = (e) => {
        const k = clampKnob(e.clientX - center.x, e.clientY - center.y, radius);
        moveKnob(k.x, k.y);
        setDir(directionFromVector(e.clientX - center.x, e.clientY - center.y, radius, current));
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
 * Crea la consola de control (joystick + 4 botones redondos) y los botones rápidos del HUD.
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
            <button type="button" class="hud-quick-btn" id="hudChatBtn" aria-label="Mostrar u ocultar chat">${ICONS.chat}<span class="hud-badge" id="hudChatBadge" hidden></span></button>
            <button type="button" class="hud-quick-btn" id="hudMenuBtn" aria-label="Abrir menú">${ICONS.menu}</button>`;
        hud.appendChild(quick);

        quick.querySelector('#hudMenuBtn').addEventListener('click', () => {
            const menu = doc.getElementById('mobileMenu');
            if (menu) menu.style.display = 'flex';
        });
        quick.querySelector('#hudChatBtn').addEventListener('click', () => {
            const open = toggleMobileChat(doc);
            // En móvil no hay Enter: al abrir, el cursor va directo al campo de texto
            // (debe ser síncrono dentro del toque para que iOS muestre el teclado)
            const input = doc.getElementById('chatInput');
            if (open) input?.focus();
            else input?.blur();
        });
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

/**
 * Con la consola táctil (cruceta + acciones) visible en móvil, tocar el suelo del
 * mapa no mueve al personaje: así el joystick y el «toca para andar» no se mezclan.
 * Se evalúa en cada toque, por lo que cambiar de modo se aplica al momento.
 * En escritorio (o con los controles ocultos) el clic para moverse sigue igual.
 */
export function isTapToMoveDisabled(doc = document, width) {
    if (!isMobileViewport(width)) return false;
    if (!doc.querySelector('.touch-controls')) return false;
    return !doc.body.classList.contains('touch-controls-hidden');
}

/** Alterna (o fuerza) la visibilidad y la guarda */
export function toggleTouchControls(doc = document, force, storage = defaultStorage()) {
    const hidden = force !== undefined ? !!force : !doc.body.classList.contains('touch-controls-hidden');
    applyTouchControlsHidden(doc, hidden);
    try { if (storage) storage.setItem(TOUCH_HIDDEN_KEY, hidden ? '1' : '0'); } catch (_) { /* noop */ }
    return hidden;
}
