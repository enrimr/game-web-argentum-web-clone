/**
 * Barca: se construye con BOAT_WOOD_COST de madera (en cualquier sitio) y permite navegar
 * (las casillas de agua pasan a ser transitables para el jugador). El mar al sur de la
 * Playa de las Caracolas lleva a la Isla del Dragón. Mismo coste que el servidor (src/systems/Boat.js).
 */
import { gameState } from '../state.js';
import { TILES } from '../world/TileTypes.js';
import { inventoryToServer, inventoryFromServer } from './CharacterFormat.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { isWalkable } from '../world/generators/BaseGenerator.js';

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

/**
 * Embarcaciones (todas van en el hueco 'boat'). Las mejores piden más Carpintería y madera
 * para construirlas, más Navegación para usarlas y dan más ataque (daño extra) y defensa (% de
 * reducción del daño recibido) mientras están equipadas. El Barco pirata solo lo usan los Piratas.
 * Mismos valores que el servidor (src/systems/Boat.js).
 */
export const VESSELS = {
    BOAT: { name: 'Barca', wood: BOAT_WOOD_COST, carpentry: BOAT_MIN_CARPENTRY, navigation: 0, attack: 0, defense: 0 },
    CARAVEL: { name: 'Carabela', wood: 15000, carpentry: 20, navigation: 10, attack: 3, defense: 5 },
    NAO: { name: 'Nao', wood: 25000, carpentry: 30, navigation: 25, attack: 6, defense: 10 },
    PIRATE_SHIP: { name: 'Barco pirata', wood: 40000, carpentry: 40, navigation: 40, attack: 10, defense: 15, pirateOnly: true }
};
export const VESSEL_IDS = Object.keys(VESSELS);
export const isVessel = type => !!VESSELS[type];
/** Experiencia de Navegación por cada casilla de agua recorrida navegando */
export const SAIL_SKILL_EXP = 25;

export function hasBoatItem(inventory = gameState.player?.inventory) {
    return (inventory || []).some(it => it?.type === BOAT_ITEM);
}
export function hasVesselItem(type, inventory = gameState.player?.inventory) {
    return (inventory || []).some(it => it?.type === type);
}
export function hasAnyVessel(inventory = gameState.player?.inventory) {
    return (inventory || []).some(it => isVessel(it?.type));
}

/** Nivel de Navegación (local: NAVIGATION; personajes del servidor: navigation) */
export function getNavigationLevel(player = gameState.player) {
    const sk = player?.skills || {};
    return Math.max(0, Number(sk.NAVIGATION) || 0, Number(sk.navigation) || 0);
}

/** Navegantes = clase Pirata (local 'PIRATE', servidor 'pirata') */
export function isSailorClass(player = gameState.player) {
    return [player?.class, player?.characterClass].some(c => /^(pirate|pirata)$/i.test(String(c || '')));
}

/**
 * ¿Puede este personaje usar (equipar y navegar con) la embarcación?
 * @returns {{ ok: boolean, reason?: 'unknown'|'not_sailor'|'low_navigation', need?: number, have?: number }}
 */
export function vesselUseCheck(type, player = gameState.player) {
    const v = VESSELS[type];
    if (!v) return { ok: false, reason: 'unknown' };
    if (v.pirateOnly && !isSailorClass(player)) return { ok: false, reason: 'not_sailor' };
    const have = getNavigationLevel(player);
    if (have < v.navigation) return { ok: false, reason: 'low_navigation', need: v.navigation, have };
    return { ok: true };
}

export function vesselUseMessage(type, check = vesselUseCheck(type)) {
    const name = VESSELS[type]?.name || 'barco';
    if (check.reason === 'not_sailor') return `🏴‍☠️ Solo los Piratas (navegantes) pueden usar el ${name}.`;
    if (check.reason === 'low_navigation') return `⛵ Necesitas Navegación ${check.need} para usar la ${name} (tienes ${check.have}). Navega con una embarcación más sencilla para practicar.`;
    return '';
}

/** Navega quien ha construido una embarcación, la lleva en el inventario, la tiene equipada y puede usarla */
export function canSail(player = gameState.player) {
    const type = player?.equipped?.boat;
    return !!player?.hasBoat && isVessel(type) && hasVesselItem(type, player.inventory) && vesselUseCheck(type, player).ok;
}

/** Bonus de la embarcación equipada (y usable): { attack, defense } */
export function getVesselBonus(player = gameState.player) {
    if (!canSail(player)) return { attack: 0, defense: 0 };
    const v = VESSELS[player.equipped.boat];
    return { attack: v.attack, defense: v.defense };
}

/** ¿Ya tiene esta embarcación? La barca antigua (solo flag hasBoat) cuenta si no hay ninguna otra */
export function ownsVessel(type, player = gameState.player) {
    if (hasVesselItem(type, player?.inventory)) return true;
    return type === BOAT_ITEM && !!player?.hasBoat && !hasAnyVessel(player?.inventory);
}

/**
 * Quien tiene barca construida (flag del servidor) recibe el objeto «Barca» en el inventario
 * si aún no lo tiene (personajes que la construyeron antes de que fuera un objeto).
 * @returns {boolean} true si lo ha añadido
 */
export function ensureBoatItem(player = gameState.player, maxSlots = 20) {
    if (!player?.hasBoat || !Array.isArray(player.inventory) || hasAnyVessel(player.inventory)) return false;
    if (player.inventory.length >= maxSlots) return false;
    player.inventory.push({ type: BOAT_ITEM, quantity: 1 });
    return true;
}

/**
 * Equipa una embarcación (tras construirla, o al cargar el personaje). Sin `type`, la mejor que
 * tenga y pueda usar.
 */
export function equipBoat(player = gameState.player, type = null) {
    if (!player) return false;
    const usable = t => hasVesselItem(t, player.inventory) && vesselUseCheck(t, player).ok;
    const pick = type ? (usable(type) ? type : null) : [...VESSEL_IDS].reverse().find(usable);
    if (!pick) return false;
    if (!player.equipped) player.equipped = {};
    player.equipped.boat = pick;
    return true;
}

/** 🌊 Raza que nada sin barca: el tritón */
export function isSwimmer(player = gameState.player) {
    return String(player?.race || '').toLowerCase() === 'triton';
}

/** ¿Va nadando? Tritón en el agua y sin ir en barca */
export function isSwimming(player = gameState.player) {
    return !!player && !player.isGhost && isSwimmer(player) && isWaterAt(player.x, player.y) && !canSail(player);
}

export function isWaterAt(x, y) {
    return gameState.map?.[y]?.[x] === TILES.WATER;
}

/** ¿Va montado en la embarcación? (la tiene equipada y puede usarla) */
export function isAboard(player = gameState.player) {
    return canSail(player);
}

/**
 * El jugador puede pisar (x, y).
 * - Sin embarcación equipada: solo tierra.
 * - Montado y en el agua: solo agua (para bajar a tierra hay que desequipar la embarcación en la orilla).
 * - Con la embarcación equipada en tierra (personajes antiguos): tierra o agua.
 * - Varado en el agua sin nada equipado (p. ej. al cargar el personaje): se le monta en su mejor embarcación.
 */
export function canPlayerEnter(walkable, x, y) {
    const p = gameState.player;
    // 🌊 El tritón nada: sin barca entra y sale del agua andando (no se le monta en la barca solo)
    if (!canSail(p) && isSwimmer(p)) return walkable || isWaterAt(x, y);
    if (p && isWaterAt(p.x, p.y) && !p.equipped?.boat && hasAnyVessel(p.inventory)) equipBoat(p);
    if (!canSail(p)) return walkable;
    if (isWaterAt(p.x, p.y)) return isWaterAt(x, y);
    return walkable || isWaterAt(x, y);
}

const NEIGHBORS = [[0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]];

function isFree(x, y) {
    const busy = e => e && e.x === x && e.y === y && !e.isDead && e.hp !== 0;
    return !(gameState.enemies || []).some(busy) && !(gameState.npcs || []).some(busy);
}

/** Casilla de agua libre junto al jugador donde montarse (null si no está al borde del agua) */
export function findBoardingTile(player = gameState.player) {
    if (!player) return null;
    for (const [dx, dy] of NEIGHBORS) {
        const x = player.x + dx, y = player.y + dy;
        if (isWaterAt(x, y) && isFree(x, y)) return { x, y };
    }
    return null;
}

/** Casilla de tierra libre junto al jugador donde bajarse de la embarcación (null si no hay orilla) */
export function findLandingTile(player = gameState.player) {
    if (!player || !gameState.map) return null;
    for (const [dx, dy] of NEIGHBORS) {
        const x = player.x + dx, y = player.y + dy;
        if (!isWaterAt(x, y) && isWalkable(gameState.map, x, y) && isFree(x, y)) return { x, y };
    }
    return null;
}

/**
 * Equipar la embarcación = montarse. Hay que estar al borde del agua (en tierra con agua al lado):
 * el jugador pasa a la casilla de agua. Si ya está en el agua, se monta sin moverse.
 * @returns {{ ok: boolean, reason?: 'not_owner'|'cannot_use'|'not_at_shore'|'switch_on_water', message: string }}
 */
export function boardVessel(type, player = gameState.player) {
    const name = VESSELS[type]?.name || 'barca';
    if (!player?.hasBoat) return { ok: false, reason: 'not_owner', message: '⛵ Esta barca no es tuya: constrúyela con el serrucho para poder navegar.' };
    const check = vesselUseCheck(type, player);
    if (!check.ok) return { ok: false, reason: 'cannot_use', message: vesselUseMessage(type, check) };
    const onWater = isWaterAt(player.x, player.y);
    if (onWater && player.equipped?.boat) {
        return { ok: false, reason: 'switch_on_water', message: '⛵ No puedes cambiar de embarcación en mitad del agua: vuelve a tierra primero.' };
    }
    const spot = onWater ? { x: player.x, y: player.y } : findBoardingTile(player);
    if (!spot) return { ok: false, reason: 'not_at_shore', message: `⛵ Para montarte en la ${name} tienes que estar al borde del agua.` };
    if (!player.equipped) player.equipped = {};
    player.equipped.boat = type;
    player.x = spot.x;
    player.y = spot.y;
    const v = VESSELS[type];
    const bonus = v.attack ? ` (+${v.attack} ataque, +${v.defense}% defensa)` : '';
    return { ok: true, message: `⛵ Te has montado en la ${name}${bonus}. Para volver a tierra, desequípala junto a la orilla.` };
}

/**
 * Desequipar la embarcación = bajarse. En el agua hace falta tierra al lado: el jugador pasa a ella.
 * @returns {{ ok: boolean, reason?: 'no_shore', message: string }}
 */
export function leaveVessel(player = gameState.player) {
    const name = VESSELS[player?.equipped?.boat]?.name || 'barca';
    if (player && isWaterAt(player.x, player.y)) {
        const land = findLandingTile(player);
        if (!land) return { ok: false, reason: 'no_shore', message: `⛵ No hay tierra al lado: acércate a la orilla para bajarte de la ${name}.` };
        player.x = land.x;
        player.y = land.y;
    }
    if (player?.equipped) player.equipped.boat = null;
    return { ok: true, message: `🏖️ Te has bajado de la ${name}. Equípala al borde del agua para volver a navegar.` };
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
export function boatRequirements(player = gameState.player, type = BOAT_ITEM) {
    const v = VESSELS[type] || VESSELS.BOAT;
    const tool = hasBuildTool(player?.inventory);
    const level = getCarpentryLevel(player);
    const wood = countWood(player?.inventory);
    const sailor = !v.pirateOnly || isSailorClass(player);
    return { ok: tool && sailor && level >= v.carpentry && wood >= v.wood, tool, level, wood, sailor };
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
 * Intenta construir una embarcación (por defecto la barca).
 * @param {{ socket?: object, notify: (msg:string)=>void, onDone?: ()=>void, vessel?: string }} opts
 * Se puede construir en cualquier sitio: después basta con caminar hacia el agua para navegar.
 * @returns {'unknown'|'already'|'no_tool'|'not_sailor'|'low_skill'|'not_enough_wood'|'pending'|'built'}
 */
export function tryBuildBoat({ socket, notify, onDone, vessel = BOAT_ITEM } = {}) {
    const v = VESSELS[vessel];
    if (!v) return 'unknown';
    const isBoat = vessel === BOAT_ITEM;
    if (ownsVessel(vessel)) {
        notify(isBoat ? '⛵ Ya tienes una barca: equípala desde el inventario al borde del agua para montarte.'
            : `⛵ Ya tienes: ${v.name}. Está en tu inventario.`);
        return 'already';
    }
    const req = boatRequirements(gameState.player, vessel);
    if (!req.tool) {
        notify(`🪚 Necesitas un Serrucho de Carpintero en el inventario para construir: ${v.name}. Lo vende el Mercader Andrés.`);
        return 'no_tool';
    }
    if (!req.sailor) {
        notify(`🏴‍☠️ Solo los Piratas (navegantes) pueden construir y usar el ${v.name}.`);
        return 'not_sailor';
    }
    if (req.level < v.carpentry) {
        notify(`🪚 Necesitas Carpintería nivel ${v.carpentry} para construir: ${v.name} (tienes ${req.level}). Usa el serrucho con madera para practicar.`);
        return 'low_skill';
    }
    const have = req.wood;
    if (have < v.wood) {
        notify(`🪵 Necesitas ${v.wood} de madera para construir: ${v.name} (tienes ${have}). Tala árboles con el hacha.`);
        return 'not_enough_wood';
    }
    const p = gameState.player;
    const online = !!(socket && gameState.isOnline);
    if (online) {
        // Online decide el servidor (boat_built / boat_build_failed), pero la madera se gasta ya en local:
        // así ninguna sincronización periódica devuelve al servidor el inventario con la madera.
        pendingBuild = { inventory: p.inventory.map(it => ({ ...it })), equipped: { ...(p.equipped || {}) }, hasBoat: !!p.hasBoat, vessel };
        socket.emit('build_boat', { vessel, inventory: inventoryToServer(p.inventory), carpentry: req.level });
    }
    consumeWood(v.wood);
    p.hasBoat = true;
    if (!hasVesselItem(vessel)) p.inventory.push({ type: vessel, quantity: 1 });
    notify(builtMessage(vessel));
    onDone?.();
    return online ? 'pending' : 'built';
}

function builtMessage(vessel) {
    const v = VESSELS[vessel];
    const use = vesselUseCheck(vessel);
    const how = use.ok ? 'Para navegar, equípala estando al borde del agua y te montarás; para bajarte, desequípala junto a la orilla.' : vesselUseMessage(vessel, use);
    const extra = vessel === BOAT_ITEM ? ' Al sur de la Playa de las Caracolas está la Isla del Dragón.' : ` (+${v.attack} ataque y +${v.defense}% defensa)`;
    return `⛵ ¡Has construido: ${v.name} con ${v.wood} de madera! Está en tu inventario. ${how}${extra}`;
}

/** Estado anterior a una construcción online pendiente de confirmar (para deshacerla si el servidor la rechaza) */
let pendingBuild = null;

/** El servidor rechazó build_boat: se devuelve la madera y se quita la barca */
export function applyBoatBuildFailed() {
    const p = gameState.player;
    if (!pendingBuild || !p) return;
    p.inventory = pendingBuild.inventory;
    p.equipped = pendingBuild.equipped;
    p.hasBoat = pendingBuild.hasBoat;
    pendingBuild = null;
}

/** Respuesta del servidor a build_boat */
export function applyBoatBuilt(data, notify) {
    const wasPending = !!pendingBuild;
    const vessel = isVessel(data?.vessel) ? data.vessel : (pendingBuild?.vessel || BOAT_ITEM);
    pendingBuild = null;
    gameState.player.hasBoat = true;
    if (Array.isArray(data?.inventory)) {
        gameState.player.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    }
    ensureBoatItem();
    if (!data?.alreadyHad) {
        if (!wasPending) notify(builtMessage(vessel));
    } else {
        notify(`⛵ Ya tenías: ${VESSELS[vessel].name}. No se ha gastado madera; está en tu inventario.`);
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

/**
 * Cada casilla de agua recorrida navegando entrena Navegación.
 * @param {{ gainSkill: (player, skill, success, baseExp)=>boolean, notify: (msg:string)=>void, predictSkill?: (skill, baseExp)=>boolean }} deps
 *   predictSkill: estimación online (SkillPrediction.predictSkillExp)
 * @returns {boolean} true si ha subido de nivel
 */
export function trainNavigation({ gainSkill, notify, predictSkill }) {
    const p = gameState.player;
    if (!p || !canSail(p) || !isWaterAt(p.x, p.y)) return false;
    if (!p.skills) p.skills = {};
    // En el modo online la sube el servidor al moverte por el agua (skill_training, cada 3 s):
    // aquí solo se estima para verla al momento; el servidor la confirma o la corrige
    if (gameState.isOnline) {
        if (!predictSkill?.('NAVIGATION', SAIL_SKILL_EXP)) return false;
    } else {
        const before = getNavigationLevel(p);
        p.skills.NAVIGATION = Math.max(1, before);
        if (!gainSkill(p, 'NAVIGATION', true, SAIL_SKILL_EXP)) return false;
    }
    const lvl = p.skills.NAVIGATION;
    const unlocked = VESSEL_IDS.filter(t => VESSELS[t].navigation === lvl).map(t => VESSELS[t].name);
    notify(`⭐ ¡Tu Navegación ha subido a nivel ${lvl}!` + (unlocked.length ? ` Ya puedes usar: ${unlocked.join(', ')}.` : ''));
    return true;
}
