/**
 * Trading.js
 * Sistema de comercio con NPCs
 */

import { gameState } from '../state.js';
import { sfx } from '../systems/GameSfx.js';
import { addItemToInventory, dropItem } from '../systems/Inventory.js';
import { addChatMessage, updateUI } from './UI.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { gainSkillExperience } from '../systems/Skills.js';
import { tradingExp } from '../systems/ProfessionCrafting.js';
import { getItemIconURL } from '../graphics/sprites/CozyItems.js';
import { onlineSocket, requestServer, serverFailMessage, applyServerTraining, applyMerchantStock } from '../systems/ServerEconomy.js';

function itemIconHTML(type, def) {
    const url = getItemIconURL(type);
    return url ? `<img class="item-sprite" src="${url}" alt="">` : (def.icon || '📦');
}

let tradeContainer = null;
let currentMerchant = null;
let tradeMode = 'buy'; // 'buy' or 'sell'

/**
 * Inicializar sistema de comercio
 */
export function initTrading() {
    // Crear contenedor de comercio
    tradeContainer = document.createElement('div');
    tradeContainer.id = 'trade-container';
    tradeContainer.className = 'trade-container';
    tradeContainer.style.display = 'none';

    // Estilos del comercio
    tradeContainer.innerHTML = `
        <div class="trade-box">
            <div class="trade-header">
                <h2 class="trade-title">Comercio</h2>
                <div class="trade-tabs">
                    <button class="trade-tab buy active" data-mode="buy">Comprar</button>
                    <button class="trade-tab sell" data-mode="sell">Vender</button>
                </div>
            </div>
            <div class="trade-content">
                <div class="trade-list"></div>
                <div class="trade-info">
                    <div class="trade-item-details">
                        <h3 class="item-name">-</h3>
                        <p class="item-description">Selecciona un item para ver detalles</p>
                        <div class="item-price">Precio: <span>-</span></div>
                        <div class="item-quantity">
                            <button class="quantity-btn minus">-</button>
                            <input type="number" class="quantity-input" value="1" min="1" max="99">
                            <button class="quantity-btn plus">+</button>
                        </div>
                    </div>
                    <div class="trade-gold">
                        <div>Oro del jugador: <span class="player-gold">0</span></div>
                    </div>
                    <div class="trade-actions">
                        <button class="trade-action-btn">Comprar</button>
                    </div>
                </div>
            </div>
            <button class="trade-close">Cerrar (ESC)</button>
        </div>
    `;

    document.body.appendChild(tradeContainer);

    // Event listeners
    addTradeEventListeners();
}

/**
 * Añadir event listeners al sistema de comercio
 */
function addTradeEventListeners() {
    if (!tradeContainer) return;

    // Cambio de pestaña (comprar/vender)
    const tabs = tradeContainer.querySelectorAll('.trade-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            tradeMode = tab.dataset.mode;
            updateTradeItems();
            updateTradeAction();
        });
    });

    // Cerrar comercio
    tradeContainer.querySelector('.trade-close').addEventListener('click', closeTrade);

    // Botones de cantidad
    tradeContainer.querySelector('.quantity-btn.minus').addEventListener('click', () => {
        const input = tradeContainer.querySelector('.quantity-input');
        input.value = Math.max(1, parseInt(input.value) - 1);
        updateTotalPrice();
    });

    tradeContainer.querySelector('.quantity-btn.plus').addEventListener('click', () => {
        const input = tradeContainer.querySelector('.quantity-input');
        const selectedItemEl = tradeContainer.querySelector('.trade-item.selected');
        
        if (selectedItemEl) {
            const maxQuantity = parseInt(selectedItemEl.dataset.maxQuantity || 99);
            input.value = Math.min(maxQuantity, parseInt(input.value) + 1);
            updateTotalPrice();
        }
    });

    // Input de cantidad
    tradeContainer.querySelector('.quantity-input').addEventListener('change', (e) => {
        const selectedItemEl = tradeContainer.querySelector('.trade-item.selected');
        if (selectedItemEl) {
            const maxQuantity = parseInt(selectedItemEl.dataset.maxQuantity || 99);
            e.target.value = Math.min(maxQuantity, Math.max(1, parseInt(e.target.value)));
            updateTotalPrice();
        }
    });

    // Botón de acción (comprar/vender)
    tradeContainer.querySelector('.trade-action-btn').addEventListener('click', executeTrade);

    // Cerrar con ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tradeContainer.style.display !== 'none') {
            closeTrade();
        }
    });
}

/**
 * Mostrar interfaz de comercio con un NPC
 * @param {Object} npc - NPC mercader
 */
export function openTrade(npc) {
    if (!tradeContainer) return;
    
    currentMerchant = npc;
    tradeMode = 'buy';

    // Online las existencias las lleva el servidor (compartidas por todos los jugadores)
    const stockSocket = onlineSocket();
    if (stockSocket) {
        stockSocket.once('shop_stock', data => {
            if (currentMerchant !== npc || !data?.stock) return;
            applyMerchantStock(npc, data.stock);
            if (tradeContainer) updateTradeItems();
        });
        stockSocket.emit('shop_stock', { x: npc.x, y: npc.y });
    }
    
    // Activar pestaña de compra
    tradeContainer.querySelectorAll('.trade-tab').forEach(tab => {
        tab.classList[tab.dataset.mode === 'buy' ? 'add' : 'remove']('active');
    });

    // Actualizar título con nombre del mercader
    tradeContainer.querySelector('.trade-title').textContent = `Comercio con ${npc.name}`;
    
    // Actualizar oro del jugador
    tradeContainer.querySelector('.player-gold').textContent = gameState.player.gold;
    
    // Mostrar items del mercader
    updateTradeItems();
    
    // Actualizar botón de acción
    updateTradeAction();
    
    // Mostrar contenedor
    tradeContainer.style.display = 'flex';
}

/**
 * Cerrar interfaz de comercio
 */
export function closeTrade() {
    if (!tradeContainer) return;
    
    tradeContainer.style.display = 'none';
    currentMerchant = null;
}

/**
 * Actualizar lista de items según modo (compra/venta)
 */
function updateTradeItems() {
    if (!tradeContainer || !currentMerchant) return;
    
    const listEl = tradeContainer.querySelector('.trade-list');
    listEl.innerHTML = '';
    
    if (tradeMode === 'buy') {
        // Mostrar items del mercader
        currentMerchant.inventory.forEach((item, index) => {
            const itemDef = ITEM_TYPES[item.itemType];
            if (!itemDef) return;
            
            const itemEl = document.createElement('div');
            itemEl.className = 'trade-item';
            itemEl.dataset.index = index;
            itemEl.dataset.itemType = item.itemType;
            itemEl.dataset.price = item.price;
            itemEl.dataset.maxQuantity = item.quantity;
            
            itemEl.innerHTML = `
                <div class="item-icon">${itemIconHTML(item.itemType, itemDef)}</div>
                <div class="item-details">
                    <div class="item-name">${itemDef.name}</div>
                    <div class="item-price">${item.price} oro</div>
                </div>
                <div class="item-stock">Stock: ${item.quantity}</div>
            `;
            
            itemEl.addEventListener('click', () => selectTradeItem(itemEl));
            listEl.appendChild(itemEl);
        });
    } else {
        // Mostrar items del jugador que se pueden vender
        gameState.player.inventory.forEach((item, index) => {
            const itemDef = ITEM_TYPES[item.type];
            if (!itemDef) return;
            
            // Calcular precio de venta (50% del precio de compra)
            // Buscar si el mercader vende este tipo de item
            const merchantItem = currentMerchant.inventory.find(i => i.itemType === item.type);
            // El mercader compra lo que vende (a mitad de precio) y cualquier botín con sellPrice
            if (!merchantItem && !itemDef.sellPrice) return;
            
            const sellPrice = merchantItem ? Math.floor(merchantItem.price * 0.5) : itemDef.sellPrice;
            
            const itemEl = document.createElement('div');
            itemEl.className = 'trade-item';
            itemEl.dataset.index = index;
            itemEl.dataset.itemType = item.type;
            itemEl.dataset.price = sellPrice;
            itemEl.dataset.maxQuantity = item.quantity;
            
            itemEl.innerHTML = `
                <div class="item-icon">${itemIconHTML(item.type, itemDef)}</div>
                <div class="item-details">
                    <div class="item-name">${itemDef.name}</div>
                    <div class="item-price">${sellPrice} oro</div>
                </div>
                <div class="item-stock">Tienes: ${item.quantity}</div>
            `;
            
            itemEl.addEventListener('click', () => selectTradeItem(itemEl));
            listEl.appendChild(itemEl);
        });
    }
    
    // Reset selection
    resetItemSelection();
}

/**
 * Seleccionar un item para comerciar
 * @param {HTMLElement} itemEl - Elemento del item seleccionado
 */
function selectTradeItem(itemEl) {
    // Deselect all items
    tradeContainer.querySelectorAll('.trade-item').forEach(el => {
        el.classList.remove('selected');
    });

    // Select this item
    itemEl.classList.add('selected');

    // Update item details
    const itemType = itemEl.dataset.itemType;
    const itemDef = ITEM_TYPES[itemType];
    const price = parseInt(itemEl.dataset.price);
    const maxQuantity = parseInt(itemEl.dataset.maxQuantity);

    tradeContainer.querySelector('.item-name').textContent = itemDef.name;
    tradeContainer.querySelector('.item-description').textContent = itemDef.description || 'Sin descripción disponible';
    tradeContainer.querySelector('.item-price span').textContent = `${price} oro`;

    // Reset quantity input
    const quantityInput = tradeContainer.querySelector('.quantity-input');
    quantityInput.value = 1;
    quantityInput.max = maxQuantity;

    // Show quantity controls and enable action button
    tradeContainer.querySelector('.item-quantity').style.display = 'flex';
    const actionBtn = tradeContainer.querySelector('.trade-action-btn');
    actionBtn.disabled = false;

    // Update total price
    updateTotalPrice();
}

/**
 * Resetear selección de item
 */
function resetItemSelection() {
    tradeContainer.querySelectorAll('.trade-item').forEach(el => {
        el.classList.remove('selected');
    });
    
    tradeContainer.querySelector('.item-name').textContent = '-';
    tradeContainer.querySelector('.item-description').textContent = 'Selecciona un item para ver detalles';
    tradeContainer.querySelector('.item-price span').textContent = '-';
    
    const quantityInput = tradeContainer.querySelector('.quantity-input');
    quantityInput.value = 1;
    quantityInput.max = 99;
    
    // Disable action button
    const actionBtn = tradeContainer.querySelector('.trade-action-btn');
    actionBtn.disabled = true;
}

/**
 * Actualizar precio total según cantidad
 */
function updateTotalPrice() {
    const selectedItemEl = tradeContainer.querySelector('.trade-item.selected');
    if (!selectedItemEl) return;
    
    const price = parseInt(selectedItemEl.dataset.price);
    const quantity = parseInt(tradeContainer.querySelector('.quantity-input').value);
    const totalPrice = price * quantity;
    
    tradeContainer.querySelector('.item-price span').textContent = `${totalPrice} oro (${price} x ${quantity})`;
}

/**
 * Actualizar texto del botón de acción según modo
 */
function updateTradeAction() {
    const actionBtn = tradeContainer.querySelector('.trade-action-btn');
    if (tradeMode === 'buy') {
        actionBtn.textContent = 'Comprar';
    } else {
        actionBtn.textContent = 'Vender';
    }

    // Hide quantity controls and disable action button when switching tabs
    tradeContainer.querySelector('.item-quantity').style.display = 'none';
    actionBtn.disabled = true;
}

/**
 * Ejecutar transacción de compra o venta
 */
function executeTrade() {
    if (!currentMerchant) return;
    
    const selectedItemEl = tradeContainer.querySelector('.trade-item.selected');
    if (!selectedItemEl) return;
    
    const itemType = selectedItemEl.dataset.itemType;
    const index = parseInt(selectedItemEl.dataset.index);
    const quantity = parseInt(tradeContainer.querySelector('.quantity-input').value);
    const itemDef = ITEM_TYPES[itemType];
    
    // Validar cantidad
    if (quantity <= 0 || isNaN(quantity)) {
        addChatMessage('error', '❌ La cantidad debe ser mayor a 0');
        return;
    }
    
    let result;
    
    if (tradeMode === 'buy') {
        // Validaciones de compra
        const merchantItem = currentMerchant.inventory.find(i => i.itemType === itemType);
        
        if (!merchantItem) {
            addChatMessage('error', '❌ El mercader no tiene este item');
            return;
        }
        
        // Verificar que el mercader tenga suficiente stock
        if (merchantItem.quantity < quantity) {
            addChatMessage('error', `❌ El mercader solo tiene ${merchantItem.quantity} ${itemDef.name}(s)`);
            return;
        }
        
        // Verificar que el jugador tenga suficiente oro
        const totalCost = merchantItem.price * quantity;
        if (gameState.player.gold < totalCost) {
            addChatMessage('error', `❌ No tienes suficiente oro. Necesitas ${totalCost} oro (tienes ${gameState.player.gold})`);
            return;
        }
        
        const socket = onlineSocket();
        if (socket) {
            // Online compra el servidor: mercader a su lado, precio y oro del servidor
            const merchant = currentMerchant;
            requestServer(socket, 'shop_buy', 'shop_bought', { itemId: itemType, qty: quantity }).then(({ ok, data }) => {
                if (ok) {
                    // Existencias y Comercio: los del servidor
                    if (data.stock) applyMerchantStock(merchant, data.stock);
                    else merchantItem.quantity = Math.max(0, merchantItem.quantity - quantity);
                    applyServerTraining(data.training, addChatMessage);
                    sfx('gold');
                    addChatMessage('system', `✅ Has comprado ${quantity}x ${itemDef.name} por ${Number(data.cost) || totalCost} oro.`);
                } else {
                    if (data.reason === 'no_stock' && Number.isFinite(Number(data.have))) merchantItem.quantity = Number(data.have);
                    sfx('error');
                    addChatMessage('error', serverFailMessage(data));
                }
                if (tradeContainer && currentMerchant === merchant) {
                    tradeContainer.querySelector('.player-gold').textContent = gameState.player.gold;
                    updateTradeItems();
                }
                updateUI();
            });
            return;
        }

        // El jugador compra al NPC
        result = currentMerchant.sellItem(itemType, quantity, gameState.player);
        
        if (result.success) {
            trainTrading(totalCost);
            // Añadir item al inventario del jugador
            addItemToInventory(itemType, quantity);
            sfx('gold');
            addChatMessage('system', `✅ ${result.message}`);
            
            // Actualizar oro del jugador
            tradeContainer.querySelector('.player-gold').textContent = gameState.player.gold;
            
            // Actualizar lista de items
            updateTradeItems();
        } else {
            addChatMessage('error', `❌ ${result.message}`);
        }
    } else {
        // Validaciones de venta
        const item = gameState.player.inventory[index];
        
        if (!item) {
            addChatMessage('error', '❌ No tienes este item');
            return;
        }
        
        // Verificar que el jugador tenga suficiente cantidad
        if (item.quantity < quantity) {
            addChatMessage('error', `❌ Solo tienes ${item.quantity} ${itemDef.name}(s)`);
            return;
        }
        
        // Verificar que el mercader compre este tipo de item
        const merchantItem = currentMerchant.inventory.find(i => i.itemType === itemType);
        if (!merchantItem && !itemDef.sellPrice) {
            addChatMessage('error', `❌ El mercader no compra ${itemDef.name}`);
            return;
        }
        
        const sellSocket = onlineSocket();
        if (sellSocket) {
            // Online vende el servidor: quita los objetos y paga el oro a su precio
            const merchant = currentMerchant;
            requestServer(sellSocket, 'shop_sell', 'shop_sold', { itemId: itemType, qty: quantity }).then(({ ok, data }) => {
                if (ok) {
                    if (data.stock) applyMerchantStock(merchant, data.stock);
                    applyServerTraining(data.training, addChatMessage);
                    sfx('gold');
                    addChatMessage('system', `✅ Has vendido ${quantity}x ${itemDef.name} por ${Number(data.earned) || 0} oro.`);
                } else {
                    sfx('error');
                    addChatMessage('error', serverFailMessage(data));
                }
                if (tradeContainer && currentMerchant === merchant) {
                    tradeContainer.querySelector('.player-gold').textContent = gameState.player.gold;
                    updateTradeItems();
                }
                updateUI();
            });
            return;
        }

        // El jugador vende al NPC
        const goldBefore = gameState.player.gold;
        result = currentMerchant.buyItem(itemType, quantity, gameState.player);
        
        if (result.success) {
            trainTrading(gameState.player.gold - goldBefore);
            // Quitar item del inventario del jugador
            item.quantity -= quantity;
            if (item.quantity <= 0) {
                gameState.player.inventory.splice(index, 1);
            }
            
            sfx('gold');
            
            addChatMessage('system', `✅ ${result.message}`);
            
            // Actualizar oro del jugador
            tradeContainer.querySelector('.player-gold').textContent = gameState.player.gold;
            
            // Actualizar lista de items
            updateTradeItems();
        } else {
            addChatMessage('error', `❌ ${result.message}`);
        }
    }
    
    // Actualizar UI general
    updateUI();
}

/**
 * Verificar si el comercio está abierto
 * @returns {boolean} True si el comercio está abierto
 */
export function isTradeOpen() {
    return tradeContainer && tradeContainer.style.display !== 'none';
}

/** Mercader: cada compra o venta entrena Comercio (más oro, más experiencia) */
function trainTrading(gold) {
    const p = gameState.player;
    if (!p) return;
    if (gainSkillExperience(p, 'TRADING', true, tradingExp(gold))) {
        addChatMessage('system', `⭐ ¡Tu Comercio ha subido a nivel ${p.skills.TRADING}!`);
    }
}
