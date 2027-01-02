// Palabras mágicas sobre la cabeza del lanzador, con color según el tipo de hechizo
// Ejecutar: node tests/spellWords.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { SPELLS } = await import('../js/systems/SpellTypes.js');
const { spellWordsKind, SPELL_WORD_COLORS, showSpellWords } = await import('../js/systems/SpellWords.js');
const { castSpell, addSpellToPlayer } = await import('../js/systems/MagicSystem.js');
const { renderOverheadMessages } = await import('../js/ui/Chat.js');
const { drawCastEffect } = await import('../js/graphics/renderers/CastEffect.js');
const { default: socketClient } = await import('../js/api/SocketClient.js');

// Clasificación: sanación verde, daño rojo, efectos azul
assert.strictEqual(spellWordsKind(SPELLS.HEAL_WOUNDS), 'heal');
for (const k of ['MAGIC_ARROW', 'FIREBALL', 'LIGHTNING']) assert.strictEqual(spellWordsKind(SPELLS[k]), 'damage', k);
for (const k of ['PARALYZE', 'POISON', 'STRENGTHEN', 'ANTIDOTE']) assert.strictEqual(spellWordsKind(SPELLS[k]), 'effect', k);
for (const s of Object.values(SPELLS)) assert.ok(s.words, `${s.name} tiene palabras`);

// Contexto de canvas que registra el texto dibujado y su color
const drawn = [];
const ctx = { measureText: t => ({ width: String(t).length * 6 }), canvas: { width: 800, height: 600 },
    strokeText() {}, fillText(text) { drawn.push({ text, fill: this.fillStyle }); } };

const sent = [];
socketClient.socket = { connected: true, emit: (ev, data) => sent.push({ ev, data }) };
Object.assign(gameState, { isOnline: true, currentMap: 'newbie_city', enemies: [], npcs: [], syncedNPCs: new Map(), onlinePlayers: new Map() });
Object.assign(gameState.player, { x: 10, y: 10, mana: 1000, maxMana: 1000, hp: 50, maxHp: 100, skills: { MAGIC: 100 }, isGhost: false });
Math.random = () => 0;
addSpellToPlayer('HEAL_WOUNDS');

// El lanzador ve SANCTIS en verde sobre su cabeza y se avisa al servidor
assert.ok(castSpell('HEAL_WOUNDS', { isPlayer: true }));
await new Promise(r => setTimeout(r, 20));
assert.deepStrictEqual(sent.find(s => s.ev === 'spell_words'), { ev: 'spell_words', data: { spellId: 'HEAL_WOUNDS' } });
renderOverheadMessages(ctx);
const own = drawn.find(d => d.text === 'SANCTIS');
assert.ok(own, 'SANCTIS sobre el jugador');
assert.strictEqual(own.fill, SPELL_WORD_COLORS.heal.fill);
const rings = [];
const fxCtx = { globalAlpha: 1, beginPath() {}, ellipse() {}, save() {}, restore() {}, fillRect() {},
    stroke() { rings.push(this.strokeStyle); } };
drawCastEffect(fxCtx, gameState.player, { x: 10, y: 10 }, 32);
assert.ok(rings.includes('#9aef95'), 'el hechizo de curación dibuja un anillo verde');
const painted = rings.length;
drawCastEffect(fxCtx, gameState.player, { x: 10, y: 10 }, 32, Date.now() + 1000);
assert.strictEqual(rings.length, painted, 'el efecto desaparece tras el lanzamiento');

// Otro jugador lanza un hechizo de daño: sus palabras salen en rojo sobre él
const other = { socketId: 'sock_2', username: 'Otro', x: 12, y: 10 };
gameState.onlinePlayers.set('sock_2', other);
assert.ok(await showSpellWords(other, 'FIREBALL'));
assert.ok(!(await showSpellWords(other, 'NOPE')), 'hechizo desconocido: nada');
drawn.length = 0;
renderOverheadMessages(ctx);
assert.strictEqual(drawn.find(d => d.text === 'EN FLAMUS')?.fill, SPELL_WORD_COLORS.damage.fill);

console.log('✅ spellWords: OK');
process.exit(0);
