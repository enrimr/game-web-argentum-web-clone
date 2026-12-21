// Objetos de las civilizaciones de Calima (lore compartido con el otro juego de Calima):
// arma, armadura y pieza propia por civilización, con icono, sprite puesto, equipo y equilibrio.
// Ejecutar: node tests/civilizationItems.test.mjs
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { ITEM_TYPES, BASE_ITEM_TYPES, CIVILIZATIONS } = await import('../js/systems/ItemTypes.js');
const { resolveItemIcon, buildItemGrid } = await import('../js/graphics/sprites/CozyItems.js');
const { resolveWornItem } = await import('../js/graphics/sprites/EquippedItemSprites.js');
const { roundPlayerDef } = await import('../js/graphics/sprites/RoundSprites.js');
const { gameState } = await import('../js/state.js');
const Inv = await import('../js/systems/Inventory.js');
const manual = await import('../manual/js/server-data.js');

assert.deepStrictEqual(CIVILIZATIONS, ['mahos', 'guanches', 'castellanos', 'atlantes', 'fenicios', 'bretones', 'francos']);
const civItems = Object.entries(BASE_ITEM_TYPES).filter(([, d]) => d.civilization);
assert.strictEqual(civItems.length, 21, 'tres objetos por civilización');

// Rango de estadísticas de los objetos de siempre (sin las piezas nuevas) por hueco
const base = Object.values(BASE_ITEM_TYPES).filter(d => !d.civilization);
const range = (pick, f) => { const v = base.filter(pick).map(f); return [Math.min(...v), Math.max(...v)]; };
const RANGES = {
    melee: range(d => d.type === 'weapon' && !d.ranged, d => d.damage),
    ranged: range(d => d.type === 'weapon' && d.ranged, d => d.damage),
    body: range(d => d.slot === 'body', d => d.defense),
    head: range(d => d.slot === 'head', d => d.defense),
    shield: range(d => d.slot === 'shield', d => d.defense),
    heal_hp: range(d => d.effect === 'heal_hp', d => d.value),
    heal_mana: [30, 75], // Poción Azul 30 .. Pez Dorado 75
};
const within = (v, [lo, hi], id) => assert(v >= lo && v <= hi, `${id}: ${v} fuera de [${lo}, ${hi}]`);

const names = new Set();
for (const civ of CIVILIZATIONS) {
    const set = civItems.filter(([, d]) => d.civilization === civ);
    assert(set.some(([, d]) => d.type === 'weapon' && d.slot === 'weapon'), `${civ}: sin arma`);
    assert(set.some(([, d]) => d.type === 'armor' && d.slot === 'body'), `${civ}: sin armadura`);
    assert(set.some(([, d]) => d.slot !== 'weapon' && d.slot !== 'body'), `${civ}: sin objeto propio`);
}

for (const [id, d] of civItems) {
    // Formato de siempre
    assert(d.name && d.description.length > 40 && d.icon, `${id}: nombre/descripción/emoji`);
    assert(!names.has(d.name), `${id}: nombre repetido`); names.add(d.name);
    assert.strictEqual(typeof d.stackable, 'boolean'); assert(d.maxStack >= 1);
    assert.strictEqual(ITEM_TYPES[id], d);
    // Icono cozy propio (no el de otro objeto) y con contorno
    const icon = resolveItemIcon(id);
    assert(icon, `${id}: sin icono`);
    assert(buildItemGrid(...icon).flat().filter(Boolean).length > 20, `${id}: icono casi vacío`);

    if (d.type === 'weapon') {
        within(d.damage, d.ranged ? RANGES.ranged : RANGES.melee, id);
        assert(d.description.includes(`+${d.damage} daño`), `${id}: la descripción no dice el daño`);
        if (d.ranged) assert(d.range >= 8 && d.range <= 11, `${id}: rango`);
        // Mismo bonus en el cliente (sin conexión) y en el servidor
        assert.strictEqual(manual.WEAPON_BONUS[id], Math.floor(d.damage / 2.5), `${id}: bonus del servidor`);
    } else if (d.type === 'armor') {
        within(d.defense, RANGES[d.slot], id);
        assert(d.description.includes(`+${d.defense} defensa`), `${id}: la descripción no dice la defensa`);
        assert.strictEqual(manual.ARMOR_REDUCTION[id], Math.round(d.defense / 2), `${id}: reducción del servidor`);
        if (d.manaBonus) assert(d.manaBonus <= 20 && d.description.includes(`+${d.manaBonus} mana`), `${id}: mana`);
    } else {
        assert.strictEqual(d.type, 'consumable', `${id}: tipo`);
        within(d.value, RANGES[d.effect], id);
        assert(d.stackable && d.sellPrice > 0, `${id}: apilable y con precio`);
    }

    if (d.slot) {
        // Se ve puesto: capa de píxeles (v3) y muñeco redondeado (versión actual)
        assert(resolveWornItem(id, d.slot), `${id}: sin sprite equipado`);
        const slot = { weapon: 'weapon', body: 'body', head: 'head', shield: 'shield' }[d.slot];
        const worn = roundPlayerDef({ class: 'WARRIOR' }, { [slot]: id }), bare = roundPlayerDef({ class: 'WARRIOR' }, {});
        const look = { weapon: 'item', body: 'body', head: 'hat', shield: 'shield' }[slot];
        assert.notStrictEqual(worn[look], bare[look], `${id}: no cambia el muñeco`);

        // Flujo de equipar de siempre: equipar, sumar al combate y desequipar
        gameState.player.inventory = [{ type: id, quantity: 1 }];
        gameState.player.equipped = { weapon: null, shield: null, body: null, head: null, ammunition: null };
        Inv.equipItem(0);
        assert.strictEqual(gameState.player.equipped[d.slot], id, `${id}: no se equipa`);
        if (d.type === 'weapon') assert(Inv.getEquippedWeaponDamage() > 0);
        else assert(Inv.getEquippedArmorDefense() > 0);
        Inv.equipItem(0);
        assert.strictEqual(gameState.player.equipped[d.slot], null, `${id}: no se desequipa`);
    }
}

// Las parejas de mismo dibujo se distinguen por la paleta
const key = t => JSON.stringify(buildItemGrid(...resolveItemIcon(t)));
for (const [a, b] of [['ESPADA_CASTELLANA', 'SWORD_IRON'], ['COTA_CASTELLANA', 'LORIGA_FRANCA'], ['CORAZA_ORICALCO', 'ARMOR_PLATE_GOLD'],
    ['ANFORA_GARUM', 'ELIXIR_ATLANTE'], ['TARJA_DRAGO', 'ESCUDO_UMBO_FRANCO'], ['FRANCISCA_FRANCA', 'AXE_IRON']]) {
    assert.notStrictEqual(key(a), key(b), `${a} y ${b} se ven iguales`);
}

// Se consiguen en partida: en una tienda o como botín (sin el panel de admin)
const { NPC_DEFINITIONS } = await import('../js/entities/NPCTypes.js');
const { ENEMY_LOOT } = await import('../js/entities/EnemyTypes.js');
const sold = new Set(Object.values(NPC_DEFINITIONS).flatMap(n => (n.inventory || []).map(i => i.itemType)));
const webLoot = new Set(Object.values(ENEMY_LOOT).flat().map(e => e.item));

// El servidor tiene los objetos en su catálogo (content/base/items.json) si está el repo al lado
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = [process.env.SERVER_REPO, path.join(root, '../related/calima-online-server'), path.join(root, '../calima-online-server')]
    .find(d => d && fs.existsSync(path.join(d, 'content/base/items.json')));
if (serverDir) {
    const items = JSON.parse(fs.readFileSync(path.join(serverDir, 'content/base/items.json'), 'utf8'));
    for (const [id, d] of civItems) assert.deepStrictEqual(items[id], JSON.parse(JSON.stringify(d)), `${id}: distinto en el servidor`);
    // Catálogo completo sincronizado (objetos y PNJ): igual que lo que exporta tools/exportContent.mjs
    assert.deepStrictEqual(items, JSON.parse(JSON.stringify(BASE_ITEM_TYPES)), 'items.json del servidor = BASE_ITEM_TYPES');
    const npcs = JSON.parse(fs.readFileSync(path.join(serverDir, 'content/base/npcs.json'), 'utf8'));
    assert.deepStrictEqual(npcs, JSON.parse(JSON.stringify(NPC_DEFINITIONS)), 'npcs.json del servidor = NPC_DEFINITIONS');
    // Tiendas y botín online del servidor
    const { SHOPS } = await import(pathToFileURL(path.join(serverDir, 'src/data/economyData.js')).href);
    const { MONSTER_LOOT } = await import(pathToFileURL(path.join(serverDir, 'src/data/monsterLoot.js')).href);
    for (const [k, n] of Object.entries(NPC_DEFINITIONS)) for (const i of n.inventory || []) assert.strictEqual(SHOPS[k]?.[i.itemType], i.price, `${k}/${i.itemType}: precio distinto en el servidor`);
    const serverLoot = new Set(Object.values(MONSTER_LOOT).flatMap(m => m.loot.map(e => e.item)));
    for (const [id] of civItems) assert.ok(sold.has(id) || serverLoot.has(id), `${id}: no se vende ni sale como botín online`);
}
for (const [id] of civItems) assert.ok(sold.has(id) || webLoot.has(id) || serverDir, `${id}: no se consigue en partida`);

console.log(`✅ civilizationItems: OK${serverDir ? ' (comparado con el servidor)' : ''}`);
