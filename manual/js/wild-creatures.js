/**
 * wild-creatures.js
 * Criaturas salvajes que el cliente web genera en cada mapa (js/world/maps/*.json -> enemies.types)
 * con las cifras de js/entities/EnemyTypes.js (ENEMY_STATS). Son las que no son monstruos del
 * servidor (./enemies-data.js): slime, murciélago, oso, trolls, gólems, gigantes, dragón...
 */
import { ENEMY_STATS } from '../../js/entities/EnemyTypes.js';

/** Nombre y descripción en el manual de cada tipo local */
export const WILD_INFO = {
    slime: { name: 'Slime', description: 'Una masa gelatinosa y saltarina, el primer rival de cualquier aventurero' },
    bat: { name: 'Murciélago', description: 'Revolotea en cuevas y criptas; muerde poco pero es muy rápido' },
    bear: { name: 'Oso Pardo', description: 'Un oso enorme que defiende su territorio en el bosque oscuro' },
    cave_troll: { name: 'Troll de las Cavernas', description: 'Un troll corpulento que acecha en cuevas y criptas' },
    troll: { name: 'Troll', description: 'Un troll salvaje que merodea por los caminos de montaña y el volcán' },
    mountain_goat: { name: 'Cabra Montesa', description: 'Una cabra de cuernos afilados que embiste en los pasos de montaña' },
    mountain_troll: { name: 'Troll de Montaña', description: 'Un troll de piel pétrea que habita las mazmorras de la montaña' },
    cave_golem: { name: 'Gólem de Piedra', description: 'Un gólem de roca viva, lento pero durísimo' },
    mountain_giant: { name: 'Gigante de Montaña', description: 'Un gigante que lanza golpes devastadores en las alturas' },
    ancient_guardian: { name: 'Guardián Ancestral', description: 'Un antiguo guardián que protege lo más profundo de la montaña' },
    dragon: { name: 'Dragón', description: 'Un dragón que anida en la cima de la montaña' },
    goblin: { name: 'Goblin', description: 'Un pequeño y malicioso goblin' },
    wolf: { name: 'Lobo', description: 'Un lobo que caza en manada' },
    spider: { name: 'Araña', description: 'Una araña de gran tamaño' },
    orc: { name: 'Orco', description: 'Un orco armado' }
};

/**
 * Lista de criaturas salvajes de los mapas, ordenada por nivel.
 * @param {Record<string, object>} maps  mapId -> JSON del mapa
 * @param {Iterable<string>} skipLooks   dibujos ya descritos como monstruos del servidor
 */
export function buildWildCreatures(maps, skipLooks = []) {
    const skip = new Set(skipLooks);
    const byType = new Map();
    for (const map of Object.values(maps)) {
        if (!map?.enemies?.enabled) continue;
        for (const def of map.enemies.types || []) {
            if (skip.has(def.type) || !ENEMY_STATS[def.type]) continue;
            const c = byType.get(def.type) || { minLevel: Infinity, maxLevel: 0, zones: [] };
            c.minLevel = Math.min(c.minLevel, def.minLevel ?? 1);
            c.maxLevel = Math.max(c.maxLevel, def.maxLevel ?? def.minLevel ?? 1);
            if (map.name && !c.zones.includes(map.name)) c.zones.push(map.name);
            byType.set(def.type, c);
        }
    }
    return [...byType].map(([type, c]) => {
        const s = ENEMY_STATS[type];
        const info = WILD_INFO[type] || { name: type, description: '' };
        return {
            look: type, name: info.name, description: info.description,
            minLevel: c.minLevel, maxLevel: c.maxLevel,
            hp: s.hp, minHit: s.damage.min, maxHit: s.damage.max,
            attackDelay: s.attackDelay, experience: s.expReward,
            goldMin: s.goldDrop.min, goldMax: s.goldDrop.max, zones: c.zones
        };
    }).sort((a, b) => a.minLevel - b.minLevel || a.maxLevel - b.maxLevel);
}
