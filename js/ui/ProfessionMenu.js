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
    craftProfession, needsForge, requestSmithCraft, applySmithCrafted, smithFailMessage, findNearbyForge, NO_FORGE_MSG, findTameTarget, isWildSeahorseNpc, canClassTame, tameAttemptExp, petCombatTamingExp
} from '../systems/ProfessionCrafting.js';
import socketClient from '../api/SocketClient.js';
import { onlineSocket, serverCraft, applyServerTraining } from '../systems/ServerEconomy.js';
import { predictSkillExp } from '../systems/SkillPrediction.js';
import { inventoryToServer, inventoryFromServer } from '../systems/CharacterFormat.js';
import { addChatMessage, updateUI } from './UI.js';
import { addExp } from '../systems/Experience.js';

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
            <p class="carpentry-forge" role="status" hidden></p>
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
    const socket = socketClient?.socket;
    if (current === 'BLACKSMITH' && socket && socket.connected && gameState.isOnline) {
        // Online la herrería la valida el servidor (distancia al herrero, nivel y materiales)
        if (!smithListener) {
            socket.on('smith_crafted', onSmithCrafted);
            socket.on('smith_craft_failed', onSmithFailed);
            smithListener = true;
        }
        requestSmithCraft(socket, index, qty, { notify, inventoryToServer });
        return;
    }
    const online = onlineSocket();
    const recipe = getProfessionRecipes(current)[index];
    if (online && recipe) {
        // Online lo fabrica el servidor (nivel y materiales de su inventario)
        serverCraft(online, {
            profession: current, recipe: recipe.result, qty, skill: PROFESSIONS[current].mainSkill, exp: recipe.expGained,
            gainSkill: gainSkillExperience, notify, onDone: refreshAfterSmith
        });
        return;
    }
    craftProfession(current, index, qty, { gainSkill: gainSkillExperience, addItem: addItemToInventory, notify });
    updateUI();
    render();
}

let smithListener = false;

function refreshAfterSmith() {
    updateUI();
    if (overlay && current && overlay.style.display === 'flex') render();
}

function onSmithCrafted(data) {
    applySmithCrafted(data, { gainSkill: gainSkillExperience, inventoryFromServer, notify, addExp });
    refreshAfterSmith();
}

function onSmithFailed(data) {
    notify(smithFailMessage(data));
    if (Array.isArray(data?.inventory)) gameState.player.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
    refreshAfterSmith();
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
    const noForge = needsForge(current) && !findNearbyForge(p);
    const forgeMsg = overlay.querySelector('.carpentry-forge');
    forgeMsg.hidden = !noForge;
    forgeMsg.textContent = noForge ? NO_FORGE_MSG : '';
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
        btn.disabled = noForge || low || maxCraftableRecipe(recipe) < 1;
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

const CLASS_CANNOT_TAME_MSG = '🐺 Tu clase no sabe domar animales. Si quieres un caballo, cómpralo al Mercader general o pide a otro jugador que te lo dé por comercio.';
let tameListener = false;
let pendingTame = null;

function onTameResult(data) {
    if (!pendingTame || data?.instanceId !== pendingTame) return;
    pendingTame = null;
    const p = gameState.player;
    const name = data.name || 'el animal';
    if (data.horse) { onHorseTameResult(data, name); return; }
    if (data.reason === 'class_cannot') { notify(CLASS_CANNOT_TAME_MSG); return; }
    if (data.reason === 'is_pet') { notify(`🐾 ${name} ya es la mascota de ${data.owner || 'otro jugador'}.`); return; }
    if (data.reason === 'has_pet') {
        notify(`🐾 Ya tienes una mascota (${data.pet || 'tu animal'}). Libérala en el panel de habilidades para domar otra.`);
        // El intento cuenta como práctica aunque no puedas quedártelo (la exp la da el servidor)
        if (applyServerTraining(data.training)) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
        return;
    }
    if (data.reason === 'not_tameable') { notify(`🐺 ${name} no se puede domar.`); return; }
    if (data.reason === 'too_far') { notify('🐺 Acércate más al animal (2 casillas).'); return; }
    if (data.reason && data.reason !== 'failed') { notify('🐺 No hay ningún animal que domar ahí.'); return; }
    // Domar entrena aunque falle (menos experiencia): la sube el servidor y manda el resultado
    const up = applyServerTraining(data.training);
    notify(data.success ? `🐾 ¡Has domado a ${name}! Ahora es tu mascota: te sigue y lucha a tu lado.` : `🐺 ${name} se resiste y se revuelve contra ti.`);
    if (up) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
}

/** Caballo salvaje: si sale bien, el servidor manda el inventario con el objeto «Caballo» (para /cabalgar) */
function onHorseTameResult(data, name) {
    const p = gameState.player;
    if (data.mount === 'SEAHORSE') { onSeahorseTameResult(data, name); return; }
    if (data.reason === 'has_horse') { notify('🐴 Ya tienes un caballo. No puedes llevar otro.'); return; }
    if (data.reason === 'class_cannot') {
        notify(CLASS_CANNOT_TAME_MSG);
        return;
    }
    if (data.reason === 'low_skill') {
        notify(`🐴 Necesitas Domar ${data.required} para domar un caballo (tienes ${data.taming ?? p?.skills?.TAMING ?? 0}). Practica con otros animales o cómpralo al Mercader general.`);
        return;
    }
    if (data.reason === 'inventory_full') { notify('🐴 No te cabe el caballo: libera un hueco en el inventario.'); return; }
    if (data.success && Array.isArray(data.inventory)) {
        p.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
        updateUI();
    }
    const up = applyServerTraining(data.training);
    notify(data.success
        ? `🐴 ¡Has domado a ${name}! Ya es tuyo: está en tu inventario y puedes cabalgar.`
        : `🐴 ${name} se encabrita y te cocea. Inténtalo otra vez.`);
    if (up) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
}

/** 🌊 Caballito de mar: solo lo doma un tritón; va al inventario como «Caballito de mar» */
function onSeahorseTameResult(data, name) {
    const p = gameState.player;
    if (data.reason === 'not_triton') { notify(SEAHORSE_TRITON_MSG); return; }
    if (data.reason === 'has_horse') { notify('🌊 Ya tienes un caballito de mar. No puedes llevar otro.'); return; }
    if (data.reason === 'class_cannot') { notify(CLASS_CANNOT_TAME_MSG); return; }
    if (data.reason === 'low_skill') {
        notify(`🌊 Necesitas Domar ${data.required} para domar un caballito de mar (tienes ${data.taming ?? p?.skills?.TAMING ?? 0}). Practica con otros animales.`);
        return;
    }
    if (data.reason === 'inventory_full') { notify('🌊 No te cabe el caballito de mar: libera un hueco en el inventario.'); return; }
    if (data.success && Array.isArray(data.inventory)) {
        p.inventory = inventoryFromServer(data.inventory, id => !!ITEM_TYPES[id]);
        updateUI();
    }
    const up = applyServerTraining(data.training);
    notify(data.success
        ? `🌊 ¡Has domado a ${name}! Está en tu inventario: en el mar usa /cabalgar para montarlo.`
        : `🌊 ${name} se escabulle entre las olas. Inténtalo otra vez.`);
    if (up) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
}
const SEAHORSE_TRITON_MSG = '🌊 Solo un tritón sabe domar y montar el caballito de mar.';

/** Intenta domar al animal o bestia más cercano (a 2 casillas). Solo en el modo online. */
export function tryTame() {
    const socket = socketClient?.socket;
    if (!socket || !socket.connected) {
        notify('🐺 Domar solo funciona en el mundo online.');
        return 'offline';
    }
    // Pirata, trampantojo, ladrón y bandido no doman nada: ni se pide al servidor
    if (!canClassTame(gameState.player?.class)) {
        notify(CLASS_CANNOT_TAME_MSG);
        return 'class_cannot';
    }
    const target = findTameTarget();
    if (!target) {
        notify('🐺 No hay ningún animal a 2 casillas. Acércate a uno para domarlo.');
        return 'none';
    }
    // 🌊 El caballito de mar solo lo doma un tritón: ni se pide al servidor
    if (isWildSeahorseNpc(target) && String(gameState.player?.race || '').toLowerCase() !== 'triton') {
        notify(SEAHORSE_TRITON_MSG);
        return 'not_triton';
    }
    if (!tameListener) { socket.on('tame_result', onTameResult); tameListener = true; }
    pendingTame = target.instanceId;
    // El inventario va con la petición: si es un caballo, el servidor lo añade a lo más reciente
    socket.emit('tame_npc', { instanceId: target.instanceId, inventory: inventoryToServer(gameState.player?.inventory) });
    notify(`🐺 Intentas domar a ${target.name}…`);
    return 'sent';
}

// ==================== MASCOTA ====================

/** Aviso del servidor sobre la mascota (domada, derrotada, de vuelta, liberada); lo conecta Game.js */
export function onPetUpdate(data) {
    {
        gameState.pet = data?.pet || null;
        const name = data?.pet?.name || 'Tu mascota';
        if (data?.event === 'fainted') notify(`🐾 ${name} ha caído en combate. Volverá contigo en un minuto.`);
        else if (data?.event === 'returned') notify(`🐾 ${name} vuelve a tu lado.`);
        else if (data?.event === 'released') notify('🐾 Has liberado a tu mascota. Ya puedes domar otra.');
        else if (!data?.event && data?.pet) notify(data.pet.fainted ? `🐾 ${name} se está recuperando y volverá pronto.` : `🐾 ${name} te acompaña.`);
        window.dispatchEvent(new CustomEvent('pet-changed'));
    }
}

/** Golpe de combate (npc_combat_action): si participa tu mascota, entrena Domar; lo conecta Game.js */
export function onPetCombat(data) {
    const exp = petCombatTamingExp(data, gameState.pet);
    if (!exp) return false;
    const p = gameState.player;
    // En el modo online la exp la da el servidor (skill_training, cada 3 s): aquí solo se estima
    // para verla al momento; el servidor la confirma o la corrige
    if (onlineSocket()) {
        if (predictSkillExp('TAMING', exp)) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
        return true;
    }
    if (gainSkillExperience(p, 'TAMING', true, exp)) notify(`⭐ ¡Tu Domar ha subido a nivel ${p.skills.TAMING}!`);
    return true;
}

/** Libera la mascota actual (se va para siempre) */
export function releasePet() {
    const socket = socketClient?.socket;
    if (!socket || !socket.connected || !gameState.pet) return false;
    socket.emit('release_pet');
    return true;
}
