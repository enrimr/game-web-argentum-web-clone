// Profesiones y skills: cada profesión tiene su skill, incluida la de Navegante. Ejecutar: node tests/professions.test.mjs
import assert from 'assert';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { SKILLS, PROFESSIONS, getPlayerProfessions, getProfessionRank } = await import('../js/systems/Skills.js');
const { ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
const { VESSELS } = await import('../js/systems/Boat.js');

for (const key of ['NAVIGATOR', 'TAILOR', 'COOK', 'ALCHEMIST', 'TAMER', 'MERCHANT', 'MINER', 'LUMBERJACK', 'FISHERMAN', 'BLACKSMITH', 'CARPENTER']) {
    assert.ok(PROFESSIONS[key], `existe la profesión ${key}`);
    assert.ok(SKILLS[PROFESSIONS[key].mainSkill], `${key} tiene una skill que existe`);
}
for (const key of ['TAILORING', 'COOKING', 'ALCHEMY', 'LOCKPICKING']) assert.ok(SKILLS[key], `existe la skill ${key}`);
// Ids únicos de skills
const ids = Object.values(SKILLS).map(s => s.id);
assert.strictEqual(new Set(ids).size, ids.length);
// Toda skill de oficio pertenece a alguna profesión
for (const [k, s] of Object.entries(SKILLS)) {
    if (s.type === 'work' || s.type === 'craft') assert.ok(Object.values(PROFESSIONS).some(p => p.mainSkill === k), `${k} tiene profesión`);
}
// Las recetas usan objetos que existen
for (const p of Object.values(PROFESSIONS)) for (const r of p.craftingRecipes || []) {
    if (['STRING', 'FEATHER'].some(x => r.materials.some(m => m.itemType === x))) continue; // recetas antiguas de AO
    assert.ok(ITEM_TYPES[r.result], `${p.name}: ${r.result}`);
    for (const m of r.materials) assert.ok(ITEM_TYPES[m.itemType], `${p.name}: ${m.itemType}`);
}
// Navegante: desbloqueos coherentes con las embarcaciones
for (const u of PROFESSIONS.NAVIGATOR.unlocks) assert.strictEqual(VESSELS[u.id].navigation, u.minLevel);
// Nivel del jugador: vale el formato local y el del servidor
const profs = getPlayerProfessions({ skills: { navigation: 30, TAILORING: 12 } });
assert.strictEqual(profs.find(p => p.key === 'NAVIGATOR').level, 30);
assert.strictEqual(profs.find(p => p.key === 'NAVIGATOR').rank, 'Oficial');
assert.strictEqual(profs.find(p => p.key === 'TAILOR').rank, 'Aprendiz');
assert.strictEqual(getProfessionRank(0), 'Novato');
console.log('✅ professions OK');
