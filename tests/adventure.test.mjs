// Añadidos de jugabilidad del modo local (js/systems/Adventure.js)
// Ejecutar: node tests/adventure.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import * as A from '../js/systems/Adventure.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';

// 1. Persecución por rango de detección
assert.ok(A.getAggroRange('wolf') > A.getAggroRange('slime'));
const wolf = { type: 'wolf', x: 0, y: 0 };
assert.strictEqual(A.updateAggro(wolf, { x: 12, y: 0 }), false);
assert.strictEqual(A.updateAggro(wolf, { x: 8, y: 0 }, 1000), true);
assert.ok(wolf.alertUntil > 1000);
assert.strictEqual(A.updateAggro(wolf, { x: 15, y: 0 }), true, 'sigue persiguiendo hasta el doble del rango');
assert.strictEqual(A.updateAggro(wolf, { x: 19, y: 0 }), false);
assert.strictEqual(A.updateAggro({ type: 'wolf', x: 0, y: 0 }, { x: 1, y: 0, isGhost: true }), false);

// 2. Botín: siempre objetos que existen
for (const table of Object.values(A.LOOT_TABLES)) for (const e of table) assert.ok(ITEM_TYPES[e.item], e.item);
assert.deepStrictEqual(A.rollLoot('cow', () => 0).map(l => l.type), ['MEAT', 'HIDE']);
assert.deepStrictEqual(A.rollLoot('wolf', () => 0.99), []);
gameState.currentMap = 'forest_outskirts_1';
gameState.droppedItems = []; gameState.objects = [];
const loot = A.dropLoot({ type: 'wolf', x: 4, y: 5 }, () => 0);
assert.strictEqual(loot.length, 2);
assert.strictEqual(gameState.objects.filter(o => o.type === 'dropped_item' && o.x === 4 && o.y === 5).length, 2);
assert.ok(ITEM_TYPES.HIDE.sellPrice > 0 && ITEM_TYPES.WOLF_FANG.sellPrice > 0);

// 3. Zona y color por nivel
assert.strictEqual(A.zoneBannerText('forest_outskirts_1'), 'Zona nivel 2–4');
assert.strictEqual(A.zoneBannerText('newbie_city'), 'Zona segura');
assert.strictEqual(A.levelColor(10, 1), '#ef4444');
assert.strictEqual(A.levelColor(4, 1), '#f97316');
assert.strictEqual(A.levelColor(2, 1), '#fde047');
assert.strictEqual(A.levelColor(1, 10), '#9ca3af');
const lv = A.getEnemyLevel({ type: 'wolf' }, 'forest_outskirts_1', () => 0);
assert.strictEqual(lv, 2);

// 4. Muerte de novatos
assert.ok(A.keepsOnDeath('AXE', 3));
assert.ok(A.keepsOnDeath('ARMOR_PLATE', 3, 'body'));
assert.ok(!A.keepsOnDeath('HIDE', 3));
assert.ok(!A.keepsOnDeath('AXE', 11));
const p = { x: 10, y: 10, isGhost: true };
A.recordCorpse(p, 'm1');
const t = A.getGuideTargets({ ...p, x: 30 }, [{ type: 'healer', x: 40, y: 10 }], 'm1');
assert.deepStrictEqual(t.map(x => x.kind), ['corpse', 'priest']);
const near = { ...p, x: 11 };
A.getGuideTargets(near, [], 'm1');
assert.strictEqual(near.corpse, null, 'al llegar al cadáver desaparece la flecha');

// 5. Puntos de habilidad
assert.strictEqual(A.skillPointsLabel(0), '');
assert.ok(A.skillPointsLabel(10).includes('10 puntos'));

// 6. Misiones
const player = { inventory: [], gold: 0, completedQuests: [] };
assert.strictEqual(A.nextAvailableQuest(player.completedQuests).id, 'slimes');
assert.ok(A.acceptQuest('slimes', player));
for (let i = 0; i < 4; i++) assert.strictEqual(A.onEnemyKilledForQuest('slime', player), false);
assert.strictEqual(A.onEnemyKilledForQuest('wolf', player), false);
assert.strictEqual(A.questSnapshot(player).progress, 4);
assert.strictEqual(A.onEnemyKilledForQuest('slime', player), true);
assert.strictEqual(A.turnInQuest(player).id, 'slimes');
assert.strictEqual(player.gold, 40);
player.completedQuests.push('wolves');
assert.ok(A.acceptQuest('hides', player));
player.inventory = [{ type: 'HIDE', quantity: 7 }, { type: 'HIDE', quantity: 5 }, { type: 'AXE', quantity: 1 }];
assert.ok(A.isQuestReady(player));
A.turnInQuest(player);
assert.deepStrictEqual(player.inventory, [{ type: 'HIDE', quantity: 2 }, { type: 'AXE', quantity: 1 }]);
gameState.isOnline = false;
assert.strictEqual(A.questDialogueOptions({}, { completedQuests: [], inventory: [] })[0].text, '📜 ¿Tienes algún encargo?');

// 8. Reaparición rápida en mapas de novato
assert.strictEqual(A.adjustRespawnTime('forest_outskirts_1', 180000), 60000);
assert.strictEqual(A.adjustRespawnTime('newbie_city', 180000), 180000);

// 9. Caballo
gameState.enemies = [{ type: 'horse', x: 5, y: 6, hp: 60 }];
const rider = { x: 5, y: 5 };
assert.strictEqual(A.toggleMount(rider), 'mounted');
assert.strictEqual(gameState.enemies.length, 0);
assert.ok(A.mountMoveDelay(150, rider) < 150);
assert.strictEqual(A.toggleMount(rider, (x, y) => x === 4), 'dismounted');
assert.deepStrictEqual([gameState.enemies[0].x, gameState.enemies[0].y], [4, 5]);

// 10. Números de daño
gameState.floatingTexts = [];
A.addDamageNumber(1, 2, 7, '#fff', 1000);
assert.strictEqual(A.pruneFloatingTexts(1500).length, 1);
assert.strictEqual(A.pruneFloatingTexts(1000 + A.FLOAT_MS).length, 0);

// 7. Equipo visible
const o = A.equipmentOverlay({ weapon: 'SWORD', shield: 'SHIELD', body: 'ARMOR_LEATHER' });
assert.ok(o.weapon === 'sword' && o.shield && o.armor && !o.helmet);
assert.strictEqual(A.equipmentOverlay({ weapon: 'BOW' }).weapon, 'bow');

console.log('adventure: OK');
