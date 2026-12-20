// Todas las clases que acepta el servidor deben existir en el cliente web;
// si no, la pantalla de selección ocultaba el personaje (p. ej. arqueros creados en Godot).
// Ejecutar: node tests/classesServerParity.test.mjs
import assert from 'assert';
import { CHARACTER_CLASSES, AVAILABLE_CLASSES } from '../js/systems/Classes.js';

const SERVER_TO_CLIENT = {
    guerrero: 'warrior', mago: 'mage', arquero: 'archer', clerigo: 'cleric', asesino: 'assassin',
    paladin: 'paladin', bardo: 'bard', ladron: 'thief', bandido: 'bandit', cazador: 'hunter',
    druida: 'druid', trabajador: 'worker', pirata: 'pirate', trampantojo: 'shapeshifter'
};
for (const [srv, cli] of Object.entries(SERVER_TO_CLIENT)) {
    const data = CHARACTER_CLASSES[cli.toUpperCase()];
    assert.ok(data, `falta la clase ${cli} (servidor: ${srv})`);
    assert.strictEqual(data.id, cli);
    assert.ok(AVAILABLE_CLASSES.includes(cli.toUpperCase()), `${cli} debe poder elegirse`);
}
console.log('✅ classesServerParity OK');
