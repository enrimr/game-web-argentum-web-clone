/**
 * Barca: se construye con BOAT_WOOD_COST de madera (en cualquier sitio) y permite navegar
 * (las casillas de agua pasan a ser transitables para el jugador). El mar al sur de la
 * Playa de las Caracolas lleva a la Isla del Dragón. Mismo coste que el servidor (src/systems/Boat.js).
 */
import { gameState } from '../state.js';
import { TILES } from '../world/TileTypes.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import { ITEM_TYPES } from './ItemTypes.js';

export const BOAT_WOOD_COST = 10000;
/** Herramienta necesaria para construir (en el inventario) y nivel mínimo de Carpintería */
export const BOAT_TOOL = 'CARPENTER_SAW';
export const BOAT_MIN_CARPENTRY = 10;
/** Trabajar madera con el serrucho: gasta CARVE_WOOD_COST de madera, da CARVE_ARROWS flechas y entrena Carpintería */
export const CARVE_WOOD_COST = 5;
export const CARVE_ARROWS = 5;
export const CARVE_SKILL_EXP = 200;

export const hasBoat = () => !!gameState.player?.hasBoat;

/** Objeto de inventario de la barca: equipada (slot 'boat') permite navegar */
export const BOAT_ITEM = 'BOAT';

export function hasBoatItem(inventory = gameState.player?.inventory) {
    return (inventory || []).some(it => it?.type === BOAT_ITEM);
}

/** Navega quien ha construido la barca, la lleva en el inventario y la tiene equipada */
export function canSail(player = gameState.player) {
    return !!player?.hasBoat && player.equipped?.boat === BOAT_ITEM && hasBoatItem(player.inventory);
}

/**
 * Quien tiene barca construida (flag del servidor) recibe el objeto «Barca» en el inventario
 * si aún no lo tiene (personajes que la construyeron antes de que fuera un objeto).
 * @returns {boolean} true si lo ha añadido
 */
export function ensureBoatItem(player = gameState.player, maxSlots = 20) {
    if (!player?.hasBoat || !Array.isArray(player.inventory) || hasBoatItem(player.inventory)) return false;
    if (player.inventory.length >= maxSlots) return false;
    player.inventory.push({ type: BOAT_ITEM, quantity: 1 });
    return true;
}

/** Equipa la barca (tras construirla, o al cargar un personaje que está en el agua) */
export function equipBoat(player = gameState.player) {
    if (!player || !hasBoatItem(player.inventory)) return false;
    if (!player.equipped) player.equipped = {};
    player.equipped.boat = BOAT_ITEM;
    return true;
}

export function isWaterAt(x, y) {
    return gameState.map?.[y]?.[x] === TILES.WATER;
}

/** El jugador puede pisar (x, y): caminable a pie, o agua si tiene la barca equipada */
export function canPlayerEnter(walkable, x, y) {
    return walkable || (canSail() && isWaterAt(x, y));
}

/** ¿Hay agua en alguna de las 8 casillas vecinas (o debajo)? */
export function isNearWater() {
    const p = gameState.player;
    if (!p) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isWaterAt(p.x + dx, p.y + dy)) return true;
    return false;
}

/** Nivel de Carpintería (local: CARPENTRY; personajes del servidor: carpentry) */
export function getCarpentryLevel(player = gameState.player) {
    const sk = player?.skills || {};
    return Math.max(1, Number(sk.CARPENTRY) || 0, Number(sk.carpentry) || 0);
}

export function hasBuildTool(inventory = gameState.player?.inventory) {
    return (inventory || []).some(it => it?.type === BOAT_TOOL);
}

/**
 * Requisitos para construir la barca (sin contar estar junto al agua).
 * @returns {{ ok: boolean, tool: boolean, level: number, wood: number }}
 */
export function boatRequirements(player = gameState.player) {
    const tool = hasBuildTool(player?.inventory);
    const level = getCarpentryLevel(player);
    const wood = countWood(player?.inventory);
    return { ok: tool && level >= BOAT_MIN_CARPENTRY && wood >= BOAT_WOOD_COST, tool, level, wood };
}

/** El botón "Construir barca" solo se ofrece junto al agua y si se cumplen TODOS los requisitos */
export function shouldOfferBoatBuild(player = gameState.player) {
    return !!player && !hasBoat() && isNearWater() && boatRequirements(player).ok;
}

export function countWood(inventory = gameState.player?.inventory) {
    return (inventory || []).reduce((n, it) => n + (it?.type === 'WOOD' ? Number(it.quantity) || 0 : 0), 0);
}

/** Quita `amount` de madera de las pilas del inventario (muta el inventario del jugador) */
function consumeWood(amount) {
    let left = amount;
    const inv = gameState.player.inventory;
    for (let i = 0; i < inv.length && left > 0; i++) {
        if (inv[i].type !== 'WOOD') continue;
        const take = Math.min(left, inv[i].quantity);
        inv[i].quantity -= take;
        left -= take;
    }
    gameState.player.inventory = inv.filter(it => !(it.type === 'WOOD' && it.quantity <= 0));
}

/**
 * Intenta construir la barca.
 * @param {{ socket?: object, notify: (msg:string)=>void, onDone?: ()=>void }} opts
 * Se puede construir en cualquier sitio: después basta con caminar hacia el agua para navegar.
 * @returns {'already'|'no_tool'|'low_skill'|'not_enough_wood'|'pending'|'built'}
 */
export function tryBuildBoat({ socket, notify, onDone } = {}) {
    if (hasBoat()) { notify('⛵ Ya tienes una barca: equípala desde el inventario y camina hacia el agua para navegar.'); return 'already'; }
    const req = boatRequirements();
    if (!req.tool) {
        notify('🪚 Necesitas un Serrucho de Carpintero en el inventario para construir la barca. Lo vende el Mercader Andrés.');
        return 'no_tool';
    }
    if (req.level < BOAT_MIN_CARPENTRY) {
        notify(`🪚 Necesitas Carpintería nivel ${BOAT_MIN_CARPENTRY} para construir la barca (tienes ${req.level}). Usa el serrucho con madera para practicar.`);
        return 'low_skill';
    }
    const have = req.wood;
    if (have < BOAT_WOOD_COST) {
        notify(`🪵 Necesitas ${BOAT_WOOD_COST} de madera para construir una barca (tienes ${have}). Tala árboles con el hacha.`);
        return 'not_enough_wood';
    }
    const p = gameState.player;
    const online = !!(socket && gameState.isOnline);
    if (online) {
        // Online decide el servidor (boat_built / boat_build_failed), pero la madera se gasta ya en local:
        // así ninguna sincronización periódica devuelve al servidor el inventario con la madera.
        pendingBuild = { inventory: p.inventory.map(it => ({ ...it })), equipped: { ...(p.equipped || {}) } };
        socket.emit('build_boat', { inventory: inventoryToServer(p.inventory), carpentry: req.level });
    }
    consumeWood(BOAT_WOOD_COST);
    p.hasBoat = true;
    ensureBoatItem();
    equipBoat();
    notify(`⛵ ¡Has construido una barca con ${BOAT_WOOD_COST} de madera! Está en tu inventario y equipada: camina hacia el agua para navegar. Al sur de la Playa de las Caracolas está la Isla del Dragón.`);
    onDone?.();
    return online ? 'pending' : 'built';
}

/** Estado anterior a una construcción online pendiente de confirmar (para deshacerla si el servidor la rechaza) */
let pendingBuild = null;

/** El servidor rechazó build_boat: se devuelve la madera y se quita la barca */
export function applyBoatBuildFailed() {
    const p = gameState.player;
    if (!pendingBuild || !p) return;
    p.inventory = pendingBuild.inventory;
    p.equipped = pendingBuild.equipped;
    p.hasBoat = false;
    pendingBuild = null;
}

/** Respuesta del servidor a build_boat */
export function applyBoatBuilt(data, notify) {
    const wasPending = !!pendingBuild;
    pendingBuild = null;
    gameState.player.hasBoat = true;
    if (Array.isArray(data?.inventory)) {
        gameState.player.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    }
    ensureBoatItem();
    if (!data?.alreadyHad) {
        equipBoat();
        if (!wasPending) notify(`⛵ ¡Has construido una barca con ${BOAT_WOOD_COST} de madera! Está en tu inventario y equipada: camina hacia el agua para navegar.`);
    } else {
        equipBoat();
        notify('⛵ Ya tenías una barca construida: no se ha gastado madera. Está en tu inventario y equipada.');
    }
}

/**
 * Usar el serrucho: trabaja CARVE_WOOD_COST de madera en CARVE_ARROWS flechas y entrena Carpintería.
 * @param {{ gainSkill: (player, skill, success, baseExp)=>boolean, addItem: (type, qty)=>boolean, notify: (msg:string)=>void }} deps
 * @returns {'no_wood'|'full'|'carved'|'level_up'}
 */
export function carveWood({ gainSkill, addItem, notify }) {
    const p = gameState.player;
    if (countWood() < CARVE_WOOD_COST) {
        notify(`🪵 Necesitas al menos ${CARVE_WOOD_COST} de madera para trabajar con el serrucho. Tala árboles con el hacha.`);
        return 'no_wood';
    }
    consumeWood(CARVE_WOOD_COST);
    if (!addItem('ARROW', CARVE_ARROWS)) {
        addItem('WOOD', CARVE_WOOD_COST);
        notify('🎒 No tienes sitio en el inventario para las flechas.');
        return 'full';
    }
    if (!p.skills) p.skills = {};
    // Los personajes del servidor traen 'carpentry'; a partir de aquí se usa CARPENTRY
    p.skills.CARPENTRY = getCarpentryLevel(p);
    const up = gainSkill(p, 'CARPENTRY', true, CARVE_SKILL_EXP);
    if (up) {
        const lvl = p.skills.CARPENTRY;
        notify(`⭐ ¡Tu Carpintería ha subido a nivel ${lvl}!` + (lvl === BOAT_MIN_CARPENTRY ? ' Ya puedes construir una barca junto al agua.' : ''));
        return 'level_up';
    }
    notify(`🪚 Has trabajado ${CARVE_WOOD_COST} de madera: +${CARVE_ARROWS} flechas. Carpintería ${p.skills.CARPENTRY}/${BOAT_MIN_CARPENTRY} para la barca.`);
    return 'carved';
}
