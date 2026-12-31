// Intro del juego (js/ui/IntroScreen.js): lore, de qué va y primeros pasos; se ve una vez y se puede saltar.
// Ejecutar: node tests/introScreen.test.mjs
import assert from 'assert';
import { readFileSync } from 'fs';
const { INTRO_SLIDES, INTRO_SLIDES_EN, getIntroSlides, INTRO_SEEN_KEY, hasSeenIntro, markIntroSeen, shouldShowIntro, maybeShowIntro } = await import('../js/ui/IntroScreen.js');

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

// Contenido: lore, presentación y qué hacer
assert.ok(INTRO_SLIDES.length >= 3);
const text = JSON.stringify(INTRO_SLIDES);
for (const w of ['Ullathorpe', 'Piedra Alta', 'Arenaria', 'Sylvaran', 'Armada', 'Caos', 'Dragón', 'Misiones', 'NPC']) assert.ok(text.includes(w), `la intro menciona ${w}`);
assert.ok(INTRO_SLIDES.at(-1).list.length >= 3, 'la última pantalla lista los primeros pasos');

// Versión inglesa con la misma estructura (el juego tiene modo EN)
assert.strictEqual(INTRO_SLIDES_EN.length, INTRO_SLIDES.length);
INTRO_SLIDES.forEach((sl, i) => assert.strictEqual(!!sl.list, !!INTRO_SLIDES_EN[i].list));
assert.strictEqual(getIntroSlides('en'), INTRO_SLIDES_EN);
assert.strictEqual(getIntroSlides('es'), INTRO_SLIDES);
assert.strictEqual(getIntroSlides(undefined), INTRO_SLIDES);

// Solo la primera vez
const s = mem();
assert.strictEqual(hasSeenIntro(s), false);
assert.strictEqual(shouldShowIntro({ storage: s, search: '' }), true);
markIntroSeen(s);
assert.strictEqual(s.getItem(INTRO_SEEN_KEY), '1');
assert.strictEqual(shouldShowIntro({ storage: s, search: '' }), false);
assert.strictEqual(await maybeShowIntro({ storage: s, search: '', doc: null }), false);

// Editor de mapas y ?nointro no la muestran
assert.strictEqual(shouldShowIntro({ storage: mem(), search: '?mode=mapgenerator' }), false);
assert.strictEqual(shouldShowIntro({ storage: mem(), search: '?nointro' }), false);

// Sin localStorage (modo privado) no rompe
const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
assert.strictEqual(hasSeenIntro(broken), false);
markIntroSeen(broken);

// Enganchada al flujo común de entrada (online y offline) y reabrible desde el menú
const game = readFileSync(new URL('../js/core/Game.js', import.meta.url), 'utf8');
assert.match(game, /await initGame\(\);[\s\S]{0,300}maybeShowIntro\(\)/);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /onclick="showIntro\(\)/);
assert.match(html, /styles\/intro\.css/);

console.log('✅ introScreen OK');
