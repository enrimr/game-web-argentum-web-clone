// Modo online: las skills que no son profesiones (combate, Meditación, Supervivencia, Navegación, Domar)
// las sube el servidor; la web copia lo que manda. Ejecutar: node tests/serverSkills.test.mjs
import assert from 'assert';
import fs from 'fs';
const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};
const { gameState } = await import('../js/state.js');
const { applySkillsSync, applySkillTrainings } = await import('../js/systems/ServerEconomy.js');

const p = gameState.player;
p.class = 'warrior';
p.skills = { COMBAT: 50, MEDITATE: 30, SURVIVAL: 20, NAVIGATION: 40, TAMING: 9 };
p.skillPoints = 99;

// skills_sync: copia exacta (aunque lo local fuera mayor) y los puntos del servidor
applySkillsSync({ skills: { combat: 3, meditation: 2, navigation: 7, taming: 0 }, skillExp: { navigation: 12 }, skillPoints: 20 });
assert.strictEqual(p.skills.COMBAT, 3);
assert.strictEqual(p.skills.MEDITATE, 2);
assert.strictEqual(p.skills.SURVIVAL, 1, 'sin guardar = nivel 1');
assert.strictEqual(p.skills.NAVIGATION, 7);
assert.strictEqual(p.skills.TAMING, 1);
assert.strictEqual(p.skillExp.NAVIGATION, 12);
assert.strictEqual(p.skillPoints, 20);

// skill_training (navegar, mascota): sube con lo que diga el servidor
assert.strictEqual(applySkillTrainings({ trainings: [{ skill: 'NAVIGATION', level: 8, exp: 0 }, { skill: 'TAMING', level: 1, exp: 6 }] }), true);
assert.strictEqual(p.skills.NAVIGATION, 8);
assert.strictEqual(p.skills.navigation, 8);
assert.strictEqual(p.skillExp.TAMING, 6);
assert.strictEqual(applySkillTrainings({}), false);

// La web ya no sube estas skills en local en el modo online
const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
assert.ok(/if \(gameState\.isOnline\) return false;/.test(src('systems/Boat.js')), 'Navegación online: la sube el servidor');
assert.ok(/requestSpendSkillPoint\(skillKey\)/.test(src('ui/SkillsPanel.js')), 'puntos online: los gasta el servidor');
const tame = src('ui/ProfessionMenu.js');
assert.ok(!/gainSkillExperience\(p, 'TAMING', (false|!!data\.success)/.test(tame), 'Domar: la exp del intento la da el servidor');
assert.ok(!/taming: Math\.max/.test(tame), 'tame_npc no manda la skill');
assert.ok(/if \(!gameState\.isOnline\) gameState\.player\.skillPoints/.test(src('systems/Experience.js')));
console.log('✅ serverSkills OK');
