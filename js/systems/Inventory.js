/**
 * Inventory.js
 * Sistema de gestión de inventario
 */

import { toggleFairy, isNewbie, FAIRY_MAX_LEVEL } from './PlayerLight.js';
import { CONFIG } from '../config.js';
import { gameState } from '../state.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { equipmentAffixes } from './ItemRarity.js';
import { TILES } from '../world/TileTypes.js';
import { isVessel, getVesselBonus, boardVessel, leaveVessel } from './Boat.js';
import { addChatMessage, updateUI } from '../ui/UI.js';
import { addSpellToPlayer, castSpell, canLearnSpell } from './MagicSystem.js';
import { audioManager } from './AudioManager.js';
import { requestGroundDrop } from './GroundSmelted.js';
import { inventoryToServer, equipmentToServer } from './CharacterFormat.js';
import { useTransformItem } from './Shapeshift.js';
import { canEquipItem, canUseSpell } from './Classes.js';

const { MAX_INVENTORY_SLOTS } = CONFIG;

/** Unidades máximas en un hueco para objetos no apilables por definición (espadas, escudos...) */
export const DEFAULT_STACK = 9999;

/** Unidades por hueco: los objetos iguales siempre se agrupan en el mismo hueco */
export function maxStackOf(itemDef) {
    return itemDef?.stackable ? Math.max(1, itemDef.maxStack || DEFAULT_STACK) : DEFAULT_STACK;
}

/**
 * Añade objetos al inventario agrupando los iguales en un solo hueco
 * (dos espadas = un hueco «Espada ×2»). Si no caben todas, no añade ninguna.
 * @param {string} itemType - Type of item to add
 * @param {number} quantity - Quantity to add
 * @returns {boolean} True if item was added successfully
 */
export function addItemToInventory(itemType, quantity = 1) {
    const itemDef = ITEM_TYPES[itemType];
    if (!itemDef || !(quantity > 0)) return false;
    const inv = gameState.player.inventory;
    const cap = maxStackOf(itemDef);

    // ¿Cabe? Hueco libre en los montones del mismo tipo + huecos vacíos
    const room = inv.filter(it => it.type === itemType).reduce((n, it) => n + Math.max(0, cap - it.quantity), 0);
    const free = Math.max(0, MAX_INVENTORY_SLOTS - inv.length);
    if (room + free * cap < quantity) return false; // Inventario lleno

    let left = quantity;
    for (const it of inv) {
        if (left <= 0) break;
        if (it.type !== itemType || it.quantity >= cap) continue;
        const add = Math.min(left, cap - it.quantity);
        it.quantity += add;
        left -= add;
    }
    while (left > 0) {
        const add = Math.min(left, cap);
        inv.push({ type: itemType, name: itemDef.name, quantity: add, icon: itemDef.icon, stackable: itemDef.stackable });
        left -= add;
    }
    return true;
}

/**
 * Use or equip item
 * @param {number} slotIndex - Index of the item in inventory
 */
export function toggleEquipItem(slotIndex) {
    const item = gameState.player.inventory[slotIndex];
    if (!item) return;

    const itemDef = ITEM_TYPES[item.type];
    if (!itemDef) return;

    // Los fantasmas no pueden usar consumibles ni equiparse items
    if (gameState.player.isGhost) {
        if (itemDef.type === 'consumable' || itemDef.type === 'weapon' || itemDef.type === 'armor' || itemDef.type === 'tool' || itemDef.type === 'ammunition' || itemDef.type === 'companion') {
            addChatMessage('system', '👻 Los fantasmas no pueden usar items ni equiparse objetos.');
            return;
        }
    }

    // Handle consumables (potions, etc.)
    if (itemDef.type === 'consumable') {
        useConsumable(slotIndex);
        return;
    }

    // Herramientas de construcción (serrucho): abren la lista de lo que se puede construir
    if (itemDef.use === 'carpentry') {
        Promise.all([
            import('../ui/CarpentryMenu.js'), import('./Skills.js'), import('./WorkState.js'), import('../api/SocketClient.js')
        ]).then(([menu, skills, work, sc]) => {
            menu.showCarpentryMenu({
                gainSkill: skills.gainSkillExperience,
                addItem: addItemToInventory,
                notify: msg => addChatMessage('system', msg),
                socket: sc.default?.socket,
                onChange: () => updateUI(),
                // Animación corta de serrar al construir
                onWork: () => work.startWork({ tool: 'CARPENTER_SAW', resource: 'wood' }, 1500)
            });
        });
        return;
    }

    // Handle equipment (weapons, armor, tools) y el hada acompañante (llamarla / despedirla)
    if (itemDef.type === 'weapon' || itemDef.type === 'armor' || itemDef.type === 'tool' || itemDef.type === 'ammunition' || itemDef.type === 'companion') {
        equipItem(slotIndex);
        return;
    }
    
    // Handle spell books
    if (itemDef.type === 'spell') {
        useSpellBook(slotIndex);
        return;
    }

    // Other item types
    addChatMessage('system', '❌ No puedes usar este item.');
}

/**
 * Use consumable item
 * @param {number} slotIndex - Index of the item in inventory
 */
export function useConsumable(slotIndex) {
    const item = gameState.player.inventory[slotIndex];
    if (!item) return;

    const itemDef = ITEM_TYPES[item.type];
    if (!itemDef || itemDef.type !== 'consumable') return;

    // Play potion/bottle sound
    audioManager.play('inventory/useBottleOrPotion', 'inventory');

    // Misión de bienvenida: paso «usa una poción» (lo valida y recompensa el servidor)
    if (gameState.isOnline && (itemDef.effect === 'heal_hp' || itemDef.effect === 'heal_mana')) {
        import('../api/SocketClient.js').then(({ default: socketClient }) => socketClient.tutorialAction('use_potion'));
    }

    // Apply consumable effect
    switch (itemDef.effect) {
        case 'heal_hp': {
            const hpBefore = gameState.player.hp;
            gameState.player.hp = Math.min(gameState.player.hp + itemDef.value, gameState.player.maxHp);
            const hpHealed = gameState.player.hp - hpBefore;
            addChatMessage('system', `💚 Has usado ${itemDef.name}! +${hpHealed} HP`);
            break;
        }

        case 'heal_mana': {
            const manaBefore = gameState.player.mana;
            gameState.player.mana = Math.min(gameState.player.mana + itemDef.value, gameState.player.maxMana);
            const manaRestored = gameState.player.mana - manaBefore;
            addChatMessage('system', `💙 Has usado ${itemDef.name}! +${manaRestored} Mana`);
            break;
        }

        case 'cure_poison':
            addChatMessage('system', `💚 Has usado ${itemDef.name}! Veneno curado`);
            gameState.player.poisoned = false;
            // Online el veneno lo aplica el servidor: pedirle que lo cure
            if (gameState.isOnline) {
                import('../api/SocketClient.js').then(({ default: socketClient }) => {
                    socketClient.cureStatus('poisoned');
                });
            }
            break;
            
        case 'cast_spell': {
            // Lanza un hechizo desde un pergamino
            if (itemDef.spellKey) {
                addChatMessage('system', `📜 Has usado ${itemDef.name}!`);
                // No consume maná al usar el pergamino
                const target = { isPlayer: true }; // Por defecto se lanza sobre uno mismo
                // Aquí podríamos implementar selección de objetivo
                castSpell(itemDef.spellKey, target);
            } else {
                addChatMessage('system', '❌ Error: Pergamino sin hechizo definido');
            }
            break;
        }

        case 'transform': {
            // 🪶 Alas → pardela (cualquier clase); no se gastan: usarlas otra vez devuelve la forma normal
            const msg = useTransformItem(gameState.player, String(item.type).split('~')[0]);
            if (msg) addChatMessage('system', msg);
            break;
        }

        default:
            addChatMessage('system', `✨ Has usado ${itemDef.name}!`);
    }

    if (itemDef.reusable) { updateUI(); return; }

    // Consume one item
    item.quantity--;

    // Remove from inventory if quantity reaches 0
    if (item.quantity <= 0) {
        gameState.player.inventory.splice(slotIndex, 1);
    }

    // Update UI after using consumable
    updateUI();
}

/**
 * Equip/unequip weapon or armor
 * @param {number} slotIndex - Index of the item in inventory
 */
export function equipItem(slotIndex) {
    const item = gameState.player.inventory[slotIndex];
    if (!item) return;

    const itemDef = ITEM_TYPES[item.type];
    if (!itemDef) return;

    // 🧚 Hada acompañante: equiparla la llama o la despide (sigue en el inventario)
    if (itemDef.companion === 'fairy') {
        if (!isNewbie(gameState.player)) {
            addChatMessage('system', `🧚 Tu hada solo acompaña a los novatos (hasta nivel ${FAIRY_MAX_LEVEL}).`);
            return;
        }
        const out = toggleFairy(gameState.player);
        addChatMessage('system', out ? `🧚 ${itemDef.name} revolotea a tu alrededor.` : `🧚 Has despedido a tu ${itemDef.name.toLowerCase()}.`);
        updateUI();
        return;
    }

    // Determine equipment slot
    const equipSlot = itemDef.slot;
    if (!equipSlot) {
        addChatMessage('system', '❌ Este item no se puede equipar.');
        return;
    }

    // Check if already equipped
    const currentlyEquipped = gameState.player.equipped[equipSlot];

    if (equipSlot === 'boat') {
        // ⛵ Equipar = montarse (al borde del agua); desequipar = bajarse (junto a la orilla)
        const res = currentlyEquipped === item.type ? leaveVessel() : boardVessel(item.type);
        addChatMessage('system', res.message);
        if (res.ok) audioManager.play('inventory/equipTool', 'inventory');
    } else if (currentlyEquipped === item.type) {
        // Unequip
        gameState.player.equipped[equipSlot] = null;
        addChatMessage('system', `📤 Has desequipado: ${itemDef.name}`);
    } else if (!canEquipItem(gameState.player.class, item.type)) {
        // Armadura pesada solo para las clases que pueden llevarla (el servidor la rechaza igual)
        addChatMessage('system', `🛡️ Tu clase no puede llevar armadura pesada (${itemDef.name}).`);
        return;
    } else {
        // Play equipment sound based on slot type
        if (equipSlot === 'head' || equipSlot === 'body' || equipSlot === 'shield') {
            audioManager.play('inventory/equipArmor', 'inventory');
        } else {
            audioManager.play('inventory/equipTool', 'inventory');
        }

        // Equip (replace if something else was equipped)
        if (currentlyEquipped) {
            const oldItemDef = ITEM_TYPES[currentlyEquipped];
            addChatMessage('system', `📤 ${oldItemDef.name} reemplazado por ${itemDef.name}`);
        } else {
            addChatMessage('system', `⚔️ Has equipado: ${itemDef.name}`);
        }
        gameState.player.equipped[equipSlot] = item.type;
        // Al empuñar un arco, si llevas flechas y no tienes munición equipada, se equipan solas
        if (equipSlot === 'weapon' && itemDef.ranged && !gameState.player.equipped.ammunition &&
            gameState.player.inventory.some(i => i.type === 'ARROW' && i.quantity > 0)) {
            gameState.player.equipped.ammunition = 'ARROW';
            addChatMessage('system', `🏹 Has equipado: ${ITEM_TYPES.ARROW.name}`);
        }
    }

    // Online: el servidor decide si el ataque es a distancia según el arma que tiene guardada;
    // se la mandamos ya (sin esperar al guardado de cada 5 s) para que el arco valga al instante
    if (equipSlot === 'weapon' && gameState.isOnline) {
        const inv = inventoryToServer(gameState.player.inventory), eq = equipmentToServer(gameState.player.equipped);
        import('../api/SocketClient.js').then(({ default: socketClient }) => socketClient.updateStats(null, inv, eq));
    }

    // Update UI after equipping/unequipping
    updateUI();
}

/**
 * Drop item from inventory to the ground
 * @param {number} slotIndex - Index of the item in inventory
 * @param {number} quantity - Quantity to drop (defaults to all)
 * @returns {boolean} True if item was dropped successfully
 */
export function dropItem(slotIndex, quantity = null) {
    const item = gameState.player.inventory[slotIndex];
    if (!item) return false;

    // La barca va ligada al personaje (se construye una vez): no se tira
    if (isVessel(item.type)) {
        addChatMessage('system', '⛵ No puedes tirar tus embarcaciones.');
        return false;
    }

    // If quantity is null, drop all
    if (quantity === null) {
        quantity = item.quantity;
    }
    
    // Don't drop more than we have
    quantity = Math.min(quantity, item.quantity);
    if (quantity <= 0) return false;

    // Modo online: lo tira el servidor para poder devolverlo al recogerlo (no acepta objetos sin origen)
    if (requestGroundDrop(item.type, quantity)) return true;

    // Create object on ground at player position
    gameState.objects.push({
        type: 'item',
        x: gameState.player.x,
        y: gameState.player.y,
        itemType: item.type,
        quantity: quantity,
        thrownByMe: true // el hada no recoge lo que tira su dueño
    });

    // Reduce quantity in inventory
    item.quantity -= quantity;
    
    // Remove from inventory if quantity reaches 0
    if (item.quantity <= 0) {
        gameState.player.inventory.splice(slotIndex, 1);
        // Si ya no te queda ninguna, se desequipa
        if (!gameState.player.inventory.some(it => it.type === item.type)) {
            const eq = gameState.player.equipped || {};
            for (const k of Object.keys(eq)) if (eq[k] === item.type) eq[k] = null;
        }
    }

    // Get item definition for the message
    const itemDef = ITEM_TYPES[item.type];
    const itemName = itemDef ? itemDef.name : 'Item';
    
    // Message
    addChatMessage('system', `🗑️ Has tirado ${quantity}x ${itemName} al suelo`);
    
    // Update UI
    updateUI();
    
    return true;
}

/**
 * Get total quantity of an item type in inventory
 * @param {string} itemType - Type of item to count
 * @returns {number} Total quantity of the item type
 */
export function getItemQuantity(itemType) {
    let total = 0;
    for (const item of gameState.player.inventory) {
        if (item.type === itemType) {
            total += item.quantity;
        }
    }
    return total;
}

/**
 * Check if player has ammunition equipped
 * @returns {boolean} True if ammunition is equipped
 */
export function hasAmmunitionEquipped() {
    return gameState.player.equipped.ammunition !== null;
}

/**
 * Check if player has a ranged weapon equipped
 * @returns {boolean} True if ranged weapon is equipped
 */
export function hasRangedWeaponEquipped() {
    const weapon = gameState.player.equipped.weapon;
    if (!weapon) return false;

    const weaponDef = ITEM_TYPES[weapon];
    return weaponDef && weaponDef.ranged;
}

/**
 * Get equipped weapon damage bonus
 * @returns {number} Damage bonus from equipped weapon
 */
export function getEquippedWeaponDamage() {
    // Bonus que SE SUMA al daño base (antes lo sustituía y comprar un arma empeoraba al jugador).
    // Misma escala que el servidor (calima-online-server/src/config/balance.js): Espada +6, Espada de hierro +10.
    const weapon = gameState.player.equipped.weapon;
    const weaponDef = weapon ? ITEM_TYPES[weapon] : null;
    const weaponBonus = weaponDef && weaponDef.damage ? Math.floor(weaponDef.damage / 2.5) : 0;
    // ⛵ Ataque extra de la embarcación equipada (Carabela, Nao, Barco pirata)
    // + Fuerza de los objetos con rareza (ItemRarity.js), igual que el servidor
    return weaponBonus + getVesselBonus().attack + equipmentAffixes(gameState.player.equipped).str;
}

/**
 * % de reducción del daño recibido por escudo, armadura y casco (defensa / 2, máximo 45%)
 * @returns {number} Porcentaje de reducción
 */
export function getEquippedArmorDefense() {
    const { shield, body, head } = gameState.player.equipped;
    let total = 0;
    for (const id of [shield, body, head]) {
        const def = id ? ITEM_TYPES[id] : null;
        if (def && def.defense) total += Math.round(def.defense / 2);
    }
    // Defensa de los objetos con rareza: dentro del mismo tope (como el servidor)
    total += equipmentAffixes(gameState.player.equipped).def;
    // ⛵ La defensa de la embarcación se suma aparte (no cuenta en el tope de la armadura)
    return Math.min(45, total) + getVesselBonus().defense;
}

/**
 * Usar un libro de hechizos para aprender el hechizo
 * @param {number} slotIndex - Índice del item en el inventario
 */
export function useSpellBook(slotIndex) {
    const item = gameState.player.inventory[slotIndex];
    if (!item) return;

    const itemDef = ITEM_TYPES[item.type];
    if (!itemDef || itemDef.type !== 'spell' || !itemDef.spellKey) return;
    
    if (!canLearnSpell(itemDef.spellKey, gameState.player.class)) {
        addChatMessage('system', '📖 Solo un Pastor puede aprender este hechizo.');
        return;
    }
    if (!canUseSpell(gameState.player.class, itemDef.spellKey)) {
        addChatMessage('system', '📖 Tu clase no puede usar este hechizo: solo las clases mágicas.');
        return;
    }

    // Intentar aprender el hechizo
    const success = addSpellToPlayer(itemDef.spellKey);
    
    if (success) {
        addChatMessage('system', `📖 ¡Has aprendido el hechizo ${itemDef.name.replace('Libro: ', '')}!`);
        
        // Eliminar el libro del inventario (se consume al aprender)
        gameState.player.inventory.splice(slotIndex, 1);
    } else {
        addChatMessage('system', '📖 Ya conoces este hechizo.');
    }
    
    // Actualizar interfaz
    updateUI();
}
