/**
 * SpellWords.js
 * Palabras mágicas sobre la cabeza de quien lanza el hechizo, como un mensaje dicho.
 * Color según el tipo: sanación en verde, daño en rojo y efectos (estados, mejoras...) en azul.
 */

import { SPELLS, SPELL_TYPES } from './SpellTypes.js';
import { markCast } from '../graphics/renderers/CastEffect.js';

export const SPELL_WORD_COLORS = {
    heal: { fill: '#5cff6a', stroke: '#0b4a14' },
    damage: { fill: '#ff5a4a', stroke: '#5a0e08' },
    effect: { fill: '#5aa8ff', stroke: '#0c2a5a' }
};

/** Categoría de color del hechizo: 'heal' | 'damage' | 'effect' */
export function spellWordsKind(spell) {
    switch (spell?.type) {
        case SPELL_TYPES.HEAL: return 'heal';
        case SPELL_TYPES.DAMAGE:
        case SPELL_TYPES.AREA_EFFECT: return 'damage';
        default: return 'effect';
    }
}

export function spellWordsColor(spell) {
    return SPELL_WORD_COLORS[spellWordsKind(spell)];
}

/** Muestra las palabras del hechizo sobre la entidad (jugador local u online) */
export async function showSpellWords(entity, spellOrKey) {
    const spell = typeof spellOrKey === 'string' ? SPELLS[spellOrKey] : spellOrKey;
    if (!entity || !spell?.words) return false;
    markCast(entity, spell.type === SPELL_TYPES.SUMMON ? 'summon' : spellWordsKind(spell));
    const { addOverheadMessage } = await import('../ui/Chat.js');
    addOverheadMessage(entity, spell.words, 'spell', spellWordsColor(spell));
    return true;
}
