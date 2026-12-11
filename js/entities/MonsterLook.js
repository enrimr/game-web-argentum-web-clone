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
    30: 'chicken', 31: 'bird', 32: 'worm', 33: 'sheep', 34: 'cow', 35: 'horse',
    100: 'priest'
};

/** Fauna no hostil (no ataca sola; se defiende si le pegas) */
export const PASSIVE_LOOKS = ['chicken', 'bird', 'worm', 'sheep', 'cow', 'horse'];

export function getMonsterLook(npc) {
    if (!npc) return 'goblin';
    if (typeof npc.look === 'string' && npc.look) return npc.look;
    return LOOK_BY_TYPE[npc.npcTypeId] || 'goblin';
}
