/**
 * EnemyAnimator.js
 * Animación procedimental de los monstruos (sin hojas de sprites nuevas):
 *  - Desplazamiento suave entre casillas en vez de saltar de golpe.
 *  - Paso/galope/reptar según el tipo de bicho, mirando hacia donde camina.
 *  - Respiración en reposo (cada monstruo con su propio ritmo).
 *  - Destello y retroceso al recibir daño.
 *  - Embestida hacia el objetivo al atacar.
 *
 * La lógica de pose es pura (recibe `now`) para poder probarla en Node.
 */

import { addSpriteLight } from './NightLight.js';
import { drawGroundShadow, drawSpriteOutline, getSilhouette } from './EntityOutline.js';

export const MOVE_DURATION = 280;   // ms para cruzar una casilla
export const HIT_DURATION = 260;    // ms de destello/retroceso
export const ATTACK_DURATION = 320; // ms de embestida
const TELEPORT_DISTANCE = 2.5;      // más casillas que esto = aparece directamente
const STALE_MS = 10000;

/** Estilo de movimiento por aspecto del monstruo */
const MOTION_BY_LOOK = {
    bat: 'hover', elemental: 'hover', dragon: 'hover', great_dragon: 'hover', magma_dragon: 'hover', wyrmling: 'hover',
    slime: 'blob',
    spider: 'scuttle', giant_lizard: 'scuttle', tibicena: 'gallop', scorpion: 'scuttle', crab: 'scuttle',
    wolf: 'gallop', bear: 'gallop', mountain_goat: 'gallop', majorera_goat: 'gallop', camel: 'gallop', monoloco: 'gallop',
    // Animales no hostiles
    horse: 'gallop', sheep: 'gallop', chicken: 'scuttle', worm: 'blob', bird: 'fly'
};

export const FLIGHT_MIN_MS = 900;  // vuelo de un pájaro (más largo cuanto más lejos)
export const FLIGHT_MS_PER_TILE = 90;
export const FLIGHT_HEIGHT = 48;   // px de altura máxima del vuelo

export function getMotionStyle(look) {
    return MOTION_BY_LOOK[look] || 'walk';
}

const objectStates = new WeakMap();
const keyedStates = new Map();
let lastPrune = 0;

function hashPhase(key) {
    const s = typeof key === 'string' || typeof key === 'number' ? String(key) : '';
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return s ? (Math.abs(h) % 1000) / 1000 * Math.PI * 2 : Math.random() * Math.PI * 2;
}

function getState(key) {
    if (key !== null && typeof key === 'object') {
        return [objectStates.get(key) || null, (v) => objectStates.set(key, v)];
    }
    return [keyedStates.get(key) || null, (v) => keyedStates.set(key, v)];
}

function pruneStale(now) {
    if (now - lastPrune < STALE_MS) return;
    lastPrune = now;
    for (const [k, st] of keyedStates) {
        if (now - st.lastSeen > STALE_MS) keyedStates.delete(k);
    }
}

const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

/**
 * Marca que el monstruo ataca hacia (targetX, targetY) en coordenadas de casilla.
 */
export function notifyEnemyAttack(key, targetX, targetY, now = Date.now()) {
    const [st] = getState(key);
    if (!st) return;
    if (now - st.attackStart < ATTACK_DURATION) return; // ya está embistiendo
    const dx = targetX - st.toX, dy = targetY - st.toY;
    const len = Math.hypot(dx, dy) || 1;
    st.attackStart = now;
    st.attackDirX = dx / len;
    st.attackDirY = dy / len;
    if (dx) st.facing = dx < 0 ? -1 : 1;
    st.dir = directionOf(dx, dy) || st.dir;
}

/** Dirección (up|down|left|right) de un desplazamiento; manda el eje con más recorrido */
export function directionOf(dx, dy) {
    if (!dx && !dy) return null;
    if (Math.abs(dy) > Math.abs(dx)) return dy < 0 ? 'up' : 'down';
    return dx < 0 ? 'left' : 'right';
}

/** Olvida el estado de un monstruo (muerte/respawn) */
export function resetEnemyAnimation(key) {
    if (key !== null && typeof key === 'object') objectStates.delete(key);
    else keyedStates.delete(key);
}

/**
 * Calcula la pose del monstruo para este frame.
 * @returns {{x:number,y:number,offsetX:number,offsetY:number,rotation:number,
 *            scaleX:number,scaleY:number,facing:number,dir:?string,flash:number,moving:boolean,shadowScale:number}}
 *  x/y en casillas (interpolados); offsets en píxeles.
 */
export function getEnemyPose(key, tileX, tileY, hp, now = Date.now(), look = 'goblin') {
    pruneStale(now);
    const [existing, save] = getState(key);
    let st = existing;
    if (!st) {
        st = {
            fromX: tileX, fromY: tileY, toX: tileX, toY: tileY, moveStart: -Infinity,
            facing: 1, dir: null, lastHp: hp, hitStart: -Infinity, attackStart: -Infinity,
            attackDirX: 0, attackDirY: 0, phase: hashPhase(key), steps: 0, lastSeen: now
        };
        save(st);
    }
    st.lastSeen = now;

    // Posición actual interpolada (antes de aceptar un destino nuevo)
    const mp = Math.min(1, Math.max(0, (now - st.moveStart) / MOVE_DURATION));
    const e = easeInOut(mp);
    const curX = st.fromX + (st.toX - st.fromX) * e;
    const curY = st.fromY + (st.toY - st.fromY) * e;

    const style = getMotionStyle(look);
    if (tileX !== st.toX || tileY !== st.toY) {
        const dist = Math.hypot(tileX - curX, tileY - curY);
        if (style === 'fly' && dist > 1.5) {
            // Despega, cruza el mapa por el aire y aterriza en el destino
            st.fromX = curX; st.fromY = curY;
            st.flightStart = now;
            st.flightDur = Math.max(FLIGHT_MIN_MS, dist * FLIGHT_MS_PER_TILE);
            st.moveStart = -Infinity;
        } else if (dist > TELEPORT_DISTANCE) {
            st.fromX = tileX; st.fromY = tileY; st.moveStart = -Infinity;
        } else {
            st.fromX = curX; st.fromY = curY; st.moveStart = now;
            st.steps++;
        }
        if (tileX !== st.toX) st.facing = tileX < st.toX ? -1 : 1;
        st.dir = directionOf(tileX - st.toX, tileY - st.toY) || st.dir;
        st.toX = tileX; st.toY = tileY;
    }

    // Daño recibido
    if (typeof hp === 'number' && typeof st.lastHp === 'number' && hp < st.lastHp) {
        st.hitStart = now;
    }
    st.lastHp = hp;

    const moveP = Math.min(1, Math.max(0, (now - st.moveStart) / MOVE_DURATION));
    const moving = moveP < 1;
    const t = now / 1000;

    let offsetX = 0, offsetY = 0, rotation = 0, scaleX = 1, scaleY = 1, shadowScale = 1;

    // Reposo: respiración / flotación
    const breath = Math.sin(t * Math.PI * 2 / 1.7 + st.phase);
    if (style === 'hover') {
        offsetY = -4 + Math.sin(t * Math.PI * 2 / 0.9 + st.phase) * 2.5;
        scaleX = 1 + Math.sin(t * Math.PI * 2 / 0.25 + st.phase) * 0.06; // aleteo
        shadowScale = 0.7;
    } else if (style === 'blob') {
        scaleY = 1 + breath * 0.06;
        scaleX = 1 - breath * 0.05;
    } else {
        scaleY = 1 + breath * 0.025;
        scaleX = 1 - breath * 0.012;
    }

    // Movimiento
    if (moving) {
        const arc = Math.sin(moveP * Math.PI);
        const stepSign = st.steps % 2 ? 1 : -1;
        if (style === 'walk') {
            offsetY -= arc * 3;
            rotation = stepSign * arc * 0.09;
        } else if (style === 'gallop') {
            offsetY -= arc * 4;
            rotation = -st.facing * Math.sin(moveP * Math.PI * 2) * 0.1;
            scaleX *= 1 + arc * 0.06;
            scaleY *= 1 - arc * 0.04;
        } else if (style === 'scuttle') {
            offsetY -= Math.abs(Math.sin(moveP * Math.PI * 4)) * 1.5;
            offsetX += Math.sin(moveP * Math.PI * 8) * 0.8;
        } else if (style === 'blob') {
            // Se aplasta, salta y aterriza estirado
            const squash = Math.sin(moveP * Math.PI * 2);
            offsetY -= arc * 6;
            scaleY *= 1 + squash * 0.15;
            scaleX *= 1 - squash * 0.12;
        } else if (style === 'hover') {
            rotation = st.facing * arc * 0.12;
        }
        if (style !== 'hover') shadowScale = 1 - arc * 0.15;
    }

    // Vuelo de pájaro: arco de altura, aleteo rápido y sombra pequeña en el suelo
    const fp = st.flightStart !== undefined ? (now - st.flightStart) / st.flightDur : 1;
    if (fp >= 0 && fp < 1) {
        const lift = Math.sin(fp * Math.PI);
        const e2 = easeInOut(fp);
        offsetY -= lift * FLIGHT_HEIGHT;
        scaleY *= 1 + Math.sin(now / 45) * 0.25 * Math.min(1, lift * 4); // aleteo
        rotation = -st.facing * 0.15 * lift;
        return {
            x: st.fromX + (st.toX - st.fromX) * e2,
            y: st.fromY + (st.toY - st.fromY) * e2,
            offsetX, offsetY, rotation, scaleX, scaleY,
            facing: st.facing, dir: st.dir, flash: 0, moving: true, shadowScale: Math.max(0.3, 1 - lift * 0.7), flying: true
        };
    }

    // Embestida al atacar
    const ap = (now - st.attackStart) / ATTACK_DURATION;
    if (ap >= 0 && ap < 1) {
        // Se echa atrás un poco y luego se lanza
        const lunge = ap < 0.3 ? -Math.sin(ap / 0.3 * Math.PI / 2) * 0.35
                               : Math.sin((ap - 0.3) / 0.7 * Math.PI);
        offsetX += st.attackDirX * lunge * 8;
        offsetY += st.attackDirY * lunge * 8;
        rotation += st.attackDirX * lunge * 0.12;
    }

    // Golpe recibido: destello + temblor
    let flash = 0;
    const hpP = (now - st.hitStart) / HIT_DURATION;
    if (hpP >= 0 && hpP < 1) {
        flash = 1 - hpP;
        offsetX += Math.sin(hpP * Math.PI * 6) * 2.5 * (1 - hpP);
        scaleY *= 1 - 0.08 * (1 - hpP);
        scaleX *= 1 + 0.06 * (1 - hpP);
    }

    return {
        x: moving ? st.fromX + (st.toX - st.fromX) * easeInOut(moveP) : st.toX,
        y: moving ? st.fromY + (st.toY - st.fromY) * easeInOut(moveP) : st.toY,
        offsetX, offsetY, rotation, scaleX, scaleY,
        facing: st.facing, dir: st.dir, flash, moving, shadowScale
    };
}

const flashCache = new WeakMap();
function getFlashSprite(sprite) {
    let c = flashCache.get(sprite);
    if (c === undefined) {
        c = getSilhouette(sprite, 'rgba(255, 255, 255, 1)');
        // getSilhouette cachea por imagen: copiarlo para no pisar el contorno oscuro
        if (c && typeof document !== 'undefined') {
            const copy = document.createElement('canvas');
            copy.width = c.width; copy.height = c.height;
            copy.getContext('2d').drawImage(c, 0, 0);
            c = copy;
        }
        flashCache.set(sprite, c || null);
    }
    return c;
}

/**
 * Dibuja el sprite con la pose (sombra en el suelo, contorno, sprite y destello).
 * (x, y) es la esquina superior izquierda de la casilla en pantalla.
 */
export function drawAnimatedEnemy(ctx, sprite, x, y, size, pose) {
    if (!sprite) return;
    const w = sprite.width || size, h = sprite.height || size;

    // La sombra se queda en el suelo y se encoge al saltar/volar
    ctx.save();
    const s = pose.shadowScale;
    ctx.translate(x + size / 2 + pose.offsetX * 0.5, y + size - 3);
    ctx.scale(s, s);
    ctx.translate(-size / 2, -(size - 3));
    drawGroundShadow(ctx, 0, 0, size);
    ctx.restore();

    ctx.save();
    // Pivote en los pies para que respire/se aplaste desde el suelo
    ctx.translate(Math.round(x + size / 2 + pose.offsetX), Math.round(y + size + pose.offsetY));
    if (pose.rotation) ctx.rotate(pose.rotation);
    ctx.scale(pose.scaleX * (pose.facing < 0 ? -1 : 1), pose.scaleY);
    const dx = -w / 2, dy = -h;
    // Luz de noche (ojos, runas, llamas): en pantalla, sin la deformación de la pose
    addSpriteLight(sprite, Math.round(x + size / 2 + pose.offsetX) - w / 2, Math.round(y + size + pose.offsetY) - h, pose.facing < 0);
    drawSpriteOutline(ctx, sprite, dx, dy);
    ctx.drawImage(sprite, dx, dy);
    if (pose.flash > 0) {
        const flashSprite = getFlashSprite(sprite);
        if (flashSprite) {
            ctx.globalAlpha = Math.min(1, pose.flash) * 0.8;
            ctx.drawImage(flashSprite, dx, dy);
        }
    }
    ctx.restore();
}
