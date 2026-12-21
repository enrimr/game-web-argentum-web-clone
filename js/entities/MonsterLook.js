/**
 * Dibujo de un monstruo online. El servidor manda `look` (p. ej. "orc") en npc_spawned,
 * npc_respawned y las listas de NPCs del mapa; Godot usa el mismo campo.
 * Si falta (servidor antiguo), se deduce del número de tipo con la misma tabla del servidor.
 */
const LOOK_BY_TYPE = {
    1: 'goblin', 2: 'spider', 3: 'wolf',
    4: 'bandit', 5: 'wolf', 6: 'spider', 7: 'orc', 8: 'wolf', 9: 'spider', 10: 'orc',
    11: 'lion', 12: 'great_dragon', 13: 'monoloco',
    14: 'slime', 15: 'bat', 16: 'bear', 17: 'cave_troll', 18: 'mountain_goat', 19: 'troll',
    20: 'mountain_troll', 21: 'mountain_giant', 22: 'cave_golem', 23: 'ancient_guardian', 24: 'dragon',
    31: 'skeleton', 32: 'scorpion', 33: 'crab', 34: 'elemental', 35: 'demon', 36: 'wyrmling', 37: 'magma_dragon',
    38: 'giant_lizard', 39: 'majorera_goat', 40: 'camel', 41: 'tibicena', 42: 'guayota',
    25: 'horse', 26: 'chicken', 27: 'bird', 28: 'worm', 29: 'cow', 30: 'sheep',
    43: 'seahorse', 44: 'jellyfish', 45: 'sea_turtle',
    100: 'priest'
};

export function getMonsterLook(npc) {
    if (!npc) return 'goblin';
    if (typeof npc.look === 'string' && npc.look) return npc.look;
    return LOOK_BY_TYPE[npc.npcTypeId] || 'goblin';
}

/** Nº de variantes de color por dibujo (igual que LOOK_VARIANTS del servidor) */
export const LOOK_VARIANTS = { horse: 6, bird: 7 };

/** FNV-1a de 32 bits (misma que el servidor y Godot) */
export function hashString(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

/**
 * Variante de aspecto (pelaje del caballo, color del pájaro): la manda el servidor en `variant`;
 * si falta, se deduce del instanceId igual que él. Así todos los jugadores ven el mismo animal.
 */
export function getLookVariant(npc, look = getMonsterLook(npc)) {
    const n = LOOK_VARIANTS[look];
    if (!n || !npc) return null;
    if (Number.isInteger(npc.variant)) return ((npc.variant % n) + n) % n;
    if (npc.instanceId == null) return null;
    return hashString(npc.instanceId) % n;
}

/** Animal no hostil del servidor (caballo, gallina, pájaro...): no ataca, pero se le puede pegar */
export function isAnimalNPC(npc) {
    return !!(npc && npc.behavior && npc.behavior.animal);
}

/** ¿Se puede atacar este NPC del servidor? (monstruos hostiles y animales) */
export function canAttackSyncedNPC(npc) {
    return !!(npc && !npc.petOf && npc.behavior && npc.behavior.attackable && (npc.behavior.hostile || npc.behavior.animal));
}
