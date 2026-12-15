// Las páginas legales existen, se enlazan entre sí y desde la landing y el registro.
// Ejecutar: node tests/legalPages.test.mjs
import assert from 'assert';
import { readFileSync, existsSync } from 'fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const pages = ['aviso-legal.html', 'privacidad.html', 'cookies.html'];

for (const page of pages) {
    assert.ok(existsSync(new URL(`legal/${page}`, root)), `falta legal/${page}`);
    const html = read(`legal/${page}`);
    for (const other of pages) assert.ok(html.includes(`/legal/${other}`), `${page} no enlaza a ${other}`);
    assert.ok(html.includes('aria-current="page"'), `${page} no marca la página actual`);
}
// La política de cookies debe listar todas las claves de localStorage usadas por el juego.
const cookies = read('legal/cookies.html');
for (const key of ['authToken', 'user_data', 'selectedCharacterId', 'caloma_characters', 'caloma_active_character', 'caloma_used_names', 'calima.questTracker.collapsed', 'mapExport_']) {
    assert.ok(cookies.includes(key), `cookies.html no menciona ${key}`);
}
const landing = read('landing/index.html');
const login = read('js/ui/LoginScreen.js');
for (const page of pages) {
    assert.ok(landing.includes(`/legal/${page}`), `la landing no enlaza a ${page}`);
    assert.ok(login.includes(`/legal/${page}`), `la pantalla de inicio no enlaza a ${page}`);
}
assert.ok(!login.includes('<a href="#" class="form-link">términos'), 'el registro sigue con el enlace vacío de términos');
console.log('✔ legalPages: OK');
