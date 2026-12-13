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
assert.ok(/if \(gameState\.isOnline\) \{\s*if \(!predictSkill\?\.\('NAVIGATION'/.test(src('systems/Boat.js')) && /predictSkill: predictSkillExp/.test(src('core/GameLoop.js')), 'Navegación online: solo se estima, la sube el servidor');
assert.ok(/predictSkillExp\('TAMING', exp\)/.test(src('ui/ProfessionMenu.js')), 'Domar online por la mascota: solo se estima');
assert.ok(/requestSpendSkillPoint\(skillKey\)/.test(src('ui/SkillsPanel.js')), 'puntos online: los gasta el servidor');
const tame = src('ui/ProfessionMenu.js');
assert.ok(!/gainSkillExperience\(p, 'TAMING', (false|!!data\.success)/.test(tame), 'Domar: la exp del intento la da el servidor');
assert.ok(!/taming: Math\.max/.test(tame), 'tame_npc no manda la skill');
assert.ok(/if \(!gameState\.isOnline\) gameState\.player\.skillPoints/.test(src('systems/Experience.js')));

// Predicción: la web estima navegar/mascota al momento y el servidor confirma o corrige
const { predictSkillExp, pendingPredictions, expirePredictions, PREDICTION_TTL_MS } = await import('../js/systems/SkillPrediction.js');
const { getSkillModifier } = await import('../js/systems/Classes.js');
const { calculateSkillExpRequired } = await import('../js/systems/Skills.js');
applySkillsSync({ skills: { navigation: 5, taming: 3 }, skillExp: { navigation: 0, taming: 0 }, skillPoints: 0 });
const navGain = Math.max(1, Math.floor(25 / getSkillModifier('warrior', 'NAVIGATION')));
const t0 = Date.now();
predictSkillExp('NAVIGATION', 25, t0); predictSkillExp('NAVIGATION', 25, t0); predictSkillExp('NAVIGATION', 25, t0);
assert.strictEqual(p.skillExp.NAVIGATION, navGain * 3, 'se ve al momento');
assert.strictEqual(pendingPredictions('NAVIGATION'), 3);
// El servidor cuenta 2: su valor + la 3ª estimada
applySkillTrainings({ trainings: [{ skill: 'NAVIGATION', level: 5, exp: navGain * 2, times: 2 }] });
assert.strictEqual(pendingPredictions('NAVIGATION'), 1);
assert.strictEqual(p.skillExp.NAVIGATION, navGain * 3, 'no retrocede al confirmar');
// El servidor corrige (p. ej. una casilla no era agua): manda su valor
applySkillTrainings({ trainings: [{ skill: 'NAVIGATION', level: 5, exp: navGain * 2, times: 1 }] });
assert.strictEqual(pendingPredictions('NAVIGATION'), 0);
assert.strictEqual(p.skillExp.NAVIGATION, navGain * 2, 'manda el servidor');
// Lo no confirmado caduca
predictSkillExp('TAMING', 4, t0);
assert.ok(p.skillExp.TAMING > 0);
expirePredictions(t0 + PREDICTION_TTL_MS + 1);
assert.strictEqual(p.skillExp.TAMING, 0, 'estimación caducada: vuelve al valor del servidor');
assert.strictEqual(pendingPredictions('TAMING'), 0);
// Subida de nivel estimada
const mod = getSkillModifier('warrior', 'TAMING');
p.skillExp.TAMING = Math.floor(calculateSkillExpRequired(3) * mod) - 1;
assert.strictEqual(predictSkillExp('TAMING', 4, t0), true, 'sube de nivel al momento');
assert.strictEqual(p.skills.TAMING, 4);
assert.strictEqual(p.skills.taming, 4);
// Un valor del servidor sin times (intento de domar) no borra lo estimado
const up = applySkillTrainings({ trainings: [{ skill: 'TAMING', level: 3, exp: 0, times: 0 }] });
assert.strictEqual(pendingPredictions('TAMING'), 1);
assert.strictEqual(up, false);
console.log('✅ serverSkills OK');
