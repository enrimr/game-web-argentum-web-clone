/**
 * server-data.js
 * Copia de las cifras que aplica el SERVIDOR en el juego online (calima-online-server):
 *  - src/config/classes.js      → CLASS_START_STATS, CLASS_LEVEL_MODS
 *  - src/config/startingKits.js → CLASS_STARTING_KITS
 *  - src/config/balance.js      → PLAYER_MELEE, WEAPON_BONUS, ARMOR_REDUCTION, SPELL_BALANCE…
 * El manual muestra SIEMPRE estas cifras (no las de js/systems del web, que solo usa el modo local).
 * tests/manualServerData.test.mjs comprueba que coinciden con el repo del servidor.
 */

export const CLASS_START_STATS = {
  guerrero:   { strength: 20, dexterity: 15, intelligence: 12, constitution: 20, charisma: 14, maxHp: 120, maxMana: 40,  minDamage: 2, maxDamage: 5 },
  mago:       { strength: 12, dexterity: 14, intelligence: 22, constitution: 13, charisma: 16, maxHp: 80,  maxMana: 120, minDamage: 1, maxDamage: 3 },
  arquero:    { strength: 14, dexterity: 22, intelligence: 14, constitution: 16, charisma: 15, maxHp: 100, maxMana: 60,  minDamage: 2, maxDamage: 4 },
  clerigo:    { strength: 14, dexterity: 13, intelligence: 18, constitution: 16, charisma: 20, maxHp: 100, maxMana: 100, minDamage: 1, maxDamage: 4 },
  asesino:    { strength: 16, dexterity: 22, intelligence: 14, constitution: 14, charisma: 13, maxHp: 90,  maxMana: 50,  minDamage: 2, maxDamage: 6 },
  paladin:    { strength: 18, dexterity: 14, intelligence: 14, constitution: 20, charisma: 18, maxHp: 115, maxMana: 70,  minDamage: 2, maxDamage: 5 },
  bardo:      { strength: 13, dexterity: 16, intelligence: 16, constitution: 14, charisma: 22, maxHp: 95,  maxMana: 85,  minDamage: 1, maxDamage: 4 },
  ladron:     { strength: 14, dexterity: 22, intelligence: 14, constitution: 13, charisma: 15, maxHp: 90,  maxMana: 40,  minDamage: 2, maxDamage: 5 },
  bandido:    { strength: 18, dexterity: 18, intelligence: 11, constitution: 18, charisma: 13, maxHp: 110, maxMana: 35,  minDamage: 2, maxDamage: 5 },
  cazador:    { strength: 16, dexterity: 21, intelligence: 12, constitution: 16, charisma: 13, maxHp: 100, maxMana: 45,  minDamage: 2, maxDamage: 5 },
  druida:     { strength: 13, dexterity: 13, intelligence: 21, constitution: 14, charisma: 17, maxHp: 90,  maxMana: 110, minDamage: 1, maxDamage: 4 },
  trabajador: { strength: 18, dexterity: 16, intelligence: 13, constitution: 18, charisma: 13, maxHp: 105, maxMana: 30,  minDamage: 2, maxDamage: 4 },
  pirata:     { strength: 17, dexterity: 18, intelligence: 11, constitution: 17, charisma: 14, maxHp: 110, maxMana: 35,  minDamage: 2, maxDamage: 5 },
  trampantojo: { strength: 10, dexterity: 16, intelligence: 16, constitution: 8, charisma: 14, maxHp: 55, maxMana: 70, minDamage: 1, maxDamage: 3 },
  pastor: { strength: 12, dexterity: 14, intelligence: 18, constitution: 15, charisma: 20, maxHp: 95, maxMana: 100, minDamage: 1, maxDamage: 3 }
};

export const CLASS_LEVEL_MODS = {
  guerrero:   { str: 3, dex: 1, int: 0, con: 3, cha: 1, hp: 10, mana: 3 },
  mago:       { str: 0, dex: 1, int: 3, con: 1, cha: 2, hp: 7,  mana: 8 },
  arquero:    { str: 1, dex: 3, int: 1, con: 2, cha: 1, hp: 9,  mana: 4 },
  clerigo:    { str: 1, dex: 1, int: 2, con: 2, cha: 3, hp: 8,  mana: 7 },
  asesino:    { str: 2, dex: 3, int: 1, con: 1, cha: 1, hp: 8,  mana: 3 },
  paladin:    { str: 2, dex: 1, int: 1, con: 3, cha: 2, hp: 9,  mana: 5 },
  bardo:      { str: 1, dex: 2, int: 2, con: 1, cha: 3, hp: 8,  mana: 6 },
  ladron:     { str: 1, dex: 4, int: 1, con: 0, cha: 1, hp: 10, mana: 2 },
  bandido:    { str: 2, dex: 2, int: 0, con: 2, cha: 1, hp: 9,  mana: 2 },
  cazador:    { str: 2, dex: 3, int: 0, con: 1, cha: 1, hp: 9,  mana: 3 },
  druida:     { str: 1, dex: 1, int: 3, con: 1, cha: 2, hp: 8,  mana: 7 },
  trabajador: { str: 2, dex: 2, int: 1, con: 2, cha: 1, hp: 9,  mana: 3 },
  pirata:     { str: 2, dex: 2, int: 0, con: 2, cha: 1, hp: 9,  mana: 2 },
  trampantojo: { str: 0, dex: 2, int: 2, con: 0, cha: 1, hp: 4,  mana: 5 },
  pastor: { str: 0, dex: 1, int: 2, con: 2, cha: 3, hp: 8, mana: 7 }
};

export const CLASS_STARTING_KITS = {
  guerrero:   { equipment: { weapon: 'SWORD', shield: 'SHIELD' }, items: { POTION_RED: 5 } },
  paladin:    { equipment: { weapon: 'SWORD', shield: 'SHIELD' }, items: { POTION_RED: 3, POTION_BLUE: 3 } },
  bandido:    { equipment: { weapon: 'SWORD', helmet: 'HELMET_LEATHER' }, items: { POTION_RED: 5 } },
  pirata:     { equipment: { weapon: 'SWORD', helmet: 'HELMET_LEATHER' }, items: { POTION_RED: 5, FISHING_ROD: 1 } },
  ladron:     { equipment: { weapon: 'SWORD', helmet: 'HELMET_LEATHER' }, items: { POTION_RED: 5 } },
  trabajador: { equipment: { weapon: 'AXE' }, items: { PICKAXE: 1, FISHING_ROD: 1, POTION_RED: 5 } },
  clerigo:    { equipment: { weapon: 'SWORD' }, items: { POTION_RED: 3, POTION_BLUE: 3 } },
  asesino:    { equipment: { weapon: 'BOW' }, items: { ARROW: 150, POTION_RED: 5 } },
  cazador:    { equipment: { weapon: 'BOW' }, items: { ARROW: 150, POTION_RED: 5, AXE: 1 } },
  arquero:    { equipment: { weapon: 'BOW' }, items: { ARROW: 200, POTION_RED: 5 } },
  mago:       { equipment: { armor: 'ROBE_MAGE', helmet: 'HOOD_MAGE' }, items: { POTION_BLUE: 5, POTION_RED: 3 } },
  druida:     { equipment: { armor: 'ROBE_MAGE' }, items: { POTION_BLUE: 5, POTION_RED: 3 } },
  bardo:      { equipment: { armor: 'ROBE_MAGE' }, items: { POTION_BLUE: 5, POTION_RED: 3 } },
  trampantojo: { equipment: { weapon: 'SWORD' }, items: { POTION_RED: 8 } },
  pastor: { equipment: { armor: 'ROBE_MAGE' }, items: { POTION_BLUE: 6, POTION_RED: 3 } }
};

export const PLAYER_MELEE = { min: 7, max: 13, perLevel: 2.4 };

export const WEAPON_BONUS = {
  SWORD: 5, SWORD_IRON: 10, BOW: 4, BOW_ELVEN: 8,
  AXE: 3, AXE_IRON: 5, PICKAXE: 2, PICKAXE_IRON: 4, FISHING_ROD: 0, FISHING_ROD_GOOD: 0,
  SCIMITAR: 8, BOW_LONG_ELVEN: 11,
  // Civilizaciones de Calima (lore compartido): en la escala de los objetos de daño parecido
  TEZEZE_MAHO: 6, BANOT_GUANCHE: 7, JOPESH_TIRO: 8, ARCO_TEJO_BRETON: 8,
  FRANCISCA_FRANCA: 9, ESPADA_CASTELLANA: 10, TRIDENTE_ATLANTE: 10,
  // Armas fluorescentes (de noche agrandan el halo de luz)
  SWORD_GLOW: 8, SPEAR_GLOW: 8,
  // Navidad (objetos de temporada, data/seasonalLoot.js)
  CANDY_CANE: 7
};
export const DEFAULT_WEAPON_BONUS = 3;

export const ARMOR_REDUCTION = {
  SHIELD: 5, SHIELD_IRON: 10,
  ARMOR_LEATHER: 8, ARMOR_PLATE: 15, ARMOR_PLATE_GOLD: 20, ROBE_MAGE: 3,
  HELMET_LEATHER: 4, HELMET_FULL: 7, HELMET_GOLD: 10, HOOD_MAGE: 2,
  SHIELD_BRONZE: 8, ROBE_DESERT: 11, TURBAN_DESERT: 5, CLOAK_ELVEN: 9, CIRCLET_ELVEN: 5,
  // Civilizaciones de Calima
  PELLICO_MAHO: 7, BONETE_MAHO: 3, TAMARCO_MENCEY: 7, TARJA_DRAGO: 6,
  COTA_CASTELLANA: 14, CELADA_CASTELLANA: 7, CORAZA_ORICALCO: 17, TUNICA_PURPURA: 6,
  BRIGANTINA_BRETONA: 10, LORIGA_FRANCA: 13, ESCUDO_UMBO_FRANCO: 9,
  // Navidad
  SANTA_SUIT: 6, SANTA_HAT: 3, ELF_TUNIC: 7, ELF_HAT: 3
};
export const MAX_ARMOR_REDUCTION = 45;

export const SPELL_BALANCE = {
  MAGIC_ARROW: { min: 8,  max: 15, perLevel: 3, mana: 10, cooldown: 2 },
  FIREBALL:    { min: 15, max: 25, perLevel: 3, mana: 20, cooldown: 3 },
  LIGHTNING:   { min: 25, max: 40, perLevel: 3, mana: 35, cooldown: 4 },
  POISON:      { min: 3,  max: 5,  perLevel: 0, mana: 22, cooldown: 8 },
  HEAL_WOUNDS: { heal: [15, 25], healPerLevel: 3, mana: 15, cooldown: 3 }
};

/** Bonus de daño que el servidor da a un objeto equipado como arma. */
export function weaponBonus(id) {
  return WEAPON_BONUS[id] ?? DEFAULT_WEAPON_BONUS;
}

/** Vida y maná máximos a un nivel (igual que classMaxStats del servidor). */
export function classMaxStats(cls, level) {
  const s = CLASS_START_STATS[cls], m = CLASS_LEVEL_MODS[cls];
  let hp = s.maxHp, mana = s.maxMana, con = s.constitution, int = s.intelligence;
  for (let l = 2; l <= level; l++) {
    con = Math.min(99, con + m.con); int = Math.min(99, int + m.int);
    hp += m.hp + Math.floor(con / 10);
    mana += m.mana + Math.floor(int / 10);
  }
  return { maxHp: hp, maxMana: mana };
}
