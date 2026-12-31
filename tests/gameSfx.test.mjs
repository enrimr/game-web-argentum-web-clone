// Efectos de sonido de los eventos del juego (js/systems/GameSfx.js), online y offline.
// Ejecutar: node tests/gameSfx.test.mjs
import assert from 'assert';

// Audio y WebAudio de mentira: cuentan lo que suena
const played = [];
globalThis.Audio = class {
    constructor(src) { this.src = src; this.paused = true; this.ended = false; }
    addEventListener() {} load() {} pause() { this.paused = true; }
    play() { played.push(this.src.split('/effects/')[1] || this.src); this.paused = false; return Promise.resolve(); }
};
let synthNotes = 0;
class FakeNode { connect(n) { return n || this; } }
globalThis.window = {
    AudioContext: class {
        constructor() { this.currentTime = 0; this.state = 'running'; this.destination = new FakeNode(); }
        createOscillator() { const o = new FakeNode(); o.frequency = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }; o.start = () => synthNotes++; o.stop = () => {}; return o; }
        createGain() { const g = new FakeNode(); g.gain = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }; return g; }
    }
};

const { CONFIG } = await import('../js/config.js');
const { audioManager } = await import('../js/systems/AudioManager.js');
const { sfx, attachOnlineSfx, gatherEvent, distanceVolume, HEAR_RANGE, SFX_EVENTS } = await import('../js/systems/GameSfx.js');
const { gameState } = await import('../js/state.js');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

assert.strictEqual(CONFIG.AUDIO.SFX_ENABLED, true, 'los efectos vienen activados por defecto');
gameState.player.x = 10; gameState.player.y = 10;

// Eventos pedidos: ataque, minería, recibir daño, invocar, meditar (+ resto)
for (const ev of ['attack', 'gather_metal', 'hurt', 'summon', 'meditate_start', 'spell', 'spell_fail', 'miss', 'level_up',
                  'death', 'pickup', 'drop', 'gold', 'trade_done', 'craft', 'heal', 'notify', 'error']) {
    assert.ok(SFX_EVENTS.includes(ev), `evento ${ev} definido`);
}
assert.strictEqual(gatherEvent('iron_vein'), 'gather_metal', 'minar suena a metal');
assert.strictEqual(gatherEvent('fishing_spot'), 'gather_fish');
assert.strictEqual(gatherEvent('tree'), 'gather_wood');

// Archivo: ataque con arma y sin ella
assert.ok(sfx('attack', { weapon: true }));
assert.ok(played.includes('battle/attackSword.ogg'));
await sleep(130);
assert.ok(sfx('attack', { weapon: false }));
assert.ok(played.includes('battle/attackPunch.ogg'));

// Sintetizados: invocar y meditar
await sleep(130);
const before = synthNotes;
assert.ok(sfx('summon'), 'invocar suena');
assert.ok(sfx('meditate_start'), 'meditar suena');
assert.ok(synthNotes > before);

// No se repite sin control: el mismo evento dentro de su cooldown no vuelve a sonar
await sleep(130);
assert.ok(sfx('hurt'));
assert.strictEqual(sfx('hurt'), false, 'golpe repetido al instante no se apila');
// Límite global de ráfaga
await sleep(300);
const burst = ['miss', 'pickup', 'drop', 'gold', 'notify'].map(e => sfx(e)).filter(Boolean).length;
assert.ok(burst <= 3, `como mucho 3 sonidos a la vez (${burst})`);

// Distancia: los eventos lejanos no suenan
assert.strictEqual(distanceVolume({ x: 10 + HEAR_RANGE + 1, y: 10 }), 0);
assert.ok(distanceVolume({ x: 11, y: 10 }) > 0.9);
await sleep(200);
assert.strictEqual(sfx('spell', { at: { x: 100, y: 100 } }), false, 'un hechizo lejano no se oye');

// Apagar los efectos silencia todo
audioManager.setSfxEnabled(false);
await sleep(200);
assert.strictEqual(sfx('attack'), false);
audioManager.setSfxEnabled(true);

// Online: los eventos del servidor suenan (y los míos como espectador no se duplican)
const handlers = {};
const client = { socket: { on: (ev, fn) => { (handlers[ev] ||= []).push(fn); } }, isMySocketId: (id) => id === 'me' };
attachOnlineSfx(client);
attachOnlineSfx(client); // no se registra dos veces
assert.strictEqual(handlers.player_attacked.length, 1);
for (const ev of ['player_attacked', 'npc_attacked_player', 'combat_action', 'npc_combat_action', 'spell_words', 'player_meditating',
                  'attack_npc_result', 'ground_picked', 'ground_dropped', 'trade_closed', 'pet_update', 'smith_crafted', 'player_died']) {
    assert.ok(handlers[ev], `escucha ${ev}`);
}
await sleep(700);
played.length = 0;
handlers.npc_attacked_player[0]({ damage: 5 });
assert.ok(played.includes('battle/attackPunch.ogg'), 'recibir daño de un monstruo suena');
await sleep(250);
client.lastAttackWeaponType = 'melee';
gameState.player.equipped = { weapon: 'SWORD' };
handlers.attack_npc_result[0]({ success: true, damage: 4 });
assert.ok(played.includes('battle/attackSword.ogg'), 'mi golpe online suena');
await sleep(150);
played.length = 0;
gameState.onlinePlayers = new Map([['other', { x: 12, y: 10 }]]);
handlers.combat_action[0]({ attackerSocketId: 'other', targetSocketId: 'x', attackType: 'melee' });
assert.ok(played.includes('battle/attackSword.ogg'), 'el ataque de otro jugador cercano suena');
await sleep(150);
played.length = 0;
handlers.combat_action[0]({ attackerSocketId: 'other', targetSocketId: 'me' });
assert.strictEqual(played.length, 0, 'si me atacan a mí suena player_attacked, no combat_action');

console.log('✅ gameSfx: eventos con sonido online y offline, sin solapes ni bucles');
