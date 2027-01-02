/**
 * Game.js
 * Orquestador principal del juego - punto de entrada
 */

import { gameState, resetGameState } from '../state.js';
import { fromServerFaction } from '../systems/Factions.js';
import { loginScreen } from '../ui/LoginScreen.js';
import { CONFIG } from '../config.js';
import { isTileWalkable, TILES } from '../world/TileTypes.js';
import { applyBoatBuilt, applyBoatBuildFailed, canSail, BOAT_WOOD_COST } from '../systems/Boat.js';
import { OnlinePlayer } from '../entities/OnlinePlayer.js';
import socketClient from '../api/SocketClient.js';
import { attachOnlineSfx } from '../systems/GameSfx.js';
import { setFairyVillageRequester, setFairyVillageData, announceAssigned } from '../graphics/renderers/FairyVillageRenderer.js';
import { FAIRY_VILLAGE_MAP } from '../world/FairyVillage.js';
import { applyHideResult, applyPlayerHidden, updateHideButton } from '../systems/Hiding.js';
import multiplayerManager from './MultiplayerManager.js';
import { initInput } from './Input.js';
import { openPopout, closePopout, isPopoutOpen } from '../ui/Popout.js';
import { generateMap, isWalkable } from '../world/MapGenerator.js';
import { generateObjects, generateEnemies, generateNPCs } from '../world/ObjectGenerator.js';
import { addItemToInventory, getEquippedWeaponDamage } from '../systems/Inventory.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { gameLoop } from './GameLoop.js';
import { render, updatePlayerAnimation } from './Renderer.js';
import { updateUI, initUI, addChatMessage } from '../ui/UI.js';
import { applyShapeshiftResult } from '../systems/Shapeshift.js';
import { updateMinimap, isMinimapVisible } from '../ui/Minimap.js';
import { initWorldMap } from '../ui/WorldMap.js';
import { initMapEditor, toggleMapEditor, isMapEditorVisible } from '../ui/MapEditor.js';
import { initDialogue } from '../ui/Dialogue.js';
import { initTrading } from '../ui/Trading.js';
import { initChat } from '../ui/Chat.js';
import { initSocial } from '../ui/Social.js';
import { initSpellsUI, updateSpellsList, handleTargetSelection } from '../ui/SpellsUI.js';
import { initMagicSystem, updateSpellEffects, recoverMana, toggleMeditation, setPlayerSpellsFromServer } from '../systems/MagicSystem.js';
import { isPlayerAlive, handleServerDeath } from '../systems/Combat.js';
import { inventoryFromServer } from '../systems/CharacterFormat.js';
import { MAP_DEFINITIONS } from '../world/MapDefinitions.js';
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { showZoneBanner } from '../ui/ZoneBanner.js';
import { showSeasonGreeting } from '../systems/Seasons.js';
import { initMouseControls } from './MouseControls.js';
import { notifyEnemyAttack } from '../graphics/renderers/EnemyAnimator.js';
import { initDebugPanel } from '../ui/DebugPanel.js';
import { preloadAllMaps, getPreloadedMap } from '../world/PreloadedMaps.js';
import { syncMapsFromServer } from '../world/MapSync.js';
import { botManager } from '../systems/BotManager.js';
import { updatePlayerAppearance, getCameraPosition } from '../graphics/renderers/RendererCore.js';
import { queuePlayerMove, clearPendingMoves } from './OnlinePlayerSync.js';
import { audioManager } from '../systems/AudioManager.js';
import { handleQuestUpdate, questStepHtml } from '../ui/QuestTracker.js';
import { handleSideQuestsUpdate, handleSideQuestResult, trackedSideQuests, questProgressText, formatQuestReward } from '../systems/SideQuests.js';
import { handleDoorsState, handleDoorState } from '../systems/DoorSync.js';
import { addBreathFx, ABILITY_FX } from '../graphics/renderers/DragonBreath.js';
import { applyStatusChange, triggerHit } from '../graphics/renderers/StatusFx.js';
import { markCast } from '../graphics/renderers/CastEffect.js';
import { initGoldDrop } from '../ui/GoldDropDialog.js';
import { applyGroundItems, applyGroundItemAdded, applyGroundItemRemoved, syncGroundObjects, announceGroundLoot } from '../systems/GroundSmelted.js';
import { handleBonfireResult } from '../systems/Bonfire.js';
import { POSE_MISSING_MSG } from '../systems/PoseSync.js';
import { safeCall, reportError, withTimeout } from './SafeRun.js';
import { maybeShowIntro } from '../ui/IntroScreen.js';

// Helper functions (these are defined in ObjectGenerator.js but we need them here)
function isWalkableOnMap(map, x, y) {
    // Boundary check
    if (x < 0 || x >= CONFIG.MAP_WIDTH || y < 0 || y >= CONFIG.MAP_HEIGHT) return false;
    
    // Map validity check
    if (!map || !Array.isArray(map)) {
        console.error("isWalkableOnMap: map is not an array", map);
        return false;
    }
    
    // Row validity check
    if (!map[y] || !Array.isArray(map[y])) {
        console.error(`isWalkableOnMap: map[${y}] is not an array`, map[y]);
        return false;
    }
    
    // Manejo de diferentes tipos de tiles que son caminables
    const tile = map[y][x];
    
    // Mismo criterio que el movimiento (arena, ceniza, suelo interior, puente...); con barca, también el agua
    return isTileWalkable(tile) || (tile === TILES.WATER && canSail());
}

function findNearestWalkableTile(map, startX, startY) {
    // Search in expanding circles around the target position
    for (let radius = 0; radius < 10; radius++) {
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                // Only check perimeter of current radius
                if (Math.abs(dx) === radius || Math.abs(dy) === radius) {
                    const x = startX + dx;
                    const y = startY + dy;
                    if (isWalkableOnMap(map, x, y)) {
                        return { x, y };
                    }
                }
            }
        }
    }
    return null; // No walkable tile found nearby
}

/**
 * Initialize the game
 */
export async function init() {
    console.log('Initializing game...');
    initGoldDrop(); // tocar el 💰 de la barra de stats abre "Tirar oro"
    
    // Configurar eventos para cuando se complete el login (primero, para evitar problemas de timing)
    setupLoginEvents();
    
    // Mostrar la pantalla de login/inicio antes de cargar el juego
    await loginScreen.init();
    
    // Si se detectó parámetro de URL para saltar la pantalla de login
    if (loginScreen.skipLoginScreen) {
        console.log('Starting game directly in local mode due to URL parameter');
        // Simular el evento login-complete para iniciar el juego directamente
        window.dispatchEvent(new Event('login-complete'));
    }
}

/**
 * Configurar eventos de la pantalla de login
 */
function setupLoginEvents() {
    // Evento que se dispara cuando el login está completo (ya sea modo local o online)
    window.addEventListener('login-complete', async (event) => {
        console.log('Login completado, iniciando juego...');
        
        // Comprobar si hay datos de usuario en el evento (modo online)
        if (event.detail && event.detail.online) {
            console.log('Iniciando en modo online con usuario:', event.detail.user.username);
            gameState.isOnline = true;
            gameState.onlineUser = event.detail.user;
            
            // Inicializar mapa de jugadores online
            gameState.onlinePlayers = new Map();
            console.log('🗺️ gameState.onlinePlayers inicializado (vacío):', gameState.onlinePlayers.size);
            
            // Inicializar mapa de NPCs sincronizados
            gameState.syncedNPCs = new Map();
            console.log('🗺️ gameState.syncedNPCs inicializado (vacío):', gameState.syncedNPCs.size);
            
            // Si hay un personaje seleccionado, asignar su nombre y apariencia al jugador
            if (event.detail.character) {
                gameState.player.name = event.detail.character.name;
                gameState.player.characterClass = event.detail.character.class;
                // El panel, las skills y los modificadores leen player.class (si no, se queda en WORKER)
                if (event.detail.character.class) gameState.player.class = event.detail.character.class;
                if (event.detail.character.fairyRole) gameState.player.fairyRole = event.detail.character.fairyRole;
                gameState.player.race = event.detail.character.race;
                gameState.player.appearance = event.detail.character.appearance;
                // Facción guardada en el servidor (ids comunes: ciudadano, criminal, armada, caos, neutral)
                gameState.player.faction = fromServerFaction(event.detail.character.faction || 'ciudadano');
                console.log('Personaje seleccionado:', event.detail.character.name);
                console.log('Apariencia del personaje:', event.detail.character.appearance);
            }
            
            // El servidor es el maestro de los mapas: descargar los nuevos/actualizados
            // antes de procesar posiciones y generar el mapa inicial
            // Un fallo aquí no debe impedir initGame(): el personaje ya está conectado en el servidor
            try {
                await syncMapsFromServer({ expectedVersion: window.__MULTIPLAYER_INIT_DATA__?.mapsVersion });
            } catch (error) {
                reportError('syncMapsFromServer', error);
            }

            // NUEVO: Procesar datos de multiplayer si ya están disponibles
            if (window.__MULTIPLAYER_INIT_DATA__) {
                console.log('📦 Datos de multiplayer ya disponibles, procesándolos...');
                try {
                    await processMultiplayerInitData(window.__MULTIPLAYER_INIT_DATA__);
                } catch (error) {
                    reportError('processMultiplayerInitData', error);
                }
                console.log('📊 gameState.onlinePlayers después de procesar:', gameState.onlinePlayers.size);
                delete window.__MULTIPLAYER_INIT_DATA__; // Limpiar después de usar
            }
        } else {
            console.log('Iniciando en modo local');
            gameState.isOnline = false;
            gameState.onlinePlayers = null;
        }
        
        // Iniciar el juego después del login
        console.log('🚀 Llamando a initGame()... gameState.onlinePlayers.size:', gameState.onlinePlayers?.size || 'null');
        await initGame();
        console.log('✅ initGame() completado. gameState.onlinePlayers.size:', gameState.onlinePlayers?.size || 'null');
        // Primera entrada al mundo (online u offline): intro con el lore y los primeros pasos
        safeCall('maybeShowIntro', () => maybeShowIntro());
    });

    // Evento cuando el multiplayer está listo (después de join_game)
    window.addEventListener('multiplayer-ready', (event) => {
        console.log('🌐 EVENTO multiplayer-ready recibido!', event.detail);
        console.log('📊 Datos recibidos en multiplayer-ready:', {
            onlinePlayers: event.detail.onlinePlayers?.length || 0,
            hasCharacterData: !!event.detail.characterData,
            hasStartPosition: !!event.detail.startPosition
        });
        console.log('📊 gameState.onlinePlayers ANTES de procesar:', gameState.onlinePlayers?.size || 'null/undefined');
        
        // Verificar que gameState.onlinePlayers esté inicializado
        if (!gameState.onlinePlayers) {
            console.warn('⚠️ gameState.onlinePlayers no está inicializado, creando ahora...');
            gameState.onlinePlayers = new Map();
        }
        
        // Obtener mi socketId para filtrar
        const mySocketId = socketClient.getSocketId();
        console.log('🔑 Mi socketId para filtrado:', mySocketId);
        
        // IMPORTANTE: Cargar estado completo del servidor (HP, Mana, Inventario, etc.)
        if (event.detail.characterData) {
            multiplayerManager.loadFullState(event.detail.characterData, gameState);
        }
        
        // IMPORTANTE: Establecer posición inicial desde el servidor
        if (event.detail.startPosition) {
            gameState.player.x = event.detail.startPosition.x;
            gameState.player.y = event.detail.startPosition.y;
            gameState.currentMap = event.detail.startPosition.map;
            console.log(`🎯 Posición inicial del jugador establecida: (${gameState.player.x}, ${gameState.player.y}) en mapa ${gameState.currentMap}`);
            
            // Regenerar el mapa y contenido para el mapa inicial
            const mapResult = generateMap(gameState.currentMap);
            
            if (mapResult && typeof mapResult === 'object' && mapResult.map && Array.isArray(mapResult.map)) {
                gameState.map = mapResult.map;
                gameState.roofLayer = mapResult.roofLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.doorLayer = mapResult.doorLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.windowLayer = mapResult.windowLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.propLayer = mapResult.propLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            } else if (mapResult && Array.isArray(mapResult)) {
                gameState.map = mapResult;
                gameState.roofLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.doorLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.windowLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
                gameState.propLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            }
            
            // Regenerar contenido del mapa
            gameState.objects = generateObjects(gameState.currentMap);
            syncGroundObjects();
            gameState.enemies = generateEnemies(gameState.currentMap);
            gameState.npcs = generateNPCs(gameState.currentMap);
        }
        
        // Cargar jugadores online iniciales (EXCEPTO el propio)
        console.log('🔍 Procesando lista de jugadores online desde multiplayer-ready...');
        if (event.detail.onlinePlayers && Array.isArray(event.detail.onlinePlayers)) {
            console.log(`📋 Lista recibida con ${event.detail.onlinePlayers.length} jugadores`);
            
            event.detail.onlinePlayers.forEach((playerData, index) => {
                console.log(`🔄 Procesando jugador ${index + 1}/${event.detail.onlinePlayers.length}:`, {
                    username: playerData.username,
                    socketId: playerData.socketId,
                    position: playerData.position,
                    mySocketId: mySocketId,
                    isMyself: playerData.socketId === mySocketId
                });
                
                // FILTRAR: No añadir el propio jugador
                if (playerData.socketId === mySocketId) {
                    console.log('🚫 Ignorando jugador propio en lista inicial:', playerData.username);
                    return;
                }
                
                // Verificar que no esté ya en la lista (prevenir duplicados)
                if (gameState.onlinePlayers.has(playerData.socketId)) {
                    console.warn('⚠️ Jugador ya existe en la lista:', playerData.username);
                    return;
                }
                
                console.log('✨ Creando OnlinePlayer para:', playerData.username);
                const onlinePlayer = new OnlinePlayer(playerData);
                gameState.onlinePlayers.set(playerData.socketId, onlinePlayer);
                console.log(`👤 Jugador online cargado: ${playerData.username} en (${playerData.position.x}, ${playerData.position.y})`);
            });
            console.log(`✅ Total jugadores online en gameState.onlinePlayers DESPUÉS: ${gameState.onlinePlayers.size}`);
            console.log(`📊 Jugadores en el Map:`, Array.from(gameState.onlinePlayers.keys()));
        } else {
            console.warn('⚠️ onlinePlayers no es un array o está indefinido:', event.detail.onlinePlayers);
        }
        
        // Cargar NPCs sincronizados iniciales
        console.log('🔍 Procesando lista de NPCs sincronizados desde multiplayer-ready...');
        
        if (event.detail.npcs && Array.isArray(event.detail.npcs)) {
            console.log(`📋 Lista recibida con ${event.detail.npcs.length} NPCs`);
            
            // Verificar que gameState.syncedNPCs esté inicializado
            if (!gameState.syncedNPCs) {
                console.warn('⚠️ gameState.syncedNPCs no está inicializado, creando ahora...');
                gameState.syncedNPCs = new Map();
            }
            
            event.detail.npcs.forEach((npcData, index) => {
                
                const syncedNPC = {
                    instanceId: npcData.instanceId,
                    npcTypeId: npcData.npcTypeId,
                    npcKind: npcData.type, // enemy|merchant|priest|animal... (diálogo de NPCs no hostiles)
                    description: npcData.description || '',
                    look: npcData.look,
                    variant: npcData.variant,
                    name: npcData.name,
                    x: npcData.position.x,
                    y: npcData.position.y,
                    map: npcData.position.map,
                    appearance: npcData.appearance,
                    hp: npcData.stats.hp,
                    maxHp: npcData.stats.maxHp,
                    level: npcData.stats.level,
                    isAnimal: !!npcData.isAnimal,
                    behavior: npcData.behavior,
                    petOf: npcData.petOf || null,
                    isAlive: true
                };
                
                gameState.syncedNPCs.set(npcData.instanceId, syncedNPC);
                console.log(`✨ NPC añadido: ${npcData.name} en (${npcData.position.x}, ${npcData.position.y})`);
            });
            
            console.log(`✅ Total NPCs sincronizados en gameState.syncedNPCs: ${gameState.syncedNPCs.size}`);
            
            if (gameState.syncedNPCs.size > 0) {
                addChatMessage('system', `🎭 Hay ${gameState.syncedNPCs.size} criatura(s) en este mapa`);
            }
        } else {
            console.warn('⚠️ npcs no es un array o está indefinido:', event.detail.npcs);
        }
        
        // Configurar listeners de eventos de jugadores (solo si no se configuraron ya)
        if (!window.__MULTIPLAYER_LISTENERS_SETUP__) {
            setupMultiplayerListeners();
            window.__MULTIPLAYER_LISTENERS_SETUP__ = true;
        }
        
        // Actualizar UI con el estado cargado
        updateUI();
        
        console.log('✅ Evento multiplayer-ready procesado completamente');
    });
}

/**
 * Procesar datos de multiplayer que fueron precargados antes de iniciar el juego
 */
async function processMultiplayerInitData(data) {
    console.log('🔄 Procesando datos precargados de multiplayer...', data);
    
    // Verificar que gameState.onlinePlayers esté inicializado
    if (!gameState.onlinePlayers) {
        console.warn('⚠️ gameState.onlinePlayers no está inicializado, creando ahora...');
        gameState.onlinePlayers = new Map();
    }
    
    // Obtener mi socketId para filtrar
    const mySocketId = socketClient.getSocketId();
    console.log('🔑 Mi socketId para filtrado:', mySocketId);
    
    // IMPORTANTE: Cargar estado completo del servidor (HP, Mana, Inventario, etc.)
    if (data.characterData) {
        multiplayerManager.loadFullState(data.characterData, gameState);
    }
    
    // IMPORTANTE: Establecer posición inicial desde el servidor
    if (data.startPosition) {
        gameState.player.x = data.startPosition.x;
        gameState.player.y = data.startPosition.y;
        gameState.currentMap = data.startPosition.map;
        // Al entrar en una ciudad, a los novatos se les indica dónde está la zona de entrenamiento
        try { showZoneBanner(getStaticMap(gameState.currentMap), gameState.player?.level); } catch (e) { /* sin datos del mapa */ }
        console.log(`🎯 Posición inicial del jugador establecida: (${gameState.player.x}, ${gameState.player.y}) en mapa ${gameState.currentMap}`);
    }
    
    // Cargar jugadores online iniciales (EXCEPTO el propio)
    console.log('🔍 Procesando lista de jugadores online precargados...');
    if (data.onlinePlayers && Array.isArray(data.onlinePlayers)) {
        console.log(`📋 Lista precargada con ${data.onlinePlayers.length} jugadores`);
        
        data.onlinePlayers.forEach((playerData, index) => {
            console.log(`🔄 Procesando jugador precargado ${index + 1}/${data.onlinePlayers.length}:`, {
                username: playerData.username,
                socketId: playerData.socketId,
                position: playerData.position,
                mySocketId: mySocketId,
                isMyself: playerData.socketId === mySocketId
            });
            
            // FILTRAR: No añadir el propio jugador
            if (playerData.socketId === mySocketId) {
                console.log('🚫 Ignorando jugador propio en lista precargada:', playerData.username);
                return;
            }
            
            // Verificar que no esté ya en la lista (prevenir duplicados)
            if (gameState.onlinePlayers.has(playerData.socketId)) {
                console.warn('⚠️ Jugador ya existe en la lista:', playerData.username);
                return;
            }
            
            console.log('✨ Creando OnlinePlayer para:', playerData.username);
            const onlinePlayer = new OnlinePlayer(playerData);
            gameState.onlinePlayers.set(playerData.socketId, onlinePlayer);
            console.log(`👤 Jugador online cargado: ${playerData.username} en (${playerData.position.x}, ${playerData.position.y})`);
        });
        console.log(`✅ Total jugadores online precargados en gameState.onlinePlayers: ${gameState.onlinePlayers.size}`);
        console.log(`📊 Jugadores en el Map:`, Array.from(gameState.onlinePlayers.keys()));
    } else {
        console.warn('⚠️ onlinePlayers no es un array o está indefinido en datos precargados');
    }
    
    // Cargar NPCs sincronizados precargados
    console.log('🔍 Procesando lista de NPCs sincronizados precargados...');
    if (data.npcs && Array.isArray(data.npcs)) {
        console.log(`📋 Lista precargada con ${data.npcs.length} NPCs`);
        
        // Verificar que gameState.syncedNPCs esté inicializado
        if (!gameState.syncedNPCs) {
            console.warn('⚠️ gameState.syncedNPCs no está inicializado, creando ahora...');
            gameState.syncedNPCs = new Map();
        }
        
        data.npcs.forEach((npcData, index) => {
            console.log(`🔄 Procesando NPC precargado ${index + 1}/${data.npcs.length}:`, {
                name: npcData.name,
                instanceId: npcData.instanceId,
                position: npcData.position
            });
            
            const syncedNPC = {
                instanceId: npcData.instanceId,
                npcTypeId: npcData.npcTypeId,
                npcKind: npcData.type, // enemy|merchant|priest|animal... (diálogo de NPCs no hostiles)
                description: npcData.description || '',
                look: npcData.look,
                variant: npcData.variant,
                name: npcData.name,
                x: npcData.position.x,
                y: npcData.position.y,
                map: npcData.position.map,
                appearance: npcData.appearance,
                hp: npcData.stats.hp,
                maxHp: npcData.stats.maxHp,
                level: npcData.stats.level,
                isAnimal: !!npcData.isAnimal,
                behavior: npcData.behavior,
                petOf: npcData.petOf || null,
                isAlive: true
            };
            
            gameState.syncedNPCs.set(npcData.instanceId, syncedNPC);
            console.log(`✨ NPC precargado añadido: ${npcData.name} en (${npcData.position.x}, ${npcData.position.y})`);
        });
        
        console.log(`✅ Total NPCs sincronizados precargados en gameState.syncedNPCs: ${gameState.syncedNPCs.size}`);
    } else {
        console.warn('⚠️ npcs no es un array o está indefinido en datos precargados');
    }
    
    // Configurar listeners de eventos de jugadores (solo si no se configuraron ya)
    if (!window.__MULTIPLAYER_LISTENERS_SETUP__) {
        setupMultiplayerListeners();
        window.__MULTIPLAYER_LISTENERS_SETUP__ = true;
    }
    
    console.log('✅ Datos de multiplayer precargados procesados exitosamente');
}

/**
 * Configurar listeners de eventos multijugador
 */
function setupMultiplayerListeners() {
    // Cuando un jugador se une
    socketClient.on('player_joined', (data) => {
        console.log('🔵 EVENTO player_joined recibido:', data);
        console.log('🔵 gameState.onlinePlayers antes:', gameState.onlinePlayers?.size);
        
        // Verificación adicional: nunca debería llegar aquí porque SocketClient ya filtra,
        // pero por seguridad verificamos de nuevo
        if (socketClient.isMySocketId(data.socketId)) {
            console.log('🚫 Jugador propio detectado en player_joined (no debería pasar), ignorando');
            return;
        }
        
        // Verificar que no esté ya en la lista (prevenir duplicados)
        if (gameState.onlinePlayers.has(data.socketId)) {
            console.warn('⚠️ Jugador ya existe en la lista:', data.username);
            return;
        }
        
        const onlinePlayer = new OnlinePlayer(data);
        gameState.onlinePlayers.set(data.socketId, onlinePlayer);
        
        console.log('🔵 gameState.onlinePlayers después:', gameState.onlinePlayers?.size);
        console.log('🔵 Jugador añadido:', onlinePlayer);
        
        addChatMessage('system', `👋 ${data.username} se ha unido al juego`);
        console.log(`👤 Nuevo jugador: ${data.username} en (${data.position.x}, ${data.position.y})`);
    });

    // Cuando un jugador se mueve
    socketClient.on('player_moved', (data) => {
        // Sin log y sin tocar al jugador aquí: llega en cada paso de cada jugador cercano.
        // Se encola y se aplica una vez por fotograma (solo el último paso de cada uno).
        if (data?.position) queuePlayerMove(data.socketId, data.position);
    });

    // 🥷 Ocultarse: respuesta del servidor y avisos de quién se oculta/aparece
    socketClient.on('hide_result', (data) => {
        const msg = applyHideResult(data);
        if (msg) addChatMessage('system', msg);
        updateHideButton();
    });
    socketClient.on('player_hidden', (data) => {
        const msg = applyPlayerHidden(data, { mySocketId: socketClient.mySocketId });
        if (msg) addChatMessage('system', msg);
        updateHideButton();
    });

    // Otro jugador empieza/deja de trabajar (talar, pescar...)
    socketClient.on('player_working', (data) => {
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) player.setWork(data);
    });

    // Otro jugador empieza/deja de meditar
    socketClient.on('player_shapeshifted', (data) => {
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) player.setShapeshift(data);
    });
    // 🎭 Mi transformación: el animal lo elige el servidor al azar
    socketClient.on('shapeshift_result', (data) => {
        const msg = applyShapeshiftResult(gameState.player, data);
        if (msg) addChatMessage('system', msg);
    });

    socketClient.on('player_pose', (data) => {
        // El servidor rechaza montar sin caballo o tocar sin laúd: se quita también aquí
        if (data.socketId && data.socketId === (socketClient.mySocketId || socketClient.socket?.id)) {
            if (gameState.player && POSE_MISSING_MSG[data.reason]) {
                gameState.player.pose = null;
                addChatMessage('system', POSE_MISSING_MSG[data.reason]);
            }
            return;
        }
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) player.pose = data.pose || null;
    });
    socketClient.on('player_swing', (data) => {
        const player = gameState.onlinePlayers.get(data.socketId);
        if (!player) return;
        player.swingAt = Date.now();
        if (data.facing) player.facing = data.facing;
    });

    socketClient.on('player_meditating', (data) => {
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) player.setMeditation(data);
    });

    // El servidor rechazó un movimiento: volver a la posición que el servidor considera válida.
    // Sin esto el cliente se desincroniza y el servidor rechaza todos los movimientos siguientes
    // (valida que cada paso sea adyacente a la última posición aceptada).
    initSocial();
    socketClient.on('boat_built', (data) => {
        applyBoatBuilt(data, msg => addChatMessage('system', msg));
        updateUI();
    });
    socketClient.on('boat_build_failed', (data) => {
        applyBoatBuildFailed();
        updateUI();
        const msg = data?.reason === 'not_sailor'
            ? '🏴‍☠️ El servidor no ha aceptado el barco pirata: solo los Piratas (navegantes) pueden construirlo.'
            : data?.reason === 'no_tool'
            ? '🪚 El servidor no ha aceptado la barca: necesitas un Serrucho de Carpintero en el inventario.'
            : data?.reason === 'low_skill'
                ? `🪚 El servidor no ha aceptado la barca: necesitas Carpintería nivel ${data?.need} (tienes ${data?.have ?? 0}).`
                : `🪵 El servidor no ha aceptado la barca: necesitas ${data?.need || BOAT_WOOD_COST} de madera (tienes ${data?.have ?? 0}).`;
        addChatMessage('system', msg);
    });

    socketClient.on('movement_rejected', (data) => {
        const pos = data?.correctPosition;
        if (!pos || !gameState.player) return;
        if (pos.map && gameState.currentMap && pos.map !== gameState.currentMap) {
            // Cambio de mapa rechazado por el servidor: volver al mapa en el que nos tiene
            // (un rechazo antiguo de un paso en el mapa anterior se ignora)
            if (data.mapChangeRejected) changeMap(pos.map, pos.x, pos.y);
            return;
        }
        gameState.player.x = pos.x;
        gameState.player.y = pos.y;
    });

    // Cuando un jugador sale
    socketClient.on('player_left', (data) => {
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) {
            addChatMessage('system', `👋 ${player.username} ha salido del juego`);
            gameState.onlinePlayers.delete(data.socketId);
            console.log(`👋 Jugador ${player.username} eliminado. Quedan: ${gameState.onlinePlayers.size}`);
        }
    });

    // Cuando el jugador local cambia de mapa (recibe lista de jugadores en el nuevo mapa)
    socketClient.on('map_changed', (data) => {
        console.log('🗺️ EVENTO map_changed recibido:', data);
        console.log(`🗺️ Nuevo mapa: ${data.newMap}, jugadores: ${data.playersInMap?.length || 0}, NPCs: ${data.npcs?.length || 0}`);
        
        // IMPORTANTE: Actualizar el mapa actual PRIMERO
        gameState.currentMap = data.newMap;
        console.log(`✅ gameState.currentMap actualizado a: ${gameState.currentMap}`);
        
        // IMPORTANTE: Limpiar jugadores del mapa anterior
        gameState.onlinePlayers.clear();
        clearPendingMoves();
        console.log('🧹 Jugadores del mapa anterior limpiados');
        
        // IMPORTANTE: Limpiar NPCs del mapa anterior
        if (gameState.syncedNPCs) {
            gameState.syncedNPCs.clear();
            console.log('🧹 NPCs del mapa anterior limpiados');
        }
        
        // Regenerar el mapa visual y sus capas
        const mapResult = generateMap(data.newMap);
        if (mapResult && typeof mapResult === 'object' && mapResult.map && Array.isArray(mapResult.map)) {
            gameState.map = mapResult.map;
            gameState.roofLayer = mapResult.roofLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.doorLayer = mapResult.doorLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.windowLayer = mapResult.windowLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.propLayer = mapResult.propLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            console.log('✅ Capas del mapa regeneradas');
        } else if (mapResult && Array.isArray(mapResult)) {
            gameState.map = mapResult;
            gameState.roofLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.doorLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.windowLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            gameState.propLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
            console.log('✅ Mapa simple regenerado');
        }
        
        // Regenerar contenido del mapa (objetos locales, enemigos locales)
        gameState.objects = generateObjects(data.newMap);
        syncGroundObjects();
        gameState.enemies = generateEnemies(data.newMap);
        gameState.npcs = generateNPCs(data.newMap);
        console.log('✅ Contenido del mapa regenerado');
        
        // Obtener mi socketId para filtrar
        const mySocketId = socketClient.getSocketId();
        
        // Cargar jugadores del nuevo mapa (EXCEPTO el propio)
        if (data.playersInMap && Array.isArray(data.playersInMap)) {
            data.playersInMap.forEach(playerData => {
                // FILTRAR: No añadir el propio jugador
                if (playerData.socketId === mySocketId) {
                    console.log('🚫 Ignorando jugador propio en lista de nuevo mapa:', playerData.username);
                    return;
                }
                
                const onlinePlayer = new OnlinePlayer(playerData);
                gameState.onlinePlayers.set(playerData.socketId, onlinePlayer);
                console.log(`👤 Jugador cargado en nuevo mapa: ${playerData.username} en (${playerData.position.x}, ${playerData.position.y})`);
            });
            console.log(`✅ Total jugadores en nuevo mapa: ${gameState.onlinePlayers.size}`);
            
            if (gameState.onlinePlayers.size > 0) {
                addChatMessage('system', `🗺️ Hay ${gameState.onlinePlayers.size} jugador(es) en este mapa`);
            }
        }
        
        // Cargar NPCs del nuevo mapa
        if (data.npcs && Array.isArray(data.npcs)) {
            console.log(`🔍 Procesando ${data.npcs.length} NPCs del nuevo mapa...`);
            
            data.npcs.forEach(npcData => {
                const syncedNPC = {
                    instanceId: npcData.instanceId,
                    npcTypeId: npcData.npcTypeId,
                    npcKind: npcData.type, // enemy|merchant|priest|animal... (diálogo de NPCs no hostiles)
                    description: npcData.description || '',
                    look: npcData.look,
                    variant: npcData.variant,
                    name: npcData.name,
                    x: npcData.position.x,
                    y: npcData.position.y,
                    map: npcData.position.map,
                    appearance: npcData.appearance,
                    hp: npcData.stats.hp,
                    maxHp: npcData.stats.maxHp,
                    level: npcData.stats.level,
                    isAnimal: !!npcData.isAnimal,
                    behavior: npcData.behavior,
                    petOf: npcData.petOf || null,
                    isAlive: true
                };
                
                gameState.syncedNPCs.set(npcData.instanceId, syncedNPC);
                console.log(`✨ NPC cargado en nuevo mapa: ${npcData.name} en (${npcData.position.x}, ${npcData.position.y})`);
            });
            
            console.log(`✅ Total NPCs en nuevo mapa: ${gameState.syncedNPCs.size}`);
            
            if (gameState.syncedNPCs.size > 0) {
                addChatMessage('system', `🎭 Hay ${gameState.syncedNPCs.size} criatura(s) en este mapa`);
            }
        }
    });

    // Efectos de sonido de los eventos del servidor (golpes recibidos, ataques de otros, objetos, comercio...)
    attachOnlineSfx(socketClient);

    // Mensajes de chat del servidor
    // Palabras mágicas de otro jugador del mapa: sobre su cabeza, con el color del tipo de hechizo
    socketClient.on('spell_words', (data) => {
        const caster = data?.socketId && gameState.onlinePlayers?.get(data.socketId);
        if (caster && !socketClient.isMySocketId(data.socketId)) {
            import('../systems/SpellWords.js').then(({ showSpellWords }) => showSpellWords(caster, data.spellId));
        }
    });

    socketClient.on('chat_message', (data) => {
        console.log('💬 Mensaje de chat recibido del servidor:', data);
        
        // Importar la función receiveChatMessage de Chat.js
        import('../ui/Chat.js').then(({ receiveChatMessage }) => {
            receiveChatMessage(data);
        });
    });

    // Cuando el servidor fuerza la desconexión
    socketClient.on('force_disconnect', (data) => {
        console.warn('⚠️ DESCONEXIÓN FORZADA:', data.message);
        
        // Desconectar el socket
        socketClient.disconnect();
        
        // Limpiar estado del juego
        gameState.isOnline = false;
        if (gameState.onlinePlayers) {
            gameState.onlinePlayers.clear();
        }
        
        // Recargar la página para volver a la pantalla de login
        // con un mensaje informativo
        alert(data.message || 'Has sido desconectado del juego');
        window.location.reload();
    });

    // ===== COMBAT PVP EVENTS =====
    
    // Cuando somos atacados por otro jugador
    socketClient.on('player_attacked', (data) => {
        console.log('⚔️ EVENTO player_attacked recibido:', data);
        
        // Importar y llamar handler de Combat.js
        import('../systems/Combat.js').then(({ handlePlayerAttacked }) => {
            handlePlayerAttacked(data);
        });
    });

    // Cuando atacamos a otro jugador (resultado del ataque)
    socketClient.on('player_attack_result', (data) => {
        console.log('⚔️ EVENTO player_attack_result recibido:', data);
        applyServerManaCorrection(data);
        
        // Importar y llamar handler de Combat.js
        import('../systems/Combat.js').then(({ handlePlayerAttackResult }) => {
            handlePlayerAttackResult(data);
        });
    });

    // Evento «todos contra todos»: mientras dure se puede pelear en las ciudades del evento
    socketClient.on('pvp_event', (data) => {
        const wasActive = !!gameState.pvpEvent?.active;
        gameState.pvpEvent = data && data.active ? data : null;
        if (gameState.pvpEvent) {
            const mins = Math.max(1, Math.round((data.endsAt - Date.now()) / 60000));
            const where = data.maps ? data.maps.map(m => getStaticMap(m)?.name || m).join(', ') : 'todas las ciudades';
            addChatMessage('system', `⚔️ ¡Evento todos contra todos! Se puede pelear en ${where} durante ${mins} min, sin ganar criminalidad.`);
        } else if (wasActive) {
            addChatMessage('system', '🛡️ Fin del evento todos contra todos: las ciudades vuelven a ser zona segura.');
        }
    });

    // Cuando observamos un combate entre otros jugadores
    socketClient.on('combat_action', (data) => {
        console.log('👁️ EVENTO combat_action recibido:', data);
        
        // Importar y llamar handler de Combat.js
        import('../systems/Combat.js').then(({ handleCombatAction }) => {
            handleCombatAction(data);
        });
    });

    // Cuando subimos de nivel
    socketClient.on('level_up', (data) => {
        console.log('🎉🎉🎉 EVENTO level_up RECIBIDO 🎉🎉🎉');
        console.log('  Datos completos:', data);
        console.log(`  Nuevo nivel: ${data.newLevel}`);
        console.log(`  Nuevo HP máximo: ${data.newMaxHp}`);
        console.log(`  Nuevo Mana máximo: ${data.newMaxMana}`);
        
        if (gameState.player) {
            const oldLevel = gameState.player.level;
            const oldMaxHp = gameState.player.maxHp;
            const oldMaxMana = gameState.player.maxMana;
            
            // Actualizar nivel
            gameState.player.level = data.newLevel;
            // Puntos de habilidad: los da el servidor (10 por nivel)
            if (Number.isFinite(Number(data.skillPoints))) gameState.player.skillPoints = Math.max(0, Math.floor(Number(data.skillPoints)));
            
            // Actualizar HP (máximo y actual - curado completamente)
            gameState.player.maxHp = data.newMaxHp;
            gameState.player.hp = data.newMaxHp;
            
            // Actualizar Mana (máximo y actual - recarga completa)
            gameState.player.maxMana = data.newMaxMana;
            gameState.player.mana = data.newMaxMana;
            
            // Actualizar experiencia y límite del nuevo nivel
            gameState.player.experience = data.currentExp || 0;
            gameState.player.expToNextLevel = data.expForNext || 0;
            
            console.log(`  🔄 Stats actualizados:`);
            console.log(`    Nivel: ${oldLevel} → ${gameState.player.level}`);
            console.log(`    HP: ${oldMaxHp} → ${gameState.player.maxHp} (curado a ${gameState.player.hp})`);
            console.log(`    Mana: ${oldMaxMana} → ${gameState.player.maxMana} (recargado a ${gameState.player.mana})`);
            console.log(`    EXP: ${gameState.player.experience}/${gameState.player.expToNextLevel}`);
        }
        
        addChatMessage('system', `🎉 ¡HAS SUBIDO AL NIVEL ${data.newLevel}!`);
        addChatMessage('system', `✨ HP Máximo: ${data.newMaxHp} (+10) | Mana Máximo: ${data.newMaxMana} (+5)`);
        addChatMessage('system', `💚 ¡Has sido curado completamente!`);
        
        // Actualizar UI
        updateUI();
        
        console.log('  ✅ level_up procesado completamente\n');
        
        audioManager.playLevelUp();
    });

    // Cuando el servidor actualiza stats (exp, oro, nivel) - se emite tras matar un NPC
    // Lista de hechizos que acepta el servidor (descarta los aprendidos sin gastar el libro)
    socketClient.on('spells_sync', (data) => {
        setPlayerSpellsFromServer(data && data.spells);
        updateSpellsList();
        addChatMessage('system', '📖 El servidor ha corregido tu lista de hechizos.');
    });

    // Experiencia de descanso acumulada mientras estabas desconectado
    const onRestUpdate = (data) => {
        if (!gameState.player || !data) return;
        gameState.player.restExp = Math.max(0, data.restExp || 0);
        gameState.player.restCap = data.restCap || 0;
        if (gameState.player.restExp > 0) {
            const extra = data.gained > 0 ? ` (+${data.gained} desde tu última visita)` : '';
            addChatMessage('system', `💤 Estás descansado: tus próximos ${gameState.player.restExp} de EXP cazando valen el doble${extra}.`);
        }
        updateUI();
    };
    socketClient.on('rest_update', onRestUpdate);
    if (socketClient.lastRestUpdate) onRestUpdate(socketClient.lastRestUpdate);

    socketClient.on('stats_update', (data) => {
        console.log('📊 EVENTO stats_update recibido:', data);
        
        if (gameState.player) {
            // Actualizar experiencia actual y límite para el siguiente nivel
            if (data.experience !== undefined) {
                gameState.player.experience = data.experience;
            }
            if (data.expForNext !== undefined) {
                gameState.player.expToNextLevel = data.expForNext;
            }
            // Actualizar nivel (puede haber subido)
            if (data.level !== undefined) {
                gameState.player.level = data.level;
            }
            // Actualizar oro
            if (data.gold !== undefined) {
                gameState.player.gold = data.gold;
            }
            // Actualizar HP/Mana si vienen (ej. tras level up)
            if (data.hp !== undefined) gameState.player.hp = data.hp;
            if (data.maxHp !== undefined) gameState.player.maxHp = data.maxHp;
            if (data.mana !== undefined) gameState.player.mana = data.mana;
            if (data.maxMana !== undefined) gameState.player.maxMana = data.maxMana;
            // Experiencia de descanso: aviso cuando se gasta la bolsa
            if (data.restExp !== undefined) {
                if (data.restBonus > 0 && data.restExp === 0) {
                    addChatMessage('system', '💤 Se acabó tu descanso: la experiencia vuelve a ser normal.');
                }
                gameState.player.restExp = data.restExp;
            }
            
            console.log(`  ✅ Stats actualizados: EXP=${gameState.player.experience}/${gameState.player.expToNextLevel}, Nivel=${gameState.player.level}, Oro=${gameState.player.gold}`);
        }
        
        updateUI();
    });

    // El servidor rechaza la resurrección (p. ej. lejos de un sacerdote): seguimos siendo fantasma
    socketClient.on('resurrect_result', (data) => {
        if (!data || data.success || data.reason === 'Ya estás vivo') return;
        gameState.player.isGhost = true;
        gameState.player.hp = 0;
        addChatMessage('system', `⛪ No se pudo resucitar: ${data.reason || 'error'}`);
        updateUI();
    });

    // Hoguera: descanso o reavivado confirmado por el servidor
    socketClient.on('bonfire_result', (data) => {
        handleBonfireResult(gameState.player, data, { say: addChatMessage });
        updateUI();
    });

    // Cuando cambia el estado de un jugador (muerte/resurrección)
    socketClient.on('player_state_changed', (data) => {
        console.log('👻 EVENTO player_state_changed recibido:', data);
        
        const player = gameState.onlinePlayers.get(data.socketId);
        if (player) {
            // Actualizar estado del jugador
            player.isGhost = data.isGhost;
            player.isAlive = data.isAlive;
            player.hp = data.hp || 0;
            if (data.isGhost || data.isAlive === false) player.setMeditation(null);
            
            if (data.maxHp) {
                player.maxHp = data.maxHp;
            }
            
            console.log(`👻 Estado actualizado para ${data.username}: isGhost=${data.isGhost}, hp=${player.hp}`);
            
            // Mostrar mensaje según el motivo
            if (data.reason === 'death') {
                import('../ui/UI.js').then(({ addChatMessage }) => {
                    addChatMessage('system', `💀 ${data.username} ha muerto${data.killedBy ? ` a manos de ${data.killedBy}` : ''}`);
                });
            } else if (data.reason === 'resurrection') {
                import('../ui/UI.js').then(({ addChatMessage }) => {
                    addChatMessage('system', `⛪ ${data.username} ha resucitado`);
                });
            }
        } else {
            console.warn('⚠️ player_state_changed recibido para jugador desconocido:', data.socketId);
        }
    });

    // ===== EVENTOS DE NPCs SINCRONIZADOS =====

    // Cuando un NPC es spawneado
    socketClient.on('npc_spawned', (data) => {
        console.log('✨ EVENTO npc_spawned recibido:', data);
        
        const syncedNPC = {
            instanceId: data.instanceId,
            npcTypeId: data.npcTypeId,
            npcKind: data.type, // enemy|merchant|priest|animal... (diálogo de NPCs no hostiles)
            description: data.description || '',
            look: data.look,
            variant: data.variant,
            name: data.name,
            x: data.position.x,
            y: data.position.y,
            map: data.position.map,
            appearance: data.appearance,
            hp: data.stats.hp,
            maxHp: data.stats.maxHp,
            level: data.stats.level,
            isAnimal: !!data.isAnimal,
            behavior: data.behavior,
            petOf: data.petOf || null,
            isAlive: true
        };
        
        if (syncedNPC.petOf) markCast(syncedNPC, 'summon');
        gameState.syncedNPCs.set(data.instanceId, syncedNPC);
        console.log(`✨ NPC añadido: ${data.name} en (${data.position.x}, ${data.position.y})`);
    });

    // Mascota del Domador
    socketClient.on('pet_update', (data) => {
        import('../ui/ProfessionMenu.js').then(m => m.onPetUpdate(data));
    });

    // Cuando un NPC se mueve
    socketClient.on('npc_moved', (data) => {
        const npc = gameState.syncedNPCs.get(data.instanceId);
        if (npc) {
            npc.x = data.position.x;
            npc.y = data.position.y;
            npc.heading = data.position.heading;
            // Pájaros: el servidor avisa de que se va volando (el animador hace el vuelo)
            if (data.flying) npc.flightAt = Date.now();
        }
    });

    // Cuando cambia el HP de un NPC
    socketClient.on('npc_hp_changed', (data) => {
        const npc = gameState.syncedNPCs.get(data.instanceId);
        if (npc) {
            // Golpe: efecto de daño encima del sprite (mágico si viene de un hechizo)
            if ((Number(data.damage) || 0) > 0 || (typeof data.hp === 'number' && data.hp < npc.hp)) {
                triggerHit(npc, data.spellId || data.isSpell || data.damageType === 'magic' ? 'magic' : 'physical');
            }
            npc.hp = data.hp;
            npc.maxHp = data.maxHp;
            if (typeof data.level === 'number') npc.level = data.level;
            console.log(`💔 NPC recibió ${data.damage} de daño (HP: ${data.hp}/${data.maxHp})`);
        }
    });

    // Cuando un NPC muere
    socketClient.on('npc_died', (data) => {
        console.log('💀 EVENTO npc_died recibido:', data);
        
        const npc = gameState.syncedNPCs.get(data.instanceId);
        if (npc) {
            npc.isAlive = false;
            npc.hp = 0;
            npc.poisoned = false;
            npc.paralyzedUntil = 0;
            console.log(`💀 NPC ${data.npcName} ha muerto`);
            
            // Eliminar NPC después de un breve delay para mostrar animación de muerte
            setTimeout(() => {
                gameState.syncedNPCs.delete(data.instanceId);
                console.log(`🗑️ NPC ${data.npcName} eliminado del mapa`);
            }, 1000);
        }
    });

    // Cuando un NPC respawnea
    socketClient.on('npc_respawned', (data) => {
        console.log('🔄 EVENTO npc_respawned recibido:', data);
        
        const syncedNPC = {
            instanceId: data.instanceId,
            npcTypeId: data.npcTypeId,
            npcKind: data.type, // enemy|merchant|priest|animal... (diálogo de NPCs no hostiles)
            description: data.description || '',
            look: data.look,
            variant: data.variant,
            name: data.name,
            x: data.position.x,
            y: data.position.y,
            map: data.position.map,
            appearance: data.appearance,
            hp: data.stats.hp,
            maxHp: data.stats.maxHp,
            level: data.stats.level,
            isAnimal: !!data.isAnimal,
            behavior: data.behavior,
            petOf: data.petOf || null,
            isAlive: true
        };
        
        gameState.syncedNPCs.set(data.instanceId, syncedNPC);
        console.log(`🔄 NPC respawneado: ${data.name} en (${data.position.x}, ${data.position.y})`);
    });

    // Cuando recibimos recompensa de un NPC
    socketClient.on('npc_reward', (data) => {
        console.log('💰💰💰 EVENTO npc_reward RECIBIDO 💰💰💰');
        console.log('  Datos completos:', data);
        console.log(`  NPC: ${data.npcName}`);
        console.log(`  EXP: ${data.experience}`);
        console.log(`  Oro: ${data.gold}`);
        console.log(`  Killer: ${data.wasKiller}`);
        
        let rewardMessage = `💰 Has recibido `;
        const rewards = [];
        
        if (data.experience > 0) {
            rewards.push(`${data.experience} EXP`);
            console.log(`  ✅ Añadiendo ${data.experience} EXP al mensaje`);
        }
        
        if (data.gold > 0) {
            rewards.push(`${data.gold} oro`);
            console.log(`  ✅ Añadiendo ${data.gold} oro al mensaje`);
        }
        
        rewardMessage += rewards.join(' y ');
        
        if (data.wasKiller) {
            rewardMessage += ` (¡Golpe final!)`;
        }
        if (data.partyShare) {
            rewardMessage += ` 👥 (experiencia de grupo)`;
        }
        
        console.log(`  📝 Mensaje final: ${rewardMessage}`);
        addChatMessage('system', rewardMessage);
        
        // Actualizar stats del jugador (si están disponibles en gameState)
        console.log('  🔄 Actualizando gameState.player...');
        if (data.experience > 0 && gameState.player) {
            const oldExp = gameState.player.experience || 0;
            gameState.player.experience = oldExp + data.experience;
            console.log(`    EXP: ${oldExp} → ${gameState.player.experience}`);
        }
        
        if (data.gold > 0 && gameState.player) {
            const oldGold = gameState.player.gold || 0;
            gameState.player.gold = oldGold + data.gold;
            console.log(`    Oro: ${oldGold} → ${gameState.player.gold}`);
        }
        
        // Actualizar UI
        console.log('  🔄 Actualizando UI...');
        updateUI();
        console.log('  ✅ npc_reward procesado completamente\n');
    });

    // 🧚 El hada de los novatos (nivel ≤ 7) cura o ataca: lo decide el servidor
    socketClient.on('fairy_action', (data) => {
        if (!gameState.player || !data) return;
        if (data.type === 'heal') {
            if (Number.isFinite(data.hp)) gameState.player.hp = data.hp;
            if (Number.isFinite(data.maxHp)) gameState.player.maxHp = data.maxHp;
            addChatMessage('system', `🧚 Tu hada te cura: +${data.amount} vida`);
        } else if (data.type === 'attack') {
            addChatMessage('player', `🧚 Tu hada pica a ${data.npcName || 'el monstruo'} causando ${data.damage} de daño`);
        }
        updateUI();
    });

    // 🧚 Poblado de las hadas: cuántas viven allí (según las liberadas) y cuál es la del jugador
    setFairyVillageRequester(() => {
        if (!socketClient.isConnected) return false;
        socketClient.send('fairy_village_get');
        return true;
    });
    socketClient.on('fairy_village', (data) => {
        if (!setFairyVillageData(data, gameState.player?.fairyRole)) return;
        if (gameState.currentMap === FAIRY_VILLAGE_MAP) announceAssigned(addChatMessage);
    });

    // Cuando un NPC dropea loot
    socketClient.on('npc_loot_dropped', (data) => {
        console.log('📦 EVENTO npc_loot_dropped recibido:', data);
        
        // El botín cae al suelo donde murió el monstruo (llega por ground_item_added): solo avisamos
        if (data.onGround) { announceGroundLoot(data, addChatMessage); return; }
        // Servidor antiguo: el botín iba directo al inventario
        const got = [], lost = [];
        for (const it of data.items || []) {
            const def = ITEM_TYPES[it.itemId];
            const label = `${def?.icon || '📦'} ${it.amount}x ${def?.name || it.name || it.itemId}`;
            (def && addItemToInventory(it.itemId, it.amount) ? got : lost).push(label);
        }
        if (got.length) addChatMessage('system', `🎒 Botín de ${data.npcName || 'el monstruo'}: ${got.join(', ')}`);
        // Objetos con rareza (los genera el servidor): aviso aparte para que se note
        for (const it of data.items || []) {
            const def = ITEM_TYPES[it.itemId];
            if (def?.rarity && got.length) {
                addChatMessage('system',
                    `${def.rarity === 'legendary' ? '🌟' : '✨'} ¡${def.rarityName}! ${def.name}: ${def.affixLines.join(', ')}`);
            }
        }
        if (lost.length) addChatMessage('error', `🎒 No te cabe en el inventario: ${lost.join(', ')}`);
        updateUI();
    });

    // Cuando vemos acción de combate de un NPC
    socketClient.on('npc_combat_action', (data) => {
        console.log('⚔️ EVENTO npc_combat_action recibido:', data);
        // Embestida del monstruo hacia su objetivo
        // Mascota de Domador contra un NPC (o al revés): targetInstanceId
        const target = data.targetInstanceId !== undefined
            ? gameState.syncedNPCs?.get(data.targetInstanceId)
            : data.targetSocketId === socketClient.socket?.id
            ? gameState.player
            : gameState.onlinePlayers?.get(data.targetSocketId);
        if (target && data.instanceId !== undefined) notifyEnemyAttack(data.instanceId, target.x, target.y);
        // Llamarada de un dragón, salto del Tibicena o erupción de Guayota (también la ven los demás jugadores del mapa)
        if (ABILITY_FX[data.ability]) {
            const npc = gameState.syncedNPCs?.get(data.instanceId);
            addBreathFx(ABILITY_FX[data.ability], data.from || npc, data.to || target, data.ability === 'lava_eruption' ? 900 : 700, Date.now(), { ability: data.ability, aoe: 0.8 });
            if (data.missed && data.targetSocketId === socketClient.socket?.id) {
                addChatMessage('combat', data.ability === 'shadow_leap'
                    ? `💨 Esquivas el salto de ${data.npcName}.`
                    : `💨 Esquivas la llamarada de ${data.npcName}.`);
            }
        }
        // Combate de tu mascota: entrena Domar
        const petId = gameState.pet?.instanceId;
        if (petId != null && (data.instanceId === petId || data.targetInstanceId === petId)) {
            import('../ui/ProfessionMenu.js').then(m => m.onPetCombat(data));
        }
    });

    // Puertas (las controla el servidor: todos los jugadores del mapa ven el mismo estado)
    socketClient.on('doors_state', (data) => handleDoorsState(gameState, data));
    socketClient.on('door_state', (data) => {
        if (!handleDoorState(gameState, data)) return;
        const mine = data.by && socketClient.isMySocketId(data.by);
        const p = gameState.player;
        const near = p && Math.abs(p.x - data.x) + Math.abs(p.y - data.y) <= 12;
        if (mine || near) audioManager.play(data.open ? 'world/openDoor' : 'world/closeDoor', 'world');
        // Las puertas dobles mandan un door_state por hoja: un único mensaje por acción
        if (mine && Date.now() - (gameState._lastDoorMsg || 0) > 300) {
            gameState._lastDoorMsg = Date.now();
            addChatMessage('system', data.open ? '🔓 Has abierto la puerta.' : '🔒 Has cerrado la puerta.');
        }
    });
    socketClient.on('door_rejected', (data) => {
        if (data?.reason) addChatMessage('system', `🚪 ${data.reason}`);
    });

    // Guardias (los mueve el servidor; NPC.update aplica las posiciones)
    socketClient.on('guards_state', (data) => {
        const positions = {};
        for (const g of data.guards || []) positions[g.index] = { x: g.x, y: g.y };
        gameState.guardState = { map: data.map, positions };
    });
    socketClient.on('guard_moved', (data) => {
        const gs = gameState.guardState;
        if (gs && gs.map === data.map) gs.positions[data.index] = { x: data.x, y: data.y };
    });
    // Guardias muertos (p. ej. por jugadores de Godot): se quitan del mapa hasta que reaparecen
    const hideGuard = (map, index) => {
        if (map !== gameState.currentMap) return;
        const i = gameState.npcs.findIndex(n => n.mapIndex === index && String(n.type).startsWith('guard'));
        if (i < 0) return;
        gameState.deadGuards = gameState.deadGuards || new Map();
        gameState.deadGuards.set(index, gameState.npcs[i]);
        gameState.npcs.splice(i, 1);
    };
    socketClient.on('guards_state', (data) => {
        for (const g of data.guards || []) if (g.alive === false) hideGuard(data.map, g.index);
    });
    socketClient.on('guard_died', (data) => {
        hideGuard(data.map, data.index);
        setGuardParalyzed(data.map, data.index, 0);
        setGuardPoisoned(data.map, data.index, false);
    });
    // Guardias paralizados (por hechizos de cualquier jugador): se dibujan con un aura azul
    const setGuardParalyzed = (map, index, ms) => {
        gameState.paralyzedGuards = gameState.paralyzedGuards || new Map();
        const key = `${map}:${index}`;
        if (ms > 0) gameState.paralyzedGuards.set(key, Date.now() + ms);
        else gameState.paralyzedGuards.delete(key);
    };
    socketClient.on('guards_state', (data) => {
        for (const g of data.guards || []) setGuardParalyzed(data.map, g.index, g.paralyzedMs || 0);
    });
    const setGuardPoisoned = (map, index, active) => {
        gameState.poisonedGuards = gameState.poisonedGuards || new Set();
        if (active) gameState.poisonedGuards.add(`${map}:${index}`);
        else gameState.poisonedGuards.delete(`${map}:${index}`);
    };
    // Parálisis y veneno de cualquier PNJ (guardias y NPCs del servidor); se dibujan con StatusFx
    socketClient.on('npc_status_changed', (data) => {
        if (!data || (data.effect !== 'paralyzed' && data.effect !== 'poisoned')) return;
        if (data.isGuard) {
            if (data.effect === 'paralyzed') {
                // Sin duración (versiones antiguas del servidor): 5 s, como el hechizo
                setGuardParalyzed(data.map, data.index, data.active ? (data.duration || 5000) : 0);
                if (data.active && data.map === gameState.currentMap) {
                    const npc = gameState.npcs.find(n => n.mapIndex === data.index && String(n.type).startsWith('guard'));
                    if (npc) addChatMessage('combat', `✨ ${npc.name} queda paralizado.`);
                }
            } else {
                setGuardPoisoned(data.map, data.index, !!data.active);
            }
            return;
        }
        const npc = gameState.syncedNPCs?.get(data.instanceId);
        if (npc) applyStatusChange(npc, data);
    });
    // Otro jugador del mapa se envenena o se cura (el propio llega por player_status_changed)
    socketClient.on('player_status_broadcast', (data) => {
        if (!data || data.socketId === socketClient.socket?.id) return;
        const player = gameState.onlinePlayers?.get(data.socketId);
        if (player) applyStatusChange(player, data);
    });
    // Vida de los guardias (atacados por cualquier jugador web o Godot)
    socketClient.on('guard_hp_changed', (data) => {
        if (!data || data.map !== gameState.currentMap) return;
        const npc = gameState.npcs.find(n => n.mapIndex === data.index && String(n.type).startsWith('guard'));
        if (!npc) return;
        if (typeof data.maxHp === 'number') npc.maxHp = data.maxHp;
        if (typeof data.hp === 'number') npc.hp = data.hp;
    });
    socketClient.on('guard_respawned', (data) => {
        const npc = gameState.deadGuards && gameState.deadGuards.get(data.index);
        if (!npc) return;
        gameState.deadGuards.delete(data.index);
        if (data.map !== gameState.currentMap || npc.currentMap !== data.map) return;
        if (gameState.npcs.some(n => n.mapIndex === data.index)) return; // mapa recargado: ya está
        npc.x = data.x;
        npc.y = data.y;
        if (gameState.guardState && gameState.guardState.map === data.map) {
            gameState.guardState.positions[data.index] = { x: data.x, y: data.y };
        }
        gameState.npcs.push(npc);
    });
    // El servidor corrige la vida que le hemos reportado (no se fía del cliente)
    socketClient.on('hp_corrected', (data) => {
        if (!gameState.player || gameState.player.isGhost) return;
        if (typeof data.maxHp === 'number') gameState.player.maxHp = data.maxHp;
        gameState.player.hp = Math.max(0, Math.min(data.hp, gameState.player.maxHp));
        updateUI();
    });
    socketClient.on('guard_justice', (data) => {
        if (gameState.player) gameState.player.criminalStatus = data.criminalStatus;
        addChatMessage('system', `⚖️ La guardia te ha impartido justicia: -${data.reduction} puntos (${data.oldStatus} → ${data.criminalStatus})`);
        updateUI();
    });

    // Cuando somos atacados por un NPC
    // Un dragón toma aire antes de escupir fuego: aviso para apartarse
    socketClient.on('npc_breath_charge', (data) => {
        const npc = gameState.syncedNPCs?.get(data.instanceId);
        addBreathFx('charge', data.from || npc, data.to || npc, data.windupMs, Date.now(), { ability: data.ability, aoe: data.aoe });
        if (data.ability === 'lava_eruption') {
            addChatMessage('combat', `🌋 ¡${data.npcName} hace temblar el suelo! Sal del círculo de lava.`);
        } else if (data.targetSocketId === socketClient.socket?.id) {
            addChatMessage('combat', data.ability === 'shadow_leap'
                ? `🐺 ¡${data.npcName} se agazapa en la sombra para saltar sobre ti! Aléjate.`
                : `🔥 ¡${data.npcName} toma aire para escupir fuego! Aléjate.`);
        }
    });

    socketClient.on('npc_attacked_player', (data) => {
        console.log('⚠️ EVENTO npc_attacked_player recibido:', data);
        
        addChatMessage('combat', data.ability === 'fire_breath'
            ? `🔥 ¡${data.npcName} te abrasa con su aliento y te causa ${data.damage} de daño!`
            : data.ability === 'shadow_leap'
            ? `🐺 ¡${data.npcName} salta desde la sombra y te muerde: ${data.damage} de daño!`
            : data.ability === 'lava_eruption'
            ? `🌋 ¡La lava de ${data.npcName} te quema y te causa ${data.damage} de daño!`
            : `⚠️ ${data.npcName} te ataca y te causa ${data.damage} de daño!`);
        if (data.fairyBlocked > 0) addChatMessage('combat', `🧚 Tu hada de defensa para ${data.fairyBlocked} de daño`);
        if (gameState.player && data.instanceId !== undefined) {
            notifyEnemyAttack(data.instanceId, gameState.player.x, gameState.player.y);
        }
        
        // Actualizar HP del jugador local
        if (gameState.player) {
            if (data.damage > 0) triggerHit(gameState.player, ABILITY_FX[data.ability] ? 'magic' : 'physical');
            gameState.player.hp = Math.max(0, gameState.player.hp - data.damage);
            updateUI();
            
            // Verificar muerte
            if (gameState.player.hp <= 0) {
                import('../systems/Combat.js').then(({ enterGhostMode }) => {
                    enterGhostMode(data.npcName);
                });
            }
        }
    });

    // Veneno aplicado por un monstruo del servidor (o curado)
    socketClient.on('player_status_changed', (data) => {
        if (!gameState.player || !data || data.effect !== 'poisoned') return;
        const was = !!gameState.player.poisoned;
        gameState.player.poisoned = !!data.active;
        if (data.active && !was) {
            addChatMessage('combat', `☠️ ${data.source || 'Algo'} te ha envenenado.`);
        } else if (!data.active && was) {
            addChatMessage('system', '💚 Ya no estás envenenado.');
        }
        updateUI();
    });

    // Daño periódico del veneno (lo calcula el servidor)
    socketClient.on('player_poison_tick', (data) => {
        const player = gameState.player;
        if (!player || player.isGhost || player.hp <= 0 || !data) return;
        const damage = Number(data.damage) || 0;
        addChatMessage('combat', `☠️ El veneno te causa ${damage} de daño.`);
        const hp = typeof data.hp === 'number' ? data.hp : player.hp - damage;
        player.hp = Math.max(0, Math.min(hp, player.maxHp));
        updateUI();
        if (player.hp <= 0) {
            player.poisoned = false;
            import('../systems/Combat.js').then(({ enterGhostMode }) => {
                enterGhostMode('el veneno');
            });
        }
    });

    // Guardia local a partir de su ID de servidor ("mapa#índice")
    const findGuardById = (guardId) => {
        const [map, idx] = String(guardId).split('#');
        if (map !== gameState.currentMap) return null;
        return gameState.npcs.find(n => n.mapIndex === Number(idx) && String(n.type).startsWith('guard')) || null;
    };

    // Resultado de atacar a un NPC
    // Cambio de facción confirmado (o rechazado) por el servidor
    // Misión de bienvenida «Primeros pasos» (progreso y recompensas en el servidor)
    socketClient.on('quest_update', (data) => handleQuestUpdate(data, addChatMessage));
    // Misiones secundarias de los NPC dadores (js/systems/SideQuests.js)
    socketClient.on('side_quests_update', (data) => handleSideQuestsUpdate(data, addChatMessage));
    socketClient.on('side_quest_result', (data) => { handleSideQuestResult(data, addChatMessage); updateUI(); });
    if (socketClient.lastSideQuests) handleSideQuestsUpdate({ quests: socketClient.lastSideQuests.quests });
    // Skills: en el modo online las sube el servidor (puntos, Navegación, Domar…); la web copia lo que manda
    import('../systems/ServerEconomy.js').then(({ applySkillsSync, applySkillTrainings }) => {
        socketClient.on('skills_sync', (data) => { applySkillsSync(data); updateUI(); });
        socketClient.on('skill_training', (data) => { if (applySkillTrainings(data, addChatMessage)) updateUI(); });
        if (socketClient.lastSkillsSync) { applySkillsSync(socketClient.lastSkillsSync); updateUI(); }
    });
    // Objetos tirados al suelo: compartidos por todos los jugadores del mapa
    socketClient.on('ground_items', (data) => applyGroundItems(data));
    socketClient.on('ground_item_added', (data) => applyGroundItemAdded(data));
    socketClient.on('ground_item_removed', (data) => applyGroundItemRemoved(data));
    // Muerte decidida por el servidor (vida 0 allí): fantasma y objetos al suelo compartido
    socketClient.on('player_died', (data) => handleServerDeath(data, list => inventoryFromServer(list, id => !!ITEM_TYPES[id])));
    if (socketClient.lastGroundItems) applyGroundItems(socketClient.lastGroundItems);
    if (socketClient.lastQuestUpdate) {
        const { completed, finished, ...last } = socketClient.lastQuestUpdate;
        handleQuestUpdate(last, addChatMessage);
    }

    socketClient.on('faction_changed', (data) => {
        if (!gameState.player || !data) return;
        gameState.player.faction = fromServerFaction(data.faction);
        // El servidor cobra la cuota de ingreso: su oro manda
        if (typeof data.gold === 'number') gameState.player.gold = data.gold;
        if (data.success) {
            addChatMessage('system', `✨ ${data.message || 'Facción actualizada'}`);
        } else {
            addChatMessage('system', `❌ ${data.message || 'No se pudo cambiar de facción'}`);
        }
        updateUI();
    });

    // Otro jugador del mapa ha cambiado de facción
    socketClient.on('player_faction_changed', (data) => {
        const other = data && gameState.onlinePlayers && gameState.onlinePlayers.get(data.socketId);
        if (other) other.faction = data.faction;
    });

    // 🐑 Pastor: resultado de Curar / Fortalecer Animal y aviso de animal fortalecido
    socketClient.on('animal_care_result', (data) => {
        const npc = gameState.syncedNPCs.get(data.instanceId);
        const name = data.name || npc?.name || 'el animal';
        if (!data.success) {
            applyServerManaCorrection(data);
            addChatMessage('system', `❌ ${data.message || 'No puedes hacer eso'}`);
            return;
        }
        if (typeof data.mana === 'number' && gameState.player) gameState.player.mana = data.mana;
        if (data.spellId === 'EMPOWER_ANIMAL') {
            addChatMessage('player', `💪 ${name} se hace más fuerte: ahora es nivel ${data.level}.`);
        } else {
            addChatMessage('player', `💚 Curas a ${name} (+${data.healed} de vida).`);
        }
        updateUI();
    });
    socketClient.on('npc_empowered', (data) => {
        const npc = gameState.syncedNPCs.get(data.instanceId);
        if (!npc) return;
        npc.level = data.level;
        npc.bonusLevel = data.bonusLevel;
        npc.hp = data.hp;
        npc.maxHp = data.maxHp;
    });

    socketClient.on('attack_npc_result', (data) => {
        console.log('⚔️ EVENTO attack_npc_result recibido:', data);
        
        if (data.success) {
            // Obtener nombre del NPC desde gameState.syncedNPCs
            const npc = data.isGuard ? findGuardById(data.instanceId) : gameState.syncedNPCs.get(data.instanceId);
            const npcName = npc ? npc.name : (data.isGuard ? 'el guardia' : 'NPC');
            
            // El servidor aplica la esquiva y la defensa del monstruo
            if (data.missed) {
                addChatMessage('combat', `💨 ${npcName} esquiva tu ataque`);
            } else {
                addChatMessage('combat', `⚔️ Atacas a ${npcName} y causas ${data.damage} de daño!`);
            }
            
            if (data.npcDied) {
                addChatMessage('combat', `💀 ¡Has matado a ${npcName}!`);
            }
            // Pegar a un animal dentro de la ciudad es un delito
            if (data.criminalityGained > 0 && gameState.player) {
                gameState.player.criminalStatus = typeof data.criminalStatus === 'number'
                    ? data.criminalStatus
                    : (gameState.player.criminalStatus || 0) + data.criminalityGained;
                addChatMessage('system', `⚖️ Maltratar animales en la ciudad: +${data.criminalityGained} puntos criminales`);
            }
        } else {
            applyServerManaCorrection(data);
            addChatMessage('combat', `❌ ${data.reason || data.message || 'No puedes atacar'}`);
            // El servidor dice que ese NPC ya no existe o está muerto: quitar el "cadáver" que se quedó visible
            if (data.npcGone && data.instanceId !== undefined) {
                gameState.syncedNPCs.delete(data.instanceId);
            }
        }
    });
}

/**
 * El servidor rechazó un hechizo por falta de maná: usar su valor (el cliente ya lo había gastado)
 */
function applyServerManaCorrection(data) {
    if (!data || data.success || typeof data.mana !== 'number' || !gameState.player) return;
    gameState.player.mana = Math.max(0, Math.min(gameState.player.maxMana ?? data.mana, data.mana));
    updateUI();
}

/**
 * Inicializa el juego después de la pantalla de login
 */
async function initGame() {
    // Precargar todos los mapas JSON antes de inicializar el juego
    try {
        console.log('🗺️ Iniciando precarga de mapas JSON...');
        await withTimeout(preloadAllMaps(), 20000, 'preloadAllMaps');
        console.log('✅ Mapas JSON precargados con éxito');
    } catch (error) {
        console.error('❌ Error al precargar mapas JSON:', error);
    }

    // Initialize input handling
    safeCall('initInput', () => initInput());

    // Initialize mouse controls
    safeCall('initMouseControls', () => initMouseControls());

    // Initialize UI
    safeCall('initUI', () => initUI());

    // Initialize dialogue system
    safeCall('initDialogue', () => initDialogue());

    // Initialize trading system
    safeCall('initTrading', () => initTrading());

    // Initialize world map
    safeCall('initWorldMap', () => initWorldMap());

    // Initialize map editor
    safeCall('initMapEditor', () => initMapEditor());

    // Initialize chat system FIRST (needs to be before other systems that might interfere)
    console.log("🎯 Inicializando chat system antes que otros sistemas...");
    safeCall('initChat', () => initChat());
    
    // Initialize magic system
    safeCall('initMagicSystem', () => initMagicSystem());
    
    // Initialize spells UI
    safeCall('initSpellsUI', () => initSpellsUI());
    
    // Initialize debug panel
    safeCall('initDebugPanel', () => initDebugPanel());

    // Initialize bot system
    safeCall('botManager.init', () => botManager.init(gameState));

    // El bucle de dibujo debe arrancar siempre, aunque falle algo al preparar el mapa
    try {
        setupInitialWorld();
    } catch (error) {
        reportError('initGame.setupInitialWorld', error);
    }

    // Felicitación de temporada (una vez por temporada), cuando ya ha pasado el cartel de zona
    safeCall('seasonGreeting', () => showSeasonGreeting({ delay: 6000 }));

    // Start game loop
    requestAnimationFrame(gameLoopWrapper);
}

/**
 * Genera el mapa inicial y su contenido, equipo, apariencia, UI y música
 */
function setupInitialWorld() {
    // Generate initial map first
    const mapResult = generateMap(gameState.currentMap);
    
    // Verificación de seguridad para el resultado de generateMap
    console.log(`🗺️ Resultado de generateMap para ${gameState.currentMap}: ` + 
               (mapResult ? "✓ (existe)" : "✗ (null/undefined)") + " - " +
               (Array.isArray(mapResult) ? `Array 2D ${mapResult.length}x${mapResult[0]?.length}` : 
                (mapResult?.map ? `Objeto con .map ${mapResult.map.length}x${mapResult.map[0]?.length}` : "Formato inválido")));
    
    // Manejar tanto mapas simples como objetos con múltiples capas
    if (mapResult && typeof mapResult === 'object' && mapResult.map && Array.isArray(mapResult.map)) {
        // Es un objeto con múltiples capas - USAR LAS CAPAS DEL GENERADOR
        console.log(`🗺️ Asignando mapa con formato multicapa: ${mapResult.map.length}x${mapResult.map[0]?.length}`);

        // Asignar la capa base del mapa
        gameState.map = mapResult.map;

        // IMPORTANTE: Usar las capas del generador, no crear vacías
        gameState.roofLayer = mapResult.roofLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.doorLayer = mapResult.doorLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.windowLayer = mapResult.windowLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.propLayer = mapResult.propLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));

        // Verificación adicional de asignación
        console.log(`✅ Mapa cargado con estructura multicapa. Capas: base(${gameState.map.length}x${gameState.map[0]?.length}), techos(${gameState.roofLayer.length}x${gameState.roofLayer[0]?.length}), puertas(${gameState.doorLayer.length}x${gameState.doorLayer[0]?.length}), ventanas(${gameState.windowLayer.length}x${gameState.windowLayer[0]?.length}), props(${gameState.propLayer.length}x${gameState.propLayer[0]?.length})`);
    } else if (mapResult && Array.isArray(mapResult)) {
        // Es un mapa simple (array 2D directo)
        console.log(`🗺️ Asignando mapa con formato simple: ${mapResult.length}x${mapResult[0]?.length}`);
        gameState.map = mapResult;

        // Crear capas vacías para mapas simples
        gameState.roofLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.doorLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.windowLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.propLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));

        console.log(`✅ Mapa cargado con estructura simple. Generadas capas vacías adicionales.`);
    } else {
        // Resultado inválido - crear mapa por defecto
        console.error(`❌ Resultado de generateMap inválido para ${gameState.currentMap}. Creando mapa fallback.`);
        console.error(`Tipo de resultado: ${typeof mapResult}, Es array: ${Array.isArray(mapResult)}, Tiene propiedad .map: ${mapResult?.map ? "Sí" : "No"}`);
        
        gameState.map = [];
        
        for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
            const row = [];
            for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
                if (x === 0 || x === CONFIG.MAP_WIDTH - 1 || y === 0 || y === CONFIG.MAP_HEIGHT - 1) {
                    row.push(4); // WALL
                } else {
                    row.push(0); // GRASS
                }
            }
            gameState.map.push(row);
        }
        
        // Crear capas vacías
        gameState.roofLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.doorLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.windowLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.propLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        
        console.log(`⚠️ Creado mapa fallback ${gameState.map.length}x${gameState.map[0]?.length} con bordes sólidos`);
    }

    // Generate content
    gameState.objects = generateObjects(gameState.currentMap);
    syncGroundObjects();
    gameState.enemies = generateEnemies(gameState.currentMap);
    gameState.npcs = generateNPCs(gameState.currentMap);

    // Debug: log NPCs generated
    console.log(`🎭 NPCs generados: ${gameState.npcs.length}`);
    gameState.npcs.forEach((npc, index) => {
        console.log(`  NPC ${index + 1}: ${npc.name} en (${npc.x}, ${npc.y}) - Tipo: ${npc.npcType}`);
    });

    // Debug: log objects (portals) generated
    console.log(`🏠 Objetos generados: ${gameState.objects.length}`);
    gameState.objects.forEach((obj, index) => {
        console.log(`  Objeto ${index + 1}: ${obj.type} en (${obj.x}, ${obj.y})`);
    });

    // Kit inicial solo en modo local. En online el inventario viene del servidor
    // (startingKits.js al crear el personaje); añadirlo aquí lo duplicaba en cada entrada.
    if (!gameState.isOnline) {
        addItemToInventory('BOW', 1);      // Arco para combate a distancia
        addItemToInventory('ARROW', 50);   // Flechas para el arco
        addItemToInventory('SWORD', 1);    // Espada para combate cuerpo a cuerpo
        addItemToInventory('SHIELD', 1);   // Escudo para defensa
        addItemToInventory('POTION_RED', 20);   // Pociones HP
        addItemToInventory('POTION_BLUE', 15);  // Pociones Mana
        addItemToInventory('POTION_GREEN', 10); // Pociones Antídoto
    }

    // En local se empieza con espada y escudo equipados. En online el equipo es el del
    // servidor (startingKits.js, por clase): un clérigo no lleva escudo y no debe verse como guerrero.
    const eq = gameState.player.equipped || (gameState.player.equipped = {});
    if (!gameState.isOnline) {
        if (!eq.weapon) eq.weapon = 'SWORD';
        if (!eq.shield) eq.shield = 'SHIELD';
    }
    // Avisar del equipo real: si no, el jugador no nota la diferencia de daño.
    const gear = [];
    if (eq.weapon) gear.push(`${ITEM_TYPES[eq.weapon]?.name || eq.weapon} (+${getEquippedWeaponDamage()} de daño)`);
    for (const slot of ['shield', 'head', 'body']) {
        if (eq[slot]) gear.push(ITEM_TYPES[eq[slot]]?.name || eq[slot]);
    }
    if (gear.length) {
        addChatMessage('system', `⚔️ Equipo: ${gear.join(', ')}. Puedes cambiar el equipo desde el inventario.`);
    }

    // Actualizar apariencia del jugador si hay datos de personalización
    if (gameState.player.appearance && gameState.player.race) {
        console.log('🎨 Actualizando apariencia del jugador:', {
            race: gameState.player.race,
            appearance: gameState.player.appearance
        });
        updatePlayerAppearance(gameState.player.appearance);
    } else {
        console.warn('⚠️ No se puede actualizar apariencia del jugador:', {
            hasAppearance: !!gameState.player.appearance,
            hasRace: !!gameState.player.race,
            race: gameState.player.race,
            appearance: gameState.player.appearance
        });
    }

    updateUI();

    // Iniciar música de fondo según tipo de mapa
    const currentMapDef = getStaticMap(gameState.currentMap);
    if (currentMapDef && currentMapDef.type) {
        const musicTrack = audioManager.getMusicForMapType(currentMapDef.type);
        audioManager.playMusic(musicTrack);
        console.log(`🎵 Iniciando música: ${musicTrack} para mapa tipo ${currentMapDef.type}`);
    }
}

/**
 * Game loop wrapper that handles rendering and minimap updates
 * @param {number} timestamp - Current timestamp
 */
function gameLoopWrapper(timestamp) {
    // Programar el siguiente fotograma ANTES de nada: si algo lanza en este,
    // el bucle sigue vivo. Antes una sola excepción lo paraba para siempre y
    // el mapa quedaba en negro mientras el HUD seguía recibiendo datos del servidor.
    // (Se mantiene también para fantasmas: isPlayerAlive() es true para ellos.)
    requestAnimationFrame(gameLoopWrapper);

    // Calculate delta time for animations
    const deltaTime = timestamp - (gameLoopWrapper.lastTimestamp || timestamp);
    gameLoopWrapper.lastTimestamp = timestamp;

    // Run game logic
    safeCall('gameLoop', () => gameLoop(timestamp));

    // Update player animations
    safeCall('updatePlayerAnimation', () => updatePlayerAnimation(deltaTime));

    // Si está en modo online, actualizar jugadores online y sincronizar posición
    if (gameState.isOnline) {
        safeCall('multiplayerManager.update', () => {
            // Actualizar jugadores online (interpolación de movimiento) y sincronizar estado completo
            multiplayerManager.update(gameState, timestamp, {
                camera: getCameraPosition(),
                viewWidth: CONFIG.VIEWPORT_WIDTH,
                viewHeight: CONFIG.VIEWPORT_HEIGHT
            });
            // Sincronizar posición del jugador local con el servidor
            multiplayerManager.syncPlayerPosition(gameState.player, gameState.currentMap, timestamp);
        });
    }

    // Render the game
    safeCall('render', () => render());

    // Update minimap in real-time if visible
    if (isMinimapVisible()) {
        safeCall('updateMinimap', () => updateMinimap());
    }
}

/**
 * Change map function with safety checks
 * @param {string} targetMap - Target map key
 * @param {number} targetX - Target X coordinate
 * @param {number} targetY - Target Y coordinate
 */
export function changeMap(targetMap, targetX, targetY) {
    // Validate target map exists (check both static and procedural maps)
    const targetMapDef = MAP_DEFINITIONS[targetMap];
    const staticMapDef = getStaticMap(targetMap);

    if (!targetMapDef && !staticMapDef) {
        addChatMessage('system', '❌ ¡Error! Mapa destino no encontrado.');
        return;
    }

    // Temporarily switch to target map to generate it and check position
    const originalMap = gameState.currentMap;
    gameState.currentMap = targetMap;
    const targetMapData = generateMap(targetMap);
    gameState.currentMap = originalMap;

    // Extract the base map array for validation
    const targetMapArray = (targetMapData && typeof targetMapData === 'object' && targetMapData.map) ? 
        targetMapData.map : targetMapData;

    // Ensure target position is walkable
    if (!isWalkableOnMap(targetMapArray, targetX, targetY)) {
        console.warn(`Posición destino (${targetX}, ${targetY}) no es walkable, buscando alternativa...`);
        const safePos = findNearestWalkableTile(targetMapArray, targetX, targetY);
        if (safePos) {
            targetX = safePos.x;
            targetY = safePos.y;
            console.log(`Ajustado posición destino a (${targetX}, ${targetY})`);
        } else {
            addChatMessage('system', '❌ ¡Error! No se puede acceder al mapa destino.');
            return;
        }
    }
    
    // Cargar previamente el mapa si es uno de las Islas Canarias
    if (targetMap.startsWith('canarias_')) {
        const preloadedMap = getPreloadedMap(targetMap);
        if (preloadedMap) {
            console.log(`📦 Mapa precargado encontrado para ${targetMap}`);
            window.__PRELOADED_MAPS__[targetMap] = preloadedMap;
        } else {
            console.warn(`⚠️ No se encontró mapa precargado para ${targetMap}`);
        }
    }

    // Save current map for transition message
    const oldMap = gameState.currentMap;

    // Cambiamos el mapa actual
    gameState.currentMap = targetMap;

    // Cartel «Zona nivel X–Y» al entrar en un mapa con niveles
    if (oldMap !== targetMap) {
        try { showZoneBanner(getStaticMap(targetMap), gameState.player?.level); } catch (e) { /* sin datos del mapa */ }
    }
    
    // Notificar al botManager sobre el cambio de mapa
    botManager.onPlayerMapChange(targetMap, gameState);

    // Clear dead enemies from other maps to prevent respawns in wrong maps
    gameState.deadEnemies = gameState.deadEnemies.filter(deadEnemy => deadEnemy.map === targetMap);

    // Regeneramos el contenido del mapa primero para asegurarnos de que gameState.map esté disponible
    const mapResult = generateMap(targetMap);

    // Verificación de seguridad para el nuevo mapa
    console.log(`🗺️ Regenerando mapa ${targetMap}: ` + 
               (mapResult ? "✓" : "✗") + " " +
               (Array.isArray(mapResult) ? "Array" : (mapResult?.map ? "Object with map" : "Invalid")));

    // Manejar tanto mapas simples como objetos con múltiples capas
    if (mapResult && typeof mapResult === 'object' && mapResult.map && Array.isArray(mapResult.map)) {
        // Es un objeto con múltiples capas - USAR LAS CAPAS DEL GENERADOR
        console.log(`🗺️ Asignando mapa con formato multicapa: ${mapResult.map.length}x${mapResult.map[0]?.length}`);

        // Asignar la capa base del mapa
        gameState.map = mapResult.map;

        // IMPORTANTE: Usar las capas del generador, no crear vacías
        gameState.roofLayer = mapResult.roofLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.doorLayer = mapResult.doorLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.windowLayer = mapResult.windowLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.propLayer = mapResult.propLayer || Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));

        // Verificación adicional de asignación
        console.log(`✅ Mapa cargado con estructura multicapa. Capas: base(${gameState.map.length}x${gameState.map[0]?.length}), techos(${gameState.roofLayer.length}x${gameState.roofLayer[0]?.length}), puertas(${gameState.doorLayer.length}x${gameState.doorLayer[0]?.length}), ventanas(${gameState.windowLayer.length}x${gameState.windowLayer[0]?.length}), props(${gameState.propLayer.length}x${gameState.propLayer[0]?.length})`);
    } else if (mapResult && Array.isArray(mapResult)) {
        // Es un mapa simple
        console.log(`🗺️ Asignando mapa con formato simple: ${mapResult.length}x${mapResult[0]?.length}`);
        gameState.map = mapResult;

        // Crear capas vacías para mapas simples
        gameState.roofLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.doorLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.windowLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));
        gameState.propLayer = Array(CONFIG.MAP_HEIGHT).fill().map(() => Array(CONFIG.MAP_WIDTH).fill(0));

        console.log(`✅ Mapa cargado con estructura simple. Generadas capas vacías adicionales.`);
    } else {
        console.error(`❌ Error al generar mapa ${targetMap} - resultado inválido o formato no reconocido`);
        console.error(`Tipo de resultado: ${typeof mapResult}, Es array: ${Array.isArray(mapResult)}, Tiene propiedad .map: ${mapResult?.map ? "Sí" : "No"}`);
        addChatMessage('system', '❌ ¡Error! No se pudo generar el mapa de destino.');
        return;
    }

    // AHORA que tenemos el mapa, generamos los objetos (que necesitan gameState.map)
    console.log(`🎮 Generando contenido para mapa ${targetMap}`);
    gameState.objects = generateObjects(targetMap);
    syncGroundObjects();
    gameState.enemies = generateEnemies(targetMap);
    gameState.npcs = generateNPCs(targetMap);

    // Teleport player to safe target position DESPUÉS de tener el mapa
    console.log(`🧙‍♂️ Teletransportando jugador a (${targetX}, ${targetY}) - isWalkable: ${isWalkable(gameState.map, targetX, targetY)}`);
    gameState.player.x = targetX;
    gameState.player.y = targetY;

    // Si está en modo online, notificar cambio de mapa al servidor
    if (gameState.isOnline) {
        multiplayerManager.notifyMapChange(targetMap, targetX, targetY);
    }

    // Agregar objetos caídos del mapa actual como objetos interactivos
    addDroppedItemsToMap(targetMap);

    // Show transition message
    const mapNames = {
        // Procedural maps
        'field': '🏞️ Campo Principal',
        'city': '🏘️ Ciudad Imperial',
        'dungeon': '🏰 Mazmorra Antigua',
        'forest': '🌲 Bosque Encantado',
        'castle': '🏰 Castillo Real',
        'market': '🏪 Mercado Central',
        'deep_dungeon': '🕳️ Profundidades',
        'ruins': '🏛️ Ruinas Antiguas',
        'throne_room': '👑 Sala del Trono',
        // Static maps
        'newbie_city': '🏘️ Ciudad de Brezalia',
        'newbie_field': '🏞️ Campos de Brezalia',
        'dark_forest': '🌲 Bosque Oscuro',
        // Mapas Canarias
        'canarias_capital': '🏙️ Las Palmas de GC',
        'canarias_playa_canteras': '🏖️ Playa de Las Canteras',
        'canarias_dunas': '🏜️ Dunas de Maspalomas',
        'canarias_teide_dungeon': '🌋 Volcán del Teide'
    };

    // Use static map name if available, otherwise fallback to procedural name
    const staticMap = getStaticMap(targetMap);
    const displayName = staticMap ? staticMap.name : (mapNames[targetMap] || targetMap);

    addChatMessage('system', `🌟 ¡Viajas a ${displayName}!`);
    updateUI();

    // Cambiar música según tipo de mapa
    const newMapDef = getStaticMap(targetMap);
    if (newMapDef && newMapDef.type) {
        const musicTrack = audioManager.getMusicForMapType(newMapDef.type);
        audioManager.playMusic(musicTrack);
        console.log(`🎵 Cambiando música: ${musicTrack} para mapa tipo ${newMapDef.type}`);
    }

    // Forzar actualización del minimapa después del cambio de mapa
    updateMinimap();
}

/**
 * Agregar objetos caídos del mapa actual como objetos interactivos
 * @param {string} mapName - Nombre del mapa actual
 */
function addDroppedItemsToMap(mapName) {
    // Filtrar objetos caídos que pertenecen a este mapa
    const mapDroppedItems = gameState.droppedItems.filter(item => item.map === mapName);

    // Convertir objetos caídos a objetos interactivos
    mapDroppedItems.forEach(droppedItem => {
        const interactiveObject = {
            type: 'dropped_item',
            x: droppedItem.x,
            y: droppedItem.y,
            droppedItem: droppedItem // Referencia al objeto caído original
        };
        gameState.objects.push(interactiveObject);
    });
}

/**
 * Toggle quests display
 */
export function toggleQuests() {
    if (isPopoutOpen()) { closePopout(); return; }
    const body = document.createElement('div');
    body.className = 'quest-popout';
    const quests = Array.isArray(gameState.quests) ? gameState.quests : [];
    const side = trackedSideQuests();
    const tutorial = gameState.tutorialQuest;
    if (tutorial) {
        const section = document.createElement('div');
        section.className = 'quest-entry';
        section.innerHTML = `<h4>📜 ${tutorial.name} <small>(${tutorial.done ? tutorial.totalSteps : tutorial.stepIndex}/${tutorial.totalSteps})</small></h4>`
            + questStepHtml(tutorial);
        body.appendChild(section);
    }
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    for (const q of side) {
        const section = document.createElement('div');
        section.className = 'quest-entry side-quest-entry' + (q.status === 'ready' ? ' ready' : '');
        section.innerHTML = `<h4>${q.status === 'ready' ? '❓' : '❗'} ${esc(q.name)} <small>(${esc(q.giverName)})</small></h4>
            <div class="quest-step-desc">${esc(q.description)}</div>
            <div class="quest-step-title">${esc(questProgressText(q))}</div>
            <div class="quest-step-reward">Recompensa: ${esc(formatQuestReward(q.reward))}</div>`;
        body.appendChild(section);
    }
    if (side.length && !quests.length) {
        // Las misiones secundarias ya se muestran arriba
    } else if (!quests.length && tutorial) {
        // La misión de bienvenida ya se muestra arriba
    } else if (!quests.length) {
        body.innerHTML = '<p>No tienes misiones activas.</p><p style="opacity:.7;font-size:12px">Habla con los NPC de las ciudades para conseguir encargos.</p>';
    } else {
        const ul = document.createElement('ul');
        for (const q of quests) {
            const li = document.createElement('li');
            li.textContent = q.name || q.title || String(q.id || q);
            ul.appendChild(li);
        }
        body.appendChild(ul);
    }
    openPopout(body, { title: '📜 Misiones' });
}
