/**
 * Dibujo de un monstruo online. El servidor manda `look` (p. ej. "orc") en npc_spawned,
 * npc_respawned y las listas de NPCs del mapa; Godot usa el mismo campo.
 * Si falta (servidor antiguo), se deduce del número de tipo con la misma tabla del servidor.
 */
const LOOK_BY_TYPE = {
    1: 'goblin', 2: 'spider', 3: 'wolf',
    4: 'bandit', 5: 'wolf', 6: 'spider', 7: 'orc', 8: 'wolf', 9: 'spider', 10: 'orc',
    11: 'lion', 12: 'great_dragon', 13: 'monoloco',
    100: 'priest'
};

export function getMonsterLook(npc) {
    if (!npc) return 'goblin';
    if (typeof npc.look === 'string' && npc.look) return npc.look;
    return LOOK_BY_TYPE[npc.npcTypeId] || 'goblin';
}
