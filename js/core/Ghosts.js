/**
 * Ghosts.js
 * Los fantasmas (jugadores o bots muertos) no ocupan casilla: se pueden atravesar.
 */

/**
 * ¿La entidad es un fantasma (muerta) y por tanto atravesable?
 * @param {object} entity - Jugador, jugador online o bot
 * @returns {boolean}
 */
export function isGhostEntity(entity) {
    if (!entity) return false;
    return entity.isGhost === true || entity.isAlive === false;
}

