/**
 * Combat.js
 * Sistema de combate del juego
 */

import { getClassData } from './Classes.js';
import { fairyShield } from './FairyHelper.js';
import { gameState } from '../state.js';
import { ENEMY_STATS, rollEnemyLoot } from '../entities/EnemyTypes.js';
import { addItemToInventory, getEquippedWeaponDamage, getEquippedArmorDefense, hasAmmunitionEquipped, hasRangedWeaponEquipped, getItemQuantity } from './Inventory.js';
import { isVessel } from './Boat.js';
import { isServerGroundItem } from './GroundSmelted.js';
import { ITEM_TYPES } from './ItemTypes.js';
import { CONFIG } from '../config.js';
import { addChatMessage, updateUI } from '../ui/UI.js';
import { setPlayerAnimationState } from '../core/Renderer.js';
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { isWalkable } from '../world/MapGenerator.js';
import { addExp } from './Experience.js';
import { audioManager } from './AudioManager.js';
import { sfx } from './GameSfx.js';
import { notifyEnemyAttack } from '../graphics/renderers/EnemyAnimator.js';
import { playerMeleeDamage, effectiveStats, applyArmor, applyNpcDefense } from './OfflineBalance.js';
import { equipmentAffixes } from './ItemRarity.js';
import { getVesselBonus } from './Boat.js';

/**
 * Handle player attack interaction
 * @param {Object} enemy - Enemy being attacked
 */
export function playerAttack(enemy) {
    // Set attacking animation
    setPlayerAnimationState('attacking');

    // Play attack sound based on equipped weapon
    if (gameState.player.equipped.weapon) {
        audioManager.play('battle/attackSword', 'battle');
    } else {
        audioManager.play('battle/attackPunch', 'battle');
    }

    // Esquiva y defensa del monstruo (como el servidor: applyNpcDefense)
    const hit = applyNpcDefense(calculatePlayerDamage(), ENEMY_STATS[enemy.type], { level: gameState.player.level });
    if (hit.missed) {
        sfx('miss');
        addChatMessage('player', `¡El ${enemy.type} esquiva tu ataque!`);
        return;
    }
    const damage = hit.damage;
    enemy.hp -= damage;
    // El hada de los novatos ataca también a lo que ataca el jugador (FairyHelper.js)
    gameState.player.lastAttackedEnemy = { enemy, at: Date.now() };
    addChatMessage('player', `¡Atacas al ${enemy.type} causando ${damage} de daño!`);

    // Check if enemy died
    if (enemy.hp <= 0) {
        handleEnemyDeath(enemy);
    }
}

/**
 * Handle enemy attack on player
 * @param {Object} enemy - Enemy attacking
 */
export function enemyAttack(enemy) {
    if (gameState.player) notifyEnemyAttack(enemy, gameState.player.x, gameState.player.y);
    // Play enemy attack sound
    const enemySoundKey = audioManager.getEnemySound(enemy.type);
    audioManager.play(enemySoundKey, 'enemies');

    // 🎭 Clases frágiles (Trampantojo) reciben más daño (como CLASS_DAMAGE_TAKEN del servidor)
    // (la clase ya se aplica en calculateEnemyDamage con applyArmor, igual que el servidor)
    // 🧚 Hada de defensa (novatos): para parte del golpe
    const damage = fairyShield(gameState.player, calculateEnemyDamage(enemy));
    gameState.player.hp -= damage;
    sfx(damage > 0 ? 'hurt' : 'miss');

    if (gameState.player.hp < 0) gameState.player.hp = 0;

    addChatMessage('system', `¡Un ${enemy.type} te ataca causando ${damage} de daño!`);
    updateUI(); // Update UI after taking damage

    // Check if player died
    if (gameState.player.hp === 0 && !gameState.player.isGhost) {
        // Player dies - enter ghost mode
        enterGhostMode();
    }
}

/**
 * Enter ghost mode when player dies
 * @param {object} killedBy - Entidad que mató al jugador (opcional)
 */
export function enterGhostMode(killedBy = null) {
    console.log('💀 Entrando en modo fantasma - reproduciendo sonido de muerte');
    
    // Reproducir sonido de muerte
    audioManager.play('battle/death', 'battle');

    gameState.player.isGhost = true;

    // Drop all items to the ground
    // (online los tira el servidor al suelo compartido y manda player_died con lo que te queda)
    if (!isServerGroundItem('any')) dropAllPlayerItems();
    
    // Si fue matado por un guardia, reducir criminalidad (justicia)
    if (killedBy && killedBy.type === 'guard' && gameState.player.criminalStatus > 0) {
        import('./Factions.js').then(({ reduceCriminalPoints, getCriminalStatusText }) => {
            const oldStatus = gameState.player.criminalStatus;
            const oldStatusText = getCriminalStatusText(oldStatus);
            
            // Reducir 30 puntos por muerte a manos de la justicia
            reduceCriminalPoints(gameState.player, 30);
            
            const newStatusText = getCriminalStatusText(gameState.player.criminalStatus);
            
            addChatMessage('system', `⚖️ La guardia te ha impartido justicia: -30 puntos criminales`);
            addChatMessage('system', `⚖️ Status: ${oldStatusText} (${oldStatus}) → ${newStatusText} (${gameState.player.criminalStatus})`);
            
            if (gameState.player.criminalStatus < 50 && oldStatus >= 50) {
                addChatMessage('system', '✅ Ya no eres un criminal. Los guardias dejarán de atacarte.');
            }
        });
    }

    addChatMessage('system', '💀 ¡Has muerto! Ahora eres un fantasma.');
    // addChatMessage('system', '👻 Como fantasma puedes caminar, usar teletransportadores y hablar con sacerdotes.');
    addChatMessage('system', '⛪ Busca un sacerdote para resucitarte y recuperar tus objetos.');
}

/**
 * El servidor ha decidido la muerte (vida 0 en el servidor) y ha tirado tus objetos al suelo compartido.
 * @param {{inventory: Array, dropped: number, x: number, y: number}} data
 * @param {Function} fromServer convierte el inventario del servidor al del juego
 */
export function handleServerDeath(data, fromServer) {
    if (!gameState.player.isGhost) enterGhostMode();
    gameState.player.hp = 0;
    if (Array.isArray(data?.inventory)) gameState.player.inventory = fromServer(data.inventory);
    const boat = gameState.player.equipped?.boat || null;
    gameState.player.equipped = { weapon: null, shield: null, ammunition: null, body: null, head: null, ...(boat ? { boat } : {}) };
    if (data?.dropped > 0) addChatMessage('system', `📦 Tus objetos (${data.dropped}) han caído al suelo en (${data.x}, ${data.y}).`);
    updateUI();
}

/**
 * Convert bot to ghost and drop all items
 * @param {Object} bot - Bot that died
 */
export function botEnterGhostMode(bot) {
    // Reproducir sonido de muerte
    audioManager.play('battle/death', 'battle');

    bot.isGhost = true;
    bot.hp = bot.maxHp; // Fantasmas tienen HP completo pero no pueden ser atacados
    
    // Drop all bot items
    dropAllBotItems(bot);
    
    // addChatMessage('system', `💀 ${bot.name} ha muerto y se ha convertido en fantasma.`); // Comentado para no hacer spam
}

/**
 * Drop all bot items to the ground at bot's position
 * @param {Object} bot - Bot whose items to drop
 */
function dropAllBotItems(bot) {
    const botX = bot.x;
    const botY = bot.y;
    const currentMap = bot.currentMap;
    
    console.log(`📦 dropAllBotItems llamado para ${bot.name}:`);
    console.log(`  - Inventario:`, bot.inventory);
    console.log(`  - Equipamiento:`, bot.equipment);
    
    let itemsDropped = 0;
    const allItems = [];

    // Recopilar todos los items del inventario del bot
    if (bot.inventory && bot.inventory.length > 0) {
        console.log(`  📋 Procesando ${bot.inventory.length} items del inventario`);
        bot.inventory.forEach(item => {
            if (item && item.type) {
                console.log(`    - ${item.type} x${item.quantity}`);
                allItems.push({
                    type: item.type,
                    quantity: item.quantity,
                    equippedSlot: null
                });
            }
        });
    } else {
        console.log(`  ⚠️ Bot no tiene inventario o está vacío`);
    }

    // NOTA: bot.equipment contiene sprites visuales (weaponHammer, helmetFull)
    // NO items de ITEM_TYPES, así que NO se droppean
    // Solo se droppea el inventario que sí contiene items válidos de ITEM_TYPES
    console.log(`  ℹ️ Equipamiento visual (no dropeado): ${bot.equipment ? Object.keys(bot.equipment).length + ' slots' : 'ninguno'}`);
    
    console.log(`  📦 Total items a dropear: ${allItems.length}`);

    // Dropear cada item en una posición diferente alrededor del bot
    allItems.forEach((item, index) => {
        // Calcular posición aleatoria en un radio de 2 casillas alrededor del bot
        const offsetX = Math.floor(Math.random() * 5) - 2; // -2 a +2
        const offsetY = Math.floor(Math.random() * 5) - 2; // -2 a +2
        const dropX = botX + offsetX;
        const dropY = botY + offsetY;

        // Verificar que la posición es válida (dentro del mapa y caminable)
        const isValidDrop = dropX >= 0 && dropX < CONFIG.MAP_WIDTH && 
                           dropY >= 0 && dropY < CONFIG.MAP_HEIGHT &&
                           isWalkable(gameState.map, dropX, dropY);

        const finalX = isValidDrop ? dropX : botX;
        const finalY = isValidDrop ? dropY : botY;

        // Añadir a droppedItems para persistencia
        const droppedItem = {
            type: item.type,
            quantity: item.quantity,
            x: finalX,
            y: finalY,
            map: currentMap,
            droppedByBot: true,
            botName: bot.name,
            dropTime: Date.now(),
            equippedSlot: item.equippedSlot
        };
        gameState.droppedItems.push(droppedItem);
        
        // Añadir también a objects para renderizado inmediato
        gameState.objects.push({
            type: 'dropped_item',
            x: finalX,
            y: finalY,
            droppedItem: droppedItem
        });
        
        itemsDropped++;
    });

    // Clear bot's inventory and equipment
    bot.inventory = [];
    bot.equipment = {
        weapon: null,
        shield: null,
        ammunition: null,
        body: null,
        head: null,
        boat: gameState.player.equipped?.boat || null
    };

    // Comentado para no hacer spam con mensajes de bots
    // if (itemsDropped > 0) {
    //     addChatMessage('system', `📦 ${bot.name} ha soltado ${itemsDropped} objetos en (${botX}, ${botY}).`);
    // }
}

/**
 * Drop all player items to the ground at current position
 */
function dropAllPlayerItems() {
    const playerX = gameState.player.x;
    const playerY = gameState.player.y;
    const currentMap = gameState.currentMap;
    
    let itemsDropped = 0;
    const allItems = [];

    // Recopilar todos los items del inventario
    // La barca no se pierde al morir (va ligada al personaje)
    const keptBoat = gameState.player.inventory.filter(item => isVessel(item?.type));
    gameState.player.inventory.forEach(item => {
        if (item && item.type && !isVessel(item.type)) {
            allItems.push({
                type: item.type,
                quantity: item.quantity,
                equippedSlot: null
            });
        }
    });

    // Recopilar todos los items equipados
    Object.keys(gameState.player.equipped).forEach(slot => {
        const itemType = gameState.player.equipped[slot];
        if (itemType && slot !== 'boat') {
            allItems.push({
                type: itemType,
                quantity: 1,
                equippedSlot: slot
            });
        }
    });

    // Dropear cada item en una posición diferente alrededor del jugador
    allItems.forEach((item, index) => {
        // Calcular posición aleatoria en un radio de 2 casillas alrededor del jugador
        const offsetX = Math.floor(Math.random() * 5) - 2; // -2 a +2
        const offsetY = Math.floor(Math.random() * 5) - 2; // -2 a +2
        const dropX = playerX + offsetX;
        const dropY = playerY + offsetY;

        // Verificar que la posición es válida (dentro del mapa y caminable)
        const isValidDrop = dropX >= 0 && dropX < CONFIG.MAP_WIDTH && 
                           dropY >= 0 && dropY < CONFIG.MAP_HEIGHT &&
                           isWalkable(gameState.map, dropX, dropY);

        const finalX = isValidDrop ? dropX : playerX;
        const finalY = isValidDrop ? dropY : playerY;

        // Añadir a droppedItems para persistencia
        const droppedItem = {
            type: item.type,
            quantity: item.quantity,
            x: finalX,
            y: finalY,
            map: currentMap,
            droppedByPlayer: true,
            dropTime: Date.now(),
            equippedSlot: item.equippedSlot
        };
        gameState.droppedItems.push(droppedItem);
        
        // Añadir también a objects para renderizado inmediato
        gameState.objects.push({
            type: 'dropped_item',
            x: finalX,
            y: finalY,
            droppedItem: droppedItem
        });
        
        itemsDropped++;
    });

    // Clear player's inventory and equipment
    gameState.player.inventory = keptBoat;
    gameState.player.equipped = {
        weapon: null,
        shield: null,
        ammunition: null,
        body: null,
        head: null
    };

    // Lose gold (optional - could keep it or drop it too)
    // For now, keep gold for resurrection

    if (itemsDropped > 0) {
        addChatMessage('system', `📦 Todos tus objetos (${itemsDropped}) han caído al suelo en (${playerX}, ${playerY}).`);
    }
}

/**
 * Handle enemy death and rewards
 * @param {Object} enemy - Enemy that died
 */
export function handleEnemyDeath(enemy) {
    const goldDrop = Math.floor(Math.random() * (enemy.goldDrop.max - enemy.goldDrop.min + 1)) + enemy.goldDrop.min;
    const expGain = enemy.expReward;
    setTimeout(() => sfx('kill'), 140);

    gameState.player.gold += goldDrop;
    gameState.stats.enemiesKilled++;

    addChatMessage('system', `¡Has derrotado al ${enemy.type}! +${goldDrop} oro, +${expGain} EXP`);
    addExp(expGain);

    // Botín: pieles, colmillos, equipo... directo al inventario (si cabe)
    const loot = rollEnemyLoot(enemy.type, Math.random, { isEquippable: id => !!ITEM_TYPES[id]?.slot && ITEM_TYPES[id]?.type !== 'accessory' });
    const got = [], lost = [];
    for (const { item, amount } of loot) {
        const label = `${ITEM_TYPES[item]?.icon || '📦'} ${amount}x ${ITEM_TYPES[item]?.name || item}`;
        (addItemToInventory(item, amount) ? got : lost).push(label);
    }
    if (got.length) addChatMessage('system', `🎒 Botín: ${got.join(', ')}`);
    if (lost.length) addChatMessage('error', `🎒 Inventario lleno, se pierde: ${lost.join(', ')}`);

    // Add enemy to dead enemies list for respawn
    gameState.deadEnemies.push({
        type: enemy.type,
        map: gameState.currentMap,
        deathTime: Date.now(),
        originalEnemy: enemy // Keep reference for respawn time calculation
    });

    // Remove enemy from game
    gameState.enemies = gameState.enemies.filter(e => e !== enemy);

    // Update UI after gaining gold and exp
    updateUI();
}

/**
 * Calculate player damage
 * @param {object} target - Target being attacked (optional, for faction bonus)
 * @returns {number} Damage dealt by player
 */
export function calculatePlayerDamage(target = null) {
    // Misma fórmula que el servidor (config/balance.js playerMeleeDamage): base + nivel + arma
    // + Fuerza/Agilidad con los accesorios únicos + Fuerza de la rareza; + ataque de la embarcación
    const p = gameState.player;
    const ranged = hasRangedWeaponEquipped();
    let baseDamage = playerMeleeDamage(p.level, p.equipped?.weapon, Math.random, effectiveStats(p), { ranged })
        + equipmentAffixes(p.equipped).str + getVesselBonus().attack;
    
    // Apply faction damage bonus
    if (target && target.faction) {
        import('./Factions.js').then(({ getDamageBonus }) => {
            const bonus = getDamageBonus(gameState.player.faction, target.faction);
            if (bonus > 1.0) {
                baseDamage = Math.floor(baseDamage * bonus);
                console.log(`⚔️ Bonus de facción aplicado: x${bonus} (${gameState.player.faction} vs ${target.faction})`);
            }
        });
    }

    return Math.max(1, baseDamage); // Minimum 1 damage
}

/**
 * Calculate enemy damage
 * @param {Object} enemy - Enemy attacking
 * @returns {number} Damage dealt by enemy
 */
export function calculateEnemyDamage(enemy) {
    const baseDamage = Math.floor(Math.random() * (enemy.damage.max - enemy.damage.min + 1)) + enemy.damage.min;

    // Armadura (tabla del servidor + rareza + accesorios, con tope) y clase (Trampantojo recibe más):
    // config/balance.js applyArmor. La embarcación resta aparte, como antes.
    const p = gameState.player;
    const dmg = applyArmor(baseDamage, p.equipped, p.class);
    const vessel = getVesselBonus().defense || 0;
    return vessel ? Math.max(1, Math.round(dmg * (100 - vessel) / 100)) : dmg;
}

/**
 * Shoot arrow if player has ranged weapon and ammunition
 * @returns {boolean} True if arrow was shot successfully
 */
export function shootArrow() {
    // Check if player has a ranged weapon equipped
    if (!hasRangedWeaponEquipped()) return false;

    // Check if player has arrows equipped
    if (!hasAmmunitionEquipped()) {
        addChatMessage('system', '❌ ¡No tienes flechas equipadas!');
        return false;
    }

    // Check if arrows are available
    const arrowItem = gameState.player.inventory.find(item => item.type === 'ARROW');
    if (!arrowItem || arrowItem.quantity <= 0) {
        // Should not happen if equipped, but safety check
        gameState.player.equipped.ammunition = null; // Unequip empty arrows
        addChatMessage('system', '❌ ¡Flechas agotadas!');
        return false;
    }

    // Create projectile
    const weaponDef = ITEM_TYPES[gameState.player.equipped.weapon];
    const projectile = {
        type: 'arrow',
        x: gameState.player.x + (gameState.player.facing === 'left' ? -1 : gameState.player.facing === 'right' ? 1 : 0),
        y: gameState.player.y + (gameState.player.facing === 'up' ? -1 : gameState.player.facing === 'down' ? 1 : 0),
        dx: gameState.player.facing === 'left' ? -1 : gameState.player.facing === 'right' ? 1 : 0,
        dy: gameState.player.facing === 'up' ? -1 : gameState.player.facing === 'down' ? 1 : 0,
        range: weaponDef.range,
        // Flecha: misma fórmula que el servidor (Agilidad en lugar de Fuerza)
        damage: playerMeleeDamage(gameState.player.level, gameState.player.equipped.weapon, Math.random, effectiveStats(gameState.player), { ranged: true })
            + equipmentAffixes(gameState.player.equipped).str,
        distanceTravelled: 0
    };

    gameState.projectiles.push(projectile);

    // Play arrow shoot sound
    audioManager.play('battle/attackSword', 'battle');

    // Consume one arrow from equipped slot
    arrowItem.quantity--;

    // Check if arrows are depleted
    if (arrowItem.quantity <= 0) {
        // Remove from inventory and unequip
        gameState.player.inventory = gameState.player.inventory.filter(item => item !== arrowItem);
        gameState.player.equipped.ammunition = null;
        addChatMessage('system', '🏹 ¡Flechas agotadas! Desequipando munición');
    }

    addChatMessage('system', '🏹 ¡Disparas una flecha!');
    return true;
}

/**
 * Update projectiles (arrows, etc.)
 */
export function updateProjectiles() {
    for (let i = gameState.projectiles.length - 1; i >= 0; i--) {
        const projectile = gameState.projectiles[i];

        // Move projectile
        projectile.x += projectile.dx;
        projectile.y += projectile.dy;
        projectile.distanceTravelled++;

        // Check if projectile has exceeded range
        if (projectile.distanceTravelled >= projectile.range) {
            gameState.projectiles.splice(i, 1);
            continue;
        }

        // Check bounds
        if (projectile.x < 0 || projectile.x >= CONFIG.MAP_WIDTH ||
            projectile.y < 0 || projectile.y >= CONFIG.MAP_HEIGHT) {
            gameState.projectiles.splice(i, 1);
            continue;
        }

        // Check collision with walls/obstacles
        const tile = gameState.map[projectile.y][projectile.x];
        if (tile !== 0 && tile !== 6 && tile !== 8) { // Not grass, floor, or path
            gameState.projectiles.splice(i, 1);
            continue;
        }

        // Check collision with enemies
        let hitEnemy = false;
        for (let enemy of gameState.enemies) {
            if (enemy.x === projectile.x && enemy.y === projectile.y) {
                // Defensa y esquiva del monstruo (como el servidor)
                const hit = applyNpcDefense(projectile.damage, ENEMY_STATS[enemy.type], { level: gameState.player.level });
                projectile.damage = hit.damage;
                if (hit.missed) addChatMessage('system', `🏹 ¡El ${enemy.type} esquiva la flecha!`);
                enemy.hp -= projectile.damage;

                // Show damage message
                addChatMessage('system', `🏹 ¡Flecha impacta al ${enemy.type} causando ${projectile.damage} de daño!`);

                // Check if enemy died
                if (enemy.hp <= 0) {
                    handleEnemyDeath(enemy);
                }

                // Remove projectile
                gameState.projectiles.splice(i, 1);
                hitEnemy = true;
                break;
            }
        }

        if (hitEnemy) continue;
    }
}


/**
 * Check if player is alive or is a ghost
 * @returns {boolean} True if player has HP > 0 or is a ghost
 */
export function isPlayerAlive() {
    // Consider ghost players as "alive" for movement purposes
    return gameState.player.hp > 0 || gameState.player.isGhost;
}

// ===== ENEMY RESPAWN SYSTEM =====

/**
 * Check for enemy respawns and spawn them if ready
 * Call this periodically (e.g., every few seconds)
 */
export function checkEnemyRespawns() {
    const now = Date.now();

    for (let i = gameState.deadEnemies.length - 1; i >= 0; i--) {
        const deadEnemy = gameState.deadEnemies[i];

        // Only respawn enemies from current map
        if (deadEnemy.map !== gameState.currentMap) continue;

        // Check if enough time has passed for respawn
        const respawnTime = getRespawnTimeForMap(gameState.currentMap);
        if (now - deadEnemy.deathTime >= respawnTime) {
            // Try to spawn the enemy
            if (spawnEnemy(deadEnemy.type)) {
                // Remove from dead enemies list
                gameState.deadEnemies.splice(i, 1);
                console.log(`🔄 ${deadEnemy.type} ha respawneado`);
            }
        }
    }
}

/**
 * Get respawn time for a specific map
 * @param {string} mapId - Map identifier
 * @returns {number} Respawn time in milliseconds
 */
function getRespawnTimeForMap(mapId) {
    // Check static maps first
    const staticMap = getStaticMap(mapId);
    if (staticMap && staticMap.enemies && staticMap.enemies.respawnTime) {
        return staticMap.enemies.respawnTime;
    }

    // Default respawn time (30 seconds)
    return 30000;
}

/**
 * Spawn an enemy of the specified type in a valid location
 * @param {string} enemyType - Type of enemy to spawn
 * @returns {boolean} True if enemy was spawned successfully
 */
function spawnEnemy(enemyType) {
    const enemyStats = ENEMY_STATS[enemyType];
    if (!enemyStats) {
        console.error(`Unknown enemy type: ${enemyType}`);
        return false;
    }

    // Get valid spawn areas for current map
    const spawnAreas = getSpawnAreasForCurrentMap();

    // Try to find a valid spawn position
    let attempts = 0;
    const maxAttempts = 50;

    while (attempts < maxAttempts) {
        // Generate random position within spawn areas
        let x, y;

        if (spawnAreas.length > 0) {
            // Use specific spawn areas
            const area = spawnAreas[Math.floor(Math.random() * spawnAreas.length)];
            x = area.x + Math.floor(Math.random() * area.width);
            y = area.y + Math.floor(Math.random() * area.height);
        } else {
            // Use entire map (fallback)
            x = Math.floor(Math.random() * CONFIG.MAP_WIDTH);
            y = Math.floor(Math.random() * CONFIG.MAP_HEIGHT);
        }

        // Check if position is valid
        if (isValidSpawnPosition(x, y)) {
            // Create enemy
            const enemy = {
                type: enemyType,
                x: x,
                y: y,
                hp: enemyStats.hp,
                maxHp: enemyStats.hp,
                lastMoveTime: 0,
                moveDelay: enemyStats.moveDelay,
                lastAttackTime: 0,
                attackDelay: enemyStats.attackDelay,
                damage: enemyStats.damage,
                goldDrop: enemyStats.goldDrop,
                expReward: enemyStats.expReward,
                animal: !!enemyStats.animal
            };

            gameState.enemies.push(enemy);
            return true;
        }

        attempts++;
    }

    console.warn(`Could not find valid spawn position for ${enemyType}`);
    return false;
}

/**
 * Get spawn areas for the current map
 * @returns {Array} Array of spawn area objects {x, y, width, height}
 */
function getSpawnAreasForCurrentMap() {
    const mapId = gameState.currentMap;
    const staticMap = getStaticMap(mapId);

    if (staticMap && staticMap.enemies && staticMap.enemies.spawnAreas) {
        const spawnAreaType = staticMap.enemies.spawnAreas;

        // For now, return the entire walkable area
        // In a more advanced system, this could define specific zones
        if (spawnAreaType === 'field' || spawnAreaType === 'forest') {
            return [{
                x: 1,
                y: 1,
                width: CONFIG.MAP_WIDTH - 2,
                height: CONFIG.MAP_HEIGHT - 2
            }];
        }
    }

    // Default: entire map
    return [{
        x: 1,
        y: 1,
        width: CONFIG.MAP_WIDTH - 2,
        height: CONFIG.MAP_HEIGHT - 2
    }];
}

/**
 * Check if a position is valid for enemy spawning
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if position is valid for spawning
 */
function isValidSpawnPosition(x, y) {
    // Check bounds
    if (x < 1 || x >= CONFIG.MAP_WIDTH - 1 || y < 1 || y >= CONFIG.MAP_HEIGHT - 1) {
        return false;
    }

    // Check if walkable
    if (!isWalkable(gameState.map, x, y)) {
        return false;
    }

    // Check if position is occupied by player
    if (gameState.player.x === x && gameState.player.y === y) {
        return false;
    }

    // Check if position is occupied by another enemy
    const occupiedByEnemy = gameState.enemies.some(enemy => enemy.x === x && enemy.y === y);
    if (occupiedByEnemy) return false;

    // Check if position is occupied by NPC
    const occupiedByNPC = gameState.npcs.some(npc => npc.x === x && npc.y === y);
    if (occupiedByNPC) return false;

    // Check if position is occupied by object/portal
    const occupiedByObject = gameState.objects.some(obj => obj.x === x && obj.y === y);
    if (occupiedByObject) return false;

    // Minimum distance from player (don't spawn too close)
    const distanceFromPlayer = Math.abs(gameState.player.x - x) + Math.abs(gameState.player.y - y);
    if (distanceFromPlayer < 5) return false;

    return true;
}

// ===== PVP COMBAT SYSTEM =====

// Gestión de cooldown de ataques
let lastPlayerAttackTime = 0;

/**
 * Calculate euclidean distance between two entities
 * @param {Object} entity1 - First entity with x, y position
 * @param {Object} entity2 - Second entity with x, y position
 * @returns {number} Distance in tiles
 */
export function calculateDistance(entity1, entity2) {
    const dx = entity1.x - entity2.x;
    const dy = entity1.y - entity2.y;
    return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Check if attacker can attack target (cooldown, range, state)
 * @param {Object} attacker - Attacking entity
 * @param {Object} target - Target entity
 * @param {number} range - Attack range in tiles
 * @returns {Object} { canAttack: boolean, reason: string }
 */
export function canAttackTarget(attacker, target, range) {
    // Check if attacker is alive
    if (attacker.hp <= 0 || attacker.isGhost) {
        return { canAttack: false, reason: 'No puedes atacar estando muerto' };
    }

    // Check if target is alive (can't attack ghosts)
    if (target.hp <= 0 || target.isGhost) {
        return { canAttack: false, reason: 'No puedes atacar a un fantasma' };
    }

    // Check cooldown
    const now = Date.now();
    const timeSinceLastAttack = now - lastPlayerAttackTime;
    if (timeSinceLastAttack < CONFIG.COMBAT.ATTACK_COOLDOWN) {
        const remainingCooldown = Math.ceil((CONFIG.COMBAT.ATTACK_COOLDOWN - timeSinceLastAttack) / 1000);
        return { canAttack: false, reason: `Espera ${remainingCooldown}s para atacar` };
    }

    // Check range
    const distance = calculateDistance(attacker, target);
    if (distance > range) {
        return { canAttack: false, reason: 'Objetivo fuera de rango' };
    }

    return { canAttack: true, reason: '' };
}

/**
 * Attack another player (PvP)
 * @param {string} targetSocketId - Socket ID of target player
 * @param {Object} targetPlayer - Target player object from connectedPlayers
 */
/**
 * ¿Hay un evento «todos contra todos» activo que cubra este mapa? (lo activa admin/moderador)
 * gameState.pvpEvent llega del servidor con 'pvp_event' {active, maps, endsAt}
 */
export function pvpEventCoversMap(mapId, event = gameState.pvpEvent, now = Date.now()) {
    if (!event || !event.active || !(event.endsAt > now)) return false;
    return !event.maps || event.maps.includes(mapId);
}

/** Las ciudades son zona segura: no se pega a jugadores salvo durante el evento */
export function canAttackPlayersHere(mapId = gameState.currentMap) {
    if (!getStaticMap(mapId)?.safeZone) return true;
    return pvpEventCoversMap(mapId);
}

export function attackPlayer(targetSocketId, targetPlayer) {
    if (!canAttackPlayersHere()) {
        // Evitar repetir el aviso en cada tick del ataque automático
        const now = Date.now();
        if (!gameState._safeZoneWarnAt || now - gameState._safeZoneWarnAt > 3000) {
            gameState._safeZoneWarnAt = now;
            addChatMessage('system', '🛡️ Estás en una ciudad: aquí no se puede atacar a otros jugadores');
        }
        return;
    }
    // Import socketClient
    import('../api/SocketClient.js').then(({ default: socketClient }) => {
        // Determine weapon type and range
        let weaponType = 'melee';
        let attackRange = CONFIG.COMBAT.MELEE_RANGE;

        if (hasRangedWeaponEquipped()) {
            weaponType = 'ranged';
            attackRange = CONFIG.COMBAT.RANGED_RANGE;

            // Check ammunition for ranged weapons
            if (!hasAmmunitionEquipped()) {
                addChatMessage('system', '❌ ¡No tienes flechas equipadas!');
                return;
            }
        }

        // Solo validaciones básicas en cliente (estado vivo)
        if (gameState.player.hp <= 0 || gameState.player.isGhost) {
            addChatMessage('system', '❌ No puedes atacar estando muerto');
            return;
        }

        if (targetPlayer.hp <= 0 || targetPlayer.isGhost) {
            addChatMessage('system', '❌ No puedes atacar a un fantasma');
            return;
        }

        // El servidor validará cooldown y rango - no hacerlo en cliente
        // para evitar problemas de sincronización

        // Set attacking animation
        setPlayerAnimationState('attacking');

        // Play attack sound
        if (gameState.player.equipped.weapon) {
            audioManager.play('battle/attackSword', 'battle');
        } else {
            audioManager.play('battle/attackPunch', 'battle');
        }

        // Send attack request to server
        console.log(`📤 Enviando solicitud de ataque a servidor:`, {
            targetSocketId,
            targetUsername: targetPlayer.username,
            weaponType,
            myPosition: { x: gameState.player.x, y: gameState.player.y },
            targetPosition: { x: targetPlayer.x, y: targetPlayer.y }
        });
        
        addChatMessage('system', `⚔️ Intentando atacar a ${targetPlayer.username}...`);
        
        socketClient.socket.emit('player_attack', {
            targetSocketId: targetSocketId,
            weaponType: weaponType,
            position: {
                x: gameState.player.x,
                y: gameState.player.y
            }
        });

        // If ranged attack, create projectile visually
        if (weaponType === 'ranged') {
            createProjectileToTarget(targetPlayer);
        }
    });
}

/**
 * Create a visual projectile towards target
 * @param {Object} target - Target entity
 */
function createProjectileToTarget(target) {
    const weaponDef = ITEM_TYPES[gameState.player.equipped.weapon];
    
    // Calculate direction
    const dx = target.x - gameState.player.x;
    const dy = target.y - gameState.player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    const projectile = {
        type: 'arrow',
        x: gameState.player.x + (dx > 0 ? 1 : dx < 0 ? -1 : 0),
        y: gameState.player.y + (dy > 0 ? 1 : dy < 0 ? -1 : 0),
        dx: dx / distance, // Normalized direction
        dy: dy / distance,
        range: weaponDef.range,
        damage: weaponDef.damage,
        distanceTravelled: 0,
        targetX: target.x,
        targetY: target.y
    };

    gameState.projectiles.push(projectile);
}

/**
 * Handle being attacked by another player
 * @param {Object} data - Attack data from server
 */
export function handlePlayerAttacked(data) {
    const { attackerSocketId, attackerUsername, damage, newHp, died } = data;

    // Update player HP
    gameState.player.hp = newHp;

    // Show damage message
    addChatMessage('system', `⚔️ ${attackerUsername} te ataca causando ${damage} de daño!`);

    // El sonido del golpe recibido lo pone GameSfx (player_attacked)

    // Update UI
    updateUI();

    // Check if player died
    if (died) {
        enterGhostMode({ type: 'player', username: attackerUsername });
    }
}

/**
 * Handle attack result (when we attack another player)
 * @param {Object} data - Attack result from server
 */
export function handlePlayerAttackResult(data) {
    const { success, targetUsername, damage, targetNewHp, targetDied, criminalityGained, reason } = data;

    if (success) {
        addChatMessage('system', `⚔️ ¡Atacas a ${targetUsername} causando ${damage} de daño!`);

        if (targetDied) {
            addChatMessage('system', `💀 ¡Has matado a ${targetUsername}!`);
            gameState.stats.playersKilled = (gameState.stats.playersKilled || 0) + 1;
        }

        if (criminalityGained > 0) {
            gameState.player.criminalStatus = (gameState.player.criminalStatus || 0) + criminalityGained;
            addChatMessage('system', `⚖️ Has ganado ${criminalityGained} puntos criminales`);
            
            // Update UI to show criminal status
            updateUI();
        }
    } else {
        // Mostrar la razón específica del fallo si está disponible
        const errorMessage = reason || `No se pudo atacar a ${targetUsername || 'el objetivo'}`;
        addChatMessage('system', `❌ ${errorMessage}`);
    }
}

/**
 * Handle combat action visible to spectators
 * @param {Object} data - Combat action data
 */
export function handleCombatAction(data) {
    const { attackerUsername, targetUsername, damage, attackType } = data;
    
    // Show combat message to observers
    const icon = attackType === 'ranged' ? '🏹' : '⚔️';
    addChatMessage('system', `${icon} ${attackerUsername} ataca a ${targetUsername} (${damage} daño)`);
}

/**
 * Get criminal status info
 * @param {number} points - Criminal points
 * @returns {Object} Status info { name, color, min, max }
 */
export function getCriminalStatus(points) {
    const statuses = CONFIG.COMBAT.CRIMINAL_STATUS;
    
    if (points < statuses.CITIZEN.max) {
        return statuses.CITIZEN;
    } else if (points < statuses.CRIMINAL.max) {
        return statuses.CRIMINAL;
    } else {
        return statuses.ASSASSIN;
    }
}

/**
 * Check if player is a criminal
 * @returns {boolean} True if criminal (50+ points)
 */
export function isCriminal() {
    return (gameState.player.criminalStatus || 0) >= CONFIG.COMBAT.CRIMINAL_THRESHOLD;
}
