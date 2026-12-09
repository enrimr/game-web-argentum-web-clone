// Misión de bienvenida «Primeros pasos»: la lleva el servidor (calima-online-server/src/systems/Tutorial.js)
// y el web la muestra con js/ui/QuestTracker.js
// Ejecutar: node tests/questTracker.test.mjs
import assert from 'assert';
import fs from 'fs';
import { gameState } from '../js/state.js';
import { handleQuestUpdate, questStepHtml, formatReward } from '../js/ui/QuestTracker.js';

const snapshot = {
    id: 'tutorial', name: 'Primeros pasos', done: false, stepIndex: 0, totalSteps: 5, progress: 3,
    current: { title: 'Da tus primeros pasos', description: 'Camina 10 casillas por la ciudad.', hint: 'WASD <b>', count: 10, reward: { gold: 10, experience: 10 } }
};

assert.strictEqual(formatReward({ gold: 10, experience: 5 }), '10 oro y 5 EXP');
const html = questStepHtml(snapshot);
assert.ok(html.includes('3/10'), 'muestra el progreso');
assert.ok(html.includes('&lt;b&gt;') && !html.includes('<b>'), 'escapa el texto');
assert.ok(questStepHtml({ ...snapshot, done: true, current: null }).includes('completada'));

// Primer quest_update: avisa en el chat de la misión
const chat = [];
const add = (type, msg) => chat.push(msg);
gameState.tutorialQuest = null;
handleQuestUpdate(snapshot, add);
assert.strictEqual(gameState.tutorialQuest, snapshot);
assert.strictEqual(chat.length, 1);
// Avance sin completar: sin mensajes
handleQuestUpdate({ ...snapshot, progress: 4 }, add);
assert.strictEqual(chat.length, 1);
// Paso completado: recompensa y siguiente paso
handleQuestUpdate({ ...snapshot, stepIndex: 1, progress: 0, completed: { title: 'Da tus primeros pasos', reward: { gold: 10, experience: 10 } },
    current: { title: 'Saluda a los demás', description: 'Escribe un mensaje en el chat.', count: 1, reward: { gold: 10 } } }, add);
assert.ok(chat.some(m => m.includes('Paso completado') && m.includes('10 oro')));
assert.ok(chat.some(m => m.includes('Saluda a los demás')));

// El cliente avisa al servidor al usar una poción y escucha quest_update
const inventory = fs.readFileSync(new URL('../js/systems/Inventory.js', import.meta.url), 'utf8');
assert.ok(inventory.includes("tutorialAction('use_potion')"));
const socket = fs.readFileSync(new URL('../js/api/SocketClient.js', import.meta.url), 'utf8');
assert.ok(socket.includes("'quest_update'") && socket.includes("emit('tutorial_action'"));

console.log('questTracker.test: OK');
