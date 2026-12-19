// Los demás jugadores ven a otros meditar (evento meditate_state / player_meditating)
// Ejecutar: node tests/meditationSync.test.mjs
import assert from 'assert';
import { meditationPayload, syncMeditationState, resetMeditationSync } from '../js/systems/MeditationSync.js';
import { OnlinePlayer } from '../js/entities/OnlinePlayer.js';

// Lo que se manda
assert.strictEqual(meditationPayload({ meditating: false, skills: { MEDITATE: 40 } }), null);
assert.deepStrictEqual(meditationPayload({ meditating: true, skills: { MEDITATE: 40 } }), { level: 40 });
assert.deepStrictEqual(meditationPayload({ meditating: true }), { level: 0 });
assert.deepStrictEqual(meditationPayload({ meditating: true, skills: { MEDITATE: 250 } }), { level: 100 });
assert.strictEqual(meditationPayload({ meditating: true, skills: { MEDITATE: 40 } }, false), null, 'muerto no medita');

// Solo se envía al cambiar
resetMeditationSync();
const sent = [];
const client = { socket: { connected: true, id: 'a' }, mySocketId: 'a', sendMeditationState: m => sent.push(m) };
const p = { meditating: false, skills: { MEDITATE: 30 } };
assert.strictEqual(syncMeditationState(client, p), false, 'sin meditar al principio no manda nada');
p.meditating = true;
assert.strictEqual(syncMeditationState(client, p), true);
assert.strictEqual(syncMeditationState(client, p), false, 'no repite cada frame');
p.skills.MEDITATE = 31;
assert.strictEqual(syncMeditationState(client, p), true, 'sube de nivel meditando');
p.meditating = false;
assert.strictEqual(syncMeditationState(client, p), true);
assert.deepStrictEqual(sent, [{ level: 30 }, { level: 31 }, null]);
// Reconexión: socket nuevo y sigue meditando → se vuelve a enviar
p.meditating = true; syncMeditationState(client, p);
client.mySocketId = 'b'; client.socket.id = 'b';
assert.strictEqual(syncMeditationState(client, p), true, 'tras reconectar se reenvía');
// Desconectado: no manda
client.socket.connected = false; p.meditating = false;
assert.strictEqual(syncMeditationState(client, p), false);

// Jugador online que medita
const base = { socketId: 's', username: 'x', position: { x: 5, y: 5, map: 'm' } };
const op = new OnlinePlayer({ ...base, meditation: { active: true, level: 70 } });
assert.strictEqual(op.meditation.level, 70, 'al entrar en el mapa ya se ve meditando');
assert.strictEqual(new OnlinePlayer(base).meditation, null);
op.setMeditation({ active: true, level: 999 });
assert.strictEqual(op.meditation.level, 100);
op.setMeditation({ active: false });
assert.strictEqual(op.meditation, null);
op.setMeditation({ active: true, level: 10 });
op.updatePosition(6, 5);
assert.strictEqual(op.meditation, null, 'al moverse deja de meditar');

console.log('✅ meditationSync OK');
