/**
 * manual-init.js
 * Genera el contenido del manual con los datos y dibujos del juego:
 *  - game-catalog.js: objetos, hechizos y monstruos animados
 *  - world-catalog.js: clases, habilidades, recursos, NPCs y mapas
 */

import { renderGameCatalog } from './game-catalog.js';
import { renderWorldCatalog } from './world-catalog.js';

export function initializeManual() {
    for (const [name, render] of [['catálogo del juego', renderGameCatalog], ['catálogo del mundo', renderWorldCatalog]]) {
        try {
            render();
        } catch (err) {
            console.error(`No se pudo generar el ${name}:`, err);
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeManual);
} else {
    initializeManual();
}
