/**
 * Reglas de juego del modo local (sin servidor) = las del modo online.
 *
 * Las tablas salen de OfflineBalanceData.js, generado desde el servidor (tools/sync-offline-balance.mjs),
 * y las fórmulas son las mismas que calima-online-server src/config/balance.js, accessories.js,
 * data/monsterLoot.js, data/itemRarity.js y models/Character.js (levelUp). Si el jugador se conecta,
 * la configuración de la BD del servidor ('balance_config') actualiza estas tablas (BalanceConfig.js).
 * Módulo sin dependencias de DOM (se prueba en Node).
 */
import * as D from './OfflineBalanceData.js';
import { RARITY_SEP } from './ItemRarity.js';
import { UNIQUE_ACCESSORIES, accessoryBonuses } from './Accessories.js';

export const { MONSTER_BALANCE, MONSTER_LOOT, PLAYER_MELEE, WEAPON_BONUS, ARMOR_REDUCTION, NPC_DEFENSE,
    SPELL_BALANCE, CLASS_LEVEL_MODS, CLASS_DAMAGE_TAKEN, EXPERIENCE_TABLE, CLASS_EXP_MODIFIERS } = D;
export const SCALARS = { ...D.SCALARS };

/** Tipo de enemigo local -> npcTypeId del servidor (mismo dibujo: MonsterLook.js LOOK_BY_TYPE) */
export const OFFLINE_NPC_TYPE = {
    goblin: 1, spider: 2, wolf: 3, bandit: 4, orc: 7, lion: 11, great_dragon: 12, monoloco: 13,
    slime: 14, bat: 15, bear: 16, cave_troll: 17, mountain_goat: 18, troll: 19, mountain_troll: 20,
    mountain_giant: 21, cave_golem: 22, ancient_guardian: 23, dragon: 24, skeleton: 31, elemental: 34, demon: 35,
    horse: 25, chicken: 26, bird: 27, worm: 28, cow: 29, sheep: 30
};

const CLIENT_TO_SERVER_CLASS = {
    warrior: 'guerrero', mage: 'mago', archer: 'arquero', cleric: 'clerigo', assassin: 'asesino',
    paladin: 'paladin', bard: 'bardo', thief: 'ladron', bandit: 'bandido', hunter: 'cazador',
    druid: 'druida', worker: 'trabajador', pirate: 'pirata', shapeshifter: 'trampantojo', shepherd: 'pastor'
};
/** Clase del cliente ('WARRIOR', 'warrior') o del servidor ('guerrero') -> id del servidor */
export function serverClass(cls) {
    const c = String(cls || '').toLowerCase();
    if (CLASS_LEVEL_MODS[c]) return c;
    return CLIENT_TO_SERVER_CLASS[c] && CLASS_LEVEL_MODS[CLIENT_TO_SERVER_CLASS[c]] ? CLIENT_TO_SERVER_CLASS[c] : 'guerrero';
}

const baseId = id => String(id ?? '').split(RARITY_SEP)[0];

/** Aplica los valores sueltos de la config del servidor (damage.*) */
export function setScalars({ defaultWeaponBonus, maxArmorReduction, attributeNeutral, attributeDivisor } = {}) {
    const num = (v, f, min = -Infinity) => (Number.isFinite(v) && v >= min ? v : f);
    SCALARS.defaultWeaponBonus = num(defaultWeaponBonus, SCALARS.defaultWeaponBonus);
    SCALARS.maxArmorReduction = num(maxArmorReduction, SCALARS.maxArmorReduction, 0);
    SCALARS.attributeNeutral = num(attributeNeutral, SCALARS.attributeNeutral);
    SCALARS.attributeDivisor = num(attributeDivisor, SCALARS.attributeDivisor, 0.0001);
}

export function weaponBonus(weaponId) {
    if (!weaponId) return 0;
    return WEAPON_BONUS[baseId(weaponId)] ?? SCALARS.defaultWeaponBonus;
}
export function attributeBonus(value) {
    const v = Number(value);
    return Math.floor(((Number.isFinite(v) ? v : SCALARS.attributeNeutral) - SCALARS.attributeNeutral) / SCALARS.attributeDivisor);
}
export function attackAttributeBonus(stats, kind = 'melee') {
    if (!stats) return 0;
    if (kind === 'magic') return attributeBonus(stats.intelligence);
    if (kind === 'ranged') return attributeBonus(stats.dexterity);
    return attributeBonus(stats.strength);
}

/** Atributos del personaje + accesorios únicos (como effectiveStats del servidor) */
export function effectiveStats(player) {
    const b = accessoryBonuses(player?.equipped);
    const out = { level: player?.level || 1 };
    for (const k of ['strength', 'dexterity', 'intelligence', 'constitution', 'charisma']) {
        out[k] = (Number(player?.[k]) || 0) + b[k];
    }
    return out;
}

/** Golpe físico del jugador: base + nivel + arma + atributo (mínimo 1) */
export function playerMeleeDamage(level, weaponId, rand = Math.random, stats = null, { ranged = false } = {}) {
    const { min, max, perLevel } = PLAYER_MELEE;
    const dmg = min + Math.floor(rand() * (max - min + 1)) + Math.round(perLevel * (level || 1)) + weaponBonus(weaponId)
        + attackAttributeBonus(stats, ranged ? 'ranged' : 'melee');
    return Math.max(1, dmg);
}

/** Daño de un hechizo ofensivo (null si no es ofensivo) */
export function spellDamage(spellId, level, rand = Math.random, stats = null) {
    const s = SPELL_BALANCE[spellId];
    if (!s || s.min === undefined) return null;
    return Math.max(1, s.min + Math.floor(rand() * (s.max - s.min + 1)) + Math.round(s.perLevel * (level || 1))
        + attackAttributeBonus(stats, 'magic'));
}

function affixesOf(id) {
    const [, rarity, list] = String(id ?? '').split(RARITY_SEP);
    const out = { str: 0, def: 0, xp: 0 };
    if (!rarity || !list) return out;
    for (const part of list.split('.')) {
        const m = /^([a-z]+)(\d+)$/.exec(part);
        if (m && m[1] in out) out[m[1]] += Number(m[2]);
    }
    return out;
}

/** % de reducción de daño del equipo (tabla + rareza + accesorios, con tope) */
export function armorReduction(equipped) {
    if (!equipped || typeof equipped !== 'object') return 0;
    let total = 0;
    for (const id of Object.values(equipped)) {
        if (typeof id !== 'string') continue;
        total += (ARMOR_REDUCTION[baseId(id)] || 0) + affixesOf(id).def;
    }
    total += accessoryBonuses(equipped).defense;
    return Math.min(SCALARS.maxArmorReduction, total);
}

export const classDamageTaken = cls => CLASS_DAMAGE_TAKEN[serverClass(cls)] || 1;

/** Daño de un monstruo tras la armadura y la clase del jugador (mínimo 1) */
export function applyArmor(damage, equipped, cls = null) {
    const taken = cls ? classDamageTaken(cls) : 1;
    return Math.max(1, Math.round(damage * taken * (100 - armorReduction(equipped)) / 100));
}

export function npcMissChance(evasion, attackerLevel) {
    const pct = (evasion || 0) - (attackerLevel || 1);
    return Math.max(0, Math.min(NPC_DEFENSE.MAX_MISS_PCT, pct)) / 100;
}
/** Esquiva y defensa del monstruo frente a un golpe del jugador */
export function applyNpcDefense(damage, stats, { level = 1, magic = false, rand = Math.random } = {}) {
    const s = stats || {};
    if (!magic && rand() < npcMissChance(s.evasion, level)) return { damage: 0, missed: true };
    const def = magic ? (s.magicDefense ?? Math.floor((s.defense || 0) / 2)) : (s.defense || 0);
    return { damage: Math.max(1, Math.round(damage - def * NPC_DEFENSE.DEFENSE_FACTOR)), missed: false };
}

/** Stats online de un enemigo local (null si no tiene equivalente online) */
export function monsterBalanceFor(type) {
    const b = MONSTER_BALANCE[OFFLINE_NPC_TYPE[type]];
    return b ? { npcTypeId: OFFLINE_NPC_TYPE[type], ...b } : null;
}

/** Copia en una definición de enemigo local (ENEMY_STATS) los stats online */
export function applyOnlineStatsTo(type, def) {
    const b = monsterBalanceFor(type);
    if (!b || def.animal) return def;
    def.npcTypeId = b.npcTypeId;
    def.level = b.level;
    def.hp = b.hp;
    def.damage = { min: b.minHit, max: b.maxHit };
    def.defense = b.defense;
    def.magicDefense = Math.floor(b.defense / 2);
    def.evasion = b.evasion;
    def.expReward = b.experience;
    def.goldDrop = { min: b.gold, max: b.gold };
    def.respawnTime = b.respawnTime;
    if (b.boss) def.boss = true;
    return def;
}

/** Accesorios únicos que suelta un npcTypeId: [{ item, chance }] */
export function accessoryDropsFor(npcTypeId) {
    const out = [];
    for (const [id, def] of Object.entries(UNIQUE_ACCESSORIES)) {
        for (const d of Array.isArray(def?.drops) ? def.drops : []) {
            if (Number(d?.npcTypeId) === Number(npcTypeId) && d.chance > 0) out.push({ item: id, chance: Math.min(1, Number(d.chance)) });
        }
    }
    return out;
}

export function isChristmasSeason(date = new Date()) {
    const m = date.getMonth() + 1, d = date.getDate();
    return m === 12 || (m === 1 && d <= 6);
}
export function rollSeasonalItem(rng = Math.random, date = new Date()) {
    if (!isChristmasSeason(date) || rng() >= D.CHRISTMAS_DROP_CHANCE) return null;
    return D.CHRISTMAS_ITEMS[Math.floor(rng() * D.CHRISTMAS_ITEMS.length) % D.CHRISTMAS_ITEMS.length];
}

/** Rareza de un equipo (normal / mágico / raro / legendario), igual que el servidor */
export function rollRarity(id, rng = Math.random) {
    const roll = rng();
    let rarity = null, acc = 0;
    for (const r of ['L', 'R', 'M']) {
        acc += D.RARITY_CHANCES[r];
        if (roll < acc) { rarity = r; break; }
    }
    if (!rarity) return id;
    const keys = Object.keys(D.RARITY_AFFIXES), pool = [...keys], affixes = {};
    for (let i = 0; i < D.RARITY_AFFIX_COUNT[rarity] && pool.length; i++) {
        const k = pool.splice(Math.floor(rng() * pool.length), 1)[0];
        const [min, max] = D.RARITY_AFFIXES[k][rarity];
        affixes[k] = min + Math.floor(rng() * (max - min + 1));
    }
    const list = keys.filter(k => affixes[k] > 0).map(k => `${k}${affixes[k]}`).join('.');
    return `${id}${RARITY_SEP}${rarity}${RARITY_SEP}${list}`;
}

/**
 * Botín online de un enemigo local: tabla del servidor + accesorios únicos + pieza navideña,
 * y cada equipo tira su rareza. null si el tipo no tiene equivalente online.
 * @param {(id:string)=>boolean} isEquippable
 */
export function rollOnlineLoot(type, { rng = Math.random, date = new Date(), isEquippable = () => false } = {}) {
    const npcTypeId = OFFLINE_NPC_TYPE[type];
    if (!MONSTER_LOOT[npcTypeId] && !accessoryDropsFor(npcTypeId).length) return null;
    const L = (item, chance, min = 1, max = min) => ({ item, chance, min, max });
    const loot = [...(MONSTER_LOOT[npcTypeId]?.loot || []), ...accessoryDropsFor(npcTypeId).map(d => L(d.item, d.chance))];
    const seasonal = loot.length ? rollSeasonalItem(rng, date) : null;
    const drops = [];
    for (const e of seasonal ? [...loot, L(seasonal, 1)] : loot) {
        if (rng() >= e.chance) continue;
        const amount = e.min + Math.floor(rng() * (e.max - e.min + 1));
        if (!isEquippable(e.item)) { drops.push({ item: e.item, amount }); continue; }
        for (let i = 0; i < amount; i++) drops.push({ item: rollRarity(e.item, rng), amount: 1 });
    }
    return drops;
}

/** Distancia de detección online de un enemigo local */
export const onlineDetectionRange = type => MONSTER_LOOT[OFFLINE_NPC_TYPE[type]]?.detection;

/** Experiencia para pasar del nivel `level` al siguiente (tabla del servidor) */
export function expForNextLevel(level) {
    const l = Math.min(50, Number(level) || 1);
    return l >= 50 ? EXPERIENCE_TABLE[50] : (EXPERIENCE_TABLE[l + 1] || 0);
}
export const applyClassExpModifier = (exp, cls) => Math.floor(exp * (CLASS_EXP_MODIFIERS[serverClass(cls)] || 1));

/** Subida de nivel como Character.levelUp del servidor: modifica el jugador y devuelve lo ganado */
export function applyLevelUpStats(player) {
    const m = CLASS_LEVEL_MODS[serverClass(player.class)];
    const cap = v => Math.min(99, v);
    const keys = { strength: 'str', dexterity: 'dex', intelligence: 'int', constitution: 'con', charisma: 'cha' };
    for (const [k, mk] of Object.entries(keys)) {
        if (Number.isFinite(Number(player[k]))) player[k] = cap(Number(player[k]) + m[mk]);
    }
    const hp = m.hp + Math.floor((Number(player.constitution) || 0) / 10);
    const mana = m.mana + Math.floor((Number(player.intelligence) || 0) / 10);
    player.maxHp = (player.maxHp || 0) + hp;
    player.maxMana = (player.maxMana || 0) + mana;
    return { hp, mana };
}
