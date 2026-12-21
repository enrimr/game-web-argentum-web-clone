/**
 * Versiones de sprites de personaje.
 *
 * Cada versión es una copia congelada del generador de sprites tal y como estaba
 * en una fecha concreta (sacada del historial de git), para poder comparar la
 * evolución del juego. Un admin asigna la versión a un personaje concreto
 * (campo appearance.spriteVersion en el servidor); el resto de jugadores lo ven
 * dibujado con esa versión. Vacío / desconocido = versión actual.
 *
 * Para añadir una versión nueva: congelar el generador en character-vN.js
 * (o cualquier módulo que exporte generateCustomCharacterSprites) y registrarlo
 * aquí y en el servidor (src/config/spriteVersions.js).
 */
import { generateCustomCharacterSprites as v3, normalizeHairStyle } from '../CustomCharacterSprites.js';
import { generateRoundCharacterSprites as current } from '../RoundSprites.js';
import { generateCustomCharacterSprites as v1 } from './character-v1.js';
import { generateCustomCharacterSprites as v2 } from './character-v2.js';

export const CURRENT_SPRITE_VERSION = 'current';

export const SPRITE_VERSIONS = {
    // v1 esperaba el peinado como texto ('short', 'long'…); hoy llega como número 1-5
    v1: { label: 'v1 · Jan 27 2026 (first custom sprites)', generate: (a, T) => v1({ ...a, hairStyle: normalizeHairStyle(a.hairStyle) }, T) },
    v2: { label: 'v2 · Jan 28 2026 (simplified, no hair)', generate: v2 },
    // v3: los sprites de píxeles anteriores a la propuesta 5 (siguen en CustomCharacterSprites.js)
    v3: { label: 'v3 · Dec 2026 (pixel art, before proposal 5)', generate: v3 },
    // Actual: estilo de la propuesta 5 (personajes redondeados, RoundSprites.js)
    current: { label: 'Current (proposal 5)', generate: current },
};

/** Normaliza la versión: devuelve una clave válida de SPRITE_VERSIONS. */
export function resolveSpriteVersion(version) {
    return Object.prototype.hasOwnProperty.call(SPRITE_VERSIONS, version) ? version : CURRENT_SPRITE_VERSION;
}

/** Genera los sprites de personaje (down/up/left/right) con la versión pedida. */
export function generateVersionedCharacterSprites(appearance, TILE_SIZE, version) {
    return SPRITE_VERSIONS[resolveSpriteVersion(version)].generate(appearance, TILE_SIZE);
}
