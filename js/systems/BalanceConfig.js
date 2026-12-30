/**
 * Configuración de balanceo recibida del servidor (la BD del servidor es la fuente maestra:
 * calima-online-server src/config/balanceConfig.js). Llega en el evento 'balance_config' al conectar
 * y en game_joined.balanceConfig. Actualiza en su sitio las reglas del cliente (restricciones de
 * equipo/hechizos por clase, razas), así que canEquipItem, canUseSpell, etc. usan siempre lo del servidor.
 * Sin conexión se quedan los valores del código (los mismos con los que el servidor siembra la BD).
 */
import { CHARACTER_CLASSES, SERVER_CLASS_ALIASES, HEAVY_ARMOR, MAGIC_ONLY_SPELLS } from './Classes.js';
import { RACES } from './CharacterManager.js';
import { applyServerAccessories } from './Accessories.js';
import { BASE_ITEM_TYPES } from './ItemTypes.js';
import * as OB from './OfflineBalance.js';

function replaceObj(target, next) {
    if (!isObj(next)) return;
    for (const k of Object.keys(target)) delete target[k];
    Object.assign(target, structuredClone(next));
}

let current = null;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function replaceList(target, next) {
    if (!Array.isArray(next)) return;
    target.length = 0;
    target.push(...next.filter(v => typeof v === 'string'));
}

/** Aplica la configuración del servidor. Devuelve true si era válida. */
export function applyServerBalanceConfig(cfg) {
    if (!isObj(cfg)) return false;
    replaceList(HEAVY_ARMOR, cfg.equipment?.heavyArmor);
    replaceList(MAGIC_ONLY_SPELLS, cfg.equipment?.magicOnlySpells);
    // Accesorios únicos (anillos, amuletos, cinturones) definidos en la BD del servidor
    applyServerAccessories(cfg.equipment?.accessories, BASE_ITEM_TYPES);

    // Daño, armadura y subida de nivel (los mismos que usa el modo local: OfflineBalance.js)
    const d = cfg.damage || {};
    replaceObj(OB.PLAYER_MELEE, d.playerMelee);
    replaceObj(OB.WEAPON_BONUS, d.weaponBonus);
    replaceObj(OB.ARMOR_REDUCTION, d.armorReduction);
    replaceObj(OB.NPC_DEFENSE, d.npcDefense);
    replaceObj(OB.SPELL_BALANCE, d.spells);
    replaceObj(OB.CLASS_LEVEL_MODS, cfg.classes?.levelMods);
    replaceObj(OB.CLASS_DAMAGE_TAKEN, cfg.classes?.damageTaken);
    OB.setScalars({
        defaultWeaponBonus: d.defaultWeaponBonus, maxArmorReduction: d.maxArmorReduction,
        attributeNeutral: d.attributeBonus?.neutral, attributeDivisor: d.attributeBonus?.divisor
    });

    const abilities = cfg.classes?.abilities;
    if (isObj(abilities)) {
        for (const [serverKey, a] of Object.entries(abilities)) {
            const cls = CHARACTER_CLASSES[SERVER_CLASS_ALIASES[serverKey] || String(serverKey).toUpperCase()];
            if (!cls || !isObj(a)) continue;
            if (typeof a.canUseHeavyArmor === 'boolean') cls.canUseHeavyArmor = a.canUseHeavyArmor;
            if (typeof a.canUseMagic === 'boolean') cls.canUseMagic = a.canUseMagic;
        }
    }

    if (isObj(cfg.races)) {
        for (const [id, r] of Object.entries(cfg.races)) {
            const race = RACES[String(id).toUpperCase()];
            if (!race || !isObj(r)) continue;
            if (isObj(r.stats)) race.stats = { ...race.stats, ...r.stats };
            if (isObj(r.skillBonus)) race.skillBonus = { ...r.skillBonus };
        }
    }
    current = cfg;
    return true;
}

/** Última configuración recibida del servidor (null si aún no ha llegado). */
export const getBalanceConfig = () => current;
