const root = process.argv[2];
const { NPC_DEFINITIONS } = await import(root + '/js/entities/NPCTypes.js');
const { BASE_ITEM_TYPES } = await import(root + '/js/systems/ItemTypes.js');
const { CHARACTER_CLASSES } = await import(root + '/js/systems/Classes.js');
const stock = {};
for (const [k, d] of Object.entries(NPC_DEFINITIONS)) if (Array.isArray(d.inventory) && d.inventory.length) stock[k] = Object.fromEntries(d.inventory.map(i => [i.itemType, i.quantity]));
const sell = Object.fromEntries(Object.entries(BASE_ITEM_TYPES).filter(([, d]) => d.sellPrice > 0).map(([k, d]) => [k, d.sellPrice]));
const mods = {};
for (const [k, c] of Object.entries(CHARACTER_CLASSES)) mods[k] = c.skillModifiers || {};
console.log(`/** Existencias iniciales de cada tienda: inventory[].quantity de NPC_DEFINITIONS (js/entities/NPCTypes.js) */
export const SHOP_STOCK = ${JSON.stringify(stock)};
/** sellPrice de ITEM_TYPES (js/systems/ItemTypes.js): lo que paga cualquier mercader por objetos que no vende */
export const SELL_PRICES = ${JSON.stringify(sell)};
/** skillModifiers de CHARACTER_CLASSES (js/systems/Classes.js): >1 = la skill sube más despacio */
export const CLASS_SKILL_MODS = ${JSON.stringify(mods)};`);
