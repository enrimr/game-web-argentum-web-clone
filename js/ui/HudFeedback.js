/**
 * HudFeedback.js
 * Feedback visual de vida al estilo MMORPG (WoW, FFXIV, Tibia, Lineage II):
 * - La barra de vida cambia de color según el porcentaje (verde → ámbar → rojo).
 * - Con vida crítica aparece un borde rojo pulsante en la pantalla.
 * - Al recibir daño la pantalla parpadea en rojo un instante.
 * Las funciones puras se exportan para los tests.
 */

export const HP_WARN = 0.5;
export const HP_CRITICAL = 0.25;

/** Estado de vida: 'ok' | 'warn' | 'critical' | 'dead' */
export function hpState(hp, maxHp) {
    if (!(maxHp > 0) || hp <= 0) return 'dead';
    const pct = hp / maxHp;
    if (pct <= HP_CRITICAL) return 'critical';
    if (pct <= HP_WARN) return 'warn';
    return 'ok';
}

/** Porcentaje 0-100 acotado (evita barras desbordadas o NaN) */
export function barPercent(value, max) {
    if (!(max > 0)) return 0;
    return Math.max(0, Math.min(100, (value / max) * 100));
}

const STATE_CLASSES = ['hp-ok', 'hp-warn', 'hp-critical', 'hp-dead'];
let lastHp = null;

/** Aplica clases de estado al <body> y lanza el destello de daño si la vida baja */
export function applyHpFeedback(hp, maxHp, isGhost = false, root = typeof document !== 'undefined' ? document.body : null) {
    if (!root) return;
    const state = isGhost ? 'dead' : hpState(hp, maxHp);
    root.classList.remove(...STATE_CLASSES);
    root.classList.add('hp-' + state);
    if (lastHp !== null && hp < lastHp && hp > 0) {
        root.classList.remove('hp-hit');
        void root.offsetWidth; // reinicia la animación
        root.classList.add('hp-hit');
    }
    lastHp = hp;
}
