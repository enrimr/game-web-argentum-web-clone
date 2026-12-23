/**
 * ShapeshiftAnim.js
 * 🎭 Trampantojo transformado en animal: se anima como ese animal (andar al moverse, reposo al pararse).
 *  - Con los sprites redondos (propuesta 5) usa los fotogramas 'walk' / 'idle' del propio animal.
 *    Los que tienen vista de frente/espaldas la usan al ir abajo/arriba; los que solo existen de
 *    perfil (pájaros, serpientes...) conservan el último lado al que miraban.
 *  - Todos los animales del Trampantojo tienen sprite redondo; si faltara alguno o se usan los
 *    sprites antiguos, se reutiliza la animación procedural de los animales del mapa (EnemyAnimator).
 * Mismo criterio de parada que el personaje (RoundAnim): al dejar de cambiar de casilla pasa al reposo.
 */
import { SP, roundSprite, roundAnimState, hasFrontBackView } from '../sprites/RoundSprites.js';
import { isEntityMoving, restAge } from './RoundAnim.js';
import { getEnemyPose } from './EnemyAnimator.js';
import { normalizeAnimal } from '../../systems/Shapeshift.js';

const sideFacing = new WeakMap();

/** Lado al que mira el animal de perfil ('left' | 'right'): arriba/abajo mantienen el último lado */
export function animalSide(player) {
    if (!player) return 'right';
    const f = player.facing === 'left' || player.facing === 'right' ? player.facing : (sideFacing.get(player) || 'right');
    sideFacing.set(player, f);
    return f;
}

/**
 * Dirección del dibujo del animal: arriba/abajo si el animal tiene vista de frente y de espaldas
 * (lobo, oso, lagarto...); si solo existe de perfil, el último lado al que miraba.
 */
export function animalFacing(player) {
    const side = animalSide(player);
    const d = player?.facing;
    if ((d === 'up' || d === 'down') && hasFrontBackView(normalizeAnimal(player.shapeshiftAnimal))) return d;
    return side;
}

/** Estado de animación del animal: { moving, restAge } (sin golpes, poses ni meditación) */
export function shapeshiftAnimalAnim(player, now = Date.now()) {
    const moving = isEntityMoving(player, now);
    return { moving, restAge: moving ? null : restAge(player, now) };
}

/** ¿Tiene el animal fotogramas propios de andar/reposo en el estilo redondo? */
export function hasRoundAnimalFrames(animal) {
    const a = normalizeAnimal(animal);
    return !!(a && SP[a]);
}

/**
 * Fotograma del animal para este instante (estilo redondo).
 * @param {Object} player - con shapeshiftAnimal, x, y, facing
 * @param {Object|null} base - sprite base del animal (sprites[animal]); solo se anima si es redondo
 * @returns {HTMLCanvasElement|null} null si no hay fotogramas (usar animateShapeshiftPose)
 */
export function shapeshiftAnimalSprite(player, base, TILE = 32, now = Date.now()) {
    if (!player || !base?.round || !hasRoundAnimalFrames(player.shapeshiftAnimal)) return null;
    const { anim, f } = roundAnimState(shapeshiftAnimalAnim(player, now), now);
    return roundSprite(normalizeAnimal(player.shapeshiftAnimal), animalFacing(player), TILE, anim, f);
}

/**
 * Pose procedural (paso, galope, reptar...) para animales sin fotogramas propios.
 * La posición la pone quien dibuja: solo se usan los desplazamientos y la deformación de la pose.
 */
export function animateShapeshiftPose(player, now = Date.now()) {
    const moving = isEntityMoving(player, now);
    const pose = getEnemyPose(player, Math.round(player.x), Math.round(player.y), null, now, normalizeAnimal(player.shapeshiftAnimal) || 'wolf');
    pose.facing = animalSide(player) === 'left' ? -1 : 1;
    if (!moving && pose.moving) {
        // Parado: sin paso residual, solo la respiración de reposo
        pose.offsetX = 0; pose.offsetY = 0; pose.rotation = 0; pose.scaleX = 1; pose.scaleY = 1; pose.shadowScale = 1; pose.moving = false;
    }
    return pose;
}
