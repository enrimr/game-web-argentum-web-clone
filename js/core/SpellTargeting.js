/**
 * SpellTargeting.js
 * Apuntado de hechizos tolerante: con un hechizo seleccionado, el toque no tiene que caer justo en la
 * casilla del objetivo. Se elige el personaje/enemigo válido más cercano al punto tocado dentro de
 * SPELL_PICK_RADIUS casillas. El sprite de los personajes sobresale hacia arriba de su casilla, así que
 * el punto de impacto de cada uno está algo por encima del centro de la casilla (tocar la cabeza vale).
 *
 * Lógica pura (sin DOM ni gameState): se prueba en Node.
 */

/** Radio (en casillas) alrededor del punto tocado en el que se buscan objetivos */
export const SPELL_PICK_RADIUS = 1.1;
/** Altura (en casillas, desde arriba de la casilla) del punto de impacto del sprite */
export const SPELL_HIT_Y = 0.25;

/** Distancia del punto tocado (casillas, con decimales) al punto de impacto de la entidad */
export function hitDistance(entity, fx, fy) {
    return Math.hypot(fx - (entity.x + 0.5), fy - (entity.y + SPELL_HIT_Y));
}

/**
 * Elige el objetivo del hechizo.
 * @param {Array<Object>} candidates - Entidades con x, y (casillas)
 * @param {number} fx - X tocada en casillas (con decimales)
 * @param {number} fy - Y tocada en casillas (con decimales)
 * @param {(entity: Object) => 'ok'|'range'|'invalid'} check - Validez para el hechizo
 * @param {number} radius
 * @returns {{ target: Object|null, outOfRange: Object|null }} target: el válido más cercano;
 *   outOfRange: si no hay ninguno válido, el más cercano que solo falla por distancia.
 */
export function pickSpellTarget(candidates, fx, fy, check, radius = SPELL_PICK_RADIUS) {
    let best = null, bestD = Infinity, far = null, farD = Infinity;
    for (const e of candidates) {
        if (!e || typeof e.x !== 'number' || typeof e.y !== 'number') continue;
        const d = hitDistance(e, fx, fy);
        if (d > radius) continue;
        const r = check(e);
        if (r === 'ok' && d < bestD) { best = e; bestD = d; }
        else if (r === 'range' && d < farD) { far = e; farD = d; }
    }
    return { target: best, outOfRange: best ? null : far };
}
