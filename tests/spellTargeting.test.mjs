// Apuntado de hechizos tolerante (no hace falta acertar la casilla exacta) y color de tu hada del poblado.
// Ejecutar: node tests/spellTargeting.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { pickSpellTarget, hitDistance, SPELL_PICK_RADIUS } = await import('../js/core/SpellTargeting.js');
const { gameState } = await import('../js/state.js');
const { checkSpellTarget } = await import('../js/systems/MagicSystem.js');
const { setFairyVillageData } = await import('../js/graphics/renderers/FairyVillageRenderer.js');

// --- pickSpellTarget (puro) ---
const a = { id: 'a', x: 5, y: 5 }, b = { id: 'b', x: 7, y: 5 };
const ok = () => 'ok';
// Toque en el centro de la casilla
assert.strictEqual(pickSpellTarget([a, b], 5.5, 5.5, ok).target, a);
// Toque en la cabeza del sprite (casilla de arriba) también vale
assert.strictEqual(pickSpellTarget([a, b], 5.5, 4.6, ok).target, a);
// Toque en la casilla vecina: elige el más cercano
assert.strictEqual(pickSpellTarget([a, b], 6.6, 5.4, ok).target, b);
// Lejos de todo: nada
assert.strictEqual(pickSpellTarget([a, b], 10, 10, ok).target, null);
// El no válido se ignora aunque esté más cerca
const c = { id: 'c', x: 6, y: 5 };
assert.strictEqual(pickSpellTarget([a, c], 5.9, 5.3, (e) => (e === a ? 'invalid' : 'ok')).target, c);
// Solo falla por alcance: se informa
const r = pickSpellTarget([a], 5.5, 5.5, () => 'range');
assert.strictEqual(r.target, null);
assert.strictEqual(r.outOfRange, a);
assert.ok(hitDistance(a, 5.5, 5.25) === 0 && SPELL_PICK_RADIUS >= 1);

// --- checkSpellTarget: válido / fuera de alcance / no válido ---
Object.assign(gameState, { isOnline: true, currentMap: 'newbie_city', enemies: [], npcs: [], syncedNPCs: new Map() });
Object.assign(gameState.player, { x: 10, y: 10 });
const wolf = { instanceId: 'n1', name: 'Lobo', x: 12, y: 10, map: 'newbie_city', isAlive: true, behavior: { hostile: true, attackable: true } };
const farWolf = { ...wolf, instanceId: 'n2', x: 30 };
const cat = { instanceId: 'n3', name: 'Gato', x: 11, y: 10, map: 'newbie_city', isAlive: true, behavior: { hostile: false, attackable: false } };
for (const n of [wolf, farWolf, cat]) gameState.syncedNPCs.set(n.instanceId, n);
assert.strictEqual(checkSpellTarget('MAGIC_ARROW', wolf), 'ok');
assert.strictEqual(checkSpellTarget('MAGIC_ARROW', farWolf), 'range');
assert.strictEqual(checkSpellTarget('MAGIC_ARROW', cat), 'invalid');
assert.strictEqual(checkSpellTarget('MAGIC_ARROW', gameState.player), 'invalid');
// Tocar entre el gato (no atacable) y el lobo: apunta al lobo
const pick = pickSpellTarget([gameState.player, cat, wolf], 11.9, 10.2, (e) => checkSpellTarget('MAGIC_ARROW', e));
assert.strictEqual(pick.target, wolf);

// --- Tu hada del poblado tiene el tipo/color de la que te acompañaba ---
for (const role of ['attack', 'defense', 'heal']) {
    for (const assigned of [0, 1, 2, 7]) {
        const v = setFairyVillageData({ population: 12, assigned, role });
        assert.strictEqual(v.fairies[assigned].role, role, `servidor: hada ${assigned} con rol ${role}`);
        const w = setFairyVillageData({ population: 12, assigned }, role);
        assert.strictEqual(w.fairies[assigned].role, role, `sin rol del servidor usa el del personaje`);
    }
}
// Sin rol conocido se queda el de siempre; el resto de hadas no cambia
const base = setFairyVillageData({ population: 12, assigned: 4 }).fairies.map(f => f.role);
const withRole = setFairyVillageData({ population: 12, assigned: 4, role: base[4] === 'heal' ? 'attack' : 'heal' }).fairies.map(f => f.role);
assert.notStrictEqual(withRole[4], base[4]);
assert.deepStrictEqual(withRole.filter((_, i) => i !== 4), base.filter((_, i) => i !== 4));
assert.strictEqual(setFairyVillageData({ population: 12, assigned: 4, role: 'bogus' }).fairies[4].role, base[4]);

console.log('✅ spellTargeting tests OK');
