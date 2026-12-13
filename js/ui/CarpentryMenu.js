/**
 * Ventana de Carpintería (estilo Argentum Online): al usar el serrucho aparece la lista de
 * objetos que tu nivel de Carpintería permite construir, con sus materiales y una cantidad.
 */
import { gameState } from '../state.js';
import { onlineSocket, serverCraft } from '../systems/ServerEconomy.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { createItemIconImg } from '../graphics/sprites/CozyItems.js';
import { getCarpentryLevel, tryBuildBoat, isVessel, VESSELS, ownsVessel, isSailorClass } from '../systems/Boat.js';
import {
    getMenuRecipes, getNextRecipe, maxCraftable, recipeName, materialsText, countItem, craftCarpentry, getRecipe
} from '../systems/Carpentry.js';

let overlay = null;

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

function ensureOverlay() {
    if (overlay) return overlay;
    overlay = el('div', 'item-info-overlay carpentry-overlay');
    overlay.id = 'carpentryOverlay';
    overlay.innerHTML = `
        <div class="item-info-card carpentry-card" role="dialog" aria-modal="true" aria-labelledby="carpentryTitle">
            <div class="carpentry-head">
                <h4 id="carpentryTitle" class="item-info-name">Carpintería</h4>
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
        if (btn) { build(btn.dataset.recipe); return; }
        if (e.target === overlay || e.target.closest('.item-info-close')) hideCarpentryMenu();
    });
    document.body.appendChild(overlay);
    return overlay;
}

let deps = null;

function build(recipeId) {
    if (!deps) return;
    if (isVessel(recipeId)) {
        const r = tryBuildBoat({ socket: deps.socket, notify: deps.notify, onDone: deps.onChange, vessel: recipeId });
        if (r === 'built' || r === 'pending') hideCarpentryMenu();
        return;
    }
    const qty = parseInt(overlay.querySelector('.carpentry-qty input').value, 10) || 1;
    const socket = onlineSocket();
    const recipe = getRecipe(recipeId);
    if (socket && recipe) {
        // Online lo construye el servidor (serrucho, nivel y materiales de su inventario)
        serverCraft(socket, {
            profession: 'CARPENTRY_MENU', recipe: recipeId, qty, skill: 'CARPENTRY', exp: recipe.exp,
            gainSkill: deps.gainSkill, notify: deps.notify,
            onDone: ok => { if (ok) deps.onWork?.(); deps.onChange?.(); if (isCarpentryMenuOpen()) render(); }
        });
        return;
    }
    const { made } = craftCarpentry(recipeId, qty, deps);
    if (made > 0) deps.onWork?.();
    deps.onChange?.();
    render();
}

function render() {
    const p = gameState.player;
    overlay.querySelector('.carpentry-level').textContent = `Nivel ${getCarpentryLevel(p)}`;
    const list = overlay.querySelector('.carpentry-list');
    list.textContent = '';
    for (const recipe of getMenuRecipes(p)) {
        const li = el('li', 'carpentry-item');
        const icon = el('span', 'item-info-icon');
        const img = recipe.item === 'BOAT' ? null : createItemIconImg(recipe.item);
        if (img) icon.appendChild(img);
        else icon.textContent = ITEM_TYPES[recipe.item]?.icon || '⛵';
        li.appendChild(icon);

        const info = el('div', 'carpentry-info');
        info.appendChild(el('strong', '', recipeName(recipe) + (recipe.yield > 1 ? ` ×${recipe.yield}` : '')));
        const have = Object.keys(recipe.materials).map(t => countItem(t)).join(' / ');
        let detail = `${materialsText(recipe)} · tienes ${have}`;
        const isBoat = recipe.item === 'BOAT';
        const vessel = VESSELS[recipe.item];
        const lvl = getCarpentryLevel(p);
        const boatOwned = !!vessel && ownsVessel(recipe.item, p);
        const lowLevel = lvl < recipe.level;
        const notSailor = !!vessel?.pirateOnly && !isSailorClass(p);
        if (boatOwned) detail = `✅ Ya tienes: ${vessel.name}. Está en tu inventario, equípala para navegar`;
        else if (notSailor) detail += ' · 🏴‍☠️ solo Piratas';
        else if (lowLevel) detail += ` · requiere Carpintería ${recipe.level}`;
        else if (isBoat) detail += ' · luego camina hacia el agua para navegar';
        if (vessel && !isBoat && !boatOwned) detail += ` · ⚔️ +${vessel.attack} 🛡️ +${vessel.defense}% · Navegación ${vessel.navigation} para usarla`;
        info.appendChild(el('small', '', detail));
        li.appendChild(info);
        if (lowLevel || boatOwned || notSailor) li.classList.add('carpentry-item--locked');

        const btn = el('button', 'carpentry-build', boatOwned ? 'Hecha' : 'Construir');
        btn.type = 'button';
        btn.dataset.recipe = recipe.id;
        const canMake = maxCraftable(recipe) >= 1 && !lowLevel && !boatOwned && !notSailor;
        btn.disabled = !canMake;
        li.appendChild(btn);
        list.appendChild(li);
    }
    const next = getNextRecipe(p);
    overlay.querySelector('.carpentry-next').textContent =
        next ? `Con Carpintería ${next.level} podrás construir: ${recipeName(next)}.` : '';
}

/**
 * @param {{ gainSkill: Function, addItem: Function, notify: Function, socket?: object, onChange?: Function, onWork?: Function }} d
 */
export function showCarpentryMenu(d) {
    deps = d;
    ensureOverlay();
    render();
    overlay.style.display = 'flex';
    gameState.carpentryMenuOpen = true;
}

export function hideCarpentryMenu() {
    if (overlay) overlay.style.display = 'none';
    gameState.carpentryMenuOpen = false;
}

export const isCarpentryMenuOpen = () => !!overlay && overlay.style.display === 'flex';
