// Landing promocional (/landing/): recursos existentes, parallax y enlace para jugar
// Ejecutar: node tests/landing.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('landing/index.html', 'utf8');
const js = fs.readFileSync('landing/landing.js', 'utf8');
const entrypoint = fs.readFileSync('docker-entrypoint.sh', 'utf8');

// Todos los recursos /landing/... referenciados existen en el repo
const refs = [...html.matchAll(/["'(](\/landing\/[^"')]+)["')]/g)].map(m => m[1]);
assert.ok(refs.length >= 10, 'la landing debe referenciar sus medios');
for (const ref of new Set(refs)) {
    assert.ok(fs.existsSync('.' + ref), `falta el recurso ${ref}`);
}

// Vídeos con póster, silenciados y en línea (autoplay en móvil)
const videos = [...html.matchAll(/<video[^>]*>/g)].map(m => m[0]);
assert.ok(videos.length >= 3, 'debe haber vídeos de gameplay');
for (const v of videos) {
    for (const attr of ['poster=', 'muted', 'playsinline', 'loop']) assert.ok(v.includes(attr), `vídeo sin ${attr}: ${v}`);
}

// Parallax: capas con data-speed y bloque raíz; respeta reduced-motion
assert.ok((html.match(/data-speed=/g) || []).length >= 5, 'faltan capas parallax');
assert.ok(html.includes('data-parallax-root'));
assert.ok(js.includes('prefers-reduced-motion'));

// CTA hacia el juego
assert.ok(/href="\/" class="btn btn-primary"/.test(html), 'falta el botón Jugar');

// nginx: /landing redirige a /landing/ y los vídeos .webm se cachean como medios
assert.ok(entrypoint.includes('location = /landing'), 'falta redirect /landing');
assert.ok(/webm/.test(entrypoint), 'webm debe estar en la regla de medios');

// Sin emojis en la landing (iconos en SVG)
for (const [name, src] of [['index.html', html], ['landing.js', js], ['landing.css', fs.readFileSync('landing/landing.css', 'utf8')]]) {
    const emoji = src.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{25A0}-\u{25FF}\u{2300}-\u{23FF}\u{FE0F}]/u);
    assert.ok(!emoji, `emoji en landing/${name}: ${emoji?.[0]}`);
}

console.log('✅ landing.test.mjs OK');

// Interfaz completa: vídeo de escritorio y de móvil
assert.ok(html.includes('id="interfaz"'), 'falta la sección de interfaz');
for (const f of ['ui-desktop', 'ui-mobile']) {
    assert.ok(html.includes(`/landing/media/${f}.webm`) && html.includes(`/landing/media/${f}.jpg`), `falta el vídeo ${f}`);
}
console.log('✓ interfaz escritorio + móvil');
