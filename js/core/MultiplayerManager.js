/**
 * MultiplayerManager.js
 * Gestiona la lógica de sincronización multijugador
 */

import socketClient from '../api/SocketClient.js';
import { updateOnlinePlayers } from './OnlinePlayerSync.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { getCarpentryLevel, getNavigationLevel, ensureBoatItem, equipBoat } from '../systems/Boat.js';
import { playerSpells, setPlayerSpellsFromServer } from '../systems/MagicSystem.js';
import { skillsToServer, applyServerSkills } from '../systems/Skills.js';
import { canEquipItem } from '../systems/Classes.js';
import {
    inventoryFromServer, inventoryToServer, equipmentFromServer, equipmentToServer,
    spellsToServer
} from '../systems/CharacterFormat.js';

class MultiplayerManager {
    constructor() {
        this.lastSyncTime = 0;
        this.syncInterval = 100; // Sincronizar posición cada 100ms
        this.lastPosition = { x: null, y: null, map: null };
        this.lastStateSyncTime = 0;
        this.stateSyncInterval = 5000; // Guardar estado completo cada 5 segundos
    }

    /**
     * Actualizar jugadores online (llamar en el game loop)
     * @param {Object} gameState - Estado del juego
     */
    update(gameState, currentTime, view = null) {
        if (!gameState.isOnline || !gameState.onlinePlayers) {
            return;
        }

        // Una vez por fotograma: aplicar los movimientos recibidos e interpolar solo a los
        // jugadores visibles (los de fuera de la vista saltan a su destino)
        updateOnlinePlayers(gameState.onlinePlayers, {
            currentMap: gameState.currentMap,
            camera: view?.camera || { x: -Infinity, y: -Infinity },
            viewWidth: view ? view.viewWidth : Infinity,
            viewHeight: view ? view.viewHeight : Infinity
        });

        // Sincronizar estado completo periódicamente
        if (currentTime - this.lastStateSyncTime >= this.stateSyncInterval) {
            this.syncFullState(gameState);
            this.lastStateSyncTime = currentTime;
        }
    }

    /**
     * Sincronizar posición del jugador local con el servidor
     * @param {Object} player - Jugador local
     * @param {string} currentMap - Mapa actual
     * @param {number} currentTime - Timestamp actual
     */
    syncPlayerPosition(player, currentMap, currentTime) {
        // Solo sincronizar si ha pasado suficiente tiempo
        if (currentTime - this.lastSyncTime < this.syncInterval) {
            return;
        }

        // Solo sincronizar si la posición ha cambiado
        if (this.lastPosition.x === player.x && 
            this.lastPosition.y === player.y && 
            this.lastPosition.map === currentMap) {
            return;
        }

        // Enviar posición al servidor
        if (socketClient.isSocketConnected()) {
            socketClient.sendPlayerMove(player.x, player.y, currentMap);
            
            // Actualizar última posición sincronizada
            this.lastPosition = { x: player.x, y: player.y, map: currentMap };
            this.lastSyncTime = currentTime;
        }
    }

    /**
     * Notificar cambio de mapa al servidor
     * @param {string} newMap - Nuevo mapa
     * @param {number} x - Posición X
     * @param {number} y - Posición Y
     */
    notifyMapChange(newMap, x, y) {
        if (socketClient.isSocketConnected()) {
            socketClient.sendPlayerMove(x, y, newMap);
            console.log(`🗺️ Notificando cambio de mapa a servidor: ${newMap}`);
        }
    }

    /**
     * Sincronizar estado completo del jugador
     * @param {Object} gameState - Estado del juego
     */
    syncFullState(gameState) {
        if (!socketClient.isSocketConnected()) {
            return;
        }

        const player = gameState.player;

        // Preparar estado completo para enviar
        const fullState = {
            stats: {
                hp: player.hp,
                maxHp: player.maxHp,
                mana: player.mana,
                maxMana: player.maxMana,
                stamina: player.stamina,
                maxStamina: player.maxStamina,
                level: player.level,
                experience: player.experience,
                gold: player.gold,
                strength: player.strength,
                dexterity: player.dexterity,
                intelligence: player.intelligence,
                constitution: player.constitution,
                charisma: player.charisma
            },
            state: {
                isAlive: player.isAlive,
                isMeditating: player.isMeditating,
                isParalyzed: player.isParalyzed || false,
                isPoisoned: player.isPoisoned || false,
                isInvisible: player.isInvisible || false
            },
            position: {
                x: player.x,
                y: player.y,
                map: gameState.currentMap
            },
            // Formato del modelo Character del servidor (el mismo que usa Godot)
            inventory: inventoryToServer(player.inventory),
            equipment: equipmentToServer(player.equipped),
            spells: spellsToServer(playerSpells),
            // Todas las skills que guarda el servidor (profesiones incluidas); sin esto se perdían al volver a entrar
            skills: { ...skillsToServer(player), carpentry: getCarpentryLevel(player), navigation: getNavigationLevel(player) }
        };

        socketClient.socket.emit('update_stats', fullState);
        console.log(`💾 Estado completo sincronizado: HP=${player.hp}/${player.maxHp}, Mana=${player.mana}/${player.maxMana}, Pos=(${player.x},${player.y})`);
    }

    /**
     * Cargar estado completo del servidor
     * @param {Object} characterData - Datos del personaje del servidor
     * @param {Object} gameState - Estado del juego
     */
    loadFullState(characterData, gameState) {
        console.log('📥 Cargando estado completo del servidor...', characterData);

        const player = gameState.player;

        // Cargar stats - IMPORTANTE: No usar valores por defecto, usar lo que viene del servidor
        if (characterData.stats) {
            // Cargar maxHp y maxMana primero
            player.maxHp = characterData.stats.maxHp || 100;
            player.maxMana = characterData.stats.maxMana || 50;
            player.maxStamina = characterData.stats.maxStamina || 100;
            
            // Cargar HP, Mana, Stamina actuales - USAR VALORES REALES, incluso si son 0
            player.hp = characterData.stats.hp !== undefined ? characterData.stats.hp : player.maxHp;
            player.mana = characterData.stats.mana !== undefined ? characterData.stats.mana : player.maxMana;
            player.stamina = characterData.stats.stamina !== undefined ? characterData.stats.stamina : player.maxStamina;
            
            // Otros stats
            player.level = characterData.stats.level || 1;
            player.experience = characterData.stats.experience || 0;
            player.gold = characterData.stats.gold || 0;
            // Última hoguera en la que descansó (reavivar ahí de fantasma)
            player.bonfire = characterData.bonfire || null;
            
            // Calcular experiencia necesaria para el siguiente nivel
            // Tabla sincronizada con calima-online-server/src/config/experienceTable.js
            const EXP_TABLE = {
                1: 0, 2: 160, 3: 300, 4: 460, 5: 620,
                6: 880, 7: 1150, 8: 1400, 9: 1700, 10: 2150,
                11: 2600, 12: 3050, 13: 3700, 14: 4200, 15: 4950,
                16: 6000, 17: 7000, 18: 7950, 19: 9050, 20: 10500,
                21: 12000, 22: 13500, 23: 15500, 24: 17500, 25: 19500,
                26: 22500, 27: 25000, 28: 27500, 29: 30500, 30: 34000,
                31: 36500, 32: 40000, 33: 44000, 34: 48000, 35: 51500,
                36: 57000, 37: 62000, 38: 67000, 39: 72000, 40: 79500,
                41: 85500, 42: 92500, 43: 100000, 44: 110000, 45: 120000,
                46: 130000, 47: 140000, 48: 150000, 49: 160000, 50: 175000
            };
            const nextLevel = Math.min(player.level + 1, 50);
            player.expToNextLevel = EXP_TABLE[nextLevel] || EXP_TABLE[50];
            player.strength = characterData.stats.strength || 18;
            player.dexterity = characterData.stats.dexterity || 18;
            player.intelligence = characterData.stats.intelligence || 18;
            player.constitution = characterData.stats.constitution || 18;
            player.charisma = characterData.stats.charisma || 18;

            console.log(`✅ Stats cargados: HP=${player.hp}/${player.maxHp}, Mana=${player.mana}/${player.maxMana}, Level=${player.level}`);
        }

        // Cargar estado
        if (characterData.state) {
            player.isAlive = characterData.state.isAlive !== false;
            player.isMeditating = characterData.state.isMeditating || false;
            player.isParalyzed = characterData.state.isParalyzed || false;
            player.isPoisoned = characterData.state.isPoisoned || false;
            player.isInvisible = characterData.state.isInvisible || false;

            console.log(`✅ Estado cargado: isAlive=${player.isAlive}, isMeditating=${player.isMeditating}`);
            
            // Si el jugador está muerto (por isAlive=false O hp=0), asegurarse de que HP sea 0 Y activar modo fantasma
            if (!player.isAlive || player.hp === 0) {
                player.hp = 0;
                player.isAlive = false; // Asegurar consistencia
                player.isGhost = true;
                console.log('👻 Jugador muerto detectado (HP=0 o isAlive=false), activando modo fantasma');
            }
        }

        // Cargar inventario
        // Inventario: formato del servidor/Godot ({slot,itemId,quantity}) o el antiguo del web ({type,quantity})
        player.hasBoat = !!characterData.hasBoat;
        if (Array.isArray(characterData.inventory) && characterData.inventory.length > 0) {
            player.inventory = inventoryFromServer(characterData.inventory, id => !!ITEM_TYPES[id]);
            console.log(`✅ Inventario cargado: ${characterData.inventory.length} items`);
        }

        // Carpintería guardada en el servidor (el web la entrena como CARPENTRY)
        const savedCarpentry = Number(characterData.skills?.carpentry) || 0;
        if (savedCarpentry > 0) {
            player.skills = player.skills || {};
            player.skills.carpentry = savedCarpentry;
            player.skills.CARPENTRY = Math.max(Number(player.skills.CARPENTRY) || 0, savedCarpentry);
        }
        // Navegación (sube navegando; decide qué barcos puedes usar)
        const savedNavigation = Number(characterData.skills?.navigation) || 0;
        if (savedNavigation > 0) {
            player.skills = player.skills || {};
            player.skills.navigation = savedNavigation;
            player.skills.NAVIGATION = Math.max(Number(player.skills.NAVIGATION) || 0, savedNavigation);
        }

        // Resto de skills guardadas (Sastrería, Cocina, Alquimia, Domar, Comercio…)
        applyServerSkills(player, characterData.skills);

        // Cargar equipamiento
        if (characterData.equipment) {
            player.equipped = equipmentFromServer(characterData.equipment, player.equipped);
            // Solo equipado si el objeto sigue en el inventario
            for (const slot of ['weapon', 'shield', 'body', 'head', 'ring', 'amulet', 'belt']) {
                if (player.equipped[slot] && (!player.inventory.some(i => i.type === player.equipped[slot]) ||
                    !canEquipItem(characterData.class || player.class, player.equipped[slot]))) {
                    player.equipped[slot] = null;
                }
            }
            // El servidor no guarda la munición: si llevas flechas, quedan equipadas al entrar
            if (!player.equipped.ammunition && player.inventory.some(i => i.type === 'ARROW' && i.quantity > 0)) {
                player.equipped.ammunition = 'ARROW';
            }
            console.log(`✅ Equipamiento cargado`);
        }

        // ⛵ Barca construida: el objeto «Barca» va en el inventario. No se carga equipada: para
        // montarse se equipa al borde del agua (si aparece en el agua, canPlayerEnter la monta sola).
        if (player.hasBoat) {
            ensureBoatItem(player);
            if (player.equipped) player.equipped.boat = null;
        }

        // Cargar hechizos
        if (Array.isArray(characterData.spells)) {
            // La lista del servidor sustituye a la del cliente (sin hechizos de demostración ni de otro personaje)
            setPlayerSpellsFromServer(characterData.spells);
            console.log(`✅ Hechizos cargados: ${characterData.spells.length} hechizos`);
        }

        // Rol del hada de los novatos (ataque, defensa o curación): lo sortea y guarda el servidor
        if (characterData.fairyRole) player.fairyRole = characterData.fairyRole;

        // IMPORTANTE: Asegurar que race y appearance estén establecidos en el jugador
        // Esto es necesario para que updatePlayerAppearance funcione correctamente
        if (!player.race && characterData.appearance?.race) {
            // Mapear race de número a string
            const raceMap = { 1: 'human', 2: 'dwarf', 3: 'creature', 4: 'triton', 5: 'gallotia', 6: 'elf', 7: 'orc', 8: 'drago' };
            player.race = raceMap[characterData.appearance.race] || 'human';
            console.log(`✅ Race asignado al jugador: ${player.race}`);
        }
        
        console.log('✅ Estado completo cargado desde el servidor');
        console.log('📊 Estado final del jugador:', {
            race: player.race,
            appearance: player.appearance,
            hp: player.hp,
            maxHp: player.maxHp,
            isAlive: player.isAlive
        });
    }

    /**
     * Limpiar estado multiplayer
     */
    cleanup() {
        this.lastPosition = { x: null, y: null, map: null };
        this.lastSyncTime = 0;
        this.lastStateSyncTime = 0;
    }
}

// Exportar instancia singleton
const multiplayerManager = new MultiplayerManager();
export default multiplayerManager;