// Misiones secundarias de los NPC dadores (estado en el servidor; aquí indicador, progreso y avisos)
// Ejecutar: node tests/sideQuests.test.mjs
import assert from 'assert';
import fs from 'fs';
import { gameState } from '../js/state.js';
import {
  giverIndicator, questsForGiver, trackedSideQuests, questProgressText, formatQuestReward,
  handleSideQuestsUpdate, handleSideQuestResult, requestAcceptQuest, requestTurnInQuest,
  resolveQuest, countItem, questDeliveryText
} from '../js/systems/SideQuests.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';

assert.strictEqual(NPC_DEFINITIONS.quest_giver.sprite, 'npc_quest_giver');

// Los mapas traen dadores `quest_giver` con id y misiones
let givers = 0;
for (const f of fs.readdirSync(new URL('../js/world/maps/', import.meta.url)).filter(f => f.endsWith('.json'))) {
  const map = JSON.parse(fs.readFileSync(new URL(`../js/world/maps/${f}`, import.meta.url)));
  for (const n of map.npcs || []) if (n.type === 'quest_giver') { givers++; assert.ok(n.id && n.name && n.quests.length, f); }
}
assert.ok(givers >= 3, 'hay dadores de misiones repartidos por el mundo');

// Instantánea como la del servidor (sideQuestsSnapshot)
const base = { id: 'sq_brook_slimes', giverId: 'g1', giverName: 'Pastor Benito', name: 'Babosas', label: 'Babosas derrotadas',
  count: 5, progress: 0, status: 'available', reward: { gold: 60, experience: 40, items: [{ itemId: 'POTION_BLUE', quantity: 2 }] } };
const snap = (o) => ({ quests: [{ ...base, ...o }, { ...base, id: 'other', giverId: 'g2', status: 'done' }] });
const chat = [];
const say = (_, m) => chat.push(m);

// Disponible → «!»
handleSideQuestsUpdate(snap({}), say);
assert.strictEqual(giverIndicator('g1'), 'available');
assert.strictEqual(giverIndicator('g2'), null, 'misión hecha: sin indicador');
assert.strictEqual(giverIndicator('nadie'), null);
assert.strictEqual(questsForGiver('g1').length, 1);
assert.deepStrictEqual(trackedSideQuests(), []);
assert.strictEqual(formatQuestReward(base.reward), '60 oro, 40 EXP, 2x Poción Azul');

// Aceptar: se pide al servidor solo online
const sent = [];
const socket = { emit: (ev, d) => sent.push([ev, d]) };
gameState.isOnline = false;
assert.strictEqual(requestAcceptQuest('sq_brook_slimes', socket), false);
gameState.isOnline = true;
assert.strictEqual(requestAcceptQuest('sq_brook_slimes', socket), true);
assert.deepStrictEqual(sent[0], ['side_quest_accept', { questId: 'sq_brook_slimes' }]);
handleSideQuestResult({ success: true, action: 'accepted', name: 'Babosas' }, say);
assert.ok(chat.at(-1).includes('Misión aceptada'));

// En curso: sin indicador, aparece en Misiones con su progreso
handleSideQuestsUpdate({ ...snap({ status: 'active', progress: 2 }), progressed: ['sq_brook_slimes'] }, say);
assert.strictEqual(giverIndicator('g1'), null);
assert.strictEqual(trackedSideQuests().length, 1);
assert.strictEqual(questProgressText(trackedSideQuests()[0]), 'Babosas derrotadas: 2/5');
assert.ok(chat.at(-1).includes('2/5'));

// Cumplida: «?» y aviso de volver
handleSideQuestsUpdate({ ...snap({ status: 'ready', progress: 5 }), progressed: ['sq_brook_slimes'], ready: ['sq_brook_slimes'] }, say);
assert.strictEqual(giverIndicator('g1'), 'ready');
assert.ok(chat.at(-1).includes('Vuelve con Pastor Benito'));

// Cobrar
requestTurnInQuest('sq_brook_slimes', socket);
assert.deepStrictEqual(sent[1], ['side_quest_turn_in', { questId: 'sq_brook_slimes' }]);
handleSideQuestResult({ success: true, action: 'completed', name: 'Babosas', reward: base.reward }, say);
assert.ok(chat.at(-1).includes('completada'));
handleSideQuestsUpdate(snap({ status: 'done', progress: 5 }), say);
assert.strictEqual(giverIndicator('g1'), null, 'completada: el indicador desaparece y no se repite');
assert.deepStrictEqual(trackedSideQuests(), []);

// Rechazo del servidor
handleSideQuestResult({ success: false, reason: 'Ya cobraste esta misión' }, say);
assert.ok(chat.at(-1).includes('Ya cobraste'));

// Diálogo del dador (necesita un DOM mínimo para importarse en Node)
const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { getQuestGiverDialogue } = await import('../js/ui/Dialogue.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');

// Misión de coleccionar (sq_wolf_pelts en el servidor): progreso con el inventario, canje por puntos de habilidad
const pelts = { id: 'sq_wolf_pelts', giverId: 'g3', giverName: 'Leñador Guayre', name: 'Pieles para el invierno',
  label: 'Pieles reunidas', objective: 'collect', itemId: 'PELT', count: 5, progress: 0, status: 'available',
  intro: 'Tráeme pieles', description: 'Reúne 5 pieles', readyText: '¡Cinco pieles!', activeText: 'Tráeme cinco.', doneText: 'Gracias',
  reward: { gold: 20, skillPoints: 3 } };
assert.strictEqual(formatQuestReward(pelts.reward), '20 oro, 3 puntos de habilidad');
assert.strictEqual(questDeliveryText(pelts), '5x Piel');
gameState.player = { inventory: [{ type: 'PELT', quantity: 2 }, { type: 'POTION_RED', quantity: 1 }, { type: 'PELT', quantity: 1 }], skillPoints: 1 };
assert.strictEqual(countItem('PELT'), 3);
const qs = (o) => ({ quests: [{ ...pelts, ...o }] });
handleSideQuestsUpdate(qs({}), say);
assert.strictEqual(giverIndicator('g3'), 'available', 'mismo «!» que las demás');
assert.strictEqual(resolveQuest(questsForGiver('g3')[0]).status, 'available', 'sin aceptar no cuenta');
handleSideQuestsUpdate(qs({ status: 'active' }), say);
assert.strictEqual(giverIndicator('g3'), null);
assert.strictEqual(questProgressText(trackedSideQuests()[0]), 'Pieles reunidas: 3/5', 'el progreso son las pieles del inventario');
gameState.isOnline = true;
let dlg = getQuestGiverDialogue({ questGiverId: 'g3', dialogue: {} });
assert.ok(dlg.text.includes('3/5'));
assert.ok(!dlg.options.some(o => o.text.startsWith('Entregar')), 'sin la cantidad no se puede canjear');
gameState.player.inventory.push({ type: 'PELT', quantity: 4 });
assert.strictEqual(giverIndicator('g3'), 'ready', 'con 5 pieles: «?»');
assert.strictEqual(questProgressText(trackedSideQuests()[0]), 'Pieles reunidas: 5/5 — llévaselas a Leñador Guayre para canjearlas');
dlg = getQuestGiverDialogue({ questGiverId: 'g3', dialogue: {} });
const give = dlg.options.find(o => o.text.startsWith('Entregar'));
assert.strictEqual(give.text, 'Entregar 5x Piel a cambio de 20 oro, 3 puntos de habilidad');
socketClient.socket = socket;
give.action();
assert.deepStrictEqual(sent.at(-1), ['side_quest_turn_in', { questId: 'sq_wolf_pelts',
  inventory: [{ slot: 1, itemId: 'PELT', quantity: 2 }, { slot: 2, itemId: 'POTION_RED', quantity: 1 }, { slot: 3, itemId: 'PELT', quantity: 1 }, { slot: 4, itemId: 'PELT', quantity: 4 }] }],
  'al canjear va el inventario');
handleSideQuestResult({ success: true, action: 'completed', name: pelts.name, reward: pelts.reward, skillPoints: 4, consumed: { itemId: 'PELT', quantity: 5 } }, say);
assert.strictEqual(gameState.player.skillPoints, 4, 'se reciben los puntos de habilidad');
assert.ok(chat.some(m => m.includes('Entregas 5x Piel')));
assert.ok(chat.at(-1).includes('4 puntos de habilidad'));
handleSideQuestsUpdate(qs({ status: 'done', progress: 5 }), say);
assert.strictEqual(giverIndicator('g3'), null, 'canjeada: no se repite');
assert.deepStrictEqual(trackedSideQuests(), []);

console.log('✅ sideQuests.test OK');
