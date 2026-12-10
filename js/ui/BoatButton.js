/**
 * Botón contextual "⛵ Construir barca": aparece junto al agua mientras el jugador no
 * tenga barca. Cuando navega muestra "⛵ Navegando".
 */
import { gameState } from '../state.js';
import { hasBoat, isNearWater, isWaterAt, tryBuildBoat, countWood, BOAT_WOOD_COST } from '../systems/Boat.js';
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
    const showBuild = !hasBoat() && isNearWater();
    const sailing = hasBoat() && isWaterAt(p.x, p.y);
    const wood = showBuild ? countWood() : 0;
    const key = `${showBuild}|${sailing}|${wood}`;
    if (key === lastKey) return;
    lastKey = key;
    btn.hidden = !showBuild;
    btn.classList.toggle('boat-btn--ready', wood >= BOAT_WOOD_COST);
    btn.innerHTML = `⛵ Construir barca <small>🪵 ${Math.min(wood, BOAT_WOOD_COST)}/${BOAT_WOOD_COST}</small>`;
    badge.hidden = !sailing;
}
