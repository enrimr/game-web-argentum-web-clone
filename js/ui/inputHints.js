/**
 * Textos de ayuda según el dispositivo: en móvil/táctil no hay teclado ni ratón,
 * así que no tiene sentido hablar de "ESPACIO", "ESC" o "Q".
 * Mismo criterio que el CSS (.hint-desktop / .hint-touch en styles.css).
 */
export const TOUCH_UI_QUERY = '(max-width: 768px), (hover: none) and (pointer: coarse)';

export function isTouchUI(win = (typeof window !== 'undefined' ? window : null)) {
    return !!(win && win.matchMedia && win.matchMedia(TOUCH_UI_QUERY).matches);
}

/** Devuelve el texto de escritorio o el táctil según el dispositivo */
export function inputHint(desktop, touch, win) {
    return isTouchUI(win) ? touch : desktop;
}
