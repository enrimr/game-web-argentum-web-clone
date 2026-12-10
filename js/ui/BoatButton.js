/**
 * Botón contextual "⛵ Construir barca": aparece junto al agua solo si el jugador no tiene
 * barca y cumple los requisitos (serrucho, Carpintería mínima y madera). Cuando navega muestra "⛵ Navegando".
 */
import { gameState } from '../state.js';
import { hasBoat, isWaterAt, tryBuildBoat, shouldOfferBoatBuild, BOAT_WOOD_COST, BOAT_MIN_CARPENTRY } from '../systems/Boat.js';
import { addChatMessage, updateUI } from './UI.js';
import socketClient from '../api/SocketClient.js';

let btn = null;
let badge = null;
let lastKey = '';

function ensure() {
    if (btn || typeof document === 'undefined') return;
    btn = document.createElement('button');
    btn.id = 'boat-btn';
    btn.className = 'boat-btn';
    btn.type = 'button';
    btn.hidden = true;
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        tryBuildBoat({
            socket: socketClient?.socket,
            notify: msg => addChatMessage('system', msg),
            onDone: () => updateUI()
        });
        lastKey = '';
    });
    badge = document.createElement('div');
    badge.id = 'boat-badge';
    badge.className = 'boat-badge';
    badge.hidden = true;
    badge.textContent = '⛵ Navegando';
    document.body.append(btn, badge);
}

export function updateBoatButton() {
    const p = gameState.player;
    if (!p) return;
    ensure();
    if (!btn) return;
    const sailing = hasBoat() && isWaterAt(p.x, p.y);
    // Solo se ofrece cuando el jugador cumple TODOS los requisitos: si no, no molestamos
    // cada vez que se acerca al agua (los requisitos se explican en el manual).
    const showBuild = shouldOfferBoatBuild(p);
    const key = `${showBuild}|${sailing}`;
    if (key === lastKey) return;
    lastKey = key;
    btn.hidden = !showBuild;
    btn.classList.toggle('boat-btn--ready', showBuild);
    btn.innerHTML = `⛵ Construir barca <small>🪵 ${BOAT_WOOD_COST} de madera · Carpintería ${BOAT_MIN_CARPENTRY}</small>`;
    badge.hidden = !sailing;
}
