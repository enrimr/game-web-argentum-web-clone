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
    25: 'horse', 26: 'chicken', 27: 'bird', 28: 'worm', 29: 'cow', 30: 'sheep',
    100: 'priest'
};

export function getMonsterLook(npc) {
    if (!npc) return 'goblin';
    if (typeof npc.look === 'string' && npc.look) return npc.look;
    return LOOK_BY_TYPE[npc.npcTypeId] || 'goblin';
}

/** Animal no hostil del servidor (caballo, gallina, pájaro...): no ataca, pero se le puede pegar */
export function isAnimalNPC(npc) {
    return !!(npc && npc.behavior && npc.behavior.animal);
}

/** ¿Se puede atacar este NPC del servidor? (monstruos hostiles y animales) */
export function canAttackSyncedNPC(npc) {
    return !!(npc && !npc.petOf && npc.behavior && npc.behavior.attackable && (npc.behavior.hostile || npc.behavior.animal));
}
