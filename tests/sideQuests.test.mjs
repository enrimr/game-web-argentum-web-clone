// Misiones secundarias de los NPC dadores (estado en el servidor; aquí indicador, progreso y avisos)
// Ejecutar: node tests/sideQuests.test.mjs
import assert from 'assert';
import fs from 'fs';
import { gameState } from '../js/state.js';
import {
  giverIndicator, questsForGiver, trackedSideQuests, questProgressText, formatQuestReward,
  handleSideQuestsUpdate, handleSideQuestResult, requestAcceptQuest, requestTurnInQuest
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
assert.strictEqual(formatQuestReward(base.reward), '60 oro, 40 EXP, 2x POTION_BLUE');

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

console.log('✅ sideQuests.test OK');
