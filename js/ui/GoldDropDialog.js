/**
 * Tirar oro al suelo: al tocar el oro de la barra de stats (💰) se abre un cuadro para elegir cuánto.
 * También con el comando /tiraroro <cantidad> (o /dropgold). El oro queda en la casilla del jugador y
 * lo puede recoger cualquiera (ver requestGoldDrop en systems/GroundSmelted.js).
 */
import { gameState } from '../state.js';
import { addChatMessage } from './UI.js';
import { requestGoldDrop, goldDropFailMessage } from '../systems/GroundSmelted.js';

/** Tira `amount` de oro y avisa si no se puede. Devuelve el resultado de requestGoldDrop */
export function dropGoldCommand(amount, say = addChatMessage) {
    const r = requestGoldDrop(Number(amount));
    if (!r.ok) say('system', goldDropFailMessage(r.reason));
    return r;
}

let dialog = null;

export function closeGoldDropDialog() {
    dialog?.remove();
    dialog = null;
}

export function openGoldDropDialog() {
    closeGoldDropDialog();
    const have = Math.floor(Number(gameState.player.gold) || 0);
    dialog = document.createElement('div');
    dialog.id = 'goldDropDialog';
    dialog.className = 'gold-drop-dialog';
    dialog.innerHTML = `
        <div class="gold-drop-box" role="dialog" aria-label="Tirar oro">
            <h3>💰 Tirar oro al suelo</h3>
            <p>Tienes <b>${have}</b> de oro. Lo que tires lo puede recoger cualquier jugador.</p>
            <input id="goldDropAmount" type="number" inputmode="numeric" min="1" max="${have}" step="1" value="${Math.min(have, 10) || ''}">
            <p class="gold-drop-error" id="goldDropError"></p>
            <div class="gold-drop-actions">
                <button type="button" id="goldDropCancel">Cancelar</button>
                <button type="button" id="goldDropOk" ${have < 1 ? 'disabled' : ''}>Tirar</button>
            </div>
        </div>`;
    document.body.appendChild(dialog);
    const input = dialog.querySelector('#goldDropAmount');
    const error = dialog.querySelector('#goldDropError');
    const submit = () => {
        const r = requestGoldDrop(Number(input.value));
        if (!r.ok) { error.textContent = goldDropFailMessage(r.reason); return; }
        closeGoldDropDialog();
    };
    dialog.querySelector('#goldDropOk').addEventListener('click', submit);
    dialog.querySelector('#goldDropCancel').addEventListener('click', closeGoldDropDialog);
    dialog.addEventListener('click', e => { if (e.target === dialog) closeGoldDropDialog(); });
    input.addEventListener('keydown', e => {
        e.stopPropagation(); // que las teclas no muevan al personaje
        if (e.key === 'Enter') submit();
        if (e.key === 'Escape') closeGoldDropDialog();
    });
    input.focus();
    input.select?.();
}

/** Hace clicable el oro de la barra de stats (escritorio y móvil) */
export function initGoldDrop() {
    for (const el of [document.getElementById('gold')?.parentElement, document.querySelector('.stat-gold')]) {
        if (!el || el.dataset.goldDrop) continue;
        el.dataset.goldDrop = '1';
        el.classList.add('gold-drop-trigger');
        el.title = 'Tirar oro al suelo';
        el.addEventListener('click', openGoldDropDialog);
    }
}
