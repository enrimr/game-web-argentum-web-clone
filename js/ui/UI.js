/**
 * UI.js
 * Sistema de interfaz de usuario
 */

import { gameState } from '../state.js';
import { CONFIG } from '../config.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { toggleEquipItem } from '../systems/Inventory.js';
import { createItemIconImg } from '../graphics/sprites/CozyItems.js';
import { applyHpFeedback, barPercent, hpState } from './HudFeedback.js';
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { MAP_DEFINITIONS } from '../world/MapDefinitions.js';
import { getClassData } from '../systems/Classes.js';
import { ACCESSORY_SLOTS, effectiveAttributes, bonusText } from '../systems/Accessories.js';
// Note: We import the Inventory module dynamically when needed to avoid circular dependencies

const { MAX_INVENTORY_SLOTS, INVENTORY_SLOTS_PER_PAGE } = CONFIG;

// Estado del inventario
let currentInventoryPage = 0;
let currentSlotsPerPage = INVENTORY_SLOTS_PER_PAGE;

/**
 * Get slots per page based on screen size
 * @returns {number} Number of slots to display per page
 */
function getSlotsPerPage() {
    const width = window.innerWidth;
    if (width <= 768) return 4;  // Móvil: menos casillas pero más grandes
    if (width <= 1024) return 8; // Tablet/intermedio
    return 9; // Desktop
}

/**
 * Update current slots per page based on screen size
 */
function updateSlotsPerPage() {
    currentSlotsPerPage = getSlotsPerPage();
    return Math.ceil(MAX_INVENTORY_SLOTS / currentSlotsPerPage);
}

// Tabla de experiencia por nivel (sincronizada con el servidor)
const EXP_TABLE = {
    1: 0, 2: 100, 3: 250, 4: 500, 5: 900,
    6: 1500, 7: 2300, 8: 3400, 9: 4800, 10: 6500,
    11: 8500, 12: 11000, 13: 14000, 14: 17500, 15: 21500,
    16: 26000, 17: 31000, 18: 36500, 19: 42500, 20: 49000,
    21: 56000, 22: 63500, 23: 71500, 24: 80000, 25: 89000,
    26: 98500, 27: 108500, 28: 119000, 29: 130000, 30: 142000,
    31: 155000, 32: 169000, 33: 184000, 34: 200000, 35: 217000,
    36: 235000, 37: 254000, 38: 274000, 39: 295000, 40: 317000,
    41: 340000, 42: 364000, 43: 389000, 44: 415000, 45: 442000,
    46: 470000, 47: 499000, 48: 529000, 49: 560000, 50: 592000
};

/**
 * Obtiene la experiencia necesaria para el siguiente nivel
 * Usa la tabla del servidor como fuente de verdad
 */
function getExpForLevel(level) {
    const nextLevel = Math.min(level + 1, 50);
    return EXP_TABLE[nextLevel] || EXP_TABLE[50];
}

/**
 * Update all UI elements
 */
export function updateUI() {
    updatePlayerStats();
    updateInventory();
    updateCurrentMap();
    updateMinimap();
}

/**
 * Update player stats display
 */
function updatePlayerStats() {
    // Update desktop stats
    document.getElementById('hp').textContent = gameState.player.hp;
    document.getElementById('hpMax').textContent = gameState.player.maxHp;
    document.getElementById('mana').textContent = gameState.player.mana;
    document.getElementById('manaMax').textContent = gameState.player.maxMana;
    document.getElementById('gold').textContent = gameState.player.gold;
    // Indicadores compactos (cabecera estrecha); antes reutilizaban los mismos IDs y nunca se actualizaban
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText('hpCompact', gameState.player.hp);
    setText('hpMaxCompact', gameState.player.maxHp);
    setText('goldCompact', gameState.player.gold);
    setText('levelCompact', gameState.player.level);
    applyHpFeedback(gameState.player.hp, gameState.player.maxHp, !!gameState.player.isGhost);

    // Update level and experience
    const levelEl = document.getElementById('level');
    const expEl = document.getElementById('exp');
    const expBarEl = document.getElementById('expBar');

    if (levelEl) {
        levelEl.textContent = gameState.player.level;
    }
    setText('charLevel', gameState.player.level);
    setText('charClass', getClassDisplayName(gameState.player.class));
    updateAttributesPanel();
    if (expEl) {
        const currentExp = gameState.player.experience || gameState.player.exp || 0;
        // Calcular siempre desde la tabla real del servidor según el nivel actual
        const level = gameState.player.level || 1;
        const expToNext = gameState.player.expToNextLevel || getExpForLevel(level);
        // Actualizar expToNextLevel en el estado para mantenerlo consistente
        gameState.player.expToNextLevel = expToNext;
        expEl.textContent = `${currentExp}/${expToNext}`;
    }
    if (expBarEl) {
        const currentExp = gameState.player.experience || gameState.player.exp || 0;
        const level = gameState.player.level || 1;
        const expToNext = gameState.player.expToNextLevel || getExpForLevel(level);
        const expPercent = expToNext > 0 ? Math.min((currentExp / expToNext) * 100, 100) : 0;
        expBarEl.style.width = expPercent + '%';
    }

    // Update player position
    const playerPosEl = document.getElementById('playerPos');
    if (playerPosEl) {
        playerPosEl.textContent = `${gameState.player.x},${gameState.player.y}`;
    }
    
    // Update faction and criminal status
    import('../systems/Factions.js').then(({ getCriminalStatusText, getFactionColor }) => {
        const factionEl = document.getElementById('playerFaction');
        const criminalStatusEl = document.getElementById('criminalStatus');
        
        if (factionEl) {
            if (gameState.player.faction) {
                const factionColor = getFactionColor(gameState.player.faction);
                factionEl.innerHTML = `<span style="color: ${factionColor}">${gameState.player.faction}</span>`;
            } else {
                factionEl.textContent = 'Sin Facción';
            }
        }
        
        if (criminalStatusEl) {
            const statusText = getCriminalStatusText(gameState.player.criminalStatus);
            const statusColor = gameState.player.criminalStatus >= 50 ? '#ef4444' : 
                               gameState.player.criminalStatus >= 20 ? '#f59e0b' : '#22c55e';
            criminalStatusEl.innerHTML = `<span style="color: ${statusColor}">${statusText}</span> (${gameState.player.criminalStatus})`;
        }
    });

    // Update character stats
    const enemiesKilledEl = document.getElementById('enemiesKilled');
    const chestsOpenedEl = document.getElementById('chestsOpened');

    if (enemiesKilledEl) {
        enemiesKilledEl.textContent = gameState.stats.enemiesKilled;
    }
    if (chestsOpenedEl) {
        chestsOpenedEl.textContent = gameState.stats.chestsOpened;
    }

    // Update mobile HUD
    updateMobileHUD();
}

/**
 * Update mobile floating HUD (Single row version)
 */
function updateMobileHUD() {
    // Update barras con valores (HP, Mana, EXP)
    const miniHp = document.getElementById('miniHp');
    const miniHpMax = document.getElementById('miniHpMax');
    const miniHpBar = document.getElementById('miniHpBar');
    const miniMana = document.getElementById('miniMana');
    const miniManaMax = document.getElementById('miniManaMax');
    const miniManaBar = document.getElementById('miniManaBar');
    const miniExp = document.getElementById('miniExp');
    const miniExpMax = document.getElementById('miniExpMax');
    const miniExpBar = document.getElementById('miniExpBar');

    if (miniHp) miniHp.textContent = gameState.player.hp;
    if (miniHpMax) miniHpMax.textContent = gameState.player.maxHp;
    if (miniMana) miniMana.textContent = gameState.player.mana;
    if (miniManaMax) miniManaMax.textContent = gameState.player.maxMana;
    const currentExp = gameState.player.experience || gameState.player.exp || 0;
    const level = gameState.player.level || 1;
    const expToNext = gameState.player.expToNextLevel || getExpForLevel(level);
    
    if (miniExp) miniExp.textContent = currentExp;
    if (miniExpMax) miniExpMax.textContent = expToNext;

    // Update barras de progreso
    if (miniHpBar) {
        miniHpBar.style.width = barPercent(gameState.player.hp, gameState.player.maxHp) + '%';
        miniHpBar.dataset.state = hpState(gameState.player.hp, gameState.player.maxHp);
    }
    if (miniManaBar) {
        miniManaBar.style.width = barPercent(gameState.player.mana, gameState.player.maxMana) + '%';
    }
    if (miniExpBar) {
        miniExpBar.style.width = barPercent(currentExp, expToNext) + '%';
    }
    updateRestUI(currentExp, expToNext);

    // Update stats simples (Nivel, Oro, Mapa, Pos)
    const miniLevel = document.getElementById('miniLevel');
    const miniGold = document.getElementById('miniGold');
    const miniMap = document.getElementById('miniMap');
    const miniPos = document.getElementById('miniPos');

    if (miniLevel) miniLevel.textContent = gameState.player.level;
    if (miniGold) miniGold.textContent = gameState.player.gold || 0;

    // Update map name (nombre real del mapa, sin emoji para la fila compacta)
    if (miniMap) {
        const name = getMapDisplayName(gameState.currentMap, { plain: true });
        miniMap.textContent = name;
        miniMap.title = name;
    }

    // Update position
    if (miniPos) miniPos.textContent = `${gameState.player.x},${gameState.player.y}`;
}

/**
 * Update inventory UI - Show total quantity per item type
 */
function updateInventory() {
    // Update slots per page based on current screen size
    const totalPages = updateSlotsPerPage();
    
    // Ajustar página actual si es necesario
    if (currentInventoryPage >= totalPages) {
        currentInventoryPage = Math.max(0, totalPages - 1);
    }

    // Update desktop sidebar inventory
    updateInventorySection('#inventory');

    // Update mobile bottom inventory (if exists)
    updateInventorySection('.inventory-bottom .inventory');
}

/**
 * Update a specific inventory section
 * @param {string} selector - CSS selector for the inventory container
 */
function updateInventorySection(selector) {
    const inventoryContainer = document.querySelector(selector);
    if (!inventoryContainer) return;

    const slotElements = inventoryContainer.querySelectorAll('.item-slot');
    
    // Calculate which items to show based on current page and current slots per page
    const startIndex = currentInventoryPage * currentSlotsPerPage;

    // Iterar sobre TODOS los slots
    for (let i = 0; i < slotElements.length; i++) {
        const slotEl = slotElements[i];
        if (!slotEl) continue;

        // Ocultar slots que exceden currentSlotsPerPage
        if (i >= currentSlotsPerPage) {
            slotEl.style.display = 'none';
            continue;
        } else {
            slotEl.style.display = 'flex';
        }

        const actualIndex = startIndex + i;
        const item = gameState.player.inventory[actualIndex];

        // Clear previous content and classes
        slotEl.textContent = '';
        slotEl.classList.remove('empty', 'equipped', 'rarity-magic', 'rarity-rare', 'rarity-legendary');

        if (item) {
            // Get item definition from ITEM_TYPES
            const itemDef = ITEM_TYPES[item.type];
            if (!itemDef) {
                console.error(`Item type not found: ${item.type}`);
                slotEl.textContent = '?';
                slotEl.classList.add('empty');
                slotEl.title = `Item desconocido: ${item.type}`;
                continue;
            }

            const iconImg = createItemIconImg(item.type);
            if (itemDef.rarity) slotEl.classList.add(`rarity-${itemDef.rarity}`);
            if (iconImg) slotEl.appendChild(iconImg);
            else slotEl.textContent = itemDef.icon;

            // Unidades de este hueco (los objetos iguales ya están agrupados en uno)
            const quantityEl = document.createElement('span');
            quantityEl.className = 'item-quantity';
            quantityEl.textContent = item.quantity;
            slotEl.appendChild(quantityEl);

            // Check if this item is equipped
            const isWeaponEquipped = gameState.player.equipped.weapon === item.type;
            const isShieldEquipped = gameState.player.equipped.shield === item.type;
            const isBodyEquipped = gameState.player.equipped.body === item.type;
            const isHeadEquipped = gameState.player.equipped.head === item.type ||
                gameState.player.equipped.boat === item.type ||
                gameState.player.equipped.ammunition === item.type ||
                ACCESSORY_SLOTS.some(s => gameState.player.equipped[s] === item.type);

            if (isWeaponEquipped || isShieldEquipped || isBodyEquipped || isHeadEquipped) {
                slotEl.classList.add('equipped');
            }

            // Update title for tooltips
            const equipStatus = (isWeaponEquipped || isShieldEquipped || isBodyEquipped || isHeadEquipped) ? ' [EQUIPADO]' : '';
            const rarityText = itemDef.rarity ? `\n${itemDef.rarityName}: ${itemDef.affixLines.join(', ')}`
                : itemDef.unique ? `\nÚnico: ${bonusText(itemDef.bonuses)}` : '';
            if (itemDef.unique) slotEl.classList.add('rarity-unique');
            slotEl.title = `${itemDef.name} ×${item.quantity}${equipStatus}${rarityText}\nSlot: ${actualIndex + 1}`;
        } else {
            slotEl.textContent = '-';
            slotEl.classList.add('empty');
            slotEl.title = `Espacio vacío (Slot ${actualIndex + 1})`;
        }
    }
}

/**
 * Update current map display
 */
function updateCurrentMap() {
    const currentMapEl = document.getElementById('currentMap');
    const currentMapIdEl = document.getElementById('currentMapId');

    if (currentMapEl) {
        currentMapEl.textContent = getMapDisplayName(gameState.currentMap);
    }

    if (currentMapIdEl) {
        currentMapIdEl.textContent = gameState.currentMap;
    }
}

/**
 * Nombre visible de un mapa: el de su JSON (js/world/maps) o, si no, el de las
 * definiciones antiguas. Con plain=true se quitan los emojis del principio.
 */
/**
 * Experiencia de descanso (idea de World of Warcraft): tramo azul en la barra de EXP hasta donde
 * llega la bolsa (la experiencia de cazar vale el doble mientras dure) y 💤 junto a la EXP.
 */
function updateRestUI(currentExp, expToNext) {
    const rest = Math.max(0, gameState.player?.restExp || 0);
    const width = rest > 0 ? barPercent(currentExp + rest, expToNext) + '%' : '0%';
    for (const id of ['miniRestBar', 'restBar']) {
        const el = document.getElementById(id);
        if (el) el.style.width = width;
    }
    const tip = rest > 0
        ? `💤 Descansado: tus próximos ${rest} de EXP cazando valen el doble`
        : 'Experiencia';
    const stat = document.querySelector('.exp-stat');
    if (stat) {
        stat.classList.toggle('rested', rest > 0);
        stat.title = tip;
    }
    const label = document.getElementById('restLabel');
    if (label) {
        label.hidden = rest <= 0;
        label.textContent = rest > 0 ? `💤 x2 (${rest})` : '';
        label.title = tip;
    }
}

export function getMapDisplayName(mapId, { plain = false } = {}) {
    let name = null;
    try { name = getStaticMap(mapId)?.name; } catch { /* mapa no estático */ }
    name = name || MAP_DEFINITIONS[mapId]?.name || mapId || '';
    if (plain) name = name.replace(/^[^\p{L}\p{N}]+/u, '').trim() || name;
    return name;
}

/** Nombre visible de la clase del jugador (id 'warrior' -> 'Guerrero') */
export function getClassDisplayName(classId) {
    if (!classId) return '-';
    return getClassData(classId)?.name || String(classId).charAt(0).toUpperCase() + String(classId).slice(1);
}

/**
 * Update minimap if visible
 */
function updateMinimap() {
    // This will be handled by the Minimap module
}

/**
 * Initialize UI event listeners
 */
export function initUI() {
    // Create context menu for inventory
    const contextMenu = document.createElement('div');
    contextMenu.id = 'context-menu';
    contextMenu.className = 'context-menu';
    document.body.appendChild(contextMenu);

    // Add click listeners to inventory slots for both desktop and mobile
    initInventoryListeners('#inventory'); // Desktop sidebar
    initInventoryListeners('.inventory-bottom .inventory'); // Mobile bottom

    // Close context menu when clicking elsewhere
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.context-menu')) {
            hideContextMenu();
        }
    });
    
    // Initialize inventory pagination
    initInventoryPagination();
}

/**
 * Initialize inventory pagination controls
 */
function initInventoryPagination() {
    // Add pagination controls after each inventory container
    const inventoryContainers = [
        document.querySelector('#inventory'),
        document.querySelector('.inventory-bottom .inventory')
    ];
    
    const totalPages = updateSlotsPerPage();
    
    inventoryContainers.forEach(container => {
        if (!container) return;
        
        // Create pagination controls container
        const paginationDiv = document.createElement('div');
        paginationDiv.className = 'inventory-pagination';
        paginationDiv.style.display = 'flex';
        paginationDiv.style.justifyContent = 'space-between';
        paginationDiv.style.alignItems = 'center';
        paginationDiv.style.marginTop = '5px';
        paginationDiv.style.padding = '5px';
        paginationDiv.style.background = 'rgba(0,0,0,0.3)';
        paginationDiv.style.borderRadius = '3px';
        paginationDiv.style.gap = '5px';
        
        // Previous button
        const prevBtn = document.createElement('button');
        prevBtn.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 4 L6 12 L16 20 Z"/></svg>';
        prevBtn.setAttribute('aria-label', 'Página anterior');
        prevBtn.className = 'inv-page-btn inv-prev-btn';
        prevBtn.style.background = '#4a5568';
        prevBtn.style.color = 'white';
        prevBtn.style.border = 'none';
        prevBtn.style.padding = '5px 10px';
        prevBtn.style.borderRadius = '3px';
        prevBtn.style.cursor = 'pointer';
        prevBtn.onclick = () => changeInventoryPage(-1);
        
        // Next button
        const nextBtn = document.createElement('button');
        nextBtn.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 4 L18 12 L8 20 Z"/></svg>';
        nextBtn.setAttribute('aria-label', 'Página siguiente');
        nextBtn.className = 'inv-page-btn inv-next-btn';
        nextBtn.style.background = '#4a5568';
        nextBtn.style.color = 'white';
        nextBtn.style.border = 'none';
        nextBtn.style.padding = '5px 10px';
        nextBtn.style.borderRadius = '3px';
        nextBtn.style.cursor = 'pointer';
        nextBtn.onclick = () => changeInventoryPage(1);
        
        paginationDiv.appendChild(prevBtn);
        paginationDiv.appendChild(nextBtn);
        
        // Insert after inventory container
        container.parentNode.insertBefore(paginationDiv, container.nextSibling);
    });
    
    // Actualizar estado inicial de botones
    updatePaginationButtons();
    
    // Añadir listener para resize de ventana
    window.addEventListener('resize', () => {
        updateInventory();
    });
}

/**
 * Update pagination buttons state
 */
function updatePaginationButtons() {
    const totalPages = Math.ceil(MAX_INVENTORY_SLOTS / currentSlotsPerPage);
    
    // Actualizar botones prev
    document.querySelectorAll('.inv-prev-btn').forEach(btn => {
        if (currentInventoryPage === 0) {
            btn.disabled = true;
            btn.style.opacity = '0.5';
            btn.style.cursor = 'not-allowed';
        } else {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
        }
    });
    
    // Actualizar botones next
    document.querySelectorAll('.inv-next-btn').forEach(btn => {
        if (currentInventoryPage >= totalPages - 1) {
            btn.disabled = true;
            btn.style.opacity = '0.5';
            btn.style.cursor = 'not-allowed';
        } else {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
        }
    });
}

/**
 * Change inventory page
 * @param {number} direction - Direction to change page (-1 for previous, 1 for next)
 */
function changeInventoryPage(direction) {
    const totalPages = updateSlotsPerPage();
    currentInventoryPage += direction;
    
    // Clamp to valid range
    if (currentInventoryPage < 0) currentInventoryPage = 0;
    if (currentInventoryPage >= totalPages) currentInventoryPage = totalPages - 1;
    
    // Update inventory display
    updateInventory();
    
    // Update pagination buttons state
    updatePaginationButtons();
}

/**
 * Initialize event listeners for a specific inventory section
 * @param {string} selector - CSS selector for the inventory container
 */
function initInventoryListeners(selector) {
    const inventoryContainer = document.querySelector(selector);
    if (!inventoryContainer) return;

    const slotElements = inventoryContainer.querySelectorAll('.item-slot');

    for (let i = 0; i < slotElements.length; i++) {
        const slotEl = slotElements[i];
        if (slotEl) {
            // Left click to equip/use (se ignora el click que sigue a una pulsación larga)
            let suppressNextClick = false;
            slotEl.addEventListener('click', (e) => {
                if (suppressNextClick) {
                    suppressNextClick = false;
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                const actualIndex = currentInventoryPage * currentSlotsPerPage + i;
                toggleEquipItem(actualIndex);
            });

            // Right click to open context menu (desktop only)
            slotEl.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                // En táctil (Android lanza contextmenu al mantener) manda el long-press propio
                if (e.pointerType === 'touch' || Date.now() - lastTouchAt < 1500) return;
                const actualIndex = currentInventoryPage * currentSlotsPerPage + i;
                const item = gameState.player.inventory[actualIndex];
                if (!item) return; // No menu for empty slots

                showContextMenu(e, actualIndex, item);
            });

            // Móvil: mantener pulsado muestra la descripción del objeto (el toque normal lo usa/equipa)
            let touchTimer;
            slotEl.addEventListener('touchstart', () => {
                lastTouchAt = Date.now();
                suppressNextClick = false;
                clearTimeout(touchTimer);
                touchTimer = setTimeout(() => {
                    const actualIndex = currentInventoryPage * currentSlotsPerPage + i;
                    const item = gameState.player.inventory[actualIndex];
                    if (item) {
                        suppressNextClick = true;
                        showItemInfo(item, actualIndex);
                    }
                }, LONG_PRESS_MS);
            }, { passive: true });

            const cancelLongPress = () => clearTimeout(touchTimer);
            slotEl.addEventListener('touchend', cancelLongPress);
            slotEl.addEventListener('touchmove', cancelLongPress, { passive: true });
            slotEl.addEventListener('touchcancel', cancelLongPress);
            // Si el inventario se repinta durante el toque (p. ej. al usar el objeto), el touchend
            // ya no llega a este slot: escuchar también en el documento para no abrir la ficha con un toque corto.
            document.addEventListener('touchend', cancelLongPress, { passive: true, capture: true });
            document.addEventListener('touchcancel', cancelLongPress, { passive: true, capture: true });
        }
    }
}

/**
 * Show context menu for inventory item
 * @param {Event} e - Mouse event
 * @param {number} slotIndex - Inventory slot index
 * @param {Object} item - Item data
 */
function showContextMenu(e, slotIndex, item) {
    const contextMenu = document.getElementById('context-menu');
    if (!contextMenu) return;

    // Clear previous items
    contextMenu.innerHTML = '';

    // Add actions based on item type
    const itemDef = ITEM_TYPES[item.type];
    
    // Use/Equip option
    const useOption = document.createElement('div');
    useOption.className = 'context-menu-item';
    
    if (itemDef.use === 'carpentry') {
        // El serrucho no se equipa: se usa para trabajar la madera
        useOption.innerHTML = '<span class="icon">🪚</span> Usar';
    } else if (itemDef.type === 'weapon' || itemDef.type === 'armor' || itemDef.type === 'tool' || itemDef.type === 'ammunition' || itemDef.type === 'accessory') {
        const isEquipped = gameState.player.equipped.ammunition === item.type ||
                          gameState.player.equipped.weapon === item.type ||
                          gameState.player.equipped.shield === item.type ||
                          gameState.player.equipped.body === item.type ||
                          gameState.player.equipped.head === item.type ||
                          gameState.player.equipped.boat === item.type ||
                          ACCESSORY_SLOTS.some(s => gameState.player.equipped[s] === item.type);
        
        useOption.innerHTML = isEquipped ? 
            '<span class="icon">📤</span> Desequipar' : 
            '<span class="icon">⚔️</span> Equipar';
    } else if (itemDef.companion === 'fairy') {
        // 🧚 Hada: llamarla o despedirla (js/systems/PlayerLight.js)
        useOption.innerHTML = gameState.player.fairyAway ?
            '<span class="icon">🧚</span> Llamar' : '<span class="icon">👋</span> Despedir';
    } else {
        useOption.innerHTML = '<span class="icon">✨</span> Usar';
    }
    
    useOption.addEventListener('click', () => {
        toggleEquipItem(slotIndex);
        hideContextMenu();
    });
    
    contextMenu.appendChild(useOption);

    // Info option: ver descripción y estadísticas
    const infoOption = document.createElement('div');
    infoOption.className = 'context-menu-item';
    infoOption.innerHTML = '<span class="icon">ℹ️</span> Ver descripción';
    infoOption.addEventListener('click', () => {
        hideContextMenu();
        showItemInfo(item, slotIndex);
    });
    contextMenu.appendChild(infoOption);

    // Drop option
    const dropOption = document.createElement('div');
    dropOption.className = 'context-menu-item';
    dropOption.innerHTML = '<span class="icon">🗑️</span> Tirar al suelo';
    dropOption.addEventListener('click', () => {
        requestDropItem(slotIndex, item);
        hideContextMenu();
    });
    
    contextMenu.appendChild(dropOption);

    // Position and show menu
    contextMenu.style.top = `${e.clientY}px`;
    contextMenu.style.left = `${e.clientX}px`;
    contextMenu.style.display = 'block';
}

/**
 * Hide context menu
 */
const LONG_PRESS_MS = 750;
let lastTouchAt = 0;

/**
 * Líneas de estadísticas de un objeto para la ficha de información
 * @param {Object} itemDef - Definición en ITEM_TYPES
 * @returns {string[]}
 */
export function getItemInfoLines(itemDef) {
    const lines = [];
    if (itemDef.rarity) lines.push(`Rareza: ${itemDef.rarityName}`, ...itemDef.affixLines);
    if (itemDef.damage) lines.push(`Daño: +${itemDef.damage}`);
    if (itemDef.defense) lines.push(`Defensa: +${itemDef.defense}`);
    if (itemDef.range) lines.push(`Alcance: ${itemDef.range}`);
    if (itemDef.value) lines.push(`Valor: ${itemDef.value} oro`);
    return lines;
}

/**
 * Mostrar una ficha con nombre, descripción y estadísticas del objeto
 * @param {Object} item - Objeto del inventario ({ type, quantity })
 */
/**
 * Tirar al suelo el objeto de una casilla (pide cantidad si es un montón)
 * @param {number} slotIndex - Casilla del inventario
 * @param {Object} item - Objeto del inventario
 */
function requestDropItem(slotIndex, item) {
    if (item.quantity > 1) {
        showQuantityPrompt(slotIndex, item);
    } else {
        // Import dropItem dynamically to avoid circular dependencies
        import('../systems/Inventory.js').then(({ dropItem }) => {
            dropItem(slotIndex);
        });
    }
}

/**
 * @param {number} [slotIndex] - Casilla del inventario; si se indica, la ficha muestra el botón «Tirar»
 */
export function showItemInfo(item, slotIndex) {
    const itemDef = item && ITEM_TYPES[item.type];
    if (!itemDef) return;

    let overlay = document.getElementById('itemInfoOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'itemInfoOverlay';
        overlay.className = 'item-info-overlay';
        overlay.innerHTML = `
            <div class="item-info-card" role="dialog" aria-modal="true" aria-labelledby="itemInfoName">
                <div class="item-info-header">
                    <span class="item-info-icon"></span>
                    <h4 id="itemInfoName" class="item-info-name"></h4>
                </div>
                <p class="item-info-desc"></p>
                <ul class="item-info-stats"></ul>
                <div class="item-info-actions">
                    <button type="button" class="item-info-drop">Tirar</button>
                    <button type="button" class="item-info-close">Cerrar</button>
                </div>
            </div>`;
        overlay.addEventListener('click', (e) => {
            if (e.target.closest('.item-info-drop')) {
                const index = overlay._slotIndex;
                const current = gameState.player.inventory[index];
                hideItemInfo();
                // Solo si la casilla sigue teniendo el mismo objeto que se mostró
                if (current && current.type === overlay._itemType) requestDropItem(index, current);
                return;
            }
            if (e.target === overlay || e.target.closest('.item-info-close')) hideItemInfo();
        });
        document.body.appendChild(overlay);
    }

    const iconEl = overlay.querySelector('.item-info-icon');
    iconEl.textContent = '';
    const iconImg = createItemIconImg(item.type);
    if (iconImg) iconEl.appendChild(iconImg);
    else iconEl.textContent = itemDef.icon || '';

    const equipped = Object.values(gameState.player.equipped || {}).includes(item.type);
    overlay.querySelector('.item-info-name').textContent =
        itemDef.name + (item.quantity > 1 ? ` ×${item.quantity}` : '') + (equipped ? ' [equipado]' : '');
    overlay.querySelector('.item-info-desc').textContent = itemDef.description || 'Sin descripción.';
    overlay.querySelector('.item-info-name').style.color = itemDef.rarityColor || '';
    // La descripción del objeto base (las propiedades ya salen en la lista)
    if (itemDef.rarity) overlay.querySelector('.item-info-desc').textContent = ITEM_TYPES[itemDef.baseId]?.description || itemDef.rarityName;

    const statsEl = overlay.querySelector('.item-info-stats');
    statsEl.textContent = '';
    for (const line of getItemInfoLines(itemDef)) {
        const li = document.createElement('li');
        li.textContent = line;
        statsEl.appendChild(li);
    }
    statsEl.style.display = statsEl.children.length ? '' : 'none';

    const canDrop = Number.isInteger(slotIndex) && slotIndex >= 0;
    overlay._slotIndex = canDrop ? slotIndex : -1;
    overlay._itemType = item.type;
    overlay.querySelector('.item-info-drop').style.display = canDrop ? '' : 'none';

    overlay.style.display = 'flex';
}

export function hideItemInfo() {
    const overlay = document.getElementById('itemInfoOverlay');
    if (overlay) overlay.style.display = 'none';
}

function hideContextMenu() {
    const contextMenu = document.getElementById('context-menu');
    if (contextMenu) {
        contextMenu.style.display = 'none';
    }
}

/**
 * Show prompt for quantity selection
 * @param {number} slotIndex - Inventory slot index
 * @param {Object} item - Item data
 */
function showQuantityPrompt(slotIndex, item) {
    // Create modal elements if they don't exist
    let modal = document.getElementById('quantity-modal');
    let backdrop = document.getElementById('modal-backdrop');
    
    if (!modal) {
        backdrop = document.createElement('div');
        backdrop.id = 'modal-backdrop';
        backdrop.className = 'modal-backdrop';
        document.body.appendChild(backdrop);
        
        modal = document.createElement('div');
        modal.id = 'quantity-modal';
        modal.className = 'quantity-modal';
        modal.innerHTML = `
            <h3 class="quantity-modal-title">¿Cuántas unidades quieres tirar?</h3>
            <div class="quantity-modal-input">
                <input type="number" id="quantity-input" min="1" value="1" inputmode="numeric">
                <button type="button" class="quantity-modal-btn all">Todas</button>
            </div>
            <div class="quantity-modal-buttons">
                <button class="quantity-modal-btn cancel">Cancelar</button>
                <button class="quantity-modal-btn confirm">Tirar</button>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add event listeners
        const cancelBtn = modal.querySelector('.cancel');
        cancelBtn.addEventListener('click', hideQuantityPrompt);
        
        backdrop.addEventListener('click', hideQuantityPrompt);
    }
    
    const itemName = ITEM_TYPES[item.type]?.name || item.name || 'objeto';
    modal.querySelector('.quantity-modal-title').textContent = `¿Cuántas unidades de ${itemName} quieres tirar? (tienes ${item.quantity})`;

    // Set up the quantity input
    const quantityInput = document.getElementById('quantity-input');
    quantityInput.max = item.quantity;
    quantityInput.value = 1;
    modal.querySelector('.all').onclick = () => { quantityInput.value = item.quantity; };
    
    // Set up confirm button (onclick para no acumular listeners de tiradas anteriores)
    const confirm = () => {
        const quantity = Math.min(item.quantity, parseInt(quantityInput.value, 10));
        if (quantity > 0) {
            hideQuantityPrompt();
            // Import dropItem dynamically to avoid circular dependencies
            import('../systems/Inventory.js').then(({ dropItem }) => dropItem(slotIndex, quantity));
        }
    };
    modal.querySelector('.confirm').onclick = confirm;
    quantityInput.onkeydown = e => {
        if (e.key === 'Enter') { e.preventDefault(); confirm(); }
        else if (e.key === 'Escape') hideQuantityPrompt();
        e.stopPropagation(); // que las teclas no muevan al personaje
    };
    
    // Show the modal
    backdrop.style.display = 'block';
    modal.style.display = 'flex';
    quantityInput.focus();
    quantityInput.select();
}

/**
 * Hide quantity prompt
 */
function hideQuantityPrompt() {
    const modal = document.getElementById('quantity-modal');
    const backdrop = document.getElementById('modal-backdrop');
    
    if (modal) modal.style.display = 'none';
    if (backdrop) backdrop.style.display = 'none';
}

/**
 * Add message to chat
 * @param {string} type - Message type ('system', 'player', or 'npc')
 * @param {string} message - Message content
 */
export function addChatMessage(type, message) {
    const chatLog = document.getElementById('chatLog');
    if (!chatLog) return;

    let prefix = 'Sistema';
    if (type === 'player') prefix = 'Jugador';
    else if (type === 'npc') prefix = 'NPC';

    const p = document.createElement('p');
    p.innerHTML = `<span class="${type}">${prefix}:</span> ${message}`;
    chatLog.appendChild(p);
    chatLog.scrollTop = chatLog.scrollHeight;
}

/** Atributos del personaje con el bonus de los accesorios únicos equipados (panel Personaje) */
const ATTR_ROWS = [['strength', 'charStr'], ['dexterity', 'charDex'], ['intelligence', 'charInt'], ['constitution', 'charCon'], ['charisma', 'charCha']];
function updateAttributesPanel() {
    const attrs = effectiveAttributes(gameState.player);
    for (const [k, id] of ATTR_ROWS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const a = attrs[k];
        el.textContent = a.bonus ? `${a.total} (+${a.bonus})` : String(a.total);
        el.classList.toggle('stat-boosted', a.bonus > 0);
    }
    const def = document.getElementById('charAccDefense');
    if (def) {
        def.parentElement.style.display = attrs.defense ? '' : 'none';
        def.textContent = `+${attrs.defense}%`;
    }
}
