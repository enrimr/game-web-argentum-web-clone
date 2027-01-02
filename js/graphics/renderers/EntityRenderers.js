import { TILES } from '../../world/TileTypes.js';
/**
 * EntityRenderers.js
 * Renderiza entidades del juego (jugador, NPCs, enemigos, objetos, etc.)
 */

import { isSwimming } from '../../systems/Boat.js';
import { drawBonfire } from '../../systems/Bonfire.js';
import { drawPortal } from './PortalRenderer.js';
import { getDaylight } from './NightLight.js';
import { hasFairy } from '../../systems/PlayerLight.js';
import { drawFairy, drawLightGear, addPlayerHalo } from './FairyRenderer.js';
import { getMonsterLook, getLookVariant, isAnimalNPC } from '../../entities/MonsterLook.js';
import { getVariantEnemySprite } from '../sprites/GodotEnemySprites.js';
import { roundVariantSprite } from '../sprites/RoundSprites.js';
import { isGuardParalyzed, isGuardPoisoned } from '../../systems/GuardStatus.js';
import { drawWithStatusFx } from './StatusFx.js';
import { gameState } from '../../state.js';
import { neighborNPCEntries, neighborObjects } from '../../world/NeighborMaps.js';
import { CONFIG } from '../../config.js';
import { ITEM_TYPES } from '../../systems/ItemTypes.js';
import { isInsideCurrentBuilding } from '../../systems/BuildingSystem.js';
import { isInViewport, worldToScreen, renderHealthBar, playerScreenPosition, playerRenderTile } from './RendererCore.js';
import { getEnemySprite } from './SpriteHelpers.js';
import { resolveResourceSprite, resolveResourceCanopy } from './ObjectSpriteResolver.js';
import { getItemGroundSprite } from '../sprites/CozyItems.js';
import { getAnimatedPlayerSprite } from './AnimationHelpers.js';
import { layerVisibility, sprites, TILE_SIZE } from './RendererCore.js';
import { drawDBZMeditationEffects } from './EffectRenderers.js';
import { drawCastEffect } from './CastEffect.js';
import { renderEquipmentLayers, getPlayerVisualEquipment } from '../../systems/EquipmentSystem.js';
import { getFactionColor, isEvilFaction } from '../../systems/Factions.js';
import { generateCustomCharacterSprites, spriteForFacing } from '../sprites/CustomCharacterSprites.js';
import { drawOutlinedSprite, drawOutlinedText } from './EntityOutline.js';

// Nombres de criaturas/NPC en el idioma elegido (el canvas no pasa por el traductor del DOM)
const trName = (name) => globalThis.I18N?.t?.(name) ?? name;
export const petLabel = (name, owner) => globalThis.I18N?.lang === 'en'
    ? `🐾 ${owner}'s ${trName(name)}` : `🐾 ${name} de ${owner}`;
import { resolveDisguise } from './DisguiseSprite.js';
import { getEnemyPose, drawAnimatedEnemy } from './EnemyAnimator.js';
import { drawWorkAnimation } from './WorkAnimation.js';
import { roundPlayerAnimSprite, generateRoundCharacterSprites, roundSprite, roundAnimState, roundMobSprite } from '../sprites/RoundSprites.js';
import { localPlayerAnim, isEntityMoving } from './RoundAnim.js';
import { ROUND_NPCS } from '../sprites/RoundSprites.js';
/** Poses fijas de algunos PNJ (como en la escena de la propuesta 5) */
const NPC_POSE = { npc_bard: 'play', npc_trainer: 'ride' };
import { getCanopyRevealTiles, isTileUnderCanopy, inTownMap } from './LayerRenderers.js';
import { canopyHidesEntity, CANOPY_REVEAL_ALPHA } from './CanopyReveal.js';
import { getLocalWork } from '../../systems/WorkState.js';
import { isPlayerHidden } from '../../systems/Hiding.js';
import { getShapeshiftSprite } from '../../systems/Shapeshift.js';
import { shapeshiftAnimalSprite, animateShapeshiftPose } from './ShapeshiftAnim.js';
import { decorateTree } from './SeasonalFx.js';
import { currentSeason } from '../../systems/Seasons.js';
import { giverIndicator } from '../../systems/SideQuests.js';

// Cache de sprites de bots
const botSpritesCache = new Map();

/**
 * Render player with animations
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
/** Barca de madera: back = vela y popa (detrás del jugador), front = casco */
export function drawBoat(ctx, x, y, t, front) {
    ctx.save();
    if (!front) {
        ctx.fillStyle = '#5a3a1a';
        ctx.fillRect(x + t * 0.78, y - t * 0.35, t * 0.06, t * 0.95); // mástil
        ctx.fillStyle = '#f3ead2';
        ctx.beginPath();
        ctx.moveTo(x + t * 0.84, y - t * 0.3); ctx.lineTo(x + t * 1.12, y + t * 0.4); ctx.lineTo(x + t * 0.84, y + t * 0.4);
        ctx.closePath(); ctx.fill();
    } else {
        const top = y + t * 0.6, bot = y + t * 0.95;
        ctx.fillStyle = '#7a4a22';
        ctx.beginPath();
        ctx.moveTo(x - t * 0.15, top); ctx.lineTo(x + t * 1.15, top);
        ctx.lineTo(x + t * 0.95, bot); ctx.lineTo(x + t * 0.05, bot);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a06a34';
        ctx.fillRect(x - t * 0.12, top, t * 1.24, t * 0.08); // borda
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x - t * 0.2, bot + 1); ctx.lineTo(x + t * 1.2, bot + 1); ctx.stroke(); // espuma
    }
    ctx.restore();
}

/** Casilla de agua del mapa actual: quien esté ahí va navegando (solo se entra con barca) */
export function isSailingAt(x, y) {
    return gameState.map?.[y]?.[x] === TILES.WATER;
}

/**
 * 🎭 Forma de un Trampantojo: el sprite, apoyado en el suelo de su casilla y centrado
 * (los animales grandes y el árbol pueden ser más altos que la casilla).
 */
/** Mapa actual para que el árbol o la piedra del Trampantojo copien los del mapa */
export function disguiseWorld() {
    return { mapId: gameState.currentMap, layers: [gameState.propLayer, gameState.map], objects: gameState.objects };
}

/**
 * Dibuja al Trampantojo transformado. Árbol y piedra: copia del más cercano del mapa, sin borde
 * ni sombra de entidad (idéntico al resto del mapa). Animal: su sprite de enemigo.
 * @returns {boolean} true si lo ha dibujado (si no, se dibuja el personaje)
 */
export function drawShapeshiftedPlayer(ctx, player, x, y) {
    if (!player || player.isGhost) return false;
    const disguise = resolveDisguise(sprites, player, disguiseWorld(), TILE_SIZE);
    if (disguise) {
        ctx.drawImage(disguise.sprite, x + disguise.dx, y + disguise.dy);
        return true;
    }
    const sprite = getShapeshiftSprite(sprites, player.shapeshift, player.shapeshiftAnimal);
    if (!sprite) return false;
    if (player.shapeshift === 'animal' || player.shapeshift === 'wolf') {
        // Animal: anda y reposa como ese animal (sus fotogramas, o la animación de los animales del mapa)
        const now = Date.now();
        const frame = shapeshiftAnimalSprite(player, sprite, TILE_SIZE, now);
        if (frame) drawOutlinedSprite(ctx, frame, x, y, TILE_SIZE);
        else drawAnimatedEnemy(ctx, sprite, x, y, TILE_SIZE, animateShapeshiftPose(player, now));
        return true;
    }
    drawShapeshiftForm(ctx, sprite, x, y);
    return true;
}

export function drawShapeshiftForm(ctx, sprite, x, y) {
    const w = sprite.width || TILE_SIZE, h = sprite.height || TILE_SIZE;
    drawOutlinedSprite(ctx, sprite, x + Math.round((TILE_SIZE - w) / 2), y + TILE_SIZE - h, Math.min(w, TILE_SIZE));
}

export function renderPlayer(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.player) return;

    const playerScreenPos = playerScreenPosition(); // deslizándose entre casillas (cámara suave)
    const pt = playerRenderTile();

    // Get animated player sprite based on direction and animation state
    let playerSprite = getAnimatedPlayerSprite();
    // Propuesta 5: el muñeco redondeado lleva el equipo dibujado (no se ponen capas encima)
    const localAppearance = sprites.playerAppearance || (!gameState.isOnline && !gameState.player.appearance ? {
        race: gameState.player.race, tunicColor: 'blue', hairColor: 'brown'
    } : null);
    const round = !gameState.player.isGhost && !!localAppearance && (!!playerSprite?.round || !sprites.playerAppearance);
    // ⛵ Navegando: con el muñeco redondeado la barca va en el propio sprite (pose «boat»)
    const swimming = isSwimming(gameState.player); // 🌊 tritón en el agua sin barca
    const sailing = !swimming && gameState.player.hasBoat && isSailingAt(gameState.player.x, gameState.player.y);
    const now = Date.now();
    const work = getLocalWork();
    const equipped = work ? { ...gameState.player.equipped, weapon: null } : gameState.player.equipped;
    if (round) playerSprite = roundPlayerAnimSprite({ ...localAppearance, class: gameState.player.class },
        equipped, gameState.player.facing, TILE_SIZE, localPlayerAnim(gameState.player, sailing, now, swimming)) || playerSprite;

    // 🥷 Oculto: te ves translúcido (los demás no te ven)
    const hidden = isPlayerHidden();
    if (hidden) { ctx.save(); ctx.globalAlpha = 0.4; }

    // 🧚 Hada acompañante: por detrás del jugador en la mitad de su vuelta
    const daylight = getDaylight(now);
    const fairy = hasFairy(gameState.player);
    if (fairy) drawFairy(ctx, 'local', pt.x, pt.y, worldToScreen, TILE_SIZE, 'back', now, 1 - daylight, gameState.player.fairyRole);

    // ⛵ Navegando (sprites antiguos): el jugador va dentro de una barca (casco delante de las piernas)
    if (sailing && !round) drawBoat(ctx, playerScreenPos.x, playerScreenPos.y, TILE_SIZE, false);

 // 🎭 Trampantojo transformado: se dibuja la forma (su animal, árbol o piedra) en vez del personaje
    if (drawShapeshiftedPlayer(ctx, gameState.player, playerScreenPos.x, playerScreenPos.y)) {
        if (hidden) ctx.restore();
    } else {
    // Daño, parálisis y veneno se dibujan encima del sprite actual (StatusFx)
    drawWithStatusFx(ctx, gameState.player.isGhost ? null : gameState.player, playerSprite, playerScreenPos.x, playerScreenPos.y, () => {
    // Draw the base sprite
    drawOutlinedSprite(ctx, playerSprite, playerScreenPos.x, playerScreenPos.y, TILE_SIZE);
    
    // Draw equipment layers (armor, helmet, weapon, shield)
    if (!round) {
    const playerEquipment = getPlayerVisualEquipment(gameState.player);
    renderEquipmentLayers(ctx, playerScreenPos, playerEquipment, sprites, TILE_SIZE, {
        race: gameState.player.race, facing: gameState.player.facing, working: !!work,
    });
    }
    // 🪓 Trabajando (talar, minar, pescar...): herramienta en la mano con animación
    if (work && !gameState.player.isGhost) drawWorkAnimation(ctx, playerScreenPos, TILE_SIZE, work);
    if (!gameState.player.isGhost) drawCastEffect(ctx, gameState.player, playerScreenPos, TILE_SIZE, now);
    // 🔥 Antorcha en la mano y brillo del arma fluorescente
    if (!gameState.player.isGhost) drawLightGear(ctx, gameState.player, playerScreenPos, TILE_SIZE, now, daylight, { round });
    });
    if (sailing && !round) drawBoat(ctx, playerScreenPos.x, playerScreenPos.y, TILE_SIZE, true);
    if (hidden) ctx.restore();
    }
    
    // 🧚 Hada por delante y halo de luz de noche (más grande con hada, arma fluorescente o antorcha)
    if (fairy) drawFairy(ctx, 'local', pt.x, pt.y, worldToScreen, TILE_SIZE, 'front', now, 1 - daylight, gameState.player.fairyRole);
    addPlayerHalo(gameState.player, playerScreenPos, TILE_SIZE, daylight);

    // El efecto de meditación del jugador se pinta en RendererCore (capa superior)

    // Draw player name below sprite if available (from character selection)
    if (gameState.player.name) {
        ctx.fillStyle = '#60a5fa'; // Blue color for player
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        drawOutlinedText(ctx, gameState.player.name, playerScreenPos.x + TILE_SIZE/2, playerScreenPos.y + TILE_SIZE + 10);
    }
}

/**
 * Render bot players
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderBots(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.player) return;
    
    // Only render bots in the current map
    const currentMapBots = gameState.bots.filter(bot => bot.currentMap === gameState.currentMap);
    
    for (const bot of currentMapBots) {
        // Si estamos dentro de un edificio, solo mostrar bots dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(bot.x, bot.y)) {
            continue;
        }
        
        if (isInViewport(bot.x, bot.y, camera)) {
            const screenPos = worldToScreen(bot.x, bot.y);
            
            let playerSprite;
            
            // Bots fantasma usan el sprite de fantasma
            if (bot.isGhost) {
                playerSprite = sprites.playerGhost || sprites.player;
            } else {
                // Obtener o generar sprite personalizado del bot
                if (!botSpritesCache.has(bot.id) && bot.appearance && bot.race) {
                    // Generar sprites personalizados para este bot
                    // Mismo estilo que los jugadores (propuesta 5)
                    const botSprites = generateRoundCharacterSprites({
                        race: bot.race,
                        skinColor: bot.appearance.skinColor,
                        tunicColor: bot.appearance.tunicColor,
                        hairColor: bot.appearance.hairColor,
                        hairStyle: bot.appearance.hairStyle,
                        gender: bot.appearance.gender,
                        class: bot.class
                    }, TILE_SIZE, bot.equipped || {});
                    botSpritesCache.set(bot.id, botSprites);
                }
                
                // Usar sprite personalizado o por defecto
                const botSprites = botSpritesCache.get(bot.id);
                playerSprite = botSprites ? spriteForFacing(botSprites, bot.facing) : (sprites.player || sprites.playerDown);
                // Propuesta 5: los bots también andan, atacan y meditan con las animaciones nuevas
                if (playerSprite?.round && bot.appearance) playerSprite = roundPlayerAnimSprite({
                    race: bot.race, skinColor: bot.appearance.skinColor, tunicColor: bot.appearance.tunicColor,
                    hairColor: bot.appearance.hairColor, hairStyle: bot.appearance.hairStyle, gender: bot.appearance.gender, class: bot.class,
                }, bot.equipped || {}, bot.facing, TILE_SIZE, {
                    moving: isEntityMoving(bot), meditating: !!bot.meditating,
                    attackAge: bot.lastAttackTime ? Date.now() - bot.lastAttackTime : null,
                }) || playerSprite;
            }
            
            if (playerSprite) {
                // Draw base character sprite (ghost sprite ya tiene su propio estilo)
                drawOutlinedSprite(ctx, playerSprite, screenPos.x, screenPos.y, TILE_SIZE);
                
                // Draw equipment layers (armor, helmet, weapon, shield) - only if not a ghost
                if (bot.equipment && !bot.isGhost) {
                    renderEquipmentLayers(ctx, screenPos, bot.equipment, sprites, TILE_SIZE, { race: bot.race, facing: bot.facing });
                }
                
                // 🌳 Escondido tras la copa de un árbol: sin nombre (la copa tapa el sprite)
                if (!isTileUnderCanopy(bot.x, bot.y)) {
                // Draw bot nickname below sprite with color based on faction
                // Evil factions (Caos, Criminal) = rojo, otros = azul
                const factionColor = getFactionColor(bot.faction);
                if (isEvilFaction(bot.faction)) {
                    ctx.fillStyle = factionColor; // Red for evil factions
                } else {
                    ctx.fillStyle = '#60a5fa'; // Blue color for good/neutral factions
                }
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                drawOutlinedText(ctx, bot.name, screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 10);
                
                // Draw faction below the name with color from faction system
                if (bot.faction) {
                    ctx.fillStyle = factionColor;
                    ctx.font = '8px monospace';
                    drawOutlinedText(ctx, `<${bot.faction}>`, screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 20);
                }
                
                // Draw level indicator below the faction
                ctx.fillStyle = '#22c55e'; // Green for level
                ctx.font = '8px monospace';
                drawOutlinedText(ctx, `Lv.${bot.level}`, screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 30);
                }
            }
        }
    }
}

/**
 * Render NPCs
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderNPCs(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.npcs) return;
    
    for (const npc of gameState.npcs) {
        // Solo renderizar NPCs del mapa actual
        if (npc.currentMap && npc.currentMap !== gameState.currentMap) {
            continue;
        }
        
        // Si estamos dentro de un edificio, solo mostrar NPCs dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(npc.x, npc.y)) {
            continue;
        }
        
        if (isInViewport(npc.x, npc.y, camera)) {
            const screenPos = worldToScreen(npc.x, npc.y);
            if (npc.type === 'bonfire') {
                drawBonfire(ctx, screenPos.x, screenPos.y, TILE_SIZE);
                const mine = gameState.player?.bonfire?.id && gameState.player.bonfire.id === npc.bonfireId;
                ctx.fillStyle = mine ? '#ffb02e' : '#fbbf24';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                drawOutlinedText(ctx, mine ? `🔥 ${trName(npc.name)}` : trName(npc.name), screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 10);
                continue;
            }
            let npcSprite = sprites[npc.sprite];
            // Propuesta 5: PNJ animados (respiran, andan; el bardo toca el laúd, el entrenador va a caballo)
            if (npcSprite?.round && ROUND_NPCS[npc.sprite]) {
                const { anim, f } = roundAnimState({ moving: isEntityMoving(npc), meditating: !!npc.meditating, pose: NPC_POSE[npc.sprite] });
                // Dador de misiones: «!» si tiene encargo para ti, «?» si vuelves a cobrar, nada si no queda pendiente
                const ind = npc.questGiverId ? giverIndicator(npc.questGiverId) : undefined;
                const look = ind === undefined ? ROUND_NPCS[npc.sprite] : ind === 'ready' ? 'quest_giver_ready' : ind === 'available' ? 'quest_giver' : 'quest_giver_idle';
                npcSprite = roundSprite(look, npc.facing || 'down', TILE_SIZE, anim, f) || npcSprite;
            }
            if (npcSprite) {
                // Guardia paralizado/envenenado (online) o golpeado: efectos encima del sprite
                drawWithStatusFx(ctx, npc, npcSprite, screenPos.x, screenPos.y,
                    () => drawOutlinedSprite(ctx, npcSprite, screenPos.x, screenPos.y, TILE_SIZE),
                    { paralyzed: isGuardParalyzed(npc), poisoned: isGuardPoisoned(npc) });

                // Draw NPC name below sprite
                ctx.fillStyle = '#fbbf24';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                drawOutlinedText(ctx, trName(npc.name), screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 10);
                
                // Si el NPC está meditando, mostrar el efecto de meditación
                if (npc.meditating) {
                    drawDBZMeditationEffects(screenPos, ctx, npc.meditationLevel ?? 50);
                }
            }
        }
    }
}

/**
 * Render enemies
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
/**
 * Sprite redondo orientado hacia donde camina el monstruo (de frente, de espaldas o de lado).
 * Ya viene orientado: la pose se devuelve sin volteo. Si no hay dibujo redondo, el de siempre.
 */
function orientMobSprite(type, variant, baseSprite, pose) {
    if (baseSprite && baseSprite.round) {
        const s = roundMobSprite(type, variant, pose.dir, pose.facing, TILE_SIZE);
        if (s) return [s, { ...pose, facing: 1 }];
    }
    return [baseSprite, pose];
}

export function renderEnemies(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.enemies) return;
    const now = Date.now();
    
    for (const enemy of gameState.enemies) {
        // Si estamos dentro de un edificio, solo mostrar enemigos dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(enemy.x, enemy.y)) {
            continue;
        }
        
        if (isInViewport(enemy.x, enemy.y, camera)) {
            // Pose animada: desplazamiento suave, paso, respiración y golpes
            const pose = getEnemyPose(enemy, enemy.x, enemy.y, enemy.hp, now, enemy.type);
            const screenPos = worldToScreen(pose.x, pose.y);

            // Choose sprite based on enemy type
            const [enemySprite, drawPose] = orientMobSprite(enemy.type, undefined, getEnemySprite(enemy.type), pose);

            drawAnimatedEnemy(ctx, enemySprite, screenPos.x, screenPos.y, TILE_SIZE, drawPose);

            // Draw enemy health bar
            renderHealthBar(screenPos.x, screenPos.y, enemy.hp, enemy.maxHp, ctx);
        }
    }
}

/**
 * Render objects (chests, gold, items, portals)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderObjects(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.objects) return;
    
    const now = Date.now(), night = 1 - getDaylight(now);
    // Mundo continuo: también los objetos del suelo al otro lado del borde (solo se ven)
    for (const obj of [...gameState.objects, ...neighborObjects(gameState.currentMap)]) {
        // Si estamos dentro de un edificio, solo mostrar objetos dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(obj.x, obj.y)) {
            continue;
        }
        
        if (isInViewport(obj.x, obj.y, camera)) {
            const screenPos = worldToScreen(obj.x, obj.y);

            if (obj.type === 'chest') {
                ctx.drawImage(sprites.chest, screenPos.x, screenPos.y);
            } else if (obj.type === 'gold') {
                ctx.drawImage(sprites.gold, screenPos.x, screenPos.y);
            } else if (obj.type === 'item') {
                // Draw item on ground
                const itemSprite = getItemGroundSprite(obj.itemType, TILE_SIZE) || sprites[ITEM_TYPES[obj.itemType]?.sprite];
                if (itemSprite) {
                    ctx.drawImage(itemSprite, screenPos.x, screenPos.y);
                }
            } else if (obj.type === 'portal') {
                // Arco mágico (o boca de mazmorra) en 3/4, anclado al suelo de su casilla
                drawPortal(ctx, obj, screenPos.x, screenPos.y, TILE_SIZE, now, night);
            } else if (obj.type === 'dropped_item') {
                // Draw dropped item (only visible to ghosts or all players?)
                const itemSprite = getItemGroundSprite(obj.droppedItem.type, TILE_SIZE) || sprites[ITEM_TYPES[obj.droppedItem.type]?.sprite];
                if (itemSprite) {
                    // Add a ghostly effect for dropped items
                    ctx.globalAlpha = 0.8;
                    ctx.drawImage(itemSprite, screenPos.x, screenPos.y);

                    // Draw a small indicator that it's a dropped item
                    ctx.globalAlpha = 1.0;
                    ctx.fillStyle = 'rgba(255, 255, 0, 0.7)';
                    ctx.fillRect(screenPos.x + TILE_SIZE - 4, screenPos.y, 4, 4);
                }
            } else if (obj.type === 'resource') {
                // Draw resource gathering objects (trees, veins, etc.)
                // Solo mostrar como agotado si realmente está depleted
                const isFullyDepleted = obj.depleted && (obj.remainingResources === undefined || obj.remainingResources <= 0);
                const resolved = resolveResourceSprite(sprites, obj, TILE_SIZE);

                if (resolved) {
                    ctx.globalAlpha = resolved.alpha;
                    ctx.drawImage(resolved.sprite, screenPos.x + resolved.dx, screenPos.y + resolved.dy);
                    ctx.globalAlpha = 1.0; // Restaurar opacidad

                    // Mostrar barra de recursos restantes SOLO si está siendo recolectado activamente
                    if (!isFullyDepleted && obj.beingGathered && obj.remainingResources !== undefined && obj.totalResources) {
                        const maxResources = obj.totalResources;
                        const percentage = obj.remainingResources / maxResources;
                        
                        // Dibujar barra de progreso encima del recurso
                        const barWidth = TILE_SIZE - 4;
                        const barHeight = 4;
                        const barX = screenPos.x + 2;
                        const barY = screenPos.y - 6;
                        
                        // Fondo de la barra (negro)
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                        ctx.fillRect(barX, barY, barWidth, barHeight);
                        
                        // Barra de recursos restantes (verde a rojo según porcentaje)
                        const r = Math.floor(255 * (1 - percentage));
                        const g = Math.floor(255 * percentage);
                        ctx.fillStyle = `rgb(${r}, ${g}, 0)`;
                        ctx.fillRect(barX, barY, barWidth * percentage, barHeight);
                        
                        // Borde de la barra
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(barX, barY, barWidth, barHeight);
                    }
                }
            }
        }
    }
}

/**
 * Copas de los árboles talables: se vuelve a pintar, por encima de las
 * entidades, la franja del sprite que sobresale por encima de la casilla del
 * árbol. Así quien camina por detrás (al norte del tronco) queda oculto bajo la
 * copa, igual que con los árboles del mapa.
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderResourceCanopies(camera, ctx) {
    if (!layerVisibility.objects) return;

    const occupied = getCanopyRevealTiles();
    const season = currentSeason();
    const town = season ? inTownMap() : false;
    for (const obj of gameState.objects) {
        if (obj.type !== 'resource') continue;
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(obj.x, obj.y)) continue;
        // Margen de una casilla: la copa asoma aunque el tronco quede fuera de la vista
        if (!isInViewport(obj.x, obj.y, camera) && !isInViewport(obj.x, obj.y - 1, camera)) continue;

        const canopy = resolveResourceCanopy(sprites, obj, TILE_SIZE);
        if (!canopy) continue; // sin copa que sobresalga
        const { sprite, h, dx, dy, alpha } = canopy;
        const screenPos = worldToScreen(obj.x, obj.y);
        // Copa semitransparente si tapa a un monstruo o jugador
        ctx.globalAlpha = canopyHidesEntity(occupied, obj.x, obj.y, dx, sprite.width, h) ? Math.min(alpha, CANOPY_REVEAL_ALPHA) : alpha;
        ctx.drawImage(sprite, 0, 0, sprite.width, h, screenPos.x + dx, screenPos.y + dy, sprite.width, h);
        ctx.globalAlpha = 1.0;
        // Luces de temporada en los árboles talables
        if (season && (obj.resourceType === 'TREE' || obj.sprite === 'tree')) {
            decorateTree(ctx, season, screenPos.x + dx, screenPos.y + dy, sprite.width, sprite.height, obj.x, obj.y, { town });
        }
    }
}

/**
 * Render projectiles
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderProjectiles(camera, ctx) {
    for (const projectile of gameState.projectiles) {
        // Si estamos dentro de un edificio, solo mostrar proyectiles dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(projectile.x, projectile.y)) {
            continue;
        }
        
        if (isInViewport(projectile.x, projectile.y, camera)) {
            const screenPos = worldToScreen(projectile.x, projectile.y);
            ctx.drawImage(sprites.arrowProjectile, screenPos.x, screenPos.y);
        }
    }
}

/**
 * Render synced NPCs from server
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderSyncedNPCs(camera, ctx) {
    // Skip if not online or no synced NPCs
    if (!gameState.isOnline || !gameState.syncedNPCs) {
        return;
    }
    
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.enemies) return;
    const now = Date.now();
    
    // Mundo continuo: también los NPCs y monstruos junto al borde de los mapas contiguos
    const entries = [...gameState.syncedNPCs, ...neighborNPCEntries(gameState.currentMap)];
    for (const [instanceId, npc] of entries) {
        // Solo renderizar si está en el mismo mapa y vivo
        if (npc.map !== gameState.currentMap || !npc.isAlive) {
            continue;
        }
        
        // Si estamos dentro de un edificio, solo mostrar NPCs dentro del mismo
        if (gameState.playerInBuilding && !isInsideCurrentBuilding(npc.x, npc.y)) {
            continue;
        }
        
        // Dibujo elegido por el servidor (campo look), igual que en Godot
        const look = getMonsterLook(npc);
        const enemyType = look === 'priest' ? null : look;
        // La pose va antes del recorte: un pájaro en vuelo se ve aunque aterrice fuera de pantalla
        const pose = getEnemyPose(instanceId, npc.x, npc.y, npc.hp, now, look);

        if (isInViewport(Math.round(pose.x), Math.round(pose.y), camera)) {
            const screenPos = worldToScreen(pose.x, pose.y);

            // Si es un NPC no hostil (como sacerdote), usar sprite de NPC
            if (npc.behavior && !npc.behavior.hostile && !isAnimalNPC(npc)) {
                // Usar sprite de NPC estándar
                const npcSprite = sprites.npc || sprites.player;
                if (npcSprite) {
                    drawWithStatusFx(ctx, npc, npcSprite, screenPos.x, screenPos.y,
                        () => drawOutlinedSprite(ctx, npcSprite, screenPos.x, screenPos.y, TILE_SIZE));
                }
            } else if (enemyType) {
                // Usar sprite de enemigo
                // Variante del servidor (pelaje, color): en el estilo redondo si el dibujo base lo es
                const baseSprite = getEnemySprite(enemyType), variant = getLookVariant(npc, look);
                const [oriented, drawPose] = orientMobSprite(enemyType, variant, baseSprite, pose);
                const enemySprite = oriented || (baseSprite && baseSprite.round
                    ? roundVariantSprite(enemyType, variant, TILE_SIZE)
                    : getVariantEnemySprite(enemyType, variant, TILE_SIZE)) || baseSprite;
                if (enemySprite) {
                    // Daño, parálisis y veneno encima (la pose animada deforma el sprite: sin tinte de silueta)
                    drawWithStatusFx(ctx, npc, enemySprite, screenPos.x, screenPos.y,
                        () => drawAnimatedEnemy(ctx, enemySprite, screenPos.x, screenPos.y, TILE_SIZE, drawPose), { tint: false });
                }
            }
            
            if (npc.petOf) drawCastEffect(ctx, npc, screenPos, TILE_SIZE, now);
            // Dibujar barra de salud (los animales solo si están heridos)
            if (!isAnimalNPC(npc) || npc.hp < npc.maxHp) {
                renderHealthBar(screenPos.x, screenPos.y, npc.hp, npc.maxHp, ctx);
            }
            
            // Mascota de un Domador: nombre y dueño en verde
            if (npc.petOf) {
                ctx.fillStyle = '#4ade80';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                drawOutlinedText(ctx, petLabel(npc.name, npc.petOf.name || '?'), screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 10);
            } else
            // Dibujar nombre debajo del NPC (solo si no es hostil o en debug)
            if (npc.behavior && !npc.behavior.hostile && !isAnimalNPC(npc)) {
                ctx.fillStyle = '#fbbf24';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                drawOutlinedText(ctx, trName(npc.name), screenPos.x + TILE_SIZE/2, screenPos.y + TILE_SIZE + 10);
            }
        }
    }
}
