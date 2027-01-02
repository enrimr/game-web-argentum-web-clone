/**
 * RendererCore.js
 * Funciones centrales del sistema de renderizado
 */

import { gameState } from '../../state.js';
import { reportError } from '../../core/SafeRun.js';
import { CONFIG, updateViewportTiles } from '../../config.js';
import { getVisibleOnlinePlayers } from '../../core/OnlinePlayerSync.js';
import { neighborPlayerEntries } from '../../world/NeighborMaps.js';
import { generateAllSprites, updatePlayerSprites } from '../SpriteGenerator.js';
import { spriteForFacing } from '../sprites/CustomCharacterSprites.js';
import { generateVersionedCharacterSprites, resolveSpriteVersion, CURRENT_SPRITE_VERSION } from '../sprites/versions/index.js';
import { roundPlayerAnimSprite } from '../sprites/RoundSprites.js';
import { onlinePlayerAnim } from './RoundAnim.js';
import { renderMap, renderTreeLayer, renderTreeCanopyLayer, isTileUnderCanopy, renderPropLayer, renderDoorLayer, renderWindowLayer, renderRoofLayer, renderSeasonPlazaLayer, renderSeasonPlazaCanopyLayer, renderSeasonHouseLayer } from './LayerRenderers.js';
import { drawBoat, isSailingAt, drawShapeshiftedPlayer } from './EntityRenderers.js';
import { renderPlayer, renderBots, renderNPCs, renderEnemies, renderObjects, renderProjectiles, renderSyncedNPCs, renderResourceCanopies } from './EntityRenderers.js';
import { drawMeditationEffects, drawDBZMeditationEffects, addMeditationLight } from './EffectRenderers.js';
import { renderBreathFx } from './DragonBreath.js';
import { renderCloudSea } from './CloudSea.js';
import { renderOverheadMessages } from '../../ui/Chat.js';
import { getFactionColor, isEvilFaction } from '../../systems/Factions.js';
import { drawOutlinedSprite, drawOutlinedText } from './EntityOutline.js';
import { drawWorkAnimation } from './WorkAnimation.js';
import { drawCastEffect } from './CastEffect.js';
import { drawWithStatusFx } from './StatusFx.js';
import { renderEquipmentLayers, getPlayerVisualEquipment } from '../../systems/EquipmentSystem.js';
import { equipmentFromServer } from '../../systems/CharacterFormat.js';
import { beginLights, renderNightLight, getDaylight } from './NightLight.js';
import { drawLightGear, addPlayerHalo } from './FairyRenderer.js';
import { renderWorldLights } from './WorldLightRenderer.js';
import { renderFairyVillageGround, renderFairyVillageFairies } from './FairyVillageRenderer.js';
import { renderSeasonSky } from './SeasonalFx.js';
import { currentSeason } from '../../systems/Seasons.js';
import { computeCameraOffsetRows, cameraTopY, cameraLeftX } from '../CameraOffset.js';
import { createStepTween, splitCamera } from '../SmoothCamera.js';
import { moveDelayFor } from '../../systems/PoseSync.js';
import { isWaterAt } from '../../systems/Boat.js';

const { TILE_SIZE, MAP_WIDTH, MAP_HEIGHT } = CONFIG;

// Canvas setup
const canvas = document.getElementById('gameCanvas');
// La resolución del canvas sigue a la vista (en móvil vertical es más alta que ancha)
canvas.width = CONFIG.VIEWPORT_WIDTH * TILE_SIZE;
canvas.height = CONFIG.VIEWPORT_HEIGHT * TILE_SIZE;
const ctx = canvas.getContext('2d');

// Al girar el móvil (o redimensionar) la vista cambia de forma: se recalculan las
// casillas visibles y la resolución del canvas para que siga llenando la pantalla.
function syncViewportToScreen() {
    if (!updateViewportTiles()) return;
    canvas.width = CONFIG.VIEWPORT_WIDTH * TILE_SIZE;
    canvas.height = CONFIG.VIEWPORT_HEIGHT * TILE_SIZE;
    ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', syncViewportToScreen);
window.addEventListener('orientationchange', () => setTimeout(syncViewportToScreen, 150));

// Sprites de otros jugadores por apariencia (no regenerarlos cada frame)
const onlineSpriteCache = new Map();

// Load sprites
export let sprites = generateAllSprites(TILE_SIZE);

/**
 * Actualizar sprites del jugador con apariencia personalizada
 * @param {Object} appearance - Apariencia del personaje
 */
export function updatePlayerAppearance(appearance) {
    if (appearance) {
        console.log('🎨 Actualizando sprites del jugador con apariencia personalizada');
        
        // Construir objeto de apariencia completo con raza
        const fullAppearance = {
            race: gameState.player.race,
            skinColor: appearance.skinColor,
            tunicColor: appearance.tunicColor,
            hairColor: appearance.hairColor,
            hairStyle: appearance.hairStyle,
            gender: appearance.gender,
            spriteVersion: appearance.spriteVersion
        };
        
        sprites = updatePlayerSprites(sprites, fullAppearance, TILE_SIZE);
        console.log('✅ Sprites del jugador actualizados');
    }
}

// Debug visibility controls for each layer
export const layerVisibility = {
    baseMap: true,
    treeLayer: true,
    propLayer: true, // Nueva capa para objetos decorativos
    doorLayer: true,
    windowLayer: true,
    roofLayer: true,
    objects: true,
    npcs: true,
    enemies: true,
    player: true,
    buildings: true
};

/**
 * Render the entire game
 */
export function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Fuera del mapa (la cámara sigue al jugador junto a los bordes) se ve negro
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    beginLights();

    // Cámara suave: el jugador se ve deslizándose entre casillas y la cámara lo sigue. Las capas
    // siguen recorriendo casillas enteras (y sus cachés) con una cámara entera; el resto de casilla
    // se aplica como un desplazamiento en píxeles enteros de todo el dibujo del mundo, con una
    // fila o una columna más (solo mientras se desliza en ese eje) para que no asome el borde.
    const camera = beginFrameCamera();
    const { shiftX, shiftY } = frame;
    const vw = CONFIG.VIEWPORT_WIDTH, vh = CONFIG.VIEWPORT_HEIGHT;
    CONFIG.VIEWPORT_WIDTH = vw + (shiftX ? 1 : 0); CONFIG.VIEWPORT_HEIGHT = vh + (shiftY ? 1 : 0);
    try {
    worldShift(true);

    // Draw base map (only visible tiles)
    layer('renderMap', () => renderMap(camera, ctx));

    // Draw tree layer over the map but under other entities
    layer('renderTreeLayer', () => renderTreeLayer(camera, ctx));
    // Temporada: abetos, regalos y muñeco de nieve en las plazas de las ciudades
    layer('renderSeasonPlazaLayer', () => renderSeasonPlazaLayer(camera, ctx));
    
    // Draw prop layer (decorative objects)
    layer('renderPropLayer', () => renderPropLayer(camera, ctx));
    // Poblado de las hadas: flores brillantes y casas (solo en fairy_glade)
    layer('renderFairyVillageGround', () => renderFairyVillageGround(gameState, camera, ctx, TILE_SIZE, CONFIG.VIEWPORT_WIDTH, CONFIG.VIEWPORT_HEIGHT, worldToScreen));
    // Antorchas, farolas, faros... (de noche iluminan su entorno)
    layer('renderWorldLights', () => renderWorldLights(gameState, camera, ctx, TILE_SIZE, CONFIG.VIEWPORT_WIDTH, CONFIG.VIEWPORT_HEIGHT, worldToScreen));

    // Draw door layer over the map but under entities
    layer('renderDoorLayer', () => renderDoorLayer(camera, ctx));

    // Draw objects, entities, NPCs, etc.
    layer('renderObjects', () => renderObjects(camera, ctx));
    layer('renderEnemies', () => renderEnemies(camera, ctx));
    layer('renderNPCs', () => renderNPCs(camera, ctx));
    layer('renderSyncedNPCs', () => renderSyncedNPCs(camera, ctx)); // Draw synced NPCs from server
    layer('renderBots', () => renderBots(camera, ctx)); // Draw bots after NPCs but before player
    layer('renderOnlinePlayers', () => renderOnlinePlayers(camera, ctx)); // Draw online players
    layer('renderProjectiles', () => renderProjectiles(camera, ctx));

    // Draw player at correct position in viewport
    layer('renderPlayer', () => renderPlayer(camera, ctx));
    layer('renderBreathFx', () => renderBreathFx(ctx, worldToScreen, TILE_SIZE)); // Aliento de fuego de los dragones
    layer('renderFairyVillageFairies', () => renderFairyVillageFairies(gameState, camera, ctx, TILE_SIZE, CONFIG.VIEWPORT_WIDTH, CONFIG.VIEWPORT_HEIGHT, worldToScreen));

    // Copas de los árboles por encima de quien camina por detrás de ellos
    layer('renderTreeCanopyLayer', () => renderTreeCanopyLayer(camera, ctx));
    layer('renderSeasonPlazaCanopyLayer', () => renderSeasonPlazaCanopyLayer(camera, ctx));
    layer('renderResourceCanopies', () => renderResourceCanopies(camera, ctx));

    // Draw window layer, so it appears on top of player but below roofs
    layer('renderWindowLayer', () => renderWindowLayer(camera, ctx));

    // Draw roof layer last, so it appears on top of everything
    layer('renderRoofLayer', () => renderRoofLayer(camera, ctx));
    // Temporada: luces en los aleros y coronas en las puertas
    layer('renderSeasonHouseLayer', () => renderSeasonHouseLayer(camera, ctx));

    // Mar de nubes en los mapas altos
    layer('renderCloudSea', () => renderCloudSea(ctx, gameState.currentMap, camera, TILE_SIZE));

    // 🧘 Meditando: de noche da luz según el nivel de Meditar (su aura se dibuja después, por encima)
    if (gameState.player.animation?.state === 'meditating' || gameState.player.meditating) {
        layer('meditationLight', () => addMeditationLight(playerScreenPosition(), gameState.player.skills?.MEDITATE || 0));
    }
    worldShift(false);
    // Noche: oscurece el mundo y lo que brilla ilumina su entorno (dentro de los edificios no).
    // La capa de luz se pinta en pantalla, con las luces corridas lo mismo que el mundo
    layer('renderNightLight', () => renderNightLight(ctx, canvas.width, canvas.height, { indoors: !!gameState.playerInBuilding, shiftX, shiftY }));

    // Temporada (Navidad, Fin de Año, Reyes): nieve, fuegos, estrella... por encima de la noche
    layer('renderSeasonSky', () => renderSeasonSky(ctx, canvas.width, canvas.height, {
        season: currentSeason(), indoors: !!gameState.playerInBuilding,
        camPx: { x: camera.x * TILE_SIZE + shiftX, y: camera.y * TILE_SIZE + shiftY }
    }));
    worldShift(true);

    // Draw meditation effects on top of everything else (highest layer)
    // Verificamos tanto el estado de animación como la propiedad meditating
    if (gameState.player.animation?.state === 'meditating' || gameState.player.meditating) {
        layer('meditation', () => {
            const playerScreenPos = playerScreenPosition();
            // Usar los efectos Dragon Ball Z para el jugador también
            drawDBZMeditationEffects(playerScreenPos, ctx, gameState.player.skills?.MEDITATE || 0);
        });
    }

    // Draw chat overhead messages above everything
    layer('renderOverheadMessages', () => renderOverheadMessages(ctx));
    } finally {
        worldShift(false);
        CONFIG.VIEWPORT_WIDTH = vw; CONFIG.VIEWPORT_HEIGHT = vh;
        frame.active = false;
    }
}

// Cámara del fotograma en curso (render la fija; fuera de render se usa la lógica, por casilla)
const frame = { active: false, x: 0, y: 0, shiftX: 0, shiftY: 0, playerX: 0, playerY: 0, shifted: false };
const playerTween = createStepTween({ quantum: 1 / TILE_SIZE });

function beginFrameCamera() {
    const p = gameState.player;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const stepMs = moveDelayFor(p, CONFIG.PLAYER.MOVE_DELAY, isWaterAt(p.x, p.y));
    const v = typeof window !== 'undefined' && window.__noSmoothCamera
        ? { x: p.x, y: p.y }
        : playerTween.update(p.x, p.y, gameState.currentMap, now, stepMs);
    const cam = splitCamera(cameraLeftX(v.x, CONFIG.VIEWPORT_WIDTH),
        cameraTopY(v.y, CONFIG.VIEWPORT_HEIGHT, MAP_HEIGHT, getCameraOffsetRows()), TILE_SIZE);
    Object.assign(frame, cam, { active: true, playerX: v.x, playerY: v.y, shifted: false });
    // Medida (tools/prodPerf.mjs --smooth-check): cámara en píxeles de cada fotograma
    if (typeof window !== 'undefined' && window.__camTrace) window.__camTrace.push({ t: now, x: cam.x * TILE_SIZE + cam.shiftX, y: cam.y * TILE_SIZE + cam.shiftY, map: gameState.currentMap });
    return { x: cam.x, y: cam.y };
}

/** Aplica (o quita) el desplazamiento de píxeles del fotograma al dibujo del mundo */
function worldShift(on) {
    frame.shifted = on;
    ctx.setTransform(1, 0, 0, 1, on ? -frame.shiftX : 0, on ? -frame.shiftY : 0);
}

/**
 * Posición en pantalla del jugador local tal como se dibuja (deslizándose entre casillas).
 * Fuera del render coincide con worldToScreen(player.x, player.y).
 */
export function playerRenderTile() {
    return frame.active ? { x: frame.playerX, y: frame.playerY } : { x: gameState.player.x, y: gameState.player.y };
}
export function playerScreenPosition() {
    if (!frame.active) return worldToScreen(gameState.player.x, gameState.player.y);
    return worldToScreen(frame.playerX, frame.playerY);
}

/**
 * Dibuja una capa aislando sus errores: si una capa falla (p. ej. un NPC del
 * servidor con datos incompletos), el resto del mapa se sigue viendo en vez de
 * quedarse en negro. Tras un fallo se restaura el estado del contexto, que la
 * capa pudo dejar a medias (transparencia, transformación, modo de mezcla...).
 */
function layer(name, fn) {
    // Perfil por capa (solo si una herramienta de medida lo activa: tools/prodPerf.mjs)
    const lt = typeof window !== 'undefined' && window.__perf?.on ? (window.__perf.layers ||= {}) : null;
    // Con __perf.flush se fuerza el rasterizado (Chrome difiere el dibujo del canvas) para que cada capa
    // cuente lo que cuesta pintar sus píxeles y no solo encolarlos
    const fl = lt && window.__perf.flush;
    if (fl) ctx.getImageData(0, 0, 1, 1);
    const t0 = lt ? performance.now() : 0;
    try {
        fn();
    } catch (error) {
        reportError(`render:${name}`, error);
        resetContextState(ctx);
        if (frame.shifted) worldShift(true);
    }
    if (fl) ctx.getImageData(0, 0, 1, 1);
    if (lt) lt[name] = (lt[name] || 0) + performance.now() - t0;
}

export function resetContextState(c) {
    if (!c) return;
    try {
        c.setTransform?.(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        if ('filter' in c) c.filter = 'none';
        c.shadowBlur = 0;
        c.shadowColor = 'transparent';
    } catch (e) { /* contexto no estándar */ }
}

/**
 * Obtener posición de la cámara (centered on player, but allows reaching map edges)
 * @returns {Object} Camera position {x, y}
 */
export function getCameraPosition() {
    if (frame.active) return { x: frame.x, y: frame.y };
    const playerX = gameState.player.x;
    const playerY = gameState.player.y;

    // Centrada en el jugador también junto a los bordes: fuera del mapa se ve negro
    const cameraX = cameraLeftX(playerX, CONFIG.VIEWPORT_WIDTH);
    // En vertical se centra en la zona libre entre el HUD y los controles táctiles
    const cameraY = cameraTopY(playerY, CONFIG.VIEWPORT_HEIGHT, MAP_HEIGHT, getCameraOffsetRows());

    return { x: cameraX, y: cameraY };
}

// Filas de desplazamiento de la cámara: medir el DOM es caro y getCameraPosition se
// llama muchas veces por fotograma, así que se recalcula como mucho cada 500 ms.
let cameraOffsetCache = { rows: 0, at: -Infinity };
function getCameraOffsetRows() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - cameraOffsetCache.at < 500) return cameraOffsetCache.rows;
    cameraOffsetCache = { rows: measureCameraOffsetRows(), at: now };
    return cameraOffsetCache.rows;
}

function measureCameraOffsetRows() {
    if (typeof window === 'undefined' || window.innerHeight <= window.innerWidth) return 0;
    if (getComputedStyle(canvas).position !== 'fixed') return 0; // solo con el mapa a pantalla completa
    const rect = canvas.getBoundingClientRect();
    const mid = window.innerHeight / 2;
    let freeTop = 0;
    let freeBottom = window.innerHeight;
    for (const el of document.querySelectorAll('#minimalistHUD, .chat-section')) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.bottom < mid) freeTop = Math.max(freeTop, r.bottom);
    }
    for (const el of document.querySelectorAll('.touch-controls, .mobile-bottom-bars')) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top > mid) freeBottom = Math.min(freeBottom, r.top);
    }
    return computeCameraOffsetRows({
        canvasRect: rect, rectWidth: rect.width,
        canvasWidth: canvas.width, canvasHeight: canvas.height,
        tileSize: TILE_SIZE, viewportRows: CONFIG.VIEWPORT_HEIGHT,
        freeTop, freeBottom
    });
}

/**
 * Check if a world position is visible in the current viewport
 * @param {number} worldX - World X coordinate
 * @param {number} worldY - World Y coordinate
 * @param {Object} camera - Camera position {x, y}
 * @returns {boolean} True if position is in viewport
 */
export function isInViewport(worldX, worldY, camera = getCameraPosition()) {
    return worldX >= camera.x &&
           worldX < camera.x + CONFIG.VIEWPORT_WIDTH &&
           worldY >= camera.y &&
           worldY < camera.y + CONFIG.VIEWPORT_HEIGHT;
}

/**
 * Convert world coordinates to screen coordinates
 * @param {number} worldX - World X coordinate
 * @param {number} worldY - World Y coordinate
 * @returns {Object} Screen position {x, y}
 */
export function worldToScreen(worldX, worldY) {
    const camera = getCameraPosition();
    const screenX = (worldX - camera.x) * TILE_SIZE;
    const screenY = (worldY - camera.y) * TILE_SIZE;
    return { x: screenX, y: screenY };
}

/**
 * Render debug coordinates for each tile
 * @param {number} screenX - Screen X position
 * @param {number} screenY - Screen Y position
 * @param {number} worldX - World X coordinate
 * @param {number} worldY - World Y coordinate
 */
export function renderDebugCoordinates(screenX, screenY, worldX, worldY) {
    ctx.save();

    // Fondo semi-transparente para el texto
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(screenX, screenY, TILE_SIZE, 20);

    // Texto de coordenadas
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${worldX},${worldY}`, screenX + TILE_SIZE/2, screenY + 14);

    ctx.restore();
}

/**
 * Render a health bar
 * @param {number} x - Screen X position
 * @param {number} y - Screen Y position
 * @param {number} currentHp - Current HP
 * @param {number} maxHp - Maximum HP
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderHealthBar(x, y, currentHp, maxHp, ctx) {
    const barWidth = TILE_SIZE;
    const barHeight = 4;
    const healthPercent = currentHp / maxHp;

    ctx.fillStyle = '#000';
    ctx.fillRect(x, y - 6, barWidth, barHeight);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x, y - 6, barWidth * healthPercent, barHeight);
}

/**
 * Helper function to get the building containing a specific tile
 * @param {number} x - Tile X coordinate
 * @param {number} y - Tile Y coordinate
 * @returns {Object|null} Building object or null if not in a building
 */
export function getBuildingForTile(x, y) {
    for (const building of gameState.buildings) {
        if (x >= building.x && x < building.x + building.width &&
            y >= building.y && y < building.y + building.height) {
            return building;
        }
    }
    return null;
}

/**
 * Renderizar jugadores online
 * @param {Object} camera - Posición de la cámara
 * @param {CanvasRenderingContext2D} ctx - Contexto del canvas
 */
function renderOnlinePlayers(camera, ctx) {
    // Solo renderizar si estamos en modo online
    if (!gameState.isOnline || !gameState.onlinePlayers) {
        return;
    }

    // Solo los del mismo mapa, no ocultos (🥷) y dentro de la vista: el resto no se pinta
    const visible = getVisibleOnlinePlayers(gameState.onlinePlayers, {
        currentMap: gameState.currentMap,
        camera,
        viewWidth: CONFIG.VIEWPORT_WIDTH,
        viewHeight: CONFIG.VIEWPORT_HEIGHT
    });
    // Mundo continuo: también los que están al otro lado del borde, en los mapas contiguos
    for (const entry of neighborPlayerEntries(gameState.currentMap)) {
        if (isInViewport(entry[1].x, entry[1].y, camera)) visible.push(entry);
    }
    for (const [socketId, player] of visible) {

        // Calcular posición en pantalla
        const screenPos = worldToScreen(player.x, player.y);

        ctx.save();
        
        // Determinar si es fantasma
        const isGhost = player.isGhost || !player.isAlive;
        
        // Aplicar transparencia si es fantasma
        if (isGhost) {
            ctx.globalAlpha = 0.5;
        }
        
        // ⛵ Solo se puede estar en el agua con barca: se dibuja dentro de ella
        // 🌊 Un tritón en el agua va nadando (no necesita barca)
        const swimming = !isGhost && isSailingAt(player.x, player.y) && String(player.race || '').toLowerCase() === 'triton';
        const sailing = !isGhost && !swimming && isSailingAt(player.x, player.y);
        // Con el muñeco redondeado la barca va en el propio sprite (pose «boat»)
        const roundLook = !!player.appearance && !player.shapeshift && resolveSpriteVersion(player.appearance.spriteVersion || '') === CURRENT_SPRITE_VERSION;
        const oldBoat = sailing && !roundLook;
        if (oldBoat) drawBoat(ctx, screenPos.x, screenPos.y, TILE_SIZE, false);

        // Renderizar sprite del jugador
        if (isGhost) {
            // Usar sprite de fantasma existente
            const ghostSprite = sprites.playerGhost;
            if (ghostSprite) {
                drawOutlinedSprite(ctx, ghostSprite, screenPos.x, screenPos.y, TILE_SIZE);
            } else {
                renderPlayerFallback(ctx, screenPos, isGhost);
            }
        } else if (drawShapeshiftedPlayer(ctx, player, screenPos.x, screenPos.y)) {
            // 🎭 Trampantojo transformado: se ve como su animal o como el árbol/piedra más cercano del mapa
        } else if (player.appearance && player.race) {
            // Generar sprite personalizado si hay apariencia
            try {
                // Mapear race de string a formato esperado por CustomCharacterSprites
                let raceForSprite = player.race;
                if (player.appearance.race) {
                    // Si viene como número, convertir: 1=human, 2=dwarf, 3=creature
                    const raceMap = { 1: 'human', 2: 'dwarf', 3: 'creature', 4: 'triton', 5: 'gallotia', 6: 'elf', 7: 'orc', 8: 'drago' };
                    raceForSprite = raceMap[player.appearance.race] || player.race;
                }
                
                // Mapear body (1-10) a color de túnica (según LoginScreen.js)
                const tunicColorMapReverse = {
                    1: 'red', 2: 'blue', 3: 'green', 4: 'yellow', 5: 'purple',
                    6: 'orange', 7: 'pink', 8: 'brown', 9: 'black', 10: 'white'
                };
                
                // Mapear head (1-6) a color de piel (según LoginScreen.js)
                const skinColorMapReverse = {
                    1: 'light', 2: 'medium', 3: 'tan', 4: 'dark', 5: 'gray', 6: 'green'
                };
                
                // Mapear hairColor de número a string (1-9)
                // (mismo orden que LoginScreen al crear el personaje)
                const hairColorMapReverse = {
                    1: 'black', 2: 'brown', 3: 'blonde', 4: 'red', 5: 'white',
                    6: 'gray', 7: 'blue', 8: 'green', 9: 'purple'
                };
                
                // Preparar datos de apariencia para CustomCharacterSprites
                const appearanceData = {
                    race: raceForSprite,
                    skinColor: skinColorMapReverse[player.appearance.head] || 'light',
                    tunicColor: tunicColorMapReverse[player.appearance.body] || 'blue',
                    hairColor: hairColorMapReverse[player.appearance.hairColor] || 'brown',
                    hairStyle: player.appearance.hairStyle || 1,
                    gender: player.appearance.gender === 2 ? 'female' : 'male',
                    // Versión de sprite asignada por un admin (vídeos comparativos); vacía = actual
                    spriteVersion: player.appearance.spriteVersion || ''
                };
                
                // Generar sprites del jugador
                const spriteKey = JSON.stringify(appearanceData);
                let playerSprites = onlineSpriteCache.get(spriteKey);
                if (!playerSprites) {
                    playerSprites = generateVersionedCharacterSprites(appearanceData, TILE_SIZE, appearanceData.spriteVersion);
                    onlineSpriteCache.set(spriteKey, playerSprites);
                }
                
                // Dibujar sprite del jugador (con daño/parálisis/veneno encima, ver StatusFx)
                let bodySprite = spriteForFacing(playerSprites, player.facing);
                // Propuesta 5: el muñeco redondeado se dibuja con su clase y su equipo puestos
                const roundBody = !!bodySprite?.round;
                const equipped = player.equipment ? equipmentFromServer(player.equipment) : {};
                if (roundBody) bodySprite = roundPlayerAnimSprite({ ...appearanceData, class: player.class }, player.work ? { ...equipped, weapon: null } : equipped, player.facing, TILE_SIZE, onlinePlayerAnim(player, sailing, Date.now(), swimming)) || bodySprite;
                drawWithStatusFx(ctx, player, bodySprite, screenPos.x, screenPos.y, () => {
                drawOutlinedSprite(ctx, bodySprite, screenPos.x, screenPos.y, TILE_SIZE);
                
                // Equipamiento visible (armadura, casco, arma, escudo), ajustado a su raza
                if (player.equipment && !roundBody) {
                    renderEquipmentLayers(ctx, screenPos, getPlayerVisualEquipment({ equipped }), sprites, TILE_SIZE, {
                        race: raceForSprite, facing: player.facing, working: !!player.work,
                    });
                }
                // 🪓 Trabajando: herramienta en la mano con animación
                if (player.work) drawWorkAnimation(ctx, screenPos, TILE_SIZE, player.work);
                drawCastEffect(ctx, player, screenPos, TILE_SIZE);
                // 🔥 Antorcha y arma fluorescente (el hada de los demás no se ve: su inventario no se sincroniza)
                if (!isGhost) drawLightGear(ctx, { equipped, facing: player.facing }, screenPos, TILE_SIZE, Date.now(), getDaylight(), { round: roundBody });
                });
                if (!isGhost) addPlayerHalo({ equipped }, screenPos, TILE_SIZE, getDaylight());
                // 🧘 Meditando: el mismo aura que ve uno mismo, según su nivel de Meditación
                if (player.meditation && !isGhost) { addMeditationLight(screenPos, player.meditation.level); drawDBZMeditationEffects(screenPos, ctx, player.meditation.level); }
            } catch (error) {
                console.warn(`Error generando sprite personalizado para ${player.username}, usando fallback:`, error);
                console.warn('Datos del jugador:', { appearance: player.appearance, race: player.race, class: player.class });
                // Fallback a círculo si falla
                renderPlayerFallback(ctx, screenPos, isGhost);
            }
        } else {
            // Si no hay datos de apariencia, usar círculo
            console.warn(`Jugador ${player.username} sin datos de apariencia completos:`, { appearance: player.appearance, race: player.race });
            renderPlayerFallback(ctx, screenPos, isGhost);
        }
        if (oldBoat) drawBoat(ctx, screenPos.x, screenPos.y, TILE_SIZE, true);

        // Restablecer alpha para el texto
        ctx.globalAlpha = 1.0;

        // 🎭 Un árbol o una piedra no llevan nombre: el disfraz sería inútil
        const disguised = !isGhost && (player.shapeshift === 'tree' || player.shapeshift === 'rock');
        if (disguised) { ctx.restore(); continue; }
        // 🌳 Escondido tras la copa de un árbol: la copa lo tapa y su nombre no se pinta
        if (isTileUnderCanopy(player.x, player.y)) { ctx.restore(); continue; }

        // Dibujar nombre debajo del jugador (misma fuente y formato que bots)
        const nameX = screenPos.x + TILE_SIZE / 2;
        let currentY = screenPos.y + TILE_SIZE + 10;
        
        // Color del nombre basado en facción (igual que bots)
        let nameColor;
        if (isGhost) {
            nameColor = '#a0a0ff'; // Azul claro para fantasmas
        } else if (player.faction) {
            const factionColor = getFactionColor(player.faction);
            nameColor = isEvilFaction(player.faction) ? factionColor : '#60a5fa'; // Rojo para malos, azul para buenos
        } else {
            nameColor = '#60a5fa'; // Azul por defecto
        }
        
        ctx.fillStyle = nameColor;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        drawOutlinedText(ctx, player.username, nameX, currentY);
        currentY += 10;
        
        // Mostrar facción debajo del nombre (solo si está vivo y tiene facción)
        if (!isGhost && player.faction) {
            const factionColor = getFactionColor(player.faction);
            ctx.fillStyle = factionColor;
            ctx.font = '8px monospace';
            drawOutlinedText(ctx, `<${player.faction}>`, nameX, currentY);
            currentY += 10;
        }
        
        // Mostrar nivel debajo de la facción (solo si está vivo)
        if (!isGhost && player.level) {
            ctx.fillStyle = '#22c55e'; // Verde para nivel (igual que bots)
            ctx.font = '8px monospace';
            drawOutlinedText(ctx, `Lv.${player.level}`, nameX, currentY);
        }

        // Barra de HP eliminada para jugadores online

        ctx.restore();
    }
}

/**
 * Renderizar jugador con fallback (círculo azul)
 * @param {CanvasRenderingContext2D} ctx - Contexto del canvas
 * @param {Object} screenPos - Posición en pantalla
 * @param {boolean} isGhost - Si es fantasma
 */
function renderPlayerFallback(ctx, screenPos, isGhost = false) {
    // Color según estado
    const bodyColor = isGhost ? '#e0e0ff' : '#3b82f6';
    const borderColor = isGhost ? '#a0a0ff' : '#1e40af';
    
    // Círculo para el cuerpo
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(
        screenPos.x + TILE_SIZE / 2,
        screenPos.y + TILE_SIZE / 2,
        TILE_SIZE / 3,
        0,
        Math.PI * 2
    );
    ctx.fill();
    
    // Borde para distinguir
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.stroke();
}

export { TILE_SIZE, ctx };
