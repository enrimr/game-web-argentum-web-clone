// Pantalla de selección de personaje: nombres de mapa legibles y sin emojis.
// Ejecutar: node tests/characterSelectScreen.test.mjs
import assert from 'assert';
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { getMapDisplayName, UNKNOWN_MAP_NAME } from '../js/world/MapDisplayName.js';
import { WORLD_MAP_LAYOUT } from '../js/world/WorldMapLayout.js';
import { MAP_DEFINITIONS } from '../js/world/MapDefinitions.js';
import { icon, classIcon, raceIcon, genderIcon, hairStyleIcon } from '../js/ui/CharacterIcons.js';
import { CHARACTER_CLASSES } from '../js/systems/Classes.js';
import { RACES, HAIR_STYLES, GENDERS } from '../js/systems/CharacterManager.js';

const I18N = createRequire(import.meta.url)('../js/i18n.js');
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;

assert.strictEqual(getMapDisplayName('fields_arenaria'), 'Llanos de Arenaria');
assert.strictEqual(getMapDisplayName('newbie_city'), 'Ciudad de Ullathorpe');
assert.strictEqual(getMapDisplayName('canarias_capital'), 'Las Palmas de GC', 'ids antiguos');
assert.strictEqual(getMapDisplayName('fields_nuevo_mapa'), 'Campos', 'familia por prefijo');
assert.strictEqual(getMapDisplayName('zzz_raro'), UNKNOWN_MAP_NAME, 'nunca el id técnico');
assert.strictEqual(getMapDisplayName(''), UNKNOWN_MAP_NAME);

const ids = new Set([...Object.keys(WORLD_MAP_LAYOUT.maps), ...Object.keys(MAP_DEFINITIONS)]);
for (const id of ids) {
    const name = getMapDisplayName(id);
    assert.ok(name && name !== id && !name.includes('_'), `nombre legible para ${id}`);
    assert.ok(!EMOJI.test(name), `sin emojis: ${id}`);
    const en = I18N.translateString(name);
    assert.ok(en !== name || name === 'Las Palmas de GC', `traducción al inglés para ${id} (${name})`);
}

// Iconos: SVG propios, sin emojis
const all = [icon('trash'), icon('play'), icon('book'), icon('logout'), icon('plus'),
    ...Object.values(CHARACTER_CLASSES).map(c => classIcon(c.id)),
    ...Object.values(RACES).map(r => raceIcon(r.id)),
    ...Object.values(HAIR_STYLES).map(h => hairStyleIcon(h.id)),
    ...Object.values(GENDERS).map(g => genderIcon(g.id))];
for (const s of all) {
    assert.ok(s.startsWith('<svg') && s.includes('currentColor'), 'icono SVG');
    assert.ok(!EMOJI.test(s));
}

// La plantilla de selección/creación no contiene emojis ni usa los .icon de datos
const src = readFileSync(new URL('../js/ui/LoginScreen.js', import.meta.url), 'utf8');
const panel = src.slice(src.indexOf('id="charactersPanel"'), src.indexOf('<!-- Sección con scroll'));
assert.ok(!EMOJI.test(panel), 'cabecera y creación sin emojis');
const render = src.slice(src.indexOf('renderCharactersList() {'), src.indexOf('showCreateCharacter() {'));
assert.ok(!EMOJI.test(render), 'cards sin emojis');
assert.ok(!/\.icon\}/.test(render), 'no pinta iconos emoji de clase/raza');
assert.ok(render.includes('this.deleteCharacter('), 'eliminar sigue pasando por la confirmación');
assert.ok(src.includes("showConfirm(`¿Estás seguro de que quieres eliminar"), 'confirmación de borrado intacta');

// "Jugar" con el mismo estilo que Manual / Cerrar sesión / Crear Personaje (borde + fondo translúcido)
const css = readFileSync(new URL('../styles/login-screen.css', import.meta.url), 'utf8');
const playRule = css.match(/#charactersPanel \.play-button \{([^}]*)\}/)[1];
assert.ok(/border:\s*1px solid/.test(playRule), 'Jugar con borde de 1px');
assert.ok(/rgba\(/.test(playRule) && !/gradient/.test(playRule), 'Jugar con fondo translúcido, sin degradado');
assert.ok(render.includes('class="play-button" data-character-id="${char.id}">${icon(\'play\')}'), 'Jugar con icono SVG');

console.log('characterSelectScreen OK');
