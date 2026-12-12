/**
 * Ventana de fabricación de Sastre, Cocinero y Alquimista (mismo estilo que la de Carpintería)
 * y acción «Domar» del Domador. Se abren desde las tarjetas de Profesiones del panel de habilidades.
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { PROFESSIONS, SKILLS, gainSkillExperience } from '../systems/Skills.js';
import { addItemToInventory } from '../systems/Inventory.js';
import { createItemIconImg } from '../graphics/sprites/CozyItems.js';
import { countItem } from '../systems/Carpentry.js';
import {
    getProfessionRecipes, professionLevel, maxCraftableRecipe, recipeMaterialsText, itemName,
    craftProfession, findTameTarget
} from '../systems/ProfessionCrafting.js';
import socketClient from '../api/SocketClient.js';
import { addChatMessage, updateUI } from './UI.js';

let overlay = null;
let current = null;

const notify = msg => addChatMessage('system', msg);

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

function ensureOverlay() {
    if (overlay) return overlay;
    overlay = el('div', 'item-info-overlay carpentry-overlay');
    overlay.id = 'professionOverlay';
    overlay.innerHTML = `
        <div class="item-info-card carpentry-card" role="dialog" aria-modal="true" aria-labelledby="professionTitle">
            <div class="carpentry-head">
                <h4 id="professionTitle" class="item-info-name"></h4>
                <span class="carpentry-level"></span>
            </div>
            <label class="carpentry-qty">Cantidad
                <input type="number" min="1" max="999" value="1" inputmode="numeric">
            </label>
            <ul class="carpentry-list"></ul>
            <p class="carpentry-next"></p>
            <div class="item-info-actions">
                <button type="button" class="item-info-close">Cerrar</button>
            </div>
        </div>`;
    overlay.addEventListener('click', (e) => {
        const btn = e.target.closest('.carpentry-build');
        if (btn) { craft(Number(btn.dataset.index)); return; }
        if (e.target === overlay || e.target.closest('.item-info-close')) hideProfessionMenu();
    });
    document.body.appendChild(overlay);
    return overlay;
}

function craft(index) {
    const qty = parseInt(overlay.querySelector('.carpentry-qty input').value, 10) || 1;
    craftProfession(current, index, qty, { gainSkill: gainSkillExperience, addItem: addItemToInventory, notify });
    updateUI();
    render();
}

function render() {
    const prof = PROFESSIONS[current];
    const p = gameState.player;
    const lvl = professionLevel(current, p);
    const skillName = SKILLS[prof.mainSkill]?.name || prof.mainSkill;
    overlay.querySelector('#professionTitle').textContent = `${prof.icon} ${prof.name}`;
    overlay.querySelector('.carpentry-level').textContent = `${skillName} ${lvl}`;
    const list = overlay.querySelector('.carpentry-list');
    list.textContent = '';
    const recipes = getProfessionRecipes(current);
    recipes.forEach((recipe, i) => {
        const li = el('li', 'carpentry-item');
        const icon = el('span', 'item-info-icon');
        const img = createItemIconImg(recipe.result);
        if (img) icon.appendChild(img);
        else icon.textContent = ITEM_TYPES[recipe.result]?.icon || prof.icon;
        li.appendChild(icon);
        const info = el('div', 'carpentry-info');
        info.appendChild(el('strong', '', itemName(recipe.result)));
        const have = recipe.materials.map(m => countItem(m.itemType)).join(' / ');
        const low = lvl < recipe.minLevel;
        info.appendChild(el('small', '', `${recipeMaterialsText(recipe)} · tienes ${have}` + (low ? ` · requiere ${skillName} ${recipe.minLevel}` : '')));
        li.appendChild(info);
        if (low) li.classList.add('carpentry-item--locked');
        const btn = el('button', 'carpentry-build', 'Hacer');
        btn.type = 'button';
        btn.dataset.index = String(i);
        btn.disabled = low || maxCraftableRecipe(recipe) < 1;
        li.appendChild(btn);
        list.appendChild(li);
    });
    const next = recipes.find(r => r.minLevel > lvl);
    overlay.querySelector('.carpentry-next').textContent =
        next ? `Con ${skillName} ${next.minLevel} podrás hacer: ${itemName(next.result)}.` : '';
}

/** Abre la ventana de fabricación de una profesión (TAILOR, COOK, ALCHEMIST) */
export function showProfessionMenu(profKey) {
    if (!PROFESSIONS[profKey]?.craftingRecipes) return;
    current = profKey;
    ensureOverlay();
    render();
    overlay.style.display = 'flex';
}

export function hideProfessionMenu() {
    if (overlay) overlay.style.display = 'none';
}

// ==================== DOMADOR ====================

let tameListener = false;
let pendingTame = null;

function onTameResult(data) {
    if (!pendingTame || data?.instanceId !== pendingTame) return;
    pendingTame = null;
    const p = gameState.player;
    const name = data.name || 'el animal';
    if (data.success && data.already) { notify(`🐺 ${name} ya es tu mascota.`); return; }
    if (data.reason === 'is_pet') { notify(`🐺 ${name} ya tiene dueño.`); return; }
    if (data.reason === 'not_tameable') { notify(`🐺 ${name} no se puede domar.`); return; }
    if (data.reason === 'too_far') { notify('🐺 Acércate más al animal (2 casillas).'); return; }
    if (data.reason && data.reason !== 'failed') { notify('🐺 No hay ningún animal que domar ahí.'); return; }
    // Domar entrena aunque falle (menos experiencia)
    const exp = (data.success ? 40 : 10) + (Number(data.level) || 1) * 5;
    const up = gainSkillExperience(p, 'TAMING', !!data.success, exp);
    if (data.success) {
        if (data.replaced) notify(`🐺 ${data.replaced} vuelve a la naturaleza.`);
        notify(`🐺 ¡Has domado a ${name}! Ahora es tu mascota: te sigue y lucha a tu lado. Volverá contigo cada vez que entres.`);
    } else {
        notify(`🐺 ${name} se resiste y se revuelve contra ti.`);
    }
    if (up) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
}

/** Intenta domar al animal o bestia más cercano (a 2 casillas). Solo en el modo online. */
export function tryTame() {
    const socket = socketClient?.socket;
    if (!socket || !socket.connected) {
        notify('🐺 Domar solo funciona en el mundo online.');
        return 'offline';
    }
    const target = findTameTarget();
    if (!target) {
        notify('🐺 No hay ningún animal a 2 casillas. Acércate a uno para domarlo.');
        return 'none';
    }
    if (!tameListener) { socket.on('tame_result', onTameResult); tameListener = true; }
    pendingTame = target.instanceId;
    const sk = gameState.player.skills || {};
    socket.emit('tame_npc', { instanceId: target.instanceId, taming: Math.max(Number(sk.TAMING) || 0, Number(sk.taming) || 0) });
    notify(`🐺 Intentas domar a ${target.name}…`);
    return 'sent';
}

let releaseListener = false;

/** Libera tu mascota: deja de seguirte y se olvida del personaje */
export function releasePet() {
    const socket = socketClient?.socket;
    if (!socket || !socket.connected) {
        notify('🐺 Las mascotas solo existen en el mundo online.');
        return 'offline';
    }
    if (!releaseListener) {
        socket.on('pet_released', (data) => {
            notify(data?.success ? `🐺 Has liberado a ${data.name}. Vuelve a la naturaleza.` : '🐺 No tienes ninguna mascota.');
        });
        releaseListener = true;
    }
    socket.emit('release_pet');
    return 'sent';
}
