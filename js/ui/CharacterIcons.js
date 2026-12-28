/**
 * Iconos SVG propios para la pantalla de selección y creación de personaje.
 * Sustituyen a los emojis: trazo con currentColor para heredar el color del texto.
 */

const svg = (body, cls = '') =>
    `<svg class="ui-icon ${cls}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const PATHS = {
    // Interfaz
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M8 7h7"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    ghost: '<path d="M6 20V10a6 6 0 0 1 12 0v10l-2-2-2 2-2-2-2 2-2-2z"/><circle cx="10" cy="11" r="1" fill="currentColor"/><circle cx="14" cy="11" r="1" fill="currentColor"/>',
    dot: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
    unplug: '<path d="M7 17l-3 3"/><path d="M17 7l3-3"/><path d="M9 11l-2 2a3 3 0 0 0 4 4l2-2"/><path d="M15 13l2-2a3 3 0 0 0-4-4l-2 2"/>',

    // Clases
    warrior: '<path d="M14 4h6v6L9 21l-3-3z"/><path d="M5 14l5 5"/><path d="M3 21l3-3"/>',
    mage: '<path d="M12 3l6 13H6z"/><path d="M4 19h16"/><path d="M10 11h4"/>',
    cleric: '<path d="M12 3v18M7 8h10"/>',
    paladin: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M12 8v8M9 11h6"/>',
    assassin: '<path d="M19 3l-9 9"/><path d="M8 10l6 6"/><path d="M9 15l-5 5"/>',
    thief: '<path d="M3 10c3-2 15-2 18 0"/><path d="M5 10v2a3 3 0 0 0 6 0M13 12a3 3 0 0 0 6 0v-2"/><path d="M9 18c2 1 4 1 6 0"/>',
    bandit: '<path d="M4 6h16l-2 5H6z"/><path d="M7 11v4a5 5 0 0 0 10 0v-4"/><path d="M10 14h4"/>',
    bow: '<path d="M6 3c8 3 8 15 0 18"/><path d="M6 3v18"/><path d="M4 12h16l-3-3M20 12l-3 3"/>',
    druid: '<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
    bard: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    worker: '<path d="M14 6l4 4-9 9-4-4z"/><path d="M14 6l2-2 4 4-2 2"/>',
    pirate: '<path d="M4 10a8 8 0 0 1 16 0"/><path d="M3 10h18"/><circle cx="9" cy="15" r="2"/><path d="M14 13l4 4"/>',
    mask: '<path d="M4 6c5 2 11 2 16 0v6a8 8 0 0 1-16 0z"/><path d="M8 11h2M14 11h2"/><path d="M9 16c2 1 4 1 6 0"/>',

    // Razas
    human: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    dwarf: '<circle cx="12" cy="7" r="3.5"/><path d="M8 10c0 6 2 9 4 9s4-3 4-9"/><path d="M4 21a8 8 0 0 1 4-6M20 21a8 8 0 0 0-4-6"/>',
    creature: '<circle cx="12" cy="10" r="4"/><path d="M8 9L4 5M16 9l4-4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    triton: '<path d="M12 3c3 4 3 8 0 12-3-4-3-8 0-12z"/><path d="M5 21c2-2 5-3 7-3s5 1 7 3"/>',
    elf: '<circle cx="12" cy="9" r="4"/><path d="M8 9L3 5l5 2M16 9l5-4-5 2"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    orc: '<circle cx="12" cy="9" r="5"/><path d="M10 13v-2M14 13v-2"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    drago: '<path d="M12 21V11"/><path d="M12 12c-4 0-7-3-7-6 3 0 5 1 7 4 2-3 4-4 7-4 0 3-3 6-7 6z"/><path d="M8 21h8"/>',
    lizard: '<path d="M4 14c2-6 8-9 16-8-1 6-6 10-12 10"/><circle cx="15" cy="9" r="1" fill="currentColor"/><path d="M8 16l-4 5"/>',

    // Géneros
    male: '<circle cx="10" cy="14" r="5"/><path d="M14 10l6-6M15 4h5v5"/>',
    female: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',

    // Peinados
    hair_short: '<circle cx="12" cy="13" r="6"/><path d="M6 12c0-5 12-5 12 0"/>',
    hair_long: '<circle cx="12" cy="11" r="5"/><path d="M7 10v10M17 10v10M7 9c0-5 10-5 10 0"/>',
    hair_bald: '<circle cx="12" cy="12" r="7"/><path d="M9 9c1-1 2-1 3-1"/>',
    hair_ponytail: '<circle cx="11" cy="12" r="5"/><path d="M16 10c3 1 4 5 3 9"/>',
    hair_braids: '<circle cx="12" cy="10" r="5"/><path d="M7 12v7M17 12v7"/><path d="M6 15h2M6 18h2M16 15h2M16 18h2"/>',
    hair_buzz: '<circle cx="12" cy="13" r="6"/><path d="M8 8h1M11 7h1M14 7h1M16 9h1"/>',
    hair_crest: '<circle cx="12" cy="14" r="6"/><path d="M12 8V3M10 8l-1-4M14 8l1-4"/>'
};

const CLASS_ICON = {
    warrior: 'warrior', mage: 'mage', cleric: 'cleric', paladin: 'paladin', assassin: 'assassin',
    thief: 'thief', bandit: 'bandit', hunter: 'bow', archer: 'bow', druid: 'druid', bard: 'bard',
    worker: 'worker', pirate: 'pirate', shapeshifter: 'mask', shepherd: 'druid'
};
const RACE_ICON = { human: 'human', dwarf: 'dwarf', creature: 'creature', triton: 'triton', gallotia: 'lizard', elf: 'elf', orc: 'orc', drago: 'drago' };

/** Icono de interfaz por nombre ('book', 'logout', 'plus', 'trash', ...). */
export function icon(name, cls = '') {
    return svg(PATHS[name] || PATHS.dot, cls);
}

export function classIcon(id) {
    return icon(CLASS_ICON[String(id || '').toLowerCase()] || 'warrior');
}

export function raceIcon(id) {
    return icon(RACE_ICON[String(id || '').toLowerCase()] || 'human');
}

export function genderIcon(id) {
    return icon(String(id) === 'female' ? 'female' : 'male');
}

export function hairStyleIcon(id) {
    const key = 'hair_' + String(id || 'short').toLowerCase();
    return icon(PATHS[key] ? key : 'hair_short');
}

export const ICON_NAMES = Object.keys(PATHS);
