/**
 * RoundAnim.js
 * Qué animación de la propuesta 5 toca a cada personaje (andar, atacar, meditar, poses).
 */
import { roundAnimState, ROUND_ACT_MS } from '../sprites/RoundSprites.js';

// Tras pisar una casilla se sigue andando solo lo que tarda en llegar el siguiente paso (pasos seguidos sin
// cortes); en cuanto para pasa al reposo. El margen se ajusta al ritmo real de sus pasos (a pie, a caballo...).
const HOLD_MIN = 110, HOLD_MAX = 260, HOLD_FIRST = 190, HOLD_MARGIN = 40;
const seen = new WeakMap();

function track(ent, now) {
    let m = seen.get(ent);
    if (!m) { m = { x: ent.x, y: ent.y, at: -Infinity, hold: HOLD_FIRST, stopAt: -Infinity }; seen.set(ent, m); return m; }
    if (m.x !== ent.x || m.y !== ent.y) {
        const gap = now - m.at;
        m.hold = gap > 0 && gap <= HOLD_MAX ? Math.min(HOLD_MAX, Math.max(HOLD_MIN, gap + HOLD_MARGIN)) : HOLD_FIRST;
        m.x = ent.x; m.y = ent.y; m.at = now;
    }
    return m;
}

/** true si la entidad ha cambiado de posición hace un instante (o se está desplazando) */
export function isEntityMoving(ent, now = Date.now()) {
    if (!ent) return false;
    const m = track(ent, now);
    if (typeof ent.isMoving === 'function' && ent.isMoving()) { m.at = now; return true; }
    return now - m.at < m.hold;
}

/** ms que lleva quieta la entidad (null si se mueve): el reposo empieza siempre por su primer fotograma */
export function restAge(ent, now = Date.now()) {
    if (!ent) return null;
    const m = track(ent, now);
    if (isEntityMoving(ent, now)) return null;
    return m.at === -Infinity ? null : now - (m.at + m.hold);
}

const shore = new WeakMap();
/**
 * 🌊 Cruce de la orilla: 'dive' al pasar de tierra al agua nadando y 'emerge' al volver a tierra.
 * @returns {{waterMove:(string|null), waterAge:(number|null)}}
 */
export function waterTransition(ent, swimming, now = Date.now()) {
    if (!ent) return { waterMove: null, waterAge: null };
    let m = shore.get(ent);
    if (!m) { shore.set(ent, { swimming, move: null, at: 0 }); return { waterMove: null, waterAge: null }; }
    if (m.swimming !== swimming) { m.move = swimming ? 'dive' : 'emerge'; m.at = now; m.swimming = swimming; }
    return { waterMove: m.move, waterAge: m.move ? now - m.at : null };
}

/** Estado de animación del jugador local */
export function localPlayerAnim(player, sailing, now = Date.now(), swimming = false) {
    const a = player.animation || {};
    // Solo anda si de verdad cambia de casilla (empujar contra una pared o soltar la tecla no deja pasos en el aire)
    const moving = isEntityMoving(player, now);
    if ((moving || a.state === 'walking') && player.pose && player.pose !== 'ride') player.pose = null; // al andar (también tocando la pantalla) se levanta
    return {
        sailing,
        swimming,
        ...waterTransition(player, swimming, now),
        pose: player.pose,
        moving,
        restAge: moving ? null : restAge(player, now),
        attackAge: a.attackAt ? now - a.attackAt : null,
        meditating: !!player.meditating,
    };
}

/** Estado de animación de otro jugador (online) */
export function onlinePlayerAnim(player, sailing, now = Date.now(), swimming = false) {
    return {
        sailing,
        swimming,
        ...waterTransition(player, swimming, now),
        pose: player.pose,
        moving: isEntityMoving(player, now),
        restAge: restAge(player, now),
        attackAge: player.swingAt ? now - player.swingAt : null,
        meditating: !!player.meditation,
    };
}

export { roundAnimState, ROUND_ACT_MS };
