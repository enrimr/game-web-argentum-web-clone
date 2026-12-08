// Objetos de las capas de objetos: todos con su sprite y en el estilo del mapa
// Ejecutar: node tests/objectSprites.test.mjs
import assert from 'assert';
import { resolveResourceSprite, resolvePropSprite, resolveResourceCanopy } from '../js/graphics/renderers/ObjectSpriteResolver.js';
import { TILES } from '../js/world/TileTypes.js';

const T = 32;
const sprites = {
    bigTrees: ['oak', 'deep', 'yellow', 'oak2', 'pine'], bigDeadTrees: ['d0', 'd1'],
    tree: 'oldTree', cozyTree: 'cozyTree', treeStump: 'stump',
    ironVein: 'iron', goldVein: 'goldV', silverVein: 'silver', sheep: 'sheep',
    grass: 'grass', grassVariants: ['g0', 'g1'],
};

// Árbol talable: mismo árbol grande que los del mapa, con su desplazamiento
const tree = resolveResourceSprite(sprites, { resourceType: 'TREE', sprite: 'tree', x: 4, y: 7 }, T);
assert(sprites.bigTrees.includes(tree.sprite), 'el árbol recurso debe usar el árbol cozy');
assert.strictEqual(tree.dy, -T);
// Talado del todo: tocón
assert.strictEqual(resolveResourceSprite(sprites, { resourceType: 'TREE', sprite: 'tree', x: 4, y: 7, depleted: true }, T).sprite, 'stump');
// Veta agotada: su sprite atenuado, nunca un tocón
const vein = resolveResourceSprite(sprites, { resourceType: 'IRON_VEIN', sprite: 'ironVein', x: 1, y: 1, depleted: true }, T);
assert.strictEqual(vein.sprite, 'iron');
assert(vein.alpha < 1);
// Todos los recursos que genera el juego tienen sprite
for (const [type, key] of [['IRON_VEIN', 'ironVein'], ['GOLD_VEIN', 'goldVein'], ['SILVER_VEIN', 'silverVein'], ['SHEEP', 'sheep']]) {
    assert(resolveResourceSprite(sprites, { resourceType: type, sprite: key, x: 0, y: 0 }, T), `${type} sin sprite`);
}

// Filones: con sprites cozy disponibles, nunca el gráfico antiguo
const cozy = { ...sprites, cozyIronVein: 'cIron', cozySilverVein: 'cSilver', cozyGoldVein: 'cGold' };
for (const [type, key, want] of [['IRON_VEIN', 'ironVein', 'cIron'], ['SILVER_VEIN', 'silverVein', 'cSilver'], ['GOLD_VEIN', 'goldVein', 'cGold']]) {
    assert.strictEqual(resolveResourceSprite(cozy, { resourceType: type, sprite: key, x: 0, y: 0 }, T).sprite, want);
    // Por nombre de sprite aunque falte el tipo, o por tipo aunque el sprite no coincida
    assert.strictEqual(resolveResourceSprite(cozy, { sprite: key, x: 0, y: 0 }, T).sprite, want);
    assert.strictEqual(resolveResourceSprite(cozy, { resourceType: type, sprite: 'rock', x: 0, y: 0 }, T).sprite, want);
}

// Props: árboles en estilo cozy, tiles desconocidos no pintan césped
const state = { map: [[TILES.GRASS]], buildings: [] };
const legacy = (t) => sprites.grass;
assert(sprites.bigTrees.includes(resolvePropSprite(sprites, state, TILES.TREE, 2, 3, T, legacy).sprite));
assert.strictEqual(resolvePropSprite(sprites, state, 999, 2, 3, T, legacy), null);
assert.strictEqual(resolvePropSprite(sprites, state, 0, 2, 3, T, legacy), null);

// Sprites reales: cada recurso y cada objeto del suelo tiene sprite generado
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, {
    get: (t, p) => p in t ? t[p] : (/Gradient|Pattern/.test(p) ? () => ({ addColorStop() {} })
        : /ImageData/.test(p) ? (w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
        : p === 'measureText' ? () => ({ width: 0 }) : () => {}),
    set: () => true }) }) };
const { generateAllSprites } = await import('../js/graphics/SpriteGenerator.js');
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const all = generateAllSprites(T);
for (const key of ['cozyIronVein', 'cozySilverVein', 'cozyGoldVein', 'tree', 'ironVein', 'goldVein', 'silverVein', 'sheep', 'treeStump', 'chest', 'gold', 'portal', 'dungeonDoor']) {
    assert(all[key], `falta el sprite ${key}`);
}
for (const [id, def] of Object.entries(ITEM_TYPES)) assert(all[def.sprite], `el objeto ${id} no tiene sprite (${def.sprite})`);

console.log('objectSprites: OK');

// Copa del árbol talable: franja por encima de la casilla, para tapar a quien pasa por detrás
{
    const big = { width: 48, height: 64 };
    const sp = { ...sprites, bigTrees: [big, big, big, big, big] };
    const canopy = resolveResourceCanopy(sp, { resourceType: 'TREE', sprite: 'tree', x: 4, y: 7 }, T);
    assert(canopy && canopy.sprite === big, 'el árbol talable debe tener copa');
    assert.strictEqual(canopy.h, T, 'la copa es la casilla que sobresale por encima');
    assert.strictEqual(canopy.dy, -T);
    assert.strictEqual(resolveResourceCanopy(sp, { resourceType: 'TREE', sprite: 'tree', x: 4, y: 7, depleted: true }, T), null, 'el tocón no tiene copa');
    assert.strictEqual(resolveResourceCanopy(sp, { resourceType: 'IRON_VEIN', sprite: 'ironVein', x: 1, y: 1 }, T), null, 'las vetas no tienen copa');
    console.log('✓ copa de árboles talables');
}
