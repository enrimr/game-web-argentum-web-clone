/**
 * GameLoop.js
 * Bucle principal del juego
 */

import { refreshUIIfChanged } from './UIRefresh.js';
import { neighborPlayerTargets, neighborNPCTargets } from '../world/NeighborMaps.js';
import { canAttackSyncedNPC, getMonsterLook } from '../entities/MonsterLook.js';
import { canPlayerEnter, trainNavigation, isWaterAt, isSwimming } from '../systems/Boat.js';
import { gainSkillExperience } from '../systems/Skills.js';
import { predictSkillExp } from '../systems/SkillPrediction.js';
import { updateBoatButton } from '../ui/BoatButton.js';
import { gameState } from '../state.js';
import { sfx } from '../systems/GameSfx.js';
import socketClient from '../api/SocketClient.js';
import { requestHide } from '../systems/Hiding.js';
import { syncMeditationState } from '../systems/MeditationSync.js';
import { syncPoseState, poseAfterMove, moveDelayFor, dismountIfNoHorse } from '../systems/PoseSync.js';
import { toggleShapeshift, mapShapeshiftAnimals, breakStillForm, syncShapeshiftState, updateShapeshiftButton } from '../systems/Shapeshift.js';
import { CONFIG } from '../config.js';
import { isKeyPressed, clearKey } from './Input.js';
import { chooseStep } from './StepDirection.js';
import { isWalkable } from '../world/MapGenerator.js';
import { updateFairyAssist, createFairyState } from '../systems/FairyHelper.js';
import { playerAttack, handleEnemyDeath, enemyAttack, shootArrow, updateProjectiles, isPlayerAlive, checkEnemyRespawns } from '../systems/Combat.js';
import { applyServerDoors } from '../systems/DoorSync.js';
import { checkDoorEntry, checkBuildingExit, toggleDoor, getDoorInFrontOfPlayer } from '../systems/BuildingSystem.js';
import { toggleEquipItem, addItemToInventory } from '../systems/Inventory.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { changeMap } from './Game.js';
import { addChatMessage, updateUI } from '../ui/UI.js';
import { showDialogue, isDialogueOpen } from '../ui/Dialogue.js';
import { updatePlayerAnimation, setPlayerAnimationState, setPlayerFacing } from './Renderer.js';
import { updateAutoMovement, isPlayerAutoMoving, getAutoMoveTarget } from './MouseControls.js';
import { updateSpellEffects, recoverMana, toggleMeditation } from '../systems/MagicSystem.js';
import { getSpellsUIState } from '../ui/SpellsUI.js';
import { updateOverheadMessages } from '../ui/Chat.js';
import { checkMapEdgeTransition } from '../world/MapTransitions.js';
import { createPortalStepDetector, createPortalDangerGate } from '../world/PortalStep.js';
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { getDetectionRange, CHASE_LEASH_EXTRA } from '../entities/EnemyTypes.js';
import { botManager } from '../systems/BotManager.js';
import { isGhostEntity } from './Ghosts.js';
import { cancelGathering, gatheringState } from '../systems/ResourceGathering.js';

const detectPortalStep = createPortalStepDetector();
// Avisa antes de cruzar un portal a una zona de nivel muy superior (p. ej. Claro del Ermitaño desde la ciudad)
const allowPortal = createPortalDangerGate(
    (mapId) => { try { return getStaticMap(mapId); } catch { return null; } },
    (msg) => addChatMessage('system', msg)
);

let lastMoveTime = 0;
let lastStepAxis = null; // eje del último paso: las diagonales alternan x/y
const MOVE_DELAY = CONFIG.PLAYER.MOVE_DELAY; // milliseconds

// Estado de la super velocidad para debugging
let superSpeedEnabled = false;
let superSpeedMultiplier = 5; // 5x velocidad normal

/**
 * Main game loop
 * @param {number} timestamp - Current timestamp
 */
export function gameLoop(timestamp) {
    // Aplicar super velocidad si está activada
    const effectiveTimestamp = superSpeedEnabled ? timestamp * superSpeedMultiplier : timestamp;

    // Online: estado de las puertas del servidor sobre la capa recién cargada (no-op si no cambió)
    if (gameState.isOnline) applyServerDoors(gameState);
    // Online: los demás ven si estamos meditando (solo se envía al cambiar)
    if (gameState.isOnline) syncMeditationState(socketClient, gameState.player, isPlayerAlive());
    // Pose (dormir, tocar, cabalgar) y golpes: los demás los ven animados
    if (gameState.isOnline) syncPoseState(socketClient, gameState.player, isPlayerAlive());
    // 🎭 Trampantojo: forma actual a los demás (y vuelve a la normal al morir)
    syncShapeshiftState(gameState.isOnline ? socketClient : null, gameState.player, isPlayerAlive());
    if (typeof document !== 'undefined') updateShapeshiftButton(document, gameState.player);

    // Only process game logic if player is alive
    if (isPlayerAlive()) {
        // Handle automatic movement from mouse clicks first
        const autoMoving = updateAutoMovement(effectiveTimestamp);

        // Only handle manual movement if not auto-moving
        if (!autoMoving) {
            handleMovement(timestamp);
        }

        // Update UI after movement (both manual and automatic). Reconstruir el HUD y el inventario
        // en cada fotograma costaba más que pintar el mapa: se hace al cambiar algo visible y, como red de
        // seguridad para cambios que no pasan por aquí, al menos cada UI_REFRESH_MS.
        refreshUIIfChanged(timestamp, gameState, updateUI);

        // Pisar un portal teletransporta directamente (como en Godot), sin pulsar ESPACIO
        const portal = detectPortalStep(gameState);
        if (portal && allowPortal(portal, gameState.player.level)) {
            changeMap(portal.targetMap, portal.targetX, portal.targetY);
            return;
        }

        updateBoatButton();

        // Check for automatic map transitions at edges
        const transition = checkMapEdgeTransition();
        if (transition) {
            console.log(`🗺️ Transición automática detectada hacia ${transition.targetMap} (dirección: ${transition.direction})`);
            changeMap(transition.targetMap, transition.targetX, transition.targetY);
            return; // Exit loop after map change
        }

        updateProjectiles();
        updateEnemies(effectiveTimestamp);
        enemyAttacks(effectiveTimestamp);
        // 🧚 Hada de los novatos: recoge, cura y ataca (online curar/atacar lo hace el servidor)
        runFairyAssist();
        
        // Update bots
        botManager.update(effectiveTimestamp - (gameLoop.lastTimestamp || effectiveTimestamp), gameState);
        gameLoop.lastTimestamp = effectiveTimestamp;
        
        // Update NPCs (guards patrol and attack criminals)
        for (const npc of gameState.npcs) {
            npc.update(effectiveTimestamp, gameState);
        }

        // Check for enemy respawns (every 5 seconds)
        if (effectiveTimestamp - (gameLoop.lastRespawnCheck || 0) > 5000) {
            checkEnemyRespawns();
            gameLoop.lastRespawnCheck = effectiveTimestamp;
        }

        // Update spell effects (buffs, debuffs, etc.)
        updateSpellEffects();

        // Recover mana if meditating (every 3 seconds)
        if (effectiveTimestamp - (gameLoop.lastManaRecovery || 0) > 3000) {
            recoverMana();
            gameLoop.lastManaRecovery = effectiveTimestamp;
        }
        
        // Update criminality decay (every 5 minutes)
        import('../systems/CriminalitySystem.js').then(({ updateCriminalityDecay }) => {
            updateCriminalityDecay(effectiveTimestamp);
        });
        
        // Update overhead messages (remove expired ones)
        updateOverheadMessages();
    }

    // Render will be called separately
}

/**
 * Handle player movement and interactions
 * @param {number} timestamp - Current timestamp
 */
function handleMovement(timestamp) {
    let newX = gameState.player.x;
    let newY = gameState.player.y;
    let moved = false;
    let newDirection = gameState.player.facing;
    let isShiftPressed = isKeyPressed('Shift');

    // Dirección: con dos flechas a la vez (o el joystick en diagonal) se alternan
    // pasos vertical/horizontal, como una diagonal en la rejilla
    const step = chooseStep({
        up: isKeyPressed('ArrowUp') || isKeyPressed('w') || isKeyPressed('W'),
        down: isKeyPressed('ArrowDown') || isKeyPressed('s') || isKeyPressed('S'),
        left: isKeyPressed('ArrowLeft') || isKeyPressed('a') || isKeyPressed('A'),
        right: isKeyPressed('ArrowRight') || isKeyPressed('d') || isKeyPressed('D'),
    }, lastStepAxis, s => {
        const x = gameState.player.x + s.dx, y = gameState.player.y + s.dy;
        return canPlayerEnter(isWalkable(gameState.map, x, y), x, y);
    });
    if (step) {
        newX += step.dx;
        newY += step.dy;
        newDirection = step.facing; // en diagonal no se gira en cada paso
        moved = true;
    }

    // Comprobar si el jugador está intentando moverse mientras medita - ANTES de cualquier otra verificación
    // De esta manera, cualquier intento de movimiento (incluso hacia paredes) cancelará la meditación
    if (moved && gameState.player.meditating) {
        console.log("🏃 Movimiento detectado mientras meditaba - cancelando meditación");
        gameState.player.meditating = false; // Cancelar meditación directamente
        setPlayerAnimationState('idle'); // Restaurar animación normal
        addChatMessage('system', '🧘 Has dejado de meditar para moverte.');
    }

    // 🎭 Árbol y piedra no andan: al intentar moverse el Trampantojo vuelve a su forma
    if (moved) {
        gameState.player.pose = poseAfterMove(gameState.player.pose); // deja de dormir o tocar
        const msg = breakStillForm(gameState.player);
        if (msg) addChatMessage('system', msg);
    }

    // Comprobar si el jugador está intentando moverse mientras recolecta recursos
    // Cancelar recolección si el jugador intenta moverse
    if (moved && gatheringState.isGathering) {
        console.log("🏃 Movimiento detectado mientras recolectaba - cancelando recolección");
        cancelGathering(true); // Silent cancel, la verificación en performGatheringAttempt mostrará el mensaje
    }

    // Update player direction
    setPlayerFacing(newDirection);

    // If Shift is pressed, only change direction without moving
    if (isShiftPressed) {
        // Set idle animation when just orienting
        setPlayerAnimationState('idle');
        return; // Don't move the player physically
    }

    // Set animation state based on movement
    if (moved) {
        setPlayerAnimationState('walking');
    } else {
        setPlayerAnimationState('idle');
    }

    // Only move if not on cooldown and position is valid
    // Aplicar super velocidad al delay de movimiento si está activada
    // 🐎 A caballo se anda más rápido (sin caballo en el inventario se baja)
    const onWater = isWaterAt(gameState.player.x, gameState.player.y);
    // 🌊 El caballito de mar no sale del agua y el caballo no entra: al cruzar la orilla se baja
    if (dismountIfNoHorse(gameState.player, onWater)) addChatMessage('system', onWater ? '🌊 Bajas del caballo: ahora nadas.' : '🐎 Bajas de la montura: vas a pie.');
    const baseDelay = moveDelayFor(gameState.player, MOVE_DELAY, isWaterAt(gameState.player.x, gameState.player.y));
    const moveDelay = superSpeedEnabled ? baseDelay / superSpeedMultiplier : baseDelay;
    if (moved && timestamp - lastMoveTime >= moveDelay && canPlayerEnter(isWalkable(gameState.map, newX, newY), newX, newY)) {
        // Check if there's an enemy in the target position (fantasmas también tienen colisión con enemigos)
        const enemyInPosition = gameState.enemies.some(e => e.x === newX && e.y === newY);

        // Check if there's an NPC in the target position
        const npcInPosition = gameState.npcs.some(npc => npc.x === newX && npc.y === newY);
        
        // Check if there's a bot in the target position
        const botInPosition = gameState.bots && gameState.bots.some(bot => 
            bot.currentMap === gameState.currentMap && bot.x === newX && bot.y === newY && !isGhostEntity(bot)
        );

        // Check if there's an online player in the target position
        const onlinePlayerInPosition = gameState.isOnline && gameState.onlinePlayers && 
            Array.from(gameState.onlinePlayers.values()).some(player => 
                player.map === gameState.currentMap && 
                Math.round(player.x) === newX && 
                Math.round(player.y) === newY &&
                !isGhostEntity(player)
            );

        // Check if there's a synced NPC from server in the target position
        const syncedNPCInPosition = gameState.isOnline && gameState.syncedNPCs && 
            Array.from(gameState.syncedNPCs.values()).some(npc => 
                npc.map === gameState.currentMap && 
                npc.x === newX && 
                npc.y === newY &&
                npc.isAlive
            );

        // Debug logging
        if (npcInPosition) {
            console.log(`🚫 Bloqueado por NPC en posición (${newX}, ${newY})`);
        }
        if (botInPosition) {
            console.log(`🚫 Bloqueado por bot en posición (${newX}, ${newY})`);
        }
        if (onlinePlayerInPosition) {
            console.log(`🚫 Bloqueado por jugador online en posición (${newX}, ${newY})`);
        }
        if (syncedNPCInPosition) {
            console.log(`🚫 Bloqueado por NPC sincronizado en posición (${newX}, ${newY})`);
        }

        // Ya no necesitamos esta verificación aquí porque la comprobación de meditación 
        // ahora se realiza al principio de la función para cualquier intento de movimiento

        if (!enemyInPosition && !npcInPosition && !botInPosition && !onlinePlayerInPosition && !syncedNPCInPosition) {
            gameState.player.x = newX;
            gameState.player.y = newY;
            lastMoveTime = timestamp;
            lastStepAxis = step.axis;
            // ⛵ Navegar entrena la skill de Navegación
            trainNavigation({ gainSkill: gainSkillExperience, predictSkill: predictSkillExp, notify: msg => addChatMessage('system', msg) });

            // Check if player is entering or exiting a building through a door
            checkDoorEntry(newX, newY);
            checkBuildingExit(newX, newY);
        }
    }

    // Handle interactions
    if (isKeyPressed(' ')) {
        if (gameState.player.isGhost) {
            // Los fantasmas solo pueden interactuar con NPCs (especialmente sacerdotes)
            handleGhostInteractions();
        } else {
            // Jugadores vivos pueden interactuar con todo
            handleInteractions();
        }
        clearKey(' '); // Prevent repeated interactions
    }

    // Botón táctil ACCIÓN: abre/cierra la puerta de delante; si no hay, interactúa (como ESPACIO)
    if (isKeyPressed('Action')) {
        const p = gameState.player;
        if (getDoorInFrontOfPlayer(p.x, p.y, p.facing)) handleDoorToggle();
        else if (p.isGhost) handleGhostInteractions();
        else handleInteractions();
        clearKey('Action');
    }

    // Abrir/cerrar puertas con tecla E (allowed in ghost mode)
    if (isKeyPressed('e') || isKeyPressed('E')) {
        handleDoorToggle();
        clearKey('e');
        clearKey('E'); // Prevent repeated interactions
    }

    // Ranged attack with X key (not allowed in ghost mode)
    if (isKeyPressed('x') || isKeyPressed('X')) {
        if (!gameState.player.isGhost) {
            shootArrow();
        } else {
            addChatMessage('system', '👻 Como fantasma no puedes atacar.');
        }
        clearKey('x');
        clearKey('X'); // Prevent repeated shooting
    }
    
    // 🥷 Ocultarse con la tecla H (o el botón Ocultar del móvil)
    if (isKeyPressed('h') || isKeyPressed('H')) {
        const msg = requestHide({ socket: socketClient });
        if (msg) addChatMessage('system', msg);
        clearKey('h');
        clearKey('H');
    }

    // 🎭 Trampantojo: T (o el botón Forma del móvil) cambia de forma: animal del mapa → árbol/piedra del mapa → normal
    if (isKeyPressed('t') || isKeyPressed('T')) {
        // Sin conexión, el animal sale de los que hay en el mapa (online lo elige el servidor igual)
        const mapAnimals = mapShapeshiftAnimals((gameState.enemies || []).map(e => ({ look: getMonsterLook(e), isDead: e.isDead || e.dead })));
        const msg = toggleShapeshift(gameState.player, { online: !!(gameState.isOnline && socketClient?.socket?.connected), mapAnimals });
        if (msg) addChatMessage('system', msg);
        clearKey('t');
        clearKey('T');
    }

    // Toggle spells panel with M key
    if (isKeyPressed('m') || isKeyPressed('M')) {
        const { toggleSpellsPanel } = window;
        if (typeof toggleSpellsPanel === 'function') {
            toggleSpellsPanel();
        }
        clearKey('m');
        clearKey('M');
    }
}

/**
 * Check if target is in the direction the player is facing
 * @param {number} targetX - Target X position
 * @param {number} targetY - Target Y position
 * @param {string} playerFacing - Direction player is facing
 * @returns {boolean} True if target is in facing direction
 */
function isTargetInFacingDirection(targetX, targetY, playerFacing) {
    const px = gameState.player.x;
    const py = gameState.player.y;

    switch (playerFacing) {
        case 'up':
            return targetY < py && targetX === px; // Directly above
        case 'down':
            return targetY > py && targetX === px; // Directly below
        case 'left':
            return targetX < px && targetY === py; // Directly left
        case 'right':
            return targetX > px && targetY === py; // Directly right
        default:
            return false;
    }
}

/**
 * Manejar interacción para abrir/cerrar puertas
 */
function handleDoorToggle() {
    const px = gameState.player.x;
    const py = gameState.player.y;
    const playerFacing = gameState.player.facing;
    
    // Comprobar si hay una puerta frente al jugador
    const doorPos = getDoorInFrontOfPlayer(px, py, playerFacing);
    if (doorPos) {
        // Alternar estado de la puerta
        toggleDoor(doorPos.x, doorPos.y);
    } else {
        addChatMessage('system', '❓ No hay ninguna puerta frente a ti para abrir o cerrar.');
    }
}

/**
 * Handle player interactions (chests, NPCs, portals, enemies)
 */
function handleInteractions() {
    const px = gameState.player.x;
    const py = gameState.player.y;
    const playerFacing = gameState.player.facing;

    // Check for objects
    let interacted = false;
    for (let i = gameState.objects.length - 1; i >= 0; i--) {
        const obj = gameState.objects[i];
        if (obj.x === px && obj.y === py) {
            if (obj.type === 'chest' && !obj.opened) {
                obj.opened = true;
                gameState.player.gold += obj.contains.gold;
                gameState.stats.chestsOpened++;
                addChatMessage('system', `¡Has abierto un cofre y encontrado ${obj.contains.gold} de oro!`);
                gameState.objects.splice(i, 1);
                interacted = true;
            } else if (obj.type === 'gold') {
                gameState.player.gold += obj.amount;
                sfx('gold');
                addChatMessage('system', `¡Has recogido ${obj.amount} de oro!`);
                gameState.objects.splice(i, 1);
                interacted = true;
            } else if (obj.type === 'item') {
                // Pick up item
                const success = addItemToInventory(obj.itemType, obj.quantity);
                if (success) {
                    const itemName = ITEM_TYPES[obj.itemType].name;
                    const quantity = obj.quantity;
                    sfx('pickup');
                    addChatMessage('system', `¡Has recogido ${quantity}x ${itemName}!`);
                    gameState.objects.splice(i, 1);
                    interacted = true;
                } else {
                    sfx('error');
                    addChatMessage('system', '❌ ¡Inventario lleno! No puedes recoger el item.');
                }
            } else if (obj.type === 'portal') {
                // Portal interaction - change map (con aviso si la zona es de nivel muy superior)
                if (!allowPortal(obj, gameState.player.level)) return;
                changeMap(obj.targetMap, obj.targetX, obj.targetY);
                return; // Exit immediately after map change
            } else if (obj.type === 'dropped_item') {
                // Recoger objeto caído - usar el sistema centralizado
                import('./ObjectInteraction.js').then(({ handleObjectInteraction }) => {
                    handleObjectInteraction(obj);
                });
                interacted = true;
            }
        }
    }

    // Update UI if any object interaction occurred
    if (interacted) {
        updateUI();
    }

    // Check for NPCs - only if facing the NPC
    for (let npc of gameState.npcs) {
        const dist = Math.abs(npc.x - px) + Math.abs(npc.y - py);
        if (dist === 1 || (npc.x === px && npc.y === py)) {
            // Check if player is facing the NPC
            if (isTargetInFacingDirection(npc.x, npc.y, playerFacing)) {
                // Mostrar diálogo interactivo con NPC
                if (!isDialogueOpen()) {
                    showDialogue(npc);
                }
                return;
            }
        }
    }

    // Check for enemies - only attack if facing the enemy
    for (let enemy of gameState.enemies) {
        const dist = Math.abs(enemy.x - px) + Math.abs(enemy.y - py);
        if (dist === 1) {
            // Check if player is facing the enemy
            if (isTargetInFacingDirection(enemy.x, enemy.y, playerFacing)) {
                playerAttack(enemy);
                break;
            }
        }
    }
    
    // Check for bots - PvP attack if facing the bot
    for (let bot of gameState.bots) {
        // Skip if bot is not in current map
        if (bot.currentMap !== gameState.currentMap) continue;
        
        const dist = Math.abs(bot.x - px) + Math.abs(bot.y - py);
        if (dist === 1) {
            // Check if player is facing the bot
            if (isTargetInFacingDirection(bot.x, bot.y, playerFacing)) {
                // Importar sistema de criminalidad
                import('../systems/CriminalitySystem.js').then(({ handlePlayerAttackOnBot }) => {
                    // Verificar si el ataque está permitido
                    const allowed = handlePlayerAttackOnBot(gameState.player, bot);
                    
                    if (allowed) {
                        // Atacar al bot (igual que a un enemigo)
                        const damage = Math.floor(Math.random() * 20) + 10;
                        bot.hp -= damage;
                        addChatMessage('player', `¡Atacas a ${bot.name} causando ${damage} de daño!`);
                        
                        // Check if bot died
                        if (bot.hp <= 0) {
                            import('../systems/CriminalitySystem.js').then(({ handlePlayerKillBot }) => {
                                handlePlayerKillBot(gameState.player, bot);
                            });
                            
                            import('../systems/Combat.js').then(({ botEnterGhostMode }) => {
                                botEnterGhostMode(bot);
                            });
                        }
                    }
                });
                break;
            }
        }
    }
    
    // Check for online players - PvP attack if facing the player
    if (gameState.isOnline && gameState.onlinePlayers) {
        // (también los del mapa vecino que se ven junto al borde: mundo continuo)
        for (const [socketId, onlinePlayer] of [...gameState.onlinePlayers, ...neighborPlayerTargets(gameState.currentMap)]) {
            // Skip if player is not in current map
            if (onlinePlayer.map !== gameState.currentMap) continue;
            if (onlinePlayer.isHidden) continue; // 🥷 no se ve
            
            // Calculate distance (usar posiciones redondeadas para comparación)
            const targetX = Math.round(onlinePlayer.x);
            const targetY = Math.round(onlinePlayer.y);
            const dist = Math.abs(targetX - px) + Math.abs(targetY - py);
            
            // Check if player is adjacent (distance 1 for melee)
            if (dist === 1) {
                // Check if player is facing the online player
                if (isTargetInFacingDirection(targetX, targetY, playerFacing)) {
                    console.log(`⚔️ Intentando atacar a jugador online: ${onlinePlayer.username} (${socketId})`);
                    
                    // Importar la función attackPlayer desde Combat.js
                    import('../systems/Combat.js').then(({ attackPlayer }) => {
                        // Atacar al jugador online
                        attackPlayer(socketId, onlinePlayer);
                    });
                    
                    return; // Exit after attacking
                }
            }
        }
    }
    
    // Check for synced NPCs - attack if hostile, interact if not
    if (gameState.isOnline && gameState.syncedNPCs) {
        for (const [instanceId, npc] of [...gameState.syncedNPCs, ...neighborNPCTargets(gameState.currentMap)]) {
            // Skip if NPC is not in current map or dead
            if (npc.map !== gameState.currentMap || !npc.isAlive) continue;
            
            const dist = Math.abs(npc.x - px) + Math.abs(npc.y - py);
            
            // Check if player is adjacent (distance 1)
            if (dist === 1) {
                // Check if player is facing the NPC
                if (isTargetInFacingDirection(npc.x, npc.y, playerFacing)) {
                    // Si es hostil y atacable, atacar
                    if (canAttackSyncedNPC(npc)) {
                        console.log(`⚔️ Atacando NPC sincronizado: ${npc.name} (${instanceId})`);
                        
                        // Atacar usando SocketClient
                        import('../api/SocketClient.js').then(({ default: socketClient }) => {
                            socketClient.attackNPC(instanceId, 'melee', {
                                x: gameState.player.x,
                                y: gameState.player.y
                            });
                            
                            setPlayerAnimationState('attacking');
                        });
                    } 
                    // Si no es hostil, interactuar (diálogo)
                    else {
                        if (!isDialogueOpen()) showDialogue({ ...npc, serverNPC: true });
                    }
                    
                    return; // Exit after interaction
                }
            }
        }
    }
}

/**
 * Update enemy AI (movement)
 * @param {number} timestamp - Current timestamp
 */
function updateEnemies(timestamp) {
    for (let enemy of gameState.enemies) {
        if (timestamp - enemy.lastMoveTime < enemy.moveDelay) continue;

        if (enemy.animal) { wanderAnimal(enemy, timestamp); continue; }

        // Skip if player is a ghost - enemies ignore ghosts
        if (gameState.player.isGhost) continue;

        const dx = gameState.player.x - enemy.x;
        const dy = gameState.player.y - enemy.y;
        const distance = Math.abs(dx) + Math.abs(dy);

        // Cada monstruo te detecta a su distancia; una vez te persigue, solo te suelta
        // si te alejas un poco más (detección + CHASE_LEASH_EXTRA)
        const detect = getDetectionRange(enemy.type);
        if (!enemy.chasing && distance <= detect) {
            enemy.chasing = true;
            if (!enemy.warned) {
                enemy.warned = true;
                addChatMessage('combat', `⚠️ ¡Un ${enemy.type} te ha visto y viene a por ti!`);
            }
        } else if (enemy.chasing && distance > detect + CHASE_LEASH_EXTRA) {
            enemy.chasing = false;
        }
        if (!enemy.chasing) continue;

        // Try to move towards player
        let newX = enemy.x;
        let newY = enemy.y;

        // Prioritize moving on the axis with greater distance
        if (Math.abs(dx) > Math.abs(dy)) {
            newX += dx > 0 ? 1 : -1;
        } else if (dy !== 0) {
            newY += dy > 0 ? 1 : -1;
        } else if (dx !== 0) {
            newX += dx > 0 ? 1 : -1;
        }

        // Si el eje principal está bloqueado, prueba a rodear por el otro eje
        if (!canEnemyStep(enemy, newX, newY)) {
            if (newX !== enemy.x && dy !== 0) { newX = enemy.x; newY = enemy.y + (dy > 0 ? 1 : -1); }
            else if (newY !== enemy.y && dx !== 0) { newY = enemy.y; newX = enemy.x + (dx > 0 ? 1 : -1); }
        }

        if (canEnemyStep(enemy, newX, newY)) {
            enemy.x = newX;
            enemy.y = newY;
            enemy.lastMoveTime = timestamp;
        }
    }
}

/** Animal de ambiente (modo local): pasea al azar y nunca persigue ni ataca */
function wanderAnimal(enemy, timestamp) {
    enemy.lastMoveTime = timestamp;
    if (Math.random() < 0.5) return; // a ratos se queda pastando
    const [mx, my] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
    if (canEnemyStep(enemy, enemy.x + mx, enemy.y + my)) {
        enemy.x += mx;
        enemy.y += my;
    }
}

/** ¿Puede un enemigo/animal moverse a (x, y)? (caminable y sin nadie vivo encima) */
function canEnemyStep(enemy, newX, newY) {
    // La función isWalkable ya incluye la comprobación de árboles
    if (!isWalkable(gameState.map, newX, newY)) return false;
    const occupiedByEnemy = gameState.enemies.some(e => e !== enemy && e.x === newX && e.y === newY);
    const occupiedByNPC = gameState.npcs.some(npc => npc.x === newX && npc.y === newY);
    const occupiedByBot = gameState.bots && gameState.bots.some(bot =>
        bot.currentMap === gameState.currentMap && bot.x === newX && bot.y === newY && !isGhostEntity(bot)
    );
    const occupiedByPlayer = newX === gameState.player.x && newY === gameState.player.y && !isGhostEntity(gameState.player);
    return !occupiedByEnemy && !occupiedByNPC && !occupiedByBot && !occupiedByPlayer;
}

/**
 * Handle enemy attacks
 * @param {number} timestamp - Current timestamp
 */
function enemyAttacks(timestamp) {
    for (let enemy of gameState.enemies) {
        if (enemy.animal) continue; // los animales no atacan
        if (timestamp - enemy.lastAttackTime < enemy.attackDelay) continue;

        // Skip if player is a ghost - enemies can't attack ghosts
        if (gameState.player.isGhost) continue;

        // Check if player is adjacent
        const dx = Math.abs(gameState.player.x - enemy.x);
        const dy = Math.abs(gameState.player.y - enemy.y);

        if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
            // Enemy attacks player
            enemyAttack(enemy);
            enemy.lastAttackTime = timestamp;
        }
    }
}

const fairyState = createFairyState();
function runFairyAssist() {
    const player = gameState.player;
    updateFairyAssist({
        player, objects: gameState.objects, enemies: gameState.enemies || [], isOnline: !!gameState.isOnline,
        now: Date.now(), state: fairyState,
        actions: {
            say: (text) => addChatMessage('system', text),
            pickUp: (obj) => {
                addChatMessage('system', '🧚 ¡Tu hada te trae algo del suelo!');
                import('./ObjectInteraction.js').then(({ handleObjectInteraction }) => handleObjectInteraction(obj, { fairy: true }));
            },
            heal: (amount) => {
                player.hp = Math.min(player.maxHp, player.hp + amount);
                addChatMessage('system', `🧚 Tu hada te cura: +${amount} vida`);
                updateUI();
            },
            attack: (enemy, damage) => {
                enemy.hp -= damage;
                addChatMessage('player', `🧚 Tu hada pica al ${enemy.type} causando ${damage} de daño`);
                if (enemy.hp <= 0) handleEnemyDeath(enemy);
            }
        }
    });
}

/**
 * Handle ghost interactions (only NPCs, especially healers)
 */
function handleGhostInteractions() {
    const px = gameState.player.x;
    const py = gameState.player.y;
    const playerFacing = gameState.player.facing;

    // Check for NPCs - fantasmas pueden hablar con NPCs (especialmente sacerdotes)
    for (let npc of gameState.npcs) {
        const dist = Math.abs(npc.x - px) + Math.abs(npc.y - py);
        if (dist === 1 || (npc.x === px && npc.y === py)) {
            // Check if player is facing the NPC
            if (isTargetInFacingDirection(npc.x, npc.y, playerFacing)) {
                // Mostrar diálogo interactivo con NPC
                if (!isDialogueOpen()) {
                    showDialogue(npc);
                }
                return;
            }
        }
    }

    // Los fantasmas no pueden interactuar con objetos, enemigos, etc.
    // Aviso como mucho una vez cada GHOST_HINT_COOLDOWN_MS para no llenar el chat al pulsar ESPACIO.
    const now = Date.now();
    if (now - lastGhostHintAt >= GHOST_HINT_COOLDOWN_MS) {
        lastGhostHintAt = now;
        addChatMessage('system', '👻 Como fantasma solo puedes hablar con NPCs. Busca un sacerdote.');
    }
}

const GHOST_HINT_COOLDOWN_MS = 10000;
let lastGhostHintAt = -Infinity;

/**
 * Configurar super velocidad para debugging
 * @param {boolean} enabled - Si la super velocidad está activada
 * @param {number} multiplier - Multiplicador de velocidad (ej: 5 = 5x más rápido)
 */
export function setSuperSpeed(enabled, multiplier = 5) {
    superSpeedEnabled = enabled;
    superSpeedMultiplier = multiplier;
    console.log(`🚀 Super velocidad ${enabled ? 'activada' : 'desactivada'} (multiplicador: ${multiplier}x)`);
}
