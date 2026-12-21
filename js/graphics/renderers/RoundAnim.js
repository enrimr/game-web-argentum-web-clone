/**
 * RoundAnim.js
 * Qué animación de la propuesta 5 toca a cada personaje (andar, atacar, meditar, poses).
 */
import { roundAnimState, ROUND_ACT_MS } from '../sprites/RoundSprites.js';

const MOVE_MS = 320; // tras pisar una casilla nueva se sigue andando un instante (pasos seguidos sin cortes)
const seen = new WeakMap();

/** true si la entidad ha cambiado de posición hace poco (o se está desplazando) */
export function isEntityMoving(ent, now = Date.now()) {
    if (!ent) return false;
    if (typeof ent.isMoving === 'function' && ent.isMoving()) return true;
    let m = seen.get(ent);
    if (!m) { seen.set(ent, { x: ent.x, y: ent.y, at: 0 }); return false; }
    if (m.x !== ent.x || m.y !== ent.y) { m.x = ent.x; m.y = ent.y; m.at = now; }
    return now - m.at < MOVE_MS;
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
    const moving = a.state === 'walking' || isEntityMoving(player, now);
    if (moving && player.pose && player.pose !== 'ride') player.pose = null; // al andar (también tocando la pantalla) se levanta
    return {
        sailing,
        swimming,
        ...waterTransition(player, swimming, now),
        pose: player.pose,
        moving,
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
        attackAge: player.swingAt ? now - player.swingAt : null,
        meditating: !!player.meditation,
    };
}

export { roundAnimState, ROUND_ACT_MS };
