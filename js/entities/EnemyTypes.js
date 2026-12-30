import { applyOnlineStatsTo, rollOnlineLoot, onlineDetectionRange } from '../systems/OfflineBalance.js';
// Enemy types and stats
export const ENEMY_STATS = {
    // Animales de ambiente en modo local (mismos datos que el servidor, onlineSpawns.js):
    // no persiguen ni atacan; dan poca experiencia y nada de oro.
    horse:   { animal: true, name: 'Caballo', hp: 60, moveDelay: 3500, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 6 },
    chicken: { animal: true, name: 'Gallina', hp: 12, moveDelay: 2200, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 1 },
    bird:    { animal: true, name: 'Pájaro',  hp: 8,  moveDelay: 2600, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 1 },
    worm:    { animal: true, name: 'Gusano',  hp: 6,  moveDelay: 5000, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 1 },
    cow:     { animal: true, name: 'Vaca',    hp: 45, moveDelay: 4500, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 4 },
    sheep:   { animal: true, name: 'Oveja',   hp: 30, moveDelay: 4000, attackDelay: 99999, damage: { min: 0, max: 0 }, goldDrop: { min: 0, max: 0 }, expReward: 3 },

    goblin: {
        hp: 30,
        moveDelay: 800,
        attackDelay: 2000,
        damage: { min: 5, max: 10 },
        goldDrop: { min: 10, max: 20 },
        expReward: 40
    },
    skeleton: {
        hp: 25,
        moveDelay: 900,
        attackDelay: 1800,
        damage: { min: 4, max: 9 },
        goldDrop: { min: 8, max: 18 },
        expReward: 35
    },
    bandit: {
        hp: 20,
        moveDelay: 1000,
        attackDelay: 2500,
        damage: { min: 3, max: 8 },
        goldDrop: { min: 15, max: 25 },
        expReward: 25
    },
    orc: {
        hp: 50,
        moveDelay: 600,
        attackDelay: 1500,
        damage: { min: 8, max: 15 },
        goldDrop: { min: 20, max: 40 },
        expReward: 80
    },
    troll: {
        hp: 120,
        moveDelay: 500,
        attackDelay: 1200,
        damage: { min: 15, max: 25 },
        goldDrop: { min: 50, max: 100 },
        expReward: 200
    },
    dragon: {
        hp: 200,
        moveDelay: 400,
        attackDelay: 1000,
        damage: { min: 20, max: 35 },
        goldDrop: { min: 100, max: 200 },
        expReward: 500
    },
    elemental: {
        hp: 60,
        moveDelay: 700,
        attackDelay: 1600,
        damage: { min: 12, max: 20 },
        goldDrop: { min: 25, max: 45 },
        expReward: 100
    },
    // ===== NUEVOS ENEMIGOS PARA EL MUNDO =====
    slime: {
        hp: 20,
        moveDelay: 1000,
        attackDelay: 2500,
        damage: { min: 2, max: 6 },
        goldDrop: { min: 5, max: 12 },
        expReward: 15
    },
    wolf: {
        hp: 35,
        moveDelay: 700,
        attackDelay: 1800,
        damage: { min: 6, max: 12 },
        goldDrop: { min: 12, max: 25 },
        expReward: 45
    },
    spider: {
        hp: 28,
        moveDelay: 650,
        attackDelay: 1600,
        damage: { min: 4, max: 9 },
        goldDrop: { min: 8, max: 16 },
        expReward: 30
    },
    bear: {
        hp: 90,
        moveDelay: 500,
        attackDelay: 1200,
        damage: { min: 14, max: 22 },
        goldDrop: { min: 35, max: 70 },
        expReward: 120
    },
    mountain_goat: {
        hp: 45,
        moveDelay: 600,
        attackDelay: 1400,
        damage: { min: 9, max: 16 },
        goldDrop: { min: 18, max: 32 },
        expReward: 65
    },
    cave_golem: {
        hp: 150,
        moveDelay: 450,
        attackDelay: 1100,
        damage: { min: 18, max: 28 },
        goldDrop: { min: 40, max: 80 },
        expReward: 250
    },
    ancient_guardian: {
        hp: 180,
        moveDelay: 400,
        attackDelay: 1000,
        damage: { min: 22, max: 32 },
        goldDrop: { min: 60, max: 120 },
        expReward: 350
    },
    mountain_troll: {
        hp: 140,
        moveDelay: 480,
        attackDelay: 1150,
        damage: { min: 16, max: 26 },
        goldDrop: { min: 45, max: 90 },
        expReward: 220
    },
    bat: {
        hp: 15,
        moveDelay: 800,
        attackDelay: 2000,
        damage: { min: 1, max: 4 },
        goldDrop: { min: 3, max: 8 },
        expReward: 8
    },
    cave_troll: {
        hp: 100,
        moveDelay: 520,
        attackDelay: 1250,
        damage: { min: 12, max: 20 },
        goldDrop: { min: 25, max: 50 },
        expReward: 140
    },
    mountain_giant: {
        hp: 220,
        moveDelay: 380,
        attackDelay: 950,
        damage: { min: 25, max: 38 },
        goldDrop: { min: 80, max: 150 },
        expReward: 400
    },

    // Monoloco: mono chiflado del Bosque Oscuro (Este), rápido y escurridizo
    monoloco: {
        hp: 75,
        moveDelay: 320,
        attackDelay: 900,
        damage: { min: 10, max: 17 },
        goldDrop: { min: 35, max: 70 },
        expReward: 140
    },

    // ===== ISLA DEL DRAGÓN (solo en barca) =====
    lion: {
        hp: 260,
        moveDelay: 350,
        attackDelay: 900,
        damage: { min: 28, max: 42 },
        goldDrop: { min: 120, max: 220 },
        expReward: 700
    },
    great_dragon: {
        hp: 1500,
        moveDelay: 450,
        attackDelay: 1100,
        damage: { min: 55, max: 85 },
        goldDrop: { min: 1500, max: 2500 },
        expReward: 6000
    },

    demon: {
        hp: 80,
        moveDelay: 550,
        attackDelay: 1300,
        damage: { min: 18, max: 28 },
        goldDrop: { min: 30, max: 60 },
        expReward: 150
    }
};

/**
 * Animales por mapa en modo local: copia de ANIMAL_SPAWN_TABLE del servidor
 * (calima-online-server/src/data/onlineSpawns.js), con el tipo como nombre de dibujo.
 */
// Modo local = online: vida, golpe, defensa, esquiva, nivel, experiencia y oro del monstruo
// equivalente del servidor (OfflineBalance.js / OfflineBalanceData.js). moveDelay/attackDelay se quedan.
for (const [type, def] of Object.entries(ENEMY_STATS)) applyOnlineStatsTo(type, def);

export const LOCAL_ANIMAL_SPAWNS = {
    newbie_city:          { chicken: 5, bird: 4, horse: 2 },
    mountain_city:        { chicken: 3, bird: 3, sheep: 2 },
    training_fields:      { cow: 3, sheep: 4, horse: 2, bird: 3, worm: 3 },
    forest_outskirts_1:   { bird: 3, worm: 3, sheep: 2 },
    forest_outskirts_2:   { cow: 3, horse: 2, chicken: 3, bird: 2 },
    forest_outskirts_3:   { bird: 3, worm: 2 },
    dark_forest_south:    { bird: 3, worm: 3 },
    sunny_coast:          { bird: 4, chicken: 2, horse: 2 },
    mountain_pass_lower:  { sheep: 4, bird: 2 },
    mountain_pass_middle: { sheep: 3 },
    desert_ruins:         { horse: 2, worm: 2 }
};

/**
 * Distancia de detección (casillas) de cada monstruo en modo local: al acercarte a menos
 * de esa distancia te persigue y te ataca. Los depredadores (lobo, león) ven más lejos;
 * los lentos o ciegos (slime, gólem/elemental) menos. Mismo criterio que el servidor
 * (calima-online-server/src/data/monsterLoot.js, MONSTER_DETECTION_RANGE).
 */
export const DEFAULT_DETECTION_RANGE = 6;
export const ENEMY_DETECTION_RANGE = {
    slime: 4, worm: 0, elemental: 5, skeleton: 6, goblin: 6, bandit: 7, bat: 7,
    spider: 6, orc: 7, bear: 7, troll: 6, monoloco: 8, wolf: 9, lion: 10, demon: 9, dragon: 10
};

/** Distancia de detección de un tipo de enemigo (0 para animales: nunca persiguen) */
export function getDetectionRange(type) {
    if (ENEMY_STATS[type]?.animal) return 0;
    // Misma detección que el monstruo online equivalente (data/monsterLoot.js del servidor)
    return onlineDetectionRange(type) ?? ENEMY_DETECTION_RANGE[type] ?? DEFAULT_DETECTION_RANGE;
}

/**
 * Si te alejas más de detección + este margen, el monstruo deja de perseguirte.
 */
export const CHASE_LEASH_EXTRA = 4;

/** Botín de cada enemigo en modo local: { item, chance (0-1), min, max } */
export const ENEMY_LOOT = {
    slime:     [{ item: 'SLIME_GEL', chance: 0.7, min: 1, max: 2 }],
    bat:       [{ item: 'BAT_WING', chance: 0.6, min: 1, max: 2 }],
    goblin:    [{ item: 'GOBLIN_EAR', chance: 0.6, min: 1, max: 1 }, { item: 'SWORD', chance: 0.05, min: 1, max: 1 }, { item: 'HELMET_LEATHER', chance: 0.05, min: 1, max: 1 }],
    bandit:    [{ item: 'POTION_RED', chance: 0.3, min: 1, max: 1 }, { item: 'BOW', chance: 0.05, min: 1, max: 1 }, { item: 'ARMOR_LEATHER', chance: 0.05, min: 1, max: 1 }],
    skeleton:  [{ item: 'SHIELD', chance: 0.06, min: 1, max: 1 }, { item: 'SWORD', chance: 0.06, min: 1, max: 1 }],
    wolf:      [{ item: 'PELT', chance: 0.7, min: 1, max: 1 }, { item: 'FANG', chance: 0.4, min: 1, max: 2 }],
    bear:      [{ item: 'PELT', chance: 0.8, min: 1, max: 2 }, { item: 'FANG', chance: 0.3, min: 1, max: 1 }],
    lion:      [{ item: 'PELT', chance: 0.8, min: 1, max: 2 }, { item: 'FANG', chance: 0.5, min: 1, max: 2 }],
    monoloco:  [{ item: 'PELT', chance: 0.5, min: 1, max: 1 }, { item: 'POTION_RED', chance: 0.2, min: 1, max: 1 }],
    spider:    [{ item: 'SPIDER_SILK', chance: 0.7, min: 1, max: 2 }, { item: 'POTION_GREEN', chance: 0.1, min: 1, max: 1 }],
    orc:       [{ item: 'FANG', chance: 0.4, min: 1, max: 1 }, { item: 'SWORD_IRON', chance: 0.06, min: 1, max: 1 }, { item: 'SHIELD_IRON', chance: 0.05, min: 1, max: 1 }],
    troll:     [{ item: 'TROLL_HIDE', chance: 0.7, min: 1, max: 1 }, { item: 'HELMET_FULL', chance: 0.05, min: 1, max: 1 }],
    elemental: [{ item: 'STONE_CORE', chance: 0.5, min: 1, max: 1 }, { item: 'POTION_BLUE', chance: 0.3, min: 1, max: 1 }],
    demon:     [{ item: 'POTION_BLUE', chance: 0.4, min: 1, max: 2 }, { item: 'ARMOR_PLATE', chance: 0.06, min: 1, max: 1 }],
    dragon:    [{ item: 'DRAGON_SCALE', chance: 0.9, min: 1, max: 3 }, { item: 'ARMOR_PLATE_GOLD', chance: 0.1, min: 1, max: 1 }],
    // Civilizaciones (igual que el servidor): mahos en la cabra montesa, atlantes en el guardián ancestral
    mountain_goat:    [{ item: 'PELT', chance: 0.6, min: 1, max: 1 }, { item: 'PELLICO_MAHO', chance: 0.05, min: 1, max: 1 }],
    ancient_guardian: [{ item: 'STONE_CORE', chance: 0.7, min: 1, max: 1 }, { item: 'TRIDENTE_ATLANTE', chance: 0.06, min: 1, max: 1 }, { item: 'CORAZA_ORICALCO', chance: 0.04, min: 1, max: 1 }]
};

/**
 * Tira el botín de un tipo de enemigo.
 * @param {string} type
 * @param {() => number} rng - Aleatorio en [0, 1) (inyectable en los tests)
 * @returns {Array<{item: string, amount: number}>}
 */
export function rollEnemyLoot(type, rng = Math.random, { date = new Date(), isEquippable } = {}) {
    // Modo local = online: botín del monstruo equivalente del servidor (+ accesorios únicos,
    // pieza navideña y rareza del equipo). ENEMY_LOOT queda para los tipos sin equivalente.
    const online = rollOnlineLoot(type, { rng, date, isEquippable });
    if (online) return online;
    const drops = [];
    for (const entry of ENEMY_LOOT[type] || []) {
        if (rng() >= entry.chance) continue;
        const amount = entry.min + Math.floor(rng() * (entry.max - entry.min + 1));
        drops.push({ item: entry.item, amount });
    }
    return drops;
}
