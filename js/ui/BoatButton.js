/**
 * Botón contextual "⛵ Construir barca": aparece junto al agua mientras el jugador no
 * tenga barca, con los requisitos (serrucho, Carpintería mínima y madera). Cuando navega muestra "⛵ Navegando".
 */
import { gameState } from '../state.js';
import { hasBoat, isNearWater, isWaterAt, tryBuildBoat, boatRequirements, BOAT_WOOD_COST, BOAT_MIN_CARPENTRY } from '../systems/Boat.js';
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
    const req = showBuild ? boatRequirements() : { ok: false, tool: false, level: 0, wood: 0 };
    const key = `${showBuild}|${sailing}|${req.wood}|${req.tool}|${req.level}`;
    if (key === lastKey) return;
    lastKey = key;
    btn.hidden = !showBuild;
    btn.classList.toggle('boat-btn--ready', req.ok);
    const lvl = Math.min(req.level, BOAT_MIN_CARPENTRY);
    btn.innerHTML = `⛵ Construir barca <small>${req.tool ? '✅' : '❌'} Serrucho · ${lvl >= BOAT_MIN_CARPENTRY ? '✅' : '❌'} Carpintería ${lvl}/${BOAT_MIN_CARPENTRY}</small>`
        + `<small>${req.wood >= BOAT_WOOD_COST ? '✅' : '❌'} 🪵 ${Math.min(req.wood, BOAT_WOOD_COST)}/${BOAT_WOOD_COST}</small>`;
    badge.hidden = !sailing;
}
