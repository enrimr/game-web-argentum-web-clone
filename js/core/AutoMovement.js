/**
 * AutoMovement.js
 * Sistema de movimiento automático del jugador
 */

import { gameState } from '../state.js';
import { CONFIG } from '../config.js';
import { isWalkable } from '../world/MapGenerator.js';
import { isGhostEntity } from './Ghosts.js';
import { addChatMessage } from '../ui/UI.js';
import { toggleDoor } from '../systems/BuildingSystem.js';
import { updatePlayerFacingTowardsTarget } from './CoordinateUtils.js';
import { setPlayerAnimationState } from './Renderer.js';
import { nextStepTowards, closestReachable } from './Pathfinding.js';
import { isWaterAt, isSwimmer, canSail } from '../systems/Boat.js';
import { moveDelayFor } from '../systems/PoseSync.js';

const { TILE_SIZE } = CONFIG;

// Estado del movimiento automático
let autoMoveTarget = null; // {x, y, type, target}
let isAutoMoving = false;
let lastAutoMoveTime = 0;
const MOVE_DELAY = CONFIG.PLAYER.MOVE_DELAY; // milliseconds

/**
 * Establecer objetivo de movimiento automático
 * @param {number} x - Coordenada X del objetivo
 * @param {number} y - Coordenada Y del objetivo
 * @param {string} type - Tipo de objetivo ('enemy', 'npc', 'object', 'position')
 * @param {Object} target - Entidad objetivo (opcional)
 */
export function setAutoMoveTarget(x, y, type, target) {
    autoMoveTarget = {
        x: x,
        y: y,
        type: type,
        target: target,
        map: gameState.currentMap // al cambiar de mapa el destino deja de tener sentido
    };
    isAutoMoving = true;
}

/**
 * Actualizar movimiento automático del jugador
 * @param {number} timestamp - Timestamp actual para controlar velocidad
 * @returns {boolean} True si el movimiento continúa
 */
export function updateAutoMovement(timestamp) {
    if (!isAutoMoving || !autoMoveTarget) {
        return false;
    }

    // Verificar si el jugador está meditando y cancelar la meditación si es así
    if (gameState.player.meditating) {
        console.log("🖱️ Movimiento automático detectado mientras meditaba - cancelando meditación");
        gameState.player.meditating = false; // Cancelar meditación directamente
        setPlayerAnimationState('idle'); // Restaurar animación normal
        addChatMessage('system', '🧘 Has dejado de meditar para moverte.');
    }

    // Aplicar el mismo delay que el movimiento manual
    if (timestamp - lastAutoMoveTime < moveDelayFor(gameState.player, MOVE_DELAY, isWaterAt(gameState.player.x, gameState.player.y))) {
        return true; // Continuar esperando
    }

    const player = gameState.player;
    const target = autoMoveTarget;

    // Al cruzar un borde o un portal se para: si no, seguiría andando hacia esas coordenadas en el mapa nuevo
    if (target.map && target.map !== gameState.currentMap) {
        cancelAutoMovement();
        return false;
    }

    // Los objetivos que se mueven (enemigos, NPCs, jugadores) se siguen en su posición actual
    refreshTargetPosition(target);

    // Objetivos que ocupan su casilla (enemigo, árbol, puerta...): basta con llegar al lado
    const dist = Math.abs(target.x - player.x) + Math.abs(target.y - player.y);
    if (dist === 0 || (ADJACENT_TARGET_TYPES.has(target.type) && dist === 1)) {
        executeTargetAction();
        return false; // Movimiento completado
    }

    const bounds = { width: CONFIG.MAP_WIDTH, height: CONFIG.MAP_HEIGHT };
    const occupied = getOccupiedTiles();
    // 🌊 El tritón (sin barca) nada: el agua también cuenta como casilla libre al hacer clic en ella
    const swims = !player.isGhost && isSwimmer(player) && !canSail(player);
    const isFree = (x, y) => !occupied.has(`${x},${y}`) && (isWalkable(gameState.map, x, y) || (swims && isWaterAt(x, y)));
    const isGoal = ADJACENT_TARGET_TYPES.has(target.type)
        ? (x, y) => Math.abs(target.x - x) + Math.abs(target.y - y) === 1
        : (x, y) => x === target.x && y === target.y;

    // Camino más corto rodeando árboles, muros, agua y otras entidades (antes iba en línea recta y se atascaba)
    let step = nextStepTowards(player, isGoal, isFree, bounds);

    // Clic en una casilla inalcanzable (árbol, agua, muro): ir a la casilla accesible más cercana
    if (!step && target.type === 'position') {
        const near = closestReachable(player, target.x, target.y, isFree, bounds);
        if (near.x !== player.x || near.y !== player.y) {
            target.x = near.x;
            target.y = near.y;
            step = nextStepTowards(player, (x, y) => x === near.x && y === near.y, isFree, bounds);
        } else if (dist > 0) {
            cancelAutoMovement();
            return false; // Ya estamos lo más cerca posible
        }
    }

    if (step) {
        const moveX = step.x - player.x;
        const moveY = step.y - player.y;
        player.x = step.x;
        player.y = step.y;
        lastAutoMoveTime = timestamp;
        updatePlayerFacing(moveX, moveY);
        return true; // Continuar movimiento
    }

    // No hay camino posible - cancelar movimiento automático
    cancelAutoMovement();
    addChatMessage('system', '❌ Camino bloqueado, movimiento cancelado');
    return false;
}

// Tipos de objetivo cuya casilla no se pisa: la acción se ejecuta desde una casilla adyacente
const ADJACENT_TARGET_TYPES = new Set(['enemy', 'npc', 'object', 'door', 'resource', 'onlinePlayer', 'syncedNPC']);

/** Actualiza target.x/y con la posición actual de la entidad perseguida */
function refreshTargetPosition(target) {
    const t = target.target;
    if (!t) return;
    let pos = null;
    if (target.type === 'enemy' || target.type === 'npc') {
        pos = t;
    } else if (target.type === 'onlinePlayer') {
        pos = gameState.onlinePlayers?.get(t.socketId);
    } else if (target.type === 'syncedNPC') {
        pos = gameState.syncedNPCs?.get(t.instanceId);
    }
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        target.x = Math.round(pos.x);
        target.y = Math.round(pos.y);
    }
}

/** Casillas ocupadas por enemigos, NPCs, bots o jugadores ("x,y") */
function getOccupiedTiles() {
    const occupied = new Set();
    const add = (x, y) => occupied.add(`${Math.round(x)},${Math.round(y)}`);
    for (const e of gameState.enemies || []) add(e.x, e.y);
    for (const npc of gameState.npcs || []) add(npc.x, npc.y);
    for (const bot of gameState.bots || []) {
        if (bot.currentMap === gameState.currentMap && !isGhostEntity(bot)) add(bot.x, bot.y);
    }
    if (gameState.isOnline) {
        for (const p of gameState.onlinePlayers?.values?.() || []) {
            if (p.map === gameState.currentMap && !isGhostEntity(p)) add(p.x, p.y);
        }
        for (const npc of gameState.syncedNPCs?.values?.() || []) {
            if (npc.map === gameState.currentMap && npc.isAlive) add(npc.x, npc.y);
        }
    }
    return occupied;
}

/**
 * Actualizar dirección del jugador basada en el movimiento
 * @param {number} moveX - Movimiento en X
 * @param {number} moveY - Movimiento en Y
 */
function updatePlayerFacing(moveX, moveY) {
    // Determinar dirección principal basada en el movimiento
    if (Math.abs(moveX) > Math.abs(moveY)) {
        // Movimiento principalmente horizontal
        gameState.player.facing = moveX > 0 ? 'right' : 'left';
    } else if (Math.abs(moveY) > Math.abs(moveX)) {
        // Movimiento principalmente vertical
        gameState.player.facing = moveY > 0 ? 'down' : 'up';
    } else {
        // Movimiento diagonal - usar la dirección más lógica
        if (moveX > 0 && moveY > 0) gameState.player.facing = 'down'; // diagonal abajo-derecha
        else if (moveX > 0 && moveY < 0) gameState.player.facing = 'right'; // diagonal arriba-derecha
        else if (moveX < 0 && moveY > 0) gameState.player.facing = 'down'; // diagonal abajo-izquierda
        else if (moveX < 0 && moveY < 0) gameState.player.facing = 'up'; // diagonal arriba-izquierda
    }
}

/**
 * Ejecutar acción del objetivo alcanzado
 */
function executeTargetAction() {
    if (!autoMoveTarget) return;

    const target = autoMoveTarget;

    switch (target.type) {
        case 'enemy':
            // Atacar al enemigo - verificar que sigue existiendo y está en rango
            if (target.target && gameState.enemies.includes(target.target)) {
                const dist = Math.abs(target.target.x - gameState.player.x) + Math.abs(target.target.y - gameState.player.y);
                if (dist === 1) {
                    // Importar y ejecutar el ataque
                    import('../systems/Combat.js').then(({ playerAttack }) => {
                        playerAttack(target.target);
                        addChatMessage('system', '⚔️ ¡Atacando al enemigo!');
                    });
                } else {
                    addChatMessage('system', '❌ Enemigo ya no está en rango');
                }
            } else {
                addChatMessage('system', '❌ Enemigo ya no existe');
            }
            break;

        case 'npc':
            // Interactuar con NPC - verificar que sigue existiendo y está en rango
            if (target.target && gameState.npcs.includes(target.target)) {
                const dist = Math.abs(target.target.x - gameState.player.x) + Math.abs(target.target.y - gameState.player.y);
                if (dist === 1) {
                    // Importar y ejecutar el diálogo
                    import('../ui/Dialogue.js').then(({ showDialogue, isDialogueOpen }) => {
                        if (!isDialogueOpen()) {
                            showDialogue(target.target);
                            addChatMessage('system', `💬 Conversando con ${target.target.name}`);
                        }
                    });
                } else {
                    addChatMessage('system', '❌ NPC ya no está en rango');
                }
            } else {
                addChatMessage('system', '❌ NPC ya no existe');
            }
            break;

        case 'object':
            // Recoger objeto - verificar que sigue existiendo
            if (target.target && gameState.objects.includes(target.target)) {
                // Importar y usar la función centralizada de interacción con objetos
                import('./ObjectInteraction.js').then(({ handleObjectInteraction }) => {
                    handleObjectInteraction(target.target);
                });
            } else {
                addChatMessage('system', '❌ Objeto ya no existe');
            }
            break;

        case 'door':
            // Interactuar con puerta - verificar que sigue existiendo
            if (target.target && gameState.map && gameState.map[target.target.y] &&
                gameState.map[target.target.y][target.target.x] !== undefined) {
                const dist = Math.abs(target.target.x - gameState.player.x) + Math.abs(target.target.y - gameState.player.y);
                if (dist === 1) {
                    // Actualizar dirección del jugador
                    updatePlayerFacingTowardsTarget(target.target.x, target.target.y);
                    // Alternar puerta
                    toggleDoor(target.target.x, target.target.y);
                } else {
                    addChatMessage('system', '❌ La puerta no está en rango');
                }
            } else {
                addChatMessage('system', '❌ La puerta ya no existe');
            }
            break;

        case 'position':
            // Solo movimiento - ya completado
            // addChatMessage('system', '✅ Posición alcanzada'); // Comentado para no hacer spam
            break;
            
        case 'portal':
            // Usar portal - verificar que sigue existiendo
            if (target.target && gameState.objects.includes(target.target)) {
                // Importar y usar la función de cambio de mapa
                import('./Game.js').then(({ changeMap }) => {
                    // El bucle ya teletransporta al pisar el portal: no repetir el viaje
                    if (!gameState.objects.includes(target.target)) return;
                    changeMap(target.target.targetMap, target.target.targetX, target.target.targetY);
                });
            } else {
                addChatMessage('system', '❌ El portal ya no existe');
            }
            break;
            
        case 'resource':
            // Recolectar recurso - verificar que sigue existiendo y está en rango
            if (target.target && gameState.objects.includes(target.target)) {
                const dist = Math.abs(target.target.x - gameState.player.x) + Math.abs(target.target.y - gameState.player.y);
                if (dist <= 1) {
                    // Actualizar dirección del jugador
                    updatePlayerFacingTowardsTarget(target.target.x, target.target.y);
                    // Intentar recolectar
                    import('../systems/ResourceGathering.js').then(({ attemptGathering }) => {
                        const success = attemptGathering(target.target);
                        if (!success) {
                            console.log(`❌ No se pudo recolectar el recurso`);
                        }
                    });
                } else {
                    addChatMessage('system', '❌ Recurso no está en rango');
                }
            } else {
                addChatMessage('system', '❌ Recurso ya no existe');
            }
            break;
            
        case 'water_fishing':
            // Llegamos al agua para pescar
            if (target.target) {
                const waterX = target.target.x;
                const waterY = target.target.y;
                const dist = Math.abs(waterX - gameState.player.x) + Math.abs(waterY - gameState.player.y);
                
                if (dist === 1) {
                    // El jugador está adyacente al agua, puede pescar
                    console.log(`🎣 Llegaste al agua, comenzando a pescar`);
                    
                    // Actualizar dirección hacia el agua
                    updatePlayerFacingTowardsTarget(waterX, waterY);
                    
                    // Crear zona de pesca temporal
                    const fishingSpot = {
                        type: 'resource',
                        resourceType: 'FISHING_SPOT',
                        x: waterX,
                        y: waterY,
                        sprite: 'water'
                    };
                    
                    // Intentar pescar
                    import('../systems/ResourceGathering.js').then(({ attemptGathering }) => {
                        attemptGathering(fishingSpot);
                    });
                } else {
                    addChatMessage('system', '❌ No estás lo suficientemente cerca del agua');
                }
            }
            break;
            
        case 'onlinePlayer':
            // Llegamos a un jugador online - atacar
            if (target.target && target.target.player && target.target.socketId) {
                const player = target.target.player;
                const socketId = target.target.socketId;
                
                // Verificar que el jugador todavía existe en onlinePlayers
                const currentPlayer = gameState.onlinePlayers.get(socketId);
                if (!currentPlayer) {
                    addChatMessage('system', '❌ El jugador ya no está conectado');
                    break;
                }
                
                const playerX = Math.round(currentPlayer.x);
                const playerY = Math.round(currentPlayer.y);
                const dist = Math.abs(playerX - gameState.player.x) + Math.abs(playerY - gameState.player.y);
                
                if (dist === 1) {
                    console.log(`⚔️ Llegaste al jugador online, atacando`);
                    
                    // Actualizar dirección hacia el jugador
                    updatePlayerFacingTowardsTarget(playerX, playerY);
                    
                    // Atacar al jugador
                    import('../systems/Combat.js').then(({ attackPlayer }) => {
                        attackPlayer(socketId, currentPlayer);
                    });
                } else {
                    addChatMessage('system', '❌ El jugador se ha movido, ya no está en rango');
                }
            } else {
                addChatMessage('system', '❌ Jugador ya no disponible');
            }
            break;

        case 'guard':
            // Llegamos junto a un guardia del servidor tras tocarlo - atacar
            updatePlayerFacingTowardsTarget(target.target.x, target.target.y);
            import('./GuardAttack.js').then(({ meleeGuardOnArrival }) => {
                if (meleeGuardOnArrival(target.target)) setPlayerAnimationState('attacking');
            });
            break;

        case 'syncedNPC':
            // Llegamos a un NPC sincronizado - atacar
            if (target.target && target.target.npc && target.target.instanceId) {
                const npc = target.target.npc;
                const instanceId = target.target.instanceId;
                
                // Verificar que el NPC todavía existe en syncedNPCs
                const currentNPC = gameState.syncedNPCs.get(instanceId);
                if (!currentNPC || !currentNPC.isAlive) {
                    addChatMessage('system', '❌ El NPC ya no está disponible');
                    break;
                }
                
                const dist = Math.abs(currentNPC.x - gameState.player.x) + Math.abs(currentNPC.y - gameState.player.y);
                
                if (dist === 1) {
                    console.log(`⚔️ Llegaste al NPC, atacando`);
                    
                    // Actualizar dirección hacia el NPC
                    updatePlayerFacingTowardsTarget(currentNPC.x, currentNPC.y);
                    
                    // Atacar al NPC
                    import('../api/SocketClient.js').then(({ default: socketClient }) => {
                        socketClient.attackNPC(instanceId, 'melee', {
                            x: gameState.player.x,
                            y: gameState.player.y
                        });
                        
                        setPlayerAnimationState('attacking');
                    });
                } else {
                    addChatMessage('system', '❌ El NPC se ha movido, ya no está en rango');
                }
            } else {
                addChatMessage('system', '❌ NPC ya no disponible');
            }
            break;
    }

    cancelAutoMovement();
}



/**
 * Cancelar movimiento automático
 */
function cancelAutoMovement() {
    autoMoveTarget = null;
    isAutoMoving = false;
}

/**
 * Verificar si el jugador está en movimiento automático
 * @returns {boolean} True si está en movimiento automático
 */
export function isPlayerAutoMoving() {
    return isAutoMoving;
}

/**
 * Obtener objetivo de movimiento automático actual
 * @returns {Object|null} Objetivo actual o null
 */
export function getAutoMoveTarget() {
    return autoMoveTarget;
}
