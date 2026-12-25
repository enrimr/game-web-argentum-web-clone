/**
 * FairyHelper.js
 * Ayudas del hada de los novatos (nivel ≤ 7, ver hasFairy en PlayerLight.js):
 *  - Recoger: trae al inventario oro y objetos del suelo a FAIRY_PICKUP.range casillas.
 *  - Curar: con poca vida cura un poco (enfriamiento largo).
 *  - Atacar: pica a los monstruos que pelean con el jugador o que él ataca.
 *
 * Cada hada tiene un rol fijo (player.fairyRole, sorteado al crear el personaje y guardado en el servidor):
 * 'attack' solo ataca, 'heal' solo cura y 'defense' protege (fairyShield: quita un 30% del daño de los
 * monstruos). Las tres recogen.
 *
 * Online, curar y atacar los decide el servidor (src/systems/FairySystem.js, evento fairy_action)
 * con los mismos valores; aquí solo se recoge. Sin conexión el cliente hace las tres.
 * Una ayuda como mucho cada FAIRY_ACTION_GAP_MS, cada una con su enfriamiento.
 *
 * Sin DOM ni gameState: los efectos llegan por `actions`, así se prueba en Node.
 */
import { hasFairy, FAIRY_MAX_LEVEL } from './PlayerLight.js';

export const FAIRY_PICKUP = { range: 3, cooldownMs: 2500, retryMs: 30000 };
export const FAIRY_HEAL = { threshold: 0.35, ratio: 0.2, min: 10, cooldownMs: 30000 };
export const FAIRY_ATTACK = { range: 4, combatRange: 2, cooldownMs: 5000, lastAttackMs: 10000 };
export const FAIRY_ACTION_GAP_MS = 2000;
/** Objetos del suelo que el hada sabe traer */
export const FAIRY_PICKUP_TYPES = new Set(['gold', 'item', 'dropped_item']);

export const FAIRY_ROLES = ['attack', 'defense', 'heal'];
export const FAIRY_DEFENSE = { ratio: 0.3 };
export const FAIRY_ROLE_NAMES = { attack: 'de ataque', defense: 'de defensa', heal: 'de curación' };
export const isFairyRole = (r) => FAIRY_ROLES.includes(r);

/** Sorteo equiprobable del rol (como en el servidor) */
export function randomFairyRole(rand = Math.random) {
    const i = Math.floor(rand() * FAIRY_ROLES.length);
    return FAIRY_ROLES[Math.min(FAIRY_ROLES.length - 1, Math.max(0, i))];
}

/** Daño que llega tras la protección del hada de defensa (mínimo 1 punto parado; sin ella, el mismo) */
export function fairyShield(player, damage) {
    const d = Math.max(0, Math.floor(Number(damage) || 0));
    if (d <= 0 || !hasFairy(player) || player.fairyRole !== 'defense') return d;
    return d - Math.min(d, Math.max(1, Math.ceil(d * FAIRY_DEFENSE.ratio)));
}

const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Daño del hada: poco y según nivel (3-6), como en el servidor */
export function fairyDamage(level) {
    return 3 + Math.floor(Math.max(1, Math.min(FAIRY_MAX_LEVEL, Number(level) || 1)) / 2);
}

/** Vida que cura (0 si no hace falta): 20% de la máxima, mínimo 10, sin pasar del máximo */
export function fairyHealAmount(player) {
    const max = Number(player?.maxHp) || 0, hp = Number(player?.hp) || 0;
    if (max <= 0 || hp <= 0 || hp >= max * FAIRY_HEAL.threshold) return 0;
    return Math.min(max - hp, Math.max(FAIRY_HEAL.min, Math.round(max * FAIRY_HEAL.ratio)));
}

/** Objeto del suelo más cercano que puede traer (o null) */
export function findFairyPickup(player, objects = [], now = Date.now()) {
    let best = null, bestD = Infinity;
    for (const o of objects) {
        if (!o || !FAIRY_PICKUP_TYPES.has(o.type)) continue;
        // Lo que ha tirado el propio jugador se queda en el suelo (puede recogerlo a mano)
        if (o.thrownByMe) continue;
        // Ya lo intentó hace poco (esperando al servidor o inventario lleno): no insiste enseguida
        if (o.fairyTriedAt && now - o.fairyTriedAt < FAIRY_PICKUP.retryMs) continue;
        const d = cheb(o, player);
        if (d <= FAIRY_PICKUP.range && d < bestD) { best = o; bestD = d; }
    }
    return best;
}

/** Enemigo al que pica (sin conexión): el que el jugador atacó hace poco o uno que pelea pegado a él */
export function findFairyTarget(player, enemies = [], lastAttacked = null, now = Date.now()) {
    const alive = e => e && !e.isDead && !e.dead && (e.hp ?? 1) > 0;
    if (lastAttacked && now - lastAttacked.at < FAIRY_ATTACK.lastAttackMs && alive(lastAttacked.enemy) &&
        enemies.includes(lastAttacked.enemy) && cheb(lastAttacked.enemy, player) <= FAIRY_ATTACK.range) return lastAttacked.enemy;
    let best = null, bestD = Infinity;
    for (const e of enemies) {
        if (!alive(e) || e.animal) continue; // los animales no atacan: solo si el jugador va a por ellos
        const d = cheb(e, player);
        if (d <= FAIRY_ATTACK.combatRange && d < bestD) { best = e; bestD = d; }
    }
    return best;
}

/** Estado de las ayudas (enfriamientos y si el hada estaba) */
export function createFairyState() {
    return { lastAction: 0, lastPickup: 0, lastHeal: 0, lastAttack: 0, present: null };
}

/**
 * Un paso del hada. Devuelve la ayuda hecha ({ type: 'heal'|'attack'|'pickup'|'farewell', ... }) o null.
 * ctx: { player, objects, enemies, isOnline, now, state, actions: { pickUp(obj), heal(amount), attack(enemy, damage), say(text) } }
 */
export function updateFairyAssist({ player, objects = [], enemies = [], isOnline = false, now = Date.now(), state, actions = {} }) {
    const present = hasFairy(player);
    // Al pasar de nivel 7 se despide (al entrar ya con nivel ≥ 8 no se dice nada: nunca estuvo)
    const wasPresent = state.present;
    state.present = present;
    if (!present) {
        if (wasPresent && (Number(player?.level) || 1) > FAIRY_MAX_LEVEL) {
            actions.say?.(`🧚 Tu hada se despide: ¡ya no eres un novato! (nivel ${player.level})`);
            return { type: 'farewell' };
        }
        return null;
    }
    // Sin conexión (o personaje antiguo local) sin rol: se sortea una vez y se queda en el jugador
    if (!isOnline && !isFairyRole(player.fairyRole)) player.fairyRole = randomFairyRole();
    const role = player.fairyRole;
    if (wasPresent === null && isFairyRole(role)) actions.say?.(`🧚 Te acompaña un hada ${FAIRY_ROLE_NAMES[role]}`);
    if (now - state.lastAction < FAIRY_ACTION_GAP_MS) return null;

    if (!isOnline) {
        const heal = role === 'heal' && now - state.lastHeal >= FAIRY_HEAL.cooldownMs ? fairyHealAmount(player) : 0;
        if (heal > 0) {
            state.lastHeal = state.lastAction = now;
            actions.heal?.(heal);
            return { type: 'heal', amount: heal };
        }
        if (role === 'attack' && now - state.lastAttack >= FAIRY_ATTACK.cooldownMs) {
            const enemy = findFairyTarget(player, enemies, player.lastAttackedEnemy, now);
            if (enemy) {
                const damage = fairyDamage(player.level);
                state.lastAttack = state.lastAction = now;
                actions.attack?.(enemy, damage);
                return { type: 'attack', enemy, damage };
            }
        }
    }

    if (now - state.lastPickup >= FAIRY_PICKUP.cooldownMs) {
        const obj = findFairyPickup(player, objects, now);
        if (obj) {
            state.lastPickup = state.lastAction = now;
            obj.fairyTriedAt = now;
            actions.pickUp?.(obj);
            return { type: 'pickup', obj };
        }
    }
    return null;
}
