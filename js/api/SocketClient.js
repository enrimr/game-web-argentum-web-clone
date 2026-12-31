/**
 * Cliente WebSocket para comunicación en tiempo real con el servidor
 * Requiere Socket.io client library
 */
import { SERVER_CONFIG } from '../config.js';
import { gameState } from '../state.js';
import { applyNeighborView } from '../world/NeighborMaps.js';
import { guardCityAnimalAttack } from '../systems/CityAnimalGuard.js';
import { applyServerBalanceConfig } from '../systems/BalanceConfig.js';

class SocketClient {
    constructor() {
        this.socket = null;
        // URL del servidor WebSocket — se configura en js/config.js (SERVER_CONFIG.WS_URL)
        this.serverUrl = SERVER_CONFIG.WS_URL;
        this.isConnected = false;
        this.characterId = null;
        this.eventHandlers = new Map();
        this.mySocketId = null; // Para almacenar el socketId propio
    }

    /**
     * Conectar al servidor WebSocket
     */
    connect(token) {
        if (this.socket && this.socket.connected) {
            console.warn('Socket ya está conectado');
            return;
        }

        this.socket = io(this.serverUrl, {
            auth: {
                token: token
            },
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000
        });

        this.setupEventListeners();
    }

    /**
     * Configurar listeners de eventos del socket
     */
    setupEventListeners() {
        // Evento: Conexión exitosa
        this.socket.on('connect', () => {
            console.log('✅ Conectado al servidor WebSocket');
            this.isConnected = true;
            this.mySocketId = this.socket.id; // Guardar socketId propio
            console.log('🔑 Mi socketId:', this.mySocketId);
            this.emit('connected');
        });

        // Evento: Desconexión
        this.socket.on('disconnect', (reason) => {
            console.log('❌ Desconectado del servidor:', reason);
            this.isConnected = false;
            this.emit('disconnected', reason);
        });

        // Evento: Error de conexión
        this.socket.on('connect_error', (error) => {
            console.error('Error de conexión:', error.message);
            this.emit('error', error);
        });

        // Configuración de balanceo del servidor (su BD manda): restricciones de clase, razas...
        this.socket.on('balance_config', (cfg) => {
            if (applyServerBalanceConfig(cfg)) this.emit('balance_config', cfg);
        });

        // Evento: Juego unido exitosamente
        this.socket.on('game_joined', (data) => {
            console.log('🎮 Juego unido:', data);
            if (data?.balanceConfig) applyServerBalanceConfig(data.balanceConfig);
            // Asegurar que tenemos nuestro socketId
            if (!this.mySocketId) {
                this.mySocketId = this.socket.id;
                console.log('🔑 Mi socketId (desde game_joined):', this.mySocketId);
            }
            this.emit('game_joined', data);
        });

        // Evento: Jugador se unió al mapa
        this.socket.on('player_joined', (data) => {
            // FILTRAR: No procesar si es nuestro propio jugador
            if (data.socketId === this.mySocketId) {
                console.log('🚫 Ignorando player_joined de mi mismo jugador:', data.username);
                return;
            }
            console.log('👤 Jugador se unió:', data.username);
            this.emit('player_joined', data);
        });

        // Evento: Jugador se movió
        this.socket.on('player_moved', (data) => {
            // FILTRAR: No procesar si es nuestro propio movimiento
            if (data.socketId === this.mySocketId) {
                // No hacer nada, es nuestro propio movimiento
                return;
            }
            this.emit('player_moved', data);
        });

        // Evento: Otro jugador empieza/deja de trabajar (talar, pescar...)
        this.socket.on('player_working', (data) => {
            if (data.socketId === this.mySocketId) return;
            this.emit('player_working', data);
        });

        // 🥷 Alguien (también tú) se oculta o vuelve a ser visible; respuesta a 'hide'
        // Evento: Otro jugador empieza/deja de meditar
        this.socket.on('player_meditating', (data) => {
            if (data.socketId === this.mySocketId) return;
            this.emit('player_meditating', data);
        });
        // Otro jugador duerme, toca o cabalga; o da un golpe (animaciones de la propuesta 5)
        for (const ev of ['player_pose', 'player_swing']) this.socket.on(ev, (data) => {
            // Lo mío solo pasa si el servidor lo rechaza (montar sin caballo: reason 'no_horse')
            if (!data || (data.socketId === this.mySocketId && !(ev === 'player_pose' && data.reason))) return;
            this.emit(ev, data);
        });
        // 🎭 Otro jugador (Trampantojo) se transforma o vuelve a su forma
        this.socket.on('player_shapeshifted', (data) => {
            if (data.socketId === this.mySocketId) return;
            this.emit('player_shapeshifted', data);
        });
        // 🎭 El servidor ha elegido el animal de mi transformación
        this.socket.on('shapeshift_result', (data) => this.emit('shapeshift_result', data));
        this.socket.on('player_hidden', (data) => this.emit('player_hidden', data));
        this.socket.on('hide_result', (data) => this.emit('hide_result', data));

        // Evento: Jugador salió
        this.socket.on('player_left', (data) => {
            console.log('👋 Jugador salió:', data.socketId);
            this.emit('player_left', data);
        });

        // Evento: Cambio de mapa (con lista de jugadores en el nuevo mapa)
        this.socket.on('map_changed', (data) => {
            console.log('🗺️ Cambio de mapa:', data.newMap, `(${data.playersInMap.length} jugadores)`);
            this.emit('map_changed', data);
        });

        // Evento: Movimiento rechazado por el servidor (posición autoritativa)
        this.socket.on('movement_rejected', (data) => {
            console.warn('🚫 Movimiento rechazado:', data.reason, data.correctPosition);
            this.emit('movement_rejected', data);
        });

        // Evento: Mensaje de chat
        this.socket.on('chat_message', (data) => {
            console.log('💬 Mensaje de chat recibido:', data);
            this.emit('chat_message', data);
        });

        // Evento: Stats actualizadas
        this.socket.on('stats_updated', (data) => {
            this.emit('stats_updated', data);
        });

        // Evento: Error del servidor
        this.socket.on('error', (data) => {
            console.error('Error del servidor:', data.message);
            this.emit('server_error', data);
        });

        // Evento: Desconexión forzada desde el servidor
        this.socket.on('force_disconnect', (data) => {
            console.warn('⚠️ Desconexión forzada del servidor:', data.message);
            this.emit('force_disconnect', data);
        });

        // Evento: Jugador fue atacado por otro jugador
        this.socket.on('player_attacked', (data) => {
            console.log('⚔️ Fuiste atacado por:', data.attackerUsername, `(${data.damage} daño)`);
            this.emit('player_attacked', data);
        });

        // Evento: Resultado de ataque a otro jugador
        this.socket.on('player_attack_result', (data) => {
            console.log('⚔️ Resultado de ataque:', data);
            this.emit('player_attack_result', data);
        });

        // Evento «todos contra todos» en las ciudades (activado/terminado por admin o moderador)
        this.socket.on('pvp_event', (data) => this.emit('pvp_event', data));

        // Evento: Acción de combate visible (para espectadores)
        this.socket.on('combat_action', (data) => {
            console.log('👁️ Acción de combate observada:', data);
            this.emit('combat_action', data);
        });

        // Evento: Cambio de estado de jugador (muerte/resurrección)
        this.socket.on('player_state_changed', (data) => {
            console.log('👻 Estado de jugador cambiado:', data);
            this.emit('player_state_changed', data);
        });

        // Evento: Resultado de resurrección
        this.socket.on('resurrect_result', (data) => {
            console.log('⛪ Resultado de resurrección:', data);
            this.emit('resurrect_result', data);
        });

        // Evento: Resultado de usar una hoguera (descansar / reavivar)
        this.socket.on('bonfire_result', (data) => this.emit('bonfire_result', data));

        // ===== EVENTOS DE NPCs SINCRONIZADOS =====

        // Evento: NPC spawneado
        this.socket.on('npc_spawned', (data) => {
            console.log('✨ NPC spawneado:', data.name, `en (${data.position.x}, ${data.position.y})`);
            this.emit('npc_spawned', data);
        });

        // Evento: NPC se movió
        this.socket.on('npc_moved', (data) => {
            this.emit('npc_moved', data);
        });

        // Evento: HP del NPC cambió
        this.socket.on('npc_hp_changed', (data) => {
            console.log(`💔 ${data.instanceId} recibió ${data.damage} de daño (HP: ${data.hp}/${data.maxHp})`);
            this.emit('npc_hp_changed', data);
        });

        // Evento: NPC murió
        this.socket.on('npc_died', (data) => {
            console.log(`💀 NPC murió: ${data.npcName}`);
            this.emit('npc_died', data);
        });

        // Evento: NPC respawneó
        this.socket.on('npc_respawned', (data) => {
            console.log('🔄 NPC respawneó:', data.name);
            this.emit('npc_respawned', data);
        });

        // Grupos, comercio entre jugadores y banco (ui/Social.js)
        ['party_invite', 'party_update', 'party_message', 'trade_request', 'trade_pending', 'trade_error',
            'trade_state', 'trade_closed', 'bank_state', 'bank_error', 'inventory_sync', 'spells_sync', 'spell_words', 'equipment_rejected'
        ].forEach(ev => this.socket.on(ev, (data) => this.emit(ev, data)));

        // Evento: Recompensa de NPC recibida
        this.socket.on('npc_reward', (data) => {
            console.log('💰 Recompensa de NPC:', data);
            this.emit('npc_reward', data);
        });

        // Evento: Subida de nivel
        this.socket.on('level_up', (data) => {
            console.log('🎉🎉🎉 ¡SUBISTE DE NIVEL! 🎉🎉🎉', data);
            this.emit('level_up', data);
        });

        // Evento: Experiencia de descanso al entrar (bolsa acumulada desconectado)
        // (llega justo tras game_joined: se guarda para Game.js, como quest_update)
        this.socket.on('rest_update', (data) => { this.lastRestUpdate = data; this.emit('rest_update', data); });

        // Evento: Actualización de stats
        this.socket.on('stats_update', (data) => {
            console.log('📊 Stats actualizados:', data);
            this.emit('stats_update', data);
        });

        // Evento: Loot dropeado por NPC
        this.socket.on('npc_loot_dropped', (data) => {
            console.log('📦 Loot dropeado:', data.items);
            this.emit('npc_loot_dropped', data);
        });

        // Evento: el hada de los novatos cura o ataca (src/systems/FairySystem.js del servidor)
        this.socket.on('fairy_action', (data) => this.emit('fairy_action', data));
        // Evento: población del poblado de las hadas y hada asignada (src/systems/FairyVillage.js)
        this.socket.on('fairy_village', (data) => this.emit('fairy_village', data));

        // Evento: Acción de combate de NPC
        this.socket.on('npc_combat_action', (data) => {
            console.log('⚔️ NPC en combate:', data);
            this.emit('npc_combat_action', data);
        });

        // Evento: un dragón toma aire para escupir fuego
        this.socket.on('npc_breath_charge', (data) => this.emit('npc_breath_charge', data));

        // Evento: NPC atacó a jugador
        this.socket.on('npc_attacked_player', (data) => {
            console.log('⚠️ Fuiste atacado por NPC:', data.npcName, `(${data.damage} daño)`);
            this.emit('npc_attacked_player', data);
        });

        // Guardias gestionados por el servidor
        for (const ev of ['guards_state', 'guard_moved', 'guard_justice', 'guard_died', 'guard_respawned', 'hp_corrected', 'npc_status_changed',
                           'player_status_changed', 'player_status_broadcast', 'player_poison_tick', 'faction_changed', 'player_faction_changed', 'quest_update', 'side_quests_update', 'side_quest_result',
                           'doors_state', 'door_state', 'door_rejected', 'skills_sync', 'skill_training',
                           'ground_items', 'ground_item_added', 'ground_item_removed', 'player_died']) {
            this.socket.on(ev, (data) => this.emit(ev, data));
        }

        // Misión de bienvenida: se guarda la última porque llega justo tras game_joined,
        // antes de que Game.js registre sus listeners (ver setupMultiplayerListeners)
        this.socket.on('quest_update', (data) => { this.lastQuestUpdate = data; });
        // Misiones secundarias de los NPC dadores (también llegan justo tras game_joined)
        this.socket.on('side_quests_update', (data) => { this.lastSideQuests = data; });
        // Skills guardadas (también llegan justo tras game_joined)
        this.socket.on('skills_sync', (data) => { this.lastSkillsSync = data; });
        // Objetos del suelo del mapa (también llegan justo tras game_joined)
        this.socket.on('ground_items', (data) => { this.lastGroundItems = data; });
        // Mundo continuo: jugadores, NPCs y objetos junto al borde de los mapas contiguos (solo se ven)
        this.socket.on('neighbor_view', applyNeighborView);

        // Evento: Resultado de ataque a NPC
        this.socket.on('attack_npc_result', (data) => {
            console.log('⚔️ Resultado de ataque a NPC:', data);
            this.emit('attack_npc_result', data);
        });
    }

    /**
     * Unirse al juego con un personaje
     * @param {string} characterId - ID del personaje
     */
    joinGame(characterId) {
        if (!this.socket || !this.socket.connected) {
            console.error('Socket no conectado');
            return;
        }

        this.characterId = characterId;
        console.log('📤 Enviando join_game con characterId:', characterId);
        this.socket.emit('join_game', { characterId });
    }

    /**
     * Enviar mensaje de chat
     * @param {string} message - Contenido del mensaje
     * @param {string} type - Tipo de mensaje (global, local, group, private)
     * @param {string} targetSocketId - Socket ID del destinatario (solo para mensajes privados)
     */
    sendChatMessage(message, type = 'global', targetSocketId = null) {
        if (!this.socket || !this.socket.connected) {
            console.error('Socket no conectado, no se puede enviar mensaje');
            return;
        }

        const chatData = { message, type };
        
        // Añadir destinatario si es mensaje privado
        if (type === 'private' && targetSocketId) {
            chatData.targetSocketId = targetSocketId;
        }

        console.log('💬 Enviando mensaje de chat:', chatData);
        this.socket.emit('chat_message', chatData);
    }

    /**
     * Pedir al servidor abrir/cerrar una puerta (él decide y avisa a todo el mapa con door_state)
     */
    toggleDoor(x, y) {
        if (!this.socket || !this.socket.connected) return false;
        this.socket.emit('toggle_door', { x, y });
        return true;
    }

    /**
     * Enviar movimiento del jugador
     */
    sendPlayerMove(x, y, map = null) {
        if (!this.socket || !this.socket.connected) {
            return;
        }

        const data = { x, y };
        if (map) {
            data.map = map;
        }

        this.socket.emit('player_move', data);
    }

    /**
     * Actualizar stats del jugador
     */
    /** Envío genérico (grupos, comercio, banco) */
    send(event, data) {
        if (this.socket && this.socket.connected) this.socket.emit(event, data);
    }

    updateStats(stats, inventory = null, equipment = null) {
        if (!this.socket || !this.socket.connected) {
            return;
        }

        const data = {};
        if (stats) data.stats = stats;
        if (inventory) data.inventory = inventory;
        if (equipment) data.equipment = equipment;

        this.socket.emit('update_stats', data);
    }

    /**
     * Atacar a un NPC
     * @param {string} instanceId - ID de la instancia del NPC
     * @param {string} weaponType - Tipo de arma (melee, ranged)
     * @param {object} position - Posición del jugador {x, y}
     */
    attackNPC(instanceId, weaponType = 'melee', position, spellId = null) {
        if (!this.socket || !this.socket.connected) {
            console.error('Socket no conectado, no se puede atacar NPC');
            return;
        }
        // Pegar a un animal en la ciudad suma criminalidad: confirmar la primera vez en cada ciudad
        const npc = gameState.syncedNPCs?.get?.(instanceId);
        if (npc && !guardCityAnimalAttack(npc, gameState.currentMap, gameState.player?.criminalStatus,
            () => this.attackNPC(instanceId, weaponType, position, spellId))) {
            return;
        }

        const data = {
            instanceId,
            weaponType,
            position
        };
        // Hechizo ofensivo: el servidor usa el daño del hechizo (SPELL_DAMAGE)
        if (spellId) data.spellId = spellId;
        // Para el sonido del resultado (GameSfx): la magia ya sonó al lanzar el hechizo
        this.lastAttackWeaponType = weaponType;

        console.log('⚔️ Enviando ataque a NPC:', data);
        this.socket.emit('attack_npc', data);
    }

    /**
     * Lanzar un hechizo de estado (PARALYZE / POISON) sobre un NPC del servidor
     * @param {string} instanceId - ID de instancia del NPC
     * @param {string} spellId - Clave del hechizo
     */
    /** Palabras mágicas del hechizo lanzado: el servidor las reenvía a los jugadores del mapa */
    sendSpellWords(spellId) {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('spell_words', { spellId });
    }

    castStatusSpell(instanceId, spellId) {
        if (!this.socket || !this.socket.connected) {
            console.error('Socket no conectado, no se puede lanzar el hechizo');
            return;
        }
        this.socket.emit('cast_status_spell', { instanceId, spellId });
    }

    /** Misión de bienvenida: avisar de una acción que solo ve el cliente (p. ej. 'use_potion') */
    /**
     * Avisar al servidor de que empezamos/dejamos de trabajar en una profesión
     * @param {Object|null} work - { tool, resource, dirX, dirY } o null al parar
     */
    requestHide() {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('hide');
    }

    sendWorkState(work) {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('work_state', work ? { active: true, ...work } : { active: false });
    }

    /**
     * Meditando o no (los demás jugadores ven el aura)
     * @param {Object|null} meditation - { level } o null al parar
     */
    sendMeditationState(meditation) {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('meditate_state', meditation ? { active: true, ...meditation } : { active: false });
    }

    /**
     * 🎭 Forma del Trampantojo (los demás lo ven como lobo, árbol o piedra)
     * @param {Object|null} shapeshift - { form } o null al volver a su forma
     */
    sendShapeshiftState(shapeshift) {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('shapeshift_state', shapeshift ? { active: true, ...shapeshift } : { active: false });
    }

    tutorialAction(action) {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('tutorial_action', { action });
    }

    /**
     * Pedir al servidor que cure un estado del jugador (Antídoto / Poción Verde)
     * @param {string} effect - Estado a curar ('poisoned')
     */
    cureStatus(effect = 'poisoned') {
        if (!this.socket || !this.socket.connected) return;
        this.socket.emit('cure_status', { effect });
    }

    /**
     * Pedir al servidor el cambio de facción (respuesta: faction_changed)
     * @param {string} faction - ciudadano | criminal | armada | caos | neutral
     * @returns {boolean} false si no hay conexión
     */
    setFaction(faction) {
        if (!this.socket || !this.socket.connected) return false;
        this.socket.emit('set_faction', { faction });
        return true;
    }

    /**
     * Desconectar del servidor
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.isConnected = false;
            this.characterId = null;
            this.mySocketId = null; // Limpiar socketId propio
        }
    }

    /**
     * Registrar un manejador de eventos
     */
    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event).push(handler);
    }

    /**
     * Remover un manejador de eventos
     */
    off(event, handler) {
        if (!this.eventHandlers.has(event)) {
            return;
        }

        const handlers = this.eventHandlers.get(event);
        const index = handlers.indexOf(handler);
        if (index > -1) {
            handlers.splice(index, 1);
        }
    }

    /**
     * Emitir evento a los manejadores registrados
     */
    emit(event, data) {
        if (!this.eventHandlers.has(event)) {
            return;
        }

        const handlers = this.eventHandlers.get(event);
        handlers.forEach(handler => {
            try {
                handler(data);
            } catch (error) {
                console.error(`Error en manejador de evento ${event}:`, error);
            }
        });
    }

    /**
     * Verificar si está conectado
     */
    isSocketConnected() {
        return this.socket && this.socket.connected;
    }

    /**
     * Obtener ID del socket
     */
    getSocketId() {
        return this.mySocketId || (this.socket ? this.socket.id : null);
    }

    /**
     * Verificar si un socketId es el propio
     * @param {string} socketId - Socket ID a verificar
     * @returns {boolean} True si es el propio jugador
     */
    isMySocketId(socketId) {
        return socketId === this.mySocketId;
    }

    /**
     * Cambiar URL del servidor
     */
    setServerUrl(url) {
        this.serverUrl = url;
    }

    /**
     * Obtener URL del servidor
     */
    getServerUrl() {
        return this.serverUrl;
    }
}

// Exportar instancia singleton
const socketClient = new SocketClient();
export default socketClient;