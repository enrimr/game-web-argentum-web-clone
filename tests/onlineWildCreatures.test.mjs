// Online, la fauna de los mapas (slime, murciélago...) la pone el servidor: el cliente no genera copias locales
// Ejecutar: node tests/onlineWildCreatures.test.mjs
import assert from 'assert';
import { gameState } from '../js/state.js';
import { generateEnemies } from '../js/world/ObjectGenerator.js';
import { getMonsterLook } from '../js/entities/MonsterLook.js';

gameState.isOnline = true;
assert.deepStrictEqual(generateEnemies('training_fields'), [], 'online no hay enemigos locales');
gameState.isOnline = false;
// Si el servidor no manda look, el número de tipo basta para dibujar las criaturas salvajes
assert.strictEqual(getMonsterLook({ npcTypeId: 14 }), 'slime');
assert.strictEqual(getMonsterLook({ npcTypeId: 24 }), 'dragon');
console.log('onlineWildCreatures: OK');
