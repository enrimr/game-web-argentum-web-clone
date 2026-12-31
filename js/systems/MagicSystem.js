/**
 * MagicSystem.js
 * Sistema de magia y hechizos
 * Sistema de hechizos
 */

import { canAttackSyncedNPC } from '../entities/MonsterLook.js';
import { gameState } from '../state.js';
import { sfx } from './GameSfx.js';
import { SPELLS, SPELL_TYPES, SPELL_TARGETS } from './SpellTypes.js';
import { addChatMessage, updateUI } from '../ui/UI.js';
import { setPlayerAnimationState } from '../core/Renderer.js';
import { getSkillSuccessRate } from './Skills.js';
import socketClient from '../api/SocketClient.js';
import { spellKeysFromServer } from './CharacterFormat.js';
import { showSpellWords } from './SpellWords.js';
import { canUseSpell } from './Classes.js';
import { spellDamage as onlineSpellDamage, effectiveStats, applyNpcDefense } from './OfflineBalance.js';
import { ENEMY_STATS } from '../entities/EnemyTypes.js';

// Tiempo mínimo entre lanzamiento de hechizos (ms)
const MIN_CAST_INTERVAL = 1500;

// Último momento en que se lanzó un hechizo
let lastSpellCast = 0;

// Array de hechizos conocidos por el jugador
// (en un juego real esto se cargaría/guardaría desde el personaje)
export const playerSpells = [];

/**
 * Inicializar sistema de magia.
 * Ningún personaje empieza con hechizos (ni online ni en local): se aprenden comprando su libro
 * (SPELLBOOK_X) y usándolo. Online la lista es la del servidor (game_joined / spells_sync).
 */
export function initMagicSystem() {}

/** Hechizos que solo puede aprender una clase (los del Pastor; = SpellRules.js del servidor) */
const CLASS_ONLY_SPELLS = { HEAL_ANIMAL: ['pastor', 'shepherd'], EMPOWER_ANIMAL: ['pastor', 'shepherd'] };
export function canLearnSpell(spellKey, playerClass) {
    const classes = CLASS_ONLY_SPELLS[spellKey];
    return !classes || classes.includes(String(playerClass || '').toLowerCase());
}

/**
 * Añadir un hechizo a la lista de hechizos conocidos por el jugador
 * @param {string} spellKey - Clave del hechizo en el objeto SPELLS
 * @returns {boolean} True si se añadió correctamente
 */
export function addSpellToPlayer(spellKey) {
    if (!SPELLS[spellKey]) return false;
    
    // Evitar duplicados
    const existingSpell = playerSpells.find(spell => spell.key === spellKey);
    if (existingSpell) return false;
    
    playerSpells.push({
        key: spellKey,
        id: SPELLS[spellKey].id,
        name: SPELLS[spellKey].name,
        icon: SPELLS[spellKey].icon,
        lastCast: 0 // Para controlar cooldown individual
    });
    
    return true;
}

/**
 * Online: el servidor manda la lista real de hechizos aprendidos y el cliente la adopta tal cual
 * (en su orden de slots). Se descartan los que el cliente tuviera de antes (demostración, otro
 * personaje o añadidos sin gastar su libro). No se añade ninguno gratis: un personaje nuevo
 * llega con la lista vacía. Se conserva el enfriamiento de los que siguen.
 * @param {Array} serverSpells [{spellId, slot}] o ['KEY']
 */
export function setPlayerSpellsFromServer(serverSpells) {
    const lastCast = new Map(playerSpells.map(s => [s.key, s.lastCast]));
    const keys = spellKeysFromServer(serverSpells);
    playerSpells.length = 0;
    keys.forEach(key => {
        if (addSpellToPlayer(key)) playerSpells[playerSpells.length - 1].lastCast = lastCast.get(key) || 0;
    });
}

/**
 * Lanzar un hechizo
 * @param {string} spellKey - Clave del hechizo en el objeto SPELLS
 * @param {Object} target - Objetivo del hechizo (personaje, enemigo, coordenadas, etc.)
 * @returns {boolean} True si el hechizo se lanzó correctamente
 */
export function castSpell(spellKey, target = null) {
    // Verificar que el hechizo existe
    const spell = SPELLS[spellKey];
    if (!spell) {
        addChatMessage('system', '❌ Hechizo no encontrado.');
        return false;
    }
    
    // Bola de fuego y Rayo: solo clases mágicas (Classes.js canUseMagic, igual que el servidor)
    if (!canUseSpell(gameState.player.class, spellKey)) {
        addChatMessage('system', `❌ Tu clase no puede usar ${spell.name}: solo las clases mágicas.`);
        return false;
    }

    // Verificar que el jugador conoce el hechizo
    const knownSpell = playerSpells.find(s => s.key === spellKey);
    if (!knownSpell) {
        addChatMessage('system', '❌ No conoces ese hechizo.');
        return false;
    }
    
    // Verificar cooldown global de hechizos
    const now = Date.now();
    if (now - lastSpellCast < MIN_CAST_INTERVAL) {
        addChatMessage('system', '⏳ Debes esperar para lanzar otro hechizo.');
        return false;
    }
    
    // Verificar cooldown individual del hechizo
    if (now - knownSpell.lastCast < spell.cooldown) {
        const remainingCooldown = Math.ceil((spell.cooldown - (now - knownSpell.lastCast)) / 1000);
        addChatMessage('system', `⏳ ${spell.name} no está listo. Espera ${remainingCooldown} segundos.`);
        return false;
    }
    
    // Verificar que el jugador tiene suficiente mana
    if (gameState.player.mana < spell.manaRequired) {
        addChatMessage('system', '🔵 No tienes suficiente maná.');
        return false;
    }
    
    // Verificar nivel de habilidad requerido
    const magicSkill = gameState.player.skills?.MAGIC || 0;
    if (magicSkill < spell.minSkillRequired) {
        addChatMessage('system', `✨ No tienes suficiente habilidad en Magia (${spell.minSkillRequired} requerido).`);
        return false;
    }
    
    // Verificar si el objetivo es válido según el tipo de hechizo
    if (!isValidTarget(spell, target)) {
        addChatMessage('system', '❌ Objetivo no válido para este hechizo.');
        return false;
    }
    
    // Calcular si el hechizo tiene éxito basado en la habilidad mágica
    const spellDifficulty = spell.minSkillRequired * 1.2;
    const successRate = getSkillSuccessRate(magicSkill, spellDifficulty);
    
    if (Math.random() > successRate) {
        // El hechizo falla
        sfx('spell_fail');
        addChatMessage('system', `✨ Has fallado al lanzar ${spell.name}.`);
        gameState.player.mana -= Math.floor(spell.manaRequired / 2); // Consumir la mitad del maná aunque falle
        updateUI();
        return false;
    }
    
    // Consumir maná
    gameState.player.mana -= spell.manaRequired;
    
    // Actualizar cooldowns
    lastSpellCast = now;
    knownSpell.lastCast = now;
    
    // Animar al jugador
    setPlayerAnimationState('casting');
    sfx(spell.type === SPELL_TYPES.SUMMON ? 'summon' : spell.type === SPELL_TYPES.HEAL ? 'heal' : 'spell');
    
    // Decir las palabras mágicas: sobre la cabeza, como un mensaje dicho (color según el tipo)
    // y en partida online el servidor las reenvía a los jugadores del mapa
    if (spell.words) {
        showSpellWords(gameState.player, spell);
        if (gameState.isOnline) socketClient.sendSpellWords(spellKey);
    }
    
    // Aplicar efectos según el tipo de hechizo
    const serverId = serverTargetId(target);
    if (serverId !== null) {
        castSpellOnServerNPC(spellKey, spell, target, serverId);
    } else {
        applySpellEffects(spell, target);
    }
    
    // Actualizar la interfaz
    updateUI();
    
    return true;
}

/**
 * Verificar si un objetivo es válido para el hechizo
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 * @returns {boolean} True si el objetivo es válido
 */
function isValidTarget(spell, target, ignoreRange = false) {
    if (!target) {
        return spell.target === SPELL_TARGETS.SELF;
    }
    
    // 🐑 Hechizos del Pastor: solo sobre animales del servidor, vivos y al alcance
    if (spell.animalOnly) {
        return isSyncedNPC(target) && isAnimalNPC(target) && target.isAlive !== false && !target.petOf &&
            target.map === gameState.currentMap && (ignoreRange || isInSpellRange(spell, target));
    }

    // Si el objetivo es el jugador (directamente)
    if (target === gameState.player || target.isPlayer === true) {
        return spell.target === SPELL_TARGETS.SELF || 
               spell.target === SPELL_TARGETS.FRIENDLY || 
               spell.target === SPELL_TARGETS.ANY;
    }
    
    switch (spell.target) {
        case SPELL_TARGETS.SELF:
            return false; // Ya lo comprobamos arriba
            
        case SPELL_TARGETS.FRIENDLY:
            // Por ahora solo el jugador puede ser objetivo amistoso
            // En el futuro se podrían incluir NPCs aliados
            return false;
            
        case SPELL_TARGETS.ENEMY:
            // Monstruo del servidor (partida online): debe ser hostil, atacable y estar al alcance
            if (isSyncedNPC(target)) {
                return isAttackableSyncedNPC(target) && (ignoreRange || isInSpellRange(spell, target));
            }
            // Guardia de ciudad en partida online (lo gestiona el servidor)
            if (isServerGuard(target)) {
                return ignoreRange || isInSpellRange(spell, target);
            }
            // Verificar si el objetivo es un enemigo
            return target.type && gameState.enemies.includes(target);
            
        case SPELL_TARGETS.ANY:
            // Cualquier personaje válido
            return (target.type && gameState.enemies.includes(target)) || 
                   (gameState.npcs && gameState.npcs.includes(target));
            
        case SPELL_TARGETS.TERRAIN:
            // Verificar si son coordenadas válidas
            return (typeof target.x === 'number' && typeof target.y === 'number');
            
        default:
            return false;
    }
}

/**
 * Comprobación de objetivo para el apuntado: 'ok', 'range' (válido pero fuera de alcance) o 'invalid'.
 * @param {string} spellKey
 * @param {Object} target
 */
export function checkSpellTarget(spellKey, target) {
    const spell = SPELLS[spellKey];
    if (!spell) return 'invalid';
    if (isValidTarget(spell, target)) return 'ok';
    return isValidTarget(spell, target, true) ? 'range' : 'invalid';
}

/** Clave del hechizo en SPELLS (los objetos de hechizo no la guardan) */
function spellKeyOf(spell) {
    return Object.keys(SPELLS).find(k => SPELLS[k] === spell);
}

/** ¿Es un NPC sincronizado con el servidor (partida online)? */
export function isSyncedNPC(target) {
    return !!(target && gameState.isOnline && gameState.syncedNPCs &&
        target.instanceId !== undefined && gameState.syncedNPCs.get(target.instanceId) === target);
}

/** ¿Es un animal? (el servidor marca isAnimal: fauna y bestias como lobos u osos) */
export function isAnimalNPC(npc) {
    return !!(npc && (npc.isAnimal || npc.behavior?.animal));
}

/** ¿Es un guardia de ciudad gestionado por el servidor (partida online)? */
export function isServerGuard(target) {
    return !!(target && gameState.isOnline && gameState.npcs && gameState.npcs.includes(target) &&
        String(target.type).startsWith('guard') && target.mapIndex !== undefined);
}

/** ID del guardia en el servidor: "mapa#índice" (igual que en Godot) */
export function serverGuardId(guard) {
    return `${gameState.currentMap}#${guard.mapIndex}`;
}

/** ID con el que el servidor identifica al objetivo, o null si es local */
function serverTargetId(target) {
    if (isSyncedNPC(target)) return target.instanceId;
    if (isServerGuard(target)) return serverGuardId(target);
    return null;
}

function isAttackableSyncedNPC(npc) {
    return npc.isAlive !== false && !(npc.hp <= 0) && npc.map === gameState.currentMap &&
        canAttackSyncedNPC(npc);
}

function isInSpellRange(spell, target) {
    const p = gameState.player;
    const range = spell.range || 6;
    return Math.abs(target.x - p.x) + Math.abs(target.y - p.y) <= range;
}

/**
 * Online: el servidor calcula el daño y aplica los estados (igual que el cliente Godot).
 *  - Hechizos de daño -> attack_npc {weaponType: 'magic', spellId}
 *  - Parálisis / veneno -> cast_status_spell {instanceId, spellId}
 * La respuesta llega por attack_npc_result / npc_hp_changed / npc_status_changed.
 */
function castSpellOnServerNPC(spellKey, spell, npc, instanceId) {
    // Curar / Fortalecer Animal: el servidor responde con animal_care_result
    if (spell.animalOnly) {
        socketClient.castStatusSpell(instanceId, spellKey);
        return;
    }
    if (spell.type === SPELL_TYPES.DAMAGE) {
        socketClient.attackNPC(instanceId, 'magic', { x: gameState.player.x, y: gameState.player.y }, spellKey);
    } else if (spell.type === SPELL_TYPES.DEBUFF) {
        socketClient.castStatusSpell(instanceId, spellKey);
        const targetName = npc.name || 'objetivo';
        addChatMessage('player', `${spell.casterMessage} ${targetName}.`);
    }
}

/**
 * Aplicar los efectos del hechizo según su tipo
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function applySpellEffects(spell, target) {
    // Si el hechizo es de tipo SELF, el objetivo siempre es el jugador
    // O si el objetivo tiene la propiedad isPlayer, asegurarnos de usar el gameState.player real
    const finalTarget = (spell.target === SPELL_TARGETS.SELF || target === gameState.player || target.isPlayer === true) ? 
                       gameState.player : 
                       target;
    
    // Efectos visuales (en el futuro, esto mostraría efectos gráficos)
    showSpellVisualEffects(spell, finalTarget);
    
    switch (spell.type) {
        case SPELL_TYPES.DAMAGE:
            applyDamageSpell(spell, finalTarget);
            break;
            
        case SPELL_TYPES.HEAL:
            applyHealingSpell(spell, finalTarget);
            break;
            
        case SPELL_TYPES.BUFF:
            applyBuffSpell(spell, finalTarget);
            break;
            
        case SPELL_TYPES.DEBUFF:
            applyDebuffSpell(spell, finalTarget);
            break;
            
        // Otros tipos como SUMMON, AREA_EFFECT, etc. se implementarán después
    }
}

/**
 * Mostrar efectos visuales del hechizo
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function showSpellVisualEffects(spell, target) {
    // Esto en el futuro mostraría efectos visuales en el objetivo
    console.log(`Visual effect: ${spell.effects?.visual || 'default_magic_effect'} on target`);
}

/**
 * Aplicar un hechizo de daño
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function applyDamageSpell(spell, target) {
    if (!target || !spell.damage) return;
    
    // Calcular daño aleatorio entre min y max
    // Modo local = online: daño del servidor (SPELL_BALANCE: base + nivel + Inteligencia con accesorios)
    // y defensa mágica del monstruo; si el hechizo no está en la tabla, el rango de SpellTypes.js
    const key = Object.keys(SPELLS).find(k => SPELLS[k] === spell);
    const online = key ? onlineSpellDamage(key, gameState.player.level, Math.random, effectiveStats(gameState.player)) : null;
    let damage = online ?? (Math.floor(Math.random() * (spell.damage.max - spell.damage.min + 1)) + spell.damage.min);
    const enemyStats = ENEMY_STATS[target.type];
    if (online !== null && enemyStats && gameState.enemies?.includes(target)) {
        damage = applyNpcDefense(damage, enemyStats, { level: gameState.player.level, magic: true }).damage;
    }
    
    // Aplicar daño al objetivo
    if (target.hp !== undefined) {
        target.hp -= damage;
        
        // Verificar si el enemigo murió
        if (target.hp <= 0) {
            target.hp = 0;
            // Si tenemos una función handleEnemyDeath importada, la llamaríamos aquí
            if (target.type && gameState.enemies.includes(target)) {
                import('./Combat.js').then(combat => {
                    combat.handleEnemyDeath(target);
                });
            }
        }
        
        // Mensajes
        const targetName = target.name || target.type || "objetivo";
        addChatMessage('player', `${spell.casterMessage} ${targetName} causando ${damage} de daño.`);
    }
}

/**
 * Aplicar un hechizo de curación
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function applyHealingSpell(spell, target) {
    if (!target || !spell.healing) return;
    
    // Calcular curación aleatoria entre min y max
    const healing = Math.floor(Math.random() * (spell.healing.max - spell.healing.min + 1)) + spell.healing.min
        + (spell.healing.perLevel || 0) * (gameState.player?.level || 1);
    
    // Aplicar curación al objetivo
    if (target.hp !== undefined && target.maxHp !== undefined) {
        const hpBefore = target.hp;
        target.hp = Math.min(target.hp + healing, target.maxHp);
        const actualHealing = target.hp - hpBefore;
        
        // Mensajes
        if (target.isPlayer) {
            addChatMessage('player', `${spell.selfMessage} ${actualHealing} puntos de vida.`);
        } else {
            const targetName = target.name || target.type || "objetivo";
            addChatMessage('player', `${spell.casterMessage} ${targetName} por ${actualHealing} puntos de vida.`);
        }
    }
}

/**
 * Aplicar un hechizo de mejora (buff)
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function applyBuffSpell(spell, target) {
    if (!target) return;
    
    // Verificar el tipo específico de buff
    const key = spellKeyOf(spell);
    const isSelf = target === gameState.player || target.isPlayer === true;
    if (key === 'ANTIDOTE') {
        // Online el veneno del jugador lo lleva el servidor: pedirle que lo cure
        if (isSelf && gameState.isOnline) {
            socketClient.cureStatus('poisoned');
        }
        // Curar veneno
        if (target.poisoned) {
            target.poisoned = false;
            
            if (isSelf) {
                addChatMessage('player', `${spell.selfMessage}.`);
            } else {
                const targetName = target.name || target.type || "objetivo";
                addChatMessage('player', `${spell.casterMessage} ${targetName}.`);
            }
        } else {
            addChatMessage('system', `El objetivo no está envenenado.`);
        }
    }
    else if (key === 'STRENGTHEN') {
        // Aplicar mejora de daño
        if (!target.buffs) target.buffs = {};
        
        // Guardar el buff con su duración
        target.buffs.strengthen = {
            effect: spell.effect.damageBuff,
            duration: spell.duration,
            startTime: Date.now()
        };
        
        if (target.isPlayer) {
            addChatMessage('player', `${spell.selfMessage}. +${spell.effect.damageBuff} de daño durante ${spell.duration/1000} segundos.`);
        } else {
            const targetName = target.name || target.type || "objetivo";
            addChatMessage('player', `${spell.casterMessage} ${targetName}. +${spell.effect.damageBuff} de daño durante ${spell.duration/1000} segundos.`);
        }
    }
}

/**
 * Aplicar un hechizo de debilitamiento (debuff)
 * @param {Object} spell - Objeto del hechizo
 * @param {Object} target - Objetivo del hechizo
 */
function applyDebuffSpell(spell, target) {
    if (!target) return;
    
    // Verificar el tipo específico de debuff
    if (spell.key === 'PARALYZE') {
        // Paralizar objetivo
        if (!target.debuffs) target.debuffs = {};
        
        target.debuffs.paralyzed = {
            duration: spell.duration,
            startTime: Date.now()
        };
        
        const targetName = target.name || target.type || "objetivo";
        addChatMessage('player', `${spell.casterMessage} ${targetName} durante ${spell.duration/1000} segundos.`);
    }
    else if (spell.key === 'POISON') {
        // Envenenar objetivo
        if (!target.debuffs) target.debuffs = {};
        
        target.debuffs.poisoned = {
            damage: {
                min: spell.damage.min,
                max: spell.damage.max
            },
            ticks: spell.damage.ticks,
            interval: spell.damage.interval,
            nextTickTime: Date.now() + spell.damage.interval,
            ticksRemaining: spell.damage.ticks
        };
        
        const targetName = target.name || target.type || "objetivo";
        addChatMessage('player', `${spell.casterMessage} ${targetName}.`);
    }
}

/**
 * Actualizar efectos de hechizos a lo largo del tiempo
 * Llamar esta función en cada frame o tick del juego
 */
export function updateSpellEffects() {
    const now = Date.now();
    
    // Actualizar buffs del jugador
    if (gameState.player.buffs) {
        Object.entries(gameState.player.buffs).forEach(([buffName, buff]) => {
            if (now - buff.startTime >= buff.duration) {
                // El buff ha expirado
                delete gameState.player.buffs[buffName];
                addChatMessage('system', `El efecto de ${buffName} ha terminado.`);
                updateUI();
            }
        });
    }
    
    // Actualizar debuffs del jugador
    if (gameState.player.debuffs) {
        // Verificar parálisis
        if (gameState.player.debuffs.paralyzed) {
            const paralysis = gameState.player.debuffs.paralyzed;
            if (now - paralysis.startTime >= paralysis.duration) {
                delete gameState.player.debuffs.paralyzed;
                addChatMessage('system', `Ya no estás paralizado.`);
            }
        }
        
        // Verificar veneno
        if (gameState.player.debuffs.poisoned) {
            const poison = gameState.player.debuffs.poisoned;
            if (now >= poison.nextTickTime && poison.ticksRemaining > 0) {
                // Aplicar daño por veneno
                const damage = Math.floor(Math.random() * (poison.damage.max - poison.damage.min + 1)) + poison.damage.min;
                gameState.player.hp = Math.max(0, gameState.player.hp - damage);
                
                addChatMessage('system', `☠️ Sufres ${damage} de daño por veneno.`);
                
                // Actualizar próximo tick y contador
                poison.nextTickTime = now + poison.interval;
                poison.ticksRemaining--;
                
                // Si se acabaron los ticks, eliminar el veneno
                if (poison.ticksRemaining <= 0) {
                    delete gameState.player.debuffs.poisoned;
                    addChatMessage('system', `El veneno se ha disipado.`);
                }
                
                updateUI();
                
                // Verificar si el jugador murió por veneno
                if (gameState.player.hp === 0 && !gameState.player.isGhost) {
                    import('./Combat.js').then(combat => {
                        // Llamar función que maneja muerte del jugador
                        // Suponemos que existe una función enterGhostMode
                        if (typeof combat.enterGhostMode === 'function') {
                            combat.enterGhostMode();
                        }
                    });
                }
            }
        }
    }
    
    // Actualizar efectos en enemigos
    gameState.enemies.forEach(enemy => {
        if (enemy.debuffs) {
            // Actualizar parálisis de enemigos
            if (enemy.debuffs.paralyzed) {
                const paralysis = enemy.debuffs.paralyzed;
                if (now - paralysis.startTime >= paralysis.duration) {
                    delete enemy.debuffs.paralyzed;
                    console.log(`${enemy.type} ya no está paralizado.`);
                }
            }
            
            // Actualizar veneno de enemigos
            if (enemy.debuffs.poisoned) {
                const poison = enemy.debuffs.poisoned;
                if (now >= poison.nextTickTime && poison.ticksRemaining > 0) {
                    // Aplicar daño por veneno
                    const damage = Math.floor(Math.random() * (poison.damage.max - poison.damage.min + 1)) + poison.damage.min;
                    enemy.hp = Math.max(0, enemy.hp - damage);
                    
                    // Mensaje solo si el enemigo está cerca del jugador
                    const distanceToPlayer = Math.abs(gameState.player.x - enemy.x) + Math.abs(gameState.player.y - enemy.y);
                    if (distanceToPlayer <= 5) {
                        addChatMessage('system', `☠️ El ${enemy.type} sufre ${damage} de daño por veneno.`);
                    }
                    
                    // Actualizar próximo tick y contador
                    poison.nextTickTime = now + poison.interval;
                    poison.ticksRemaining--;
                    
                    // Si se acabaron los ticks, eliminar el veneno
                    if (poison.ticksRemaining <= 0) {
                        delete enemy.debuffs.poisoned;
                    }
                    
                    // Verificar si el enemigo murió por veneno
                    if (enemy.hp <= 0) {
                        import('./Combat.js').then(combat => {
                            combat.handleEnemyDeath(enemy);
                        });
                    }
                }
            }
        }
    });
}

/**
 * Recuperación de maná por meditación (llamar periódicamente)
 */
export function recoverMana() {
    // Si el maná está lleno y aún sigue meditando (por alguna razón), 
    // forzar la detención de la meditación
    if (gameState.player.meditating && gameState.player.mana >= gameState.player.maxMana) {
        console.log("⚠️ Maná completo mientras medita, forzando fin de meditación");
        gameState.player.meditating = false; // Detener meditación directamente
        setPlayerAnimationState('idle'); // Restaurar animación normal
        addChatMessage('system', '✨ Tu maná se ha recuperado completamente. Has dejado de meditar.');
        updateUI();
        return;
    }
    
    // Proceso normal de recuperación de maná
    if (gameState.player.meditating && gameState.player.mana < gameState.player.maxMana) {
        console.log("📈 Recuperando maná por meditación");
        const meditationSkill = gameState.player.skills?.MEDITATE || 0;
        const recoveryRate = 0.05 + (meditationSkill / 100) * 0.15; // 5% base + hasta 15% adicional
        
        const manaToRecover = Math.ceil(gameState.player.maxMana * recoveryRate);
        const newMana = Math.min(gameState.player.maxMana, gameState.player.mana + manaToRecover);
        
        console.log(`📊 Recuperación de maná: ${gameState.player.mana} → ${newMana} (recuperado: ${manaToRecover})`);
        gameState.player.mana = newMana;
        
        updateUI();
        
        // Si el maná se recuperó completamente, detener la meditación automáticamente
        if (gameState.player.mana >= gameState.player.maxMana) {
            console.log("✅ Maná completo alcanzado, terminando meditación");
            gameState.player.meditating = false; // Detener meditación directamente
            setPlayerAnimationState('idle'); // Restaurar animación normal
            addChatMessage('system', '✨ Tu maná se ha recuperado completamente. Has dejado de meditar.');
        }
    }
}

/**
 * Alternar estado de meditación del jugador
 * @returns {boolean} Nuevo estado de meditación
 */
export function toggleMeditation() {
    console.log("🔍 toggleMeditation - Estado actual:", gameState.player.meditating, 
                "Maná:", gameState.player.mana, "/", gameState.player.maxMana);
    
    // Si es un intento de EMPEZAR a meditar y el maná ya está completo, bloqueamos la acción
    if (!gameState.player.meditating && gameState.player.mana >= gameState.player.maxMana) {
        console.log("⛔ Bloqueando meditación: maná ya está completo");
        addChatMessage('system', '✨ No puedes meditar con el maná completo.');
        return false;
    }
    
    // Cambiar estado de meditación
    const newMeditationState = !gameState.player.meditating;
    gameState.player.meditating = newMeditationState;
    
    if (gameState.player.meditating) {
        console.log("🧘 Iniciando meditación");
        addChatMessage('player', '🧘 Has comenzado a meditar. Recuperarás maná gradualmente.');
        setPlayerAnimationState('meditating'); // Establecer animación de meditación
        sfx('meditate_start');
    } else {
        console.log("🧘 Deteniendo meditación");
        addChatMessage('player', '🧘 Has dejado de meditar.');
        sfx('meditate_stop');
        setPlayerAnimationState('idle'); // Volver a animación normal
    }
    
    console.log("🔄 Nuevo estado de meditación:", gameState.player.meditating);
    return gameState.player.meditating;
}

/**
 * Obtener modificador de daño de hechizos basado en habilidad de magia
 * @returns {number} Multiplicador de daño mágico
 */
export function getMagicDamageModifier() {
    const magicSkill = gameState.player.skills?.MAGIC || 0;
    return 1 + (magicSkill / 100) * 0.5; // Hasta 50% adicional al máximo nivel
}
