/**
 * SpellIcons.js
 * Iconos de hechizos en el mismo estilo "cozy pixel art" que los objetos:
 * rejilla 16×16, contorno oscuro, luz arriba-izquierda y sombra abajo-derecha.
 * Sustituyen a los emojis en la lista de hechizos y en la barra móvil.
 */

import { createSprite } from './SpriteCore.js';
import { buildPixelGrid, paintGrid } from './CozyItems.js';

// ── Formas (16×16, '.' = transparente) ─────────────────────────────────────

export const SPELL_SHAPES = {
    // Curar Animal: huella con destellos
    paw: [
        '................',
        '...ll......ll...',
        '..lwmd....lwmd..',
        '..lmmd....lmmd..',
        '...dd......dd...',
        '.ll...llll...ll.',
        'lwmd.lwmmmd.lwmd',
        'lmmd.lmmmmd.lmmd',
        '.dd..lmmmmd..dd.',
        '....lmmmmmmd....',
        '...lmmmmmmmmd...',
        '...lmmmmmmmmd...',
        '...lmmmddmmmd...',
        '....dddd.ddd....',
        '..s.........s...',
        '.sws.......sws..',
    ],
    // Fortalecer Animal: huella con flecha hacia arriba
    pawUp: [
        '......l.........',
        '.....lwd........',
        '....lwmmd.......',
        '...lwmmmmd......',
        '.....lmd...ll...',
        '.....lmd..lwmd..',
        '.....lmd..lmmd..',
        '.....ddd...dd...',
        '.ll...llll......',
        'lwmd.lwmmmd.....',
        'lmmd.lmmmmd.....',
        '.dd.lmmmmmmd....',
        '...lmmmmmmmmd...',
        '...lmmmddmmmd...',
        '....dddd.ddd..s.',
        '.............sws',
    ],
    // Flecha mágica: flecha violeta en diagonal con destello
    magicArrow: [
        '................',
        '.........mmmmmm.',
        '..........lwwwd.',
        '...........lwwd.',
        '..........lwlwd.',
        '.........lwl.ld.',
        '........lwl...d.',
        '.......lwl......',
        '......lwl.......',
        '.....lwl........',
        '..f.lwl.........',
        '..ffwl..........',
        '...ff...........',
        '.s..ff.ss.......',
        'sws..f.sws......',
        '.s......s.......',
    ],
    // Bola de fuego: llamas rojas y naranjas con núcleo amarillo
    fireball: [
        '................',
        '........r.......',
        '.......ro...r...',
        '....r..roo.ro...',
        '....ro.rooorro..',
        '...rooroyoooor..',
        '...rooooyyooor..',
        '..roooyyyyyoor..',
        '..rooyyywwyyor..',
        '..rooyywwwwyor..',
        '..rooyywwwyyor..',
        '...rooyyyyyor...',
        '....rrooooor....',
        '.....rrrrrr.....',
        '................',
        '................',
    ],
    // Relámpago: rayo en zigzag
    lightning: [
        '................',
        '.........lyyyo..',
        '........lyyyo...',
        '.......lyyyo....',
        '......lyyyo.....',
        '.....lyyyo......',
        '....lyyyyyyyy...',
        '....oooolyyyo...',
        '.......lyyyo....',
        '......lyyyo.....',
        '.....lyyo.......',
        '....lyyo........',
        '...lyo..........',
        '...yo...........',
        '................',
        '................',
    ],
    // Curar heridas: cruz verde con destellos
    heal: [
        '................',
        '............s...',
        '......llll.sws..',
        '......lwmd..s...',
        '......lmmd......',
        '......lmmd......',
        '..lllllmmmllld..',
        '..lwmmmmmmmmmd..',
        '..lmmmmmmmmmmd..',
        '..ddddlmmddddd..',
        '......lmmd......',
        '......lmmd......',
        '.s....lmmd......',
        'sws...dddd......',
        '.s..............',
        '................',
    ],
    // Paralizar: cristal de hielo con esquirlas
    ice: [
        '................',
        '.......ll.......',
        '......lwlm......',
        '......lwmm......',
        '.....lwlmmd.....',
        '.....lwmmmd.....',
        '.l..lwlmmmdd..l.',
        'lwm.lwmmmmdd.lmd',
        'lmd.llmmmmdd.lmd',
        '.lmd.lmmmmd.lmd.',
        '..md.lmmmdd.md..',
        '...d..lmmd..d...',
        '......lmdd......',
        '.......dd.......',
        '................',
        '................',
    ],
    // Envenenar: gota verde con burbujas
    poison: [
        '...........b....',
        '........l.....b.',
        '.......lmd..b...',
        '.......lmd....b.',
        '......lmmmd.....',
        '......lmmmd.....',
        '.....lwmmmmd....',
        '....lwlmmmmmd...',
        '....lwmmmmmmd...',
        '....lmmmmkmmd...',
        '....lmmkmmmmd...',
        '.....mmmmmmd....',
        '......ddddd.....',
        '................',
        '................',
        '................',
    ],
    // Fuerza: flecha hacia arriba (mejora)
    strength: [
        '................',
        '.......ll.......',
        '......lwmm......',
        '.....lwmmmm.....',
        '....lwmmmmmd....',
        '...lwmmmmmmmd...',
        '..lllllmmddddd..',
        '......lmmd......',
        '......lmmd......',
        '.s....lmmd......',
        'sws...lmmd...s..',
        '.s....lmmd..sws.',
        '......lmmd...s..',
        '......dddd......',
        '................',
        '................',
    ],
    // Antídoto: hoja medicinal
    leaf: [
        '................',
        '...........llm..',
        '.........llwmmd.',
        '.......llwmmmmd.',
        '......lwmmmmmdd.',
        '.....lwmmmmvmd..',
        '....lwmmmvmmdd..',
        '....lmmmvmmmd...',
        '...lmmmvmmmdd...',
        '...lmmvmmmdd....',
        '...lmvmmddd.....',
        '...mvdddd.......',
        '..sv............',
        '.ss.............',
        '.s..............',
        '................',
    ],
};

// ── Iconos por hechizo: [forma, paleta] ────────────────────────────────────

const sparkle = { s: '#f2d36b', w: '#ffffff' };

export const SPELL_ICONS = {
    MAGIC_ARROW: ['magicArrow', { l: '#c3a6f0', w: '#f4ecff', m: '#8a5ab8', d: '#5a3a8a', f: '#d9566b', ...sparkle }],
    FIREBALL: ['fireball', { r: '#b8343a', o: '#f08a3a', y: '#f8d34a', w: '#fff6d0' }],
    LIGHTNING: ['lightning', { l: '#fffbe0', y: '#f8d34a', o: '#d08a1a' }],
    HEAL_WOUNDS: ['heal', { l: '#a6d67e', w: '#e8f8d0', m: '#4f9a3e', d: '#245a24', ...sparkle }],
    PARALYZE: ['ice', { l: '#cfeff8', w: '#ffffff', m: '#7ec8e8', d: '#3a78b8' }],
    POISON: ['poison', { l: '#b8e07a', w: '#f0ffd0', m: '#6fb04f', d: '#3a6a2a', k: '#2e4a1e', b: '#9fd86b' }],
    STRENGTHEN: ['strength', { l: '#f8c27a', w: '#fff1d0', m: '#e07a2a', d: '#8a3a12', ...sparkle }],
    HEAL_ANIMAL: ['paw', { l: '#f0d58a', w: '#fff8e0', m: '#b8862e', d: '#6a4a12', ...sparkle }],
    EMPOWER_ANIMAL: ['pawUp', { l: '#c8e07a', w: '#f6ffd8', m: '#7aa82e', d: '#3a5a12', ...sparkle }],
    ANTIDOTE: ['leaf', { l: '#9fe0c0', w: '#e0fff0', m: '#3fa37a', d: '#1e5a44', v: '#c8f0d8', s: '#7a5129' }],
};

/** Rejilla de colores (16×16) del icono de un hechizo, o null */
export function buildSpellGrid(spellKey) {
    const def = SPELL_ICONS[spellKey];
    return def ? buildPixelGrid(SPELL_SHAPES[def[0]], def[1]) : null;
}

const urlCache = new Map();

/** Icono (canvas) de un hechizo, o null si no tiene icono */
export function getSpellIcon(spellKey, size = 32) {
    const grid = buildSpellGrid(spellKey);
    return grid ? createSprite(size, size, ctx => paintGrid(ctx, grid, 0, 0, size)) : null;
}

/** data URL del icono (para <img>), o null */
export function getSpellIconURL(spellKey) {
    if (urlCache.has(spellKey)) return urlCache.get(spellKey);
    let url = null;
    try {
        url = getSpellIcon(spellKey)?.toDataURL?.() || null;
    } catch {
        url = null;
    }
    urlCache.set(spellKey, url);
    return url;
}

/** Elemento <img> pixel-art del icono del hechizo, o null */
export function createSpellIconImg(spellKey, className = 'spell-sprite') {
    const url = getSpellIconURL(spellKey);
    if (!url) return null;
    const img = document.createElement('img');
    img.className = className;
    img.src = url;
    img.alt = '';
    img.draggable = false;
    return img;
}
