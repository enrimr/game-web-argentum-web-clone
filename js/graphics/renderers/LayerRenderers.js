/**
 * LayerRenderers.js
 * Renderiza las diferentes capas del mapa (base, techo, puertas, ventanas, etc.)
 */

import { gameState, isBuildingVisible, getBuildingId } from '../../state.js';
import { CONFIG } from '../../config.js';
import { TILES, isRoof, isWindowAboveDoor } from '../../world/TileTypes.js';
import { shouldRenderRoof, shouldRenderWindow, isInsideCurrentBuilding } from '../../systems/BuildingSystem.js';
import { isInViewport, worldToScreen, getBuildingForTile } from './RendererCore.js';
import { getTileSprite } from './SpriteHelpers.js';
import { sprites } from './RendererCore.js';
import { canopyHidesEntity, CANOPY_REVEAL_ALPHA, buildCanopyRevealTiles, tileUnderCanopy } from './CanopyReveal.js';
import { getCozyBaseSprite, getTransitionOverlay } from '../sprites/CozyTerrain.js';
import { getCozyHouseSprite, pickTreeSprite, treeDrawOffset } from '../sprites/CozyObjects.js';
import { getCozyNatureSprite } from '../sprites/CozyNature.js';
import { drawWaterAnimation } from '../sprites/WaterAnimation.js';
import { layerVisibility } from './RendererCore.js';
import { resolvePropSprite, resolveResourceCanopy } from './ObjectSpriteResolver.js';
import { addWindowLight } from './WorldLightRenderer.js';
import { decorateTree, hasTreeLights, isTownMap, findPlazaCenters, plazaDecor, drawPlazaItem, plazaTreeCanopy, drawWreath, drawEaveLights, wreathDoorAt, eaveLights, EAVE_BULB_PERIOD_MS } from './SeasonalFx.js';
import { addLightCluster, addStaticLights } from './NightLight.js';
import { currentSeason } from '../../systems/Seasons.js';
import { getStaticMap } from '../../world/StaticWorldMaps.js';
import { resolveNeighborTile, getNeighborLayers, getPreloadedMapJson, neighborRoofAt } from '../../world/NeighborMaps.js';
import { createGroundCache } from './GroundCache.js';
import { currentPlazaDecor } from '../../world/SeasonalObstacles.js'; // comparte la caché con las colisiones

/** ¿Estamos en una ciudad? (para repartir adornos de temporada) */
export function inTownMap() {
    const id = gameState.currentMap;
    let info = null;
    try { info = getStaticMap(id); } catch { /* mapa solo del servidor */ }
    return isTownMap(id, info);
}

const { TILE_SIZE, MAP_WIDTH, MAP_HEIGHT } = CONFIG;

/**
 * Render the map tiles (base layer only)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderMap(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.baseMap) return;

    // Validate map exists
    if (!gameState.map || !Array.isArray(gameState.map) || gameState.map.length === 0) {
        console.error('Renderer: gameState.map is invalid');
        return;
    }

    const now = performance.now(); // agua animada: mismo instante para toda la pantalla
    // Fuera de los edificios el suelo sale de la caché (una copia por fotograma); dentro, el exterior
    // se atenúa según la casilla, así que se pinta casilla a casilla como siempre.
    const x0 = Math.max(0, camera.x), y0 = Math.max(0, camera.y);
    const x1 = Math.min(MAP_WIDTH, camera.x + CONFIG.VIEWPORT_WIDTH), y1 = Math.min(MAP_HEIGHT, camera.y + CONFIG.VIEWPORT_HEIGHT);
    const noCache = typeof window !== 'undefined' && window.__noGroundCache; // comparar con el pintado casilla a casilla
    const cached = noCache || gameState.playerInBuilding || x1 <= x0 || y1 <= y0 ? null : getGroundCache(x0, y0, x1, y1);
    if (cached) {
        ctx.drawImage(cached.canvas, x0 * TILE_SIZE, y0 * TILE_SIZE, (x1 - x0) * TILE_SIZE, (y1 - y0) * TILE_SIZE,
            (x0 - camera.x) * TILE_SIZE, (y0 - camera.y) * TILE_SIZE, (x1 - x0) * TILE_SIZE, (y1 - y0) * TILE_SIZE);
    }
    const outside = [];
    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;

            // Fuera del mapa: mundo continuo, se ve el mapa contiguo (o negro si no hay)
            if (worldX < 0 || worldX >= MAP_WIDTH || worldY < 0 || worldY >= MAP_HEIGHT) {
                outside.push(worldX, worldY);
                continue;
            }
            // Con caché solo queda el agua (animada), con su sprite y transición ya resueltos
            const g = cached ? cached.water[worldY * MAP_WIDTH + worldX] : groundTile(worldX, worldY);
            if (!g) continue;
            const screenPos = worldToScreen(worldX, worldY);
            // Si el jugador está dentro de un edificio, el exterior se ve ligeramente oscurecido
            const dim = gameState.playerInBuilding && !isInsideCurrentBuilding(worldX, worldY);
            if (dim) ctx.globalAlpha = 0.7;
            ctx.drawImage(g.sprite, screenPos.x, screenPos.y);
            if (g.tile === TILES.WATER) drawWaterAnimation(ctx, worldX, worldY, screenPos.x, screenPos.y, TILE_SIZE, now);
            if (g.overlay) ctx.drawImage(g.overlay, screenPos.x, screenPos.y);
            if (dim) ctx.globalAlpha = 1.0;
        }
    }
    if (outside.length) drawNeighborGrounds(ctx, outside, now);
}

/**
 * Sprite de suelo de una casilla del mapa actual (y su transición), o null si no se pinta en la
 * capa base (tejados y puertas van en sus capas; paredes de edificios ocultos no se pintan).
 */
function groundTile(worldX, worldY) {
    const row = gameState.map[worldY];
    if (!row || !Array.isArray(row)) {
        console.warn(`Renderer: fila ${worldY} del mapa es inválida`);
        return null;
    }
    if (worldX >= row.length) {
        console.warn(`Renderer: columna ${worldX} en fila ${worldY} no existe`);
        return null;
    }
    // Si hay una puerta en la capa de puertas, no dibujamos el tile del mapa en esta posición
    const door = gameState.doorLayer?.[worldY]?.[worldX];
    const tile = row[worldX];
    if (isRoof(tile) || (door !== undefined && door !== 0)) return null;

    // Paredes de edificios: no se pintan si los edificios (o ese edificio) están ocultos
    if (tile === TILES.BUILDING || tile === TILES.WALL_INTERIOR) {
        if (!layerVisibility.buildings) return null;
        for (const building of gameState.buildings) {
            if (worldX >= building.x - 1 && worldX <= building.x + building.width + 1 &&
                worldY >= building.y - 1 && worldY <= building.y + building.height + 1) {
                const buildingId = getBuildingId(gameState.currentMap, building.x, building.y, building.width, building.height);
                if (!isBuildingVisible(buildingId)) return null;
                break;
            }
        }
    }

    const sprite = getCozyNatureSprite(sprites, gameState.map, tile, worldX, worldY, TILE_SIZE) ||
        getCozyBaseSprite(sprites, tile, worldX, worldY) ||
        ((tile === TILES.FACADE || tile === TILES.FLOOR_INTERIOR) && getCozyHouseSprite(gameState, tile, worldX, worldY, TILE_SIZE)) ||
        getTileSprite(tile);
    if (!sprite) return null;
    // Transición suave con las casillas vecinas (orillas, bordes de caminos)
    return { tile, sprite, overlay: getTransitionOverlay(gameState.map, tile, worldX, worldY, TILE_SIZE) };
}

const groundCache = typeof document !== 'undefined'
    ? createGroundCache((w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }))
    : null;

/** Suelo del mapa actual pintado en un lienzo (se repinta solo si cambia algo de lo que depende) */
function getGroundCache(x0, y0, x1, y1) {
    if (!groundCache) return null;
    const res = groundCache.get(gameState, MAP_WIDTH, MAP_HEIGHT, TILE_SIZE,
        { sprites, buildings: layerVisibility.buildings, buildingList: gameState.buildings }, x0, y0, x1, y1,
        (c, x, y) => {
            const g = groundTile(x, y);
            if (!g) return false;
            if (g.tile === TILES.WATER) return g; // animada: se pinta cada fotograma
            c.drawImage(g.sprite, x * TILE_SIZE, y * TILE_SIZE);
            if (g.overlay) c.drawImage(g.overlay, x * TILE_SIZE, y * TILE_SIZE);
            return false;
        });
    // Medida (tools/prodPerf.mjs): trozos de suelo repintados
    if ((res.painted || res.change) && typeof window !== 'undefined' && window.__perf?.on) {
        const l = (window.__perf.layers ||= {}); l.groundChunksPainted = (l.groundChunksPainted || 0) + res.painted;
        if (res.change) l[`groundReset:${res.change}`] = (l[`groundReset:${res.change}`] || 0) + 1;
    }
    return res;
}

/** Casilla del mapa vecino que se ve en (worldX, worldY), fuera del mapa actual */
function neighborAt(worldX, worldY) {
    const n = resolveNeighborTile(gameState.currentMap, worldX, worldY, getPreloadedMapJson);
    if (!n) return null;
    const layers = getNeighborLayers(n.mapId, getPreloadedMapJson);
    return layers ? { ...n, layers } : null;
}

/**
 * Suelo de los mapas contiguos que se ve fuera del mapa actual. Primero se pintan en la caché de
 * cada mapa las casillas que faltan y luego se copian: alternar pintar en un lienzo y copiar de él
 * obliga al navegador a sacar una instantánea del lienzo entero en cada copia.
 */
function drawNeighborGrounds(ctx, cells, now) {
    const todo = [];
    for (let k = 0; k < cells.length; k += 2) {
        const worldX = cells[k], worldY = cells[k + 1];
        const n = neighborAt(worldX, worldY);
        if (!n) continue;
        const ground = n.layers.ground;
        const tile = ground[n.y]?.[n.x];
        if (tile === undefined || isRoof(tile)) continue;
        const e = typeof window !== 'undefined' && window.__noGroundCache ? null : neighborGroundCache(n.mapId, ground);
        const i = e && n.x >= 0 && n.x < e.w && n.y >= 0 && n.y < e.h ? n.y * e.w + n.x : -1;
        if (i >= 0 && e.state[i] === 0) e.state[i] = paintNeighborTile(e, ground, tile, n.x, n.y);
        todo.push({ worldX, worldY, n, ground, tile, e, i });
    }
    for (const { worldX, worldY, n, ground, tile, e, i } of todo) {
        const screenPos = worldToScreen(worldX, worldY);
        // Casilla ya pintada en la caché de ese mapa: una sola copia
        if (i >= 0 && e.state[i] === 1) {
            ctx.drawImage(e.canvas, n.x * TILE_SIZE, n.y * TILE_SIZE, TILE_SIZE, TILE_SIZE, screenPos.x, screenPos.y, TILE_SIZE, TILE_SIZE);
            continue;
        }
        if (i >= 0 && e.state[i] === 3) continue;
        const sprite = neighborGroundSprite(ground, tile, n.x, n.y);
        if (!sprite) continue;
        ctx.drawImage(sprite, screenPos.x, screenPos.y);
        if (tile === TILES.WATER) drawWaterAnimation(ctx, n.x, n.y, screenPos.x, screenPos.y, TILE_SIZE, now);
        const overlay = getTransitionOverlay(ground, tile, n.x, n.y, TILE_SIZE);
        if (overlay) ctx.drawImage(overlay, screenPos.x, screenPos.y);
    }
}

function neighborGroundSprite(ground, tile, x, y) {
    return getCozyNatureSprite(sprites, ground, tile, x, y, TILE_SIZE) ||
        getCozyBaseSprite(sprites, tile, x, y) ||
        getTileSprite(tile);
}

// Suelo de los mapas contiguos: cada casilla se pinta una vez en un lienzo por mapa (state: 0 sin
// pintar, 1 pintada, 2 agua —animada, se pinta cada fotograma—, 3 vacía)
const neighborGroundCaches = new Map();
function neighborGroundCache(mapId, ground) {
    if (typeof document === 'undefined') return null;
    let e = neighborGroundCaches.get(mapId);
    if (e && e.ground === ground && e.sprites === sprites) return e;
    const h = ground.length, w = ground[0]?.length || 0;
    if (!w || !h) return null;
    const canvas = e && e.canvas.width === w * TILE_SIZE && e.canvas.height === h * TILE_SIZE
        ? e.canvas : Object.assign(document.createElement('canvas'), { width: w * TILE_SIZE, height: h * TILE_SIZE });
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingEnabled = false;
    e = { ground, sprites, canvas, ctx: c, w, h, state: new Uint8Array(w * h) };
    neighborGroundCaches.delete(mapId);
    neighborGroundCaches.set(mapId, e);
    if (neighborGroundCaches.size > 6) neighborGroundCaches.delete(neighborGroundCaches.keys().next().value);
    return e;
}

function paintNeighborTile(e, ground, tile, x, y) {
    if (tile === TILES.WATER) return 2;
    const sprite = neighborGroundSprite(ground, tile, x, y);
    if (!sprite) return 3;
    e.ctx.drawImage(sprite, x * TILE_SIZE, y * TILE_SIZE);
    const overlay = getTransitionOverlay(ground, tile, x, y, TILE_SIZE);
    if (overlay) e.ctx.drawImage(overlay, x * TILE_SIZE, y * TILE_SIZE);
    return 1;
}

/** Tejado del mapa vecino (siempre cerrado: no se entra en sus casas desde aquí) */
function drawNeighborRoof(ctx, worldX, worldY) {
    const r = neighborRoofAt(gameState.currentMap, worldX, worldY);
    if (!r) return;
    let sprite = null;
    try {
        // Mismo dibujo que en su mapa: se elige con las capas de ese mapa
        const state = { currentMap: r.mapId, roofLayer: r.layers.roofs, doorLayer: r.layers.doors, windowLayer: r.layers.windows, map: r.layers.base };
        sprite = getCozyHouseSprite(state, r.tile, r.x, r.y, TILE_SIZE);
    } catch { sprite = null; }
    sprite = sprite || getTileSprite(r.tile);
    if (!sprite) return;
    const screenPos = worldToScreen(worldX, worldY);
    ctx.drawImage(sprite, screenPos.x, screenPos.y);
}

/**
 * Render the tree layer (between base map and entities)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderTreeLayer(camera, ctx) {
    drawTrees(camera, ctx, false);
}

/**
 * Vuelve a dibujar, por encima de las entidades, la parte de las copas que
 * sobresale por encima de la casilla del árbol. Así quien camina por detrás de
 * un árbol (al norte del tronco) queda tapado por la copa, como en la realidad.
 * Quien está delante o a la misma altura sigue viéndose sobre el árbol.
 */
export function renderTreeCanopyLayer(camera, ctx) {
    drawTrees(camera, ctx, true);
}

function drawTrees(camera, ctx, canopyOnly) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.treeLayer) return;

    const treeLayer = Array.isArray(gameState.treeLayer) ? gameState.treeLayer : null;
    const map = gameState.map;
    if (!treeLayer && !map) return;

    // Los árboles miden 1,5 × 2 casillas: se recorre una casilla de margen para
    // que las copas de árboles justo fuera de la vista sigan asomando.
    // Se dibuja fila a fila (de arriba abajo) para que los de delante tapen a los de detrás.
    // Casillas con monstruos o el propio jugador: la copa que las tape se dibuja
    // semitransparente. Los demás jugadores quedan tapados (pueden esconderse).
    const occupied = canopyOnly ? getCanopyRevealTiles() : null;
    const season = currentSeason();
    const town = season ? inTownMap() : false;
    for (let vy = 0; vy <= CONFIG.VIEWPORT_HEIGHT + 1; vy++) {
        for (let vx = -1; vx <= CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;
            const outside = worldX < 0 || worldX >= MAP_WIDTH || worldY < 0 || worldY >= MAP_HEIGHT;
            let treeTile = 0;
            let tx = worldX, ty = worldY; // casilla en su propio mapa (para elegir el sprite)
            if (outside) {
                // Mundo continuo: árboles del mapa contiguo
                const n = neighborAt(worldX, worldY);
                if (!n) continue;
                treeTile = n.layers.trees[n.y]?.[n.x] || 0;
                tx = n.x; ty = n.y;
            } else {
                // Árbol en la capa de árboles o, si no se extrajo, en el mapa base
                treeTile = treeLayer && treeLayer[worldY] ? treeLayer[worldY][worldX] || 0 : 0;
                if (!treeTile && map && map[worldY]) {
                    const t = map[worldY][worldX];
                    if (t === TILES.TREE || t === TILES.DEAD_TREE) treeTile = t;
                }
            }
            if (!treeTile) continue;

            const big = pickTreeSprite(sprites, treeTile, tx, ty);
            // Los árboles de una sola casilla no tienen copa que sobresalga
            if (canopyOnly && !big) continue;
            const treeSprite = big || getTileSprite(treeTile);
            if (!treeSprite) continue;

            const screenPos = worldToScreen(worldX, worldY);
            let x = screenPos.x, y = screenPos.y;
            if (big) {
                const off = treeDrawOffset(tx, ty, TILE_SIZE);
                x += off.dx; y += off.dy;
            }

            // Si el jugador está dentro de un edificio, el exterior se ve atenuado
            const dim = gameState.playerInBuilding && !isInsideCurrentBuilding(worldX, worldY);
            if (dim) ctx.globalAlpha = 0.7;
            if (canopyOnly) {
                // Solo la franja del sprite que queda por encima de la casilla del árbol
                const tileTop = screenPos.y;
                const h = Math.min(treeSprite.height, tileTop - y);
                if (h > 0) {
                    const see = canopyHidesEntity(occupied, worldX, worldY, x - screenPos.x, treeSprite.width, h);
                    if (see) ctx.globalAlpha = CANOPY_REVEAL_ALPHA;
                    ctx.drawImage(treeSprite, 0, 0, treeSprite.width, h, x, y, treeSprite.width, h);
                    if (see) ctx.globalAlpha = dim ? 0.7 : 1.0;
                }
            } else {
                ctx.drawImage(treeSprite, x, y);
            }
            // Luces de temporada: sobre la copa (los grandes en la pasada de copas, para quedar encima)
            if (season && treeTile !== TILES.DEAD_TREE && (canopyOnly || !big)) {
                decorateTree(ctx, season, x, y, treeSprite.width, treeSprite.height, worldX, worldY, { town });
            }
            if (dim) ctx.globalAlpha = 1.0;
        }
    }
}

/** Casillas ("x,y") cuya copa se aclara: monstruos vivos y el propio jugador (a trasluz) */
export function getCanopyRevealTiles() {
    return buildCanopyRevealTiles({ enemies: gameState.enemies, player: gameState.player });
}

/**
 * ¿La casilla (tx, ty) queda tapada por la copa de un árbol del mapa o de un
 * árbol talable? Se usa para no pintar el nombre de quien se esconde detrás.
 */
export function isTileUnderCanopy(tx, ty) {
    tx = Math.round(tx); ty = Math.round(ty);
    const canopies = [];
    const treeLayer = Array.isArray(gameState.treeLayer) ? gameState.treeLayer : null;
    const map = gameState.map;
    // Las copas sobresalen como mucho 2 casillas hacia arriba y 1 a los lados
    for (let wy = ty + 1; wy <= ty + 2; wy++) {
        for (let wx = tx - 1; wx <= tx + 1; wx++) {
            if (wx < 0 || wx >= MAP_WIDTH || wy < 0 || wy >= MAP_HEIGHT) continue;
            let treeTile = treeLayer && treeLayer[wy] ? treeLayer[wy][wx] || 0 : 0;
            if (!treeTile && map && map[wy]) {
                const t = map[wy][wx];
                if (t === TILES.TREE || t === TILES.DEAD_TREE) treeTile = t;
            }
            if (!treeTile) continue;
            const big = pickTreeSprite(sprites, treeTile, wx, wy);
            if (!big) continue;
            const off = treeDrawOffset(wx, wy, TILE_SIZE);
            const h = Math.min(big.height, -off.dy);
            if (h > 0) canopies.push({ worldX: wx, worldY: wy, offX: off.dx, width: big.width, h });
        }
    }
    for (const obj of gameState.objects || []) {
        if (obj.type !== 'resource' || obj.y <= ty || obj.y > ty + 3 || Math.abs(obj.x - tx) > 2) continue;
        const c = resolveResourceCanopy(sprites, obj, TILE_SIZE);
        if (c) canopies.push({ worldX: obj.x, worldY: obj.y, offX: c.dx, width: c.sprite.width, h: c.h });
    }
    // Copas de los abetos de plaza (Navidad)
    if (hasTreeLights(currentSeason())) {
        for (const it of currentPlazaDecor()) {
            const c = plazaTreeCanopy(it, TILE_SIZE);
            if (c) canopies.push({ worldX: it.x, worldY: it.y, ...c });
        }
    }
    return tileUnderCanopy(tx, ty, canopies);
}

/**
 * Render the door layer (between map and entities)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
/**
 * Adornos de plaza de temporada (abetos, regalos, muñeco de nieve), en el orden
 * de la capa de árboles. Solo en ciudades.
 */
export function renderSeasonPlazaLayer(camera, ctx) {
    const season = currentSeason();
    if (!hasTreeLights(season) || !layerVisibility.treeLayer) return;
    const items = currentPlazaDecor();
    if (!items.length) return;
    const dim = !!gameState.playerInBuilding;
    if (dim) ctx.globalAlpha = 0.7;
    for (const it of items) {
        if (it.x < camera.x - 2 || it.x > camera.x + CONFIG.VIEWPORT_WIDTH + 1 ||
            it.y < camera.y - 1 || it.y > camera.y + CONFIG.VIEWPORT_HEIGHT + 5) continue;
        const p = worldToScreen(it.x, it.y);
        drawPlazaItem(ctx, it, p.x, p.y, TILE_SIZE, Date.now(), 'base');
    }
    if (dim) ctx.globalAlpha = 1.0;
}

/**
 * Copas de los abetos de plaza, después de las entidades: tapan a quien pasa por
 * detrás y, como las copas de los árboles, se aclaran sobre el jugador y los monstruos.
 */
export function renderSeasonPlazaCanopyLayer(camera, ctx) {
    const season = currentSeason();
    if (!hasTreeLights(season) || !layerVisibility.treeLayer) return;
    const items = currentPlazaDecor();
    if (!items.length) return;
    const base = gameState.playerInBuilding ? 0.7 : 1.0;
    const occupied = getCanopyRevealTiles();
    for (const it of items) {
        const c = plazaTreeCanopy(it, TILE_SIZE);
        if (!c) continue;
        if (it.x < camera.x - 3 || it.x > camera.x + CONFIG.VIEWPORT_WIDTH + 2 ||
            it.y < camera.y - 1 || it.y > camera.y + CONFIG.VIEWPORT_HEIGHT + 5) continue;
        const see = canopyHidesEntity(occupied, it.x, it.y, c.offX, c.width, c.h);
        ctx.globalAlpha = see ? CANOPY_REVEAL_ALPHA : base;
        const p = worldToScreen(it.x, it.y);
        drawPlazaItem(ctx, it, p.x, p.y, TILE_SIZE, Date.now(), 'canopy');
    }
    ctx.globalAlpha = 1.0;
}

/**
 * Adornos de temporada en las casas: corona en las puertas y guirnalda de luces
 * en el alero del tejado. Va después de los tejados (desaparece con ellos al entrar).
 */
export function renderSeasonHouseLayer(camera, ctx) {
    const season = currentSeason();
    if (!hasTreeLights(season)) return;
    const roofs = Array.isArray(gameState.roofLayer) ? gameState.roofLayer : null;
    const doors = Array.isArray(gameState.doorLayer) ? gameState.doorLayer : null;
    if (!roofs && !doors) return;
    const now = Date.now();
    const isEave = (x, y) => x >= 0 && x < MAP_WIDTH && !!roofs[y]?.[x] && !roofs[y + 1]?.[x] && shouldRenderRoof(x, y);
    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const wx = camera.x + vx, wy = camera.y + vy;
            if (wx < 0 || wx >= MAP_WIDTH || wy < 0 || wy >= MAP_HEIGHT) continue;
            if (roofs && isEave(wx, wy)) {
                const p = worldToScreen(wx, wy);
                drawEaveLights(ctx, p.x, p.y + TILE_SIZE - 2, TILE_SIZE, wx, wy, now);
                // Luz de noche: un grupo por tramo seguido de alero (se registra en su primera casilla visible)
                if (vx === 0 || !isEave(wx - 1, wy)) {
                    let x0 = wx, x1 = wx;
                    while (isEave(x0 - 1, wy)) x0--;
                    while (isEave(x1 + 1, wy)) x1++;
                    const n = x1 - x0 + 1, o = worldToScreen(x0, wy);
                    addLightCluster(`e|${gameState.currentMap}|${x0},${wy},${n}|${TILE_SIZE}`, o.x, o.y + TILE_SIZE - 2, EAVE_BULB_PERIOD_MS,
                        (t) => eaveLights(n, TILE_SIZE, x0, wy, t));
                }
            }
            // Corona solo en la casilla izquierda de cada puerta cerrada (las dobles llevan
            // una); al abrirla desaparece y al cerrarla vuelve
            const wreath = doors && !gameState.playerInBuilding ? wreathDoorAt(doors, wx, wy) : null;
            if (wreath) {
                const p = worldToScreen(wx, wy);
                drawWreath(ctx, p.x + (wreath.double ? TILE_SIZE : TILE_SIZE / 2), p.y + TILE_SIZE * 0.3, TILE_SIZE * 0.17);
            }
        }
    }
}

export function renderDoorLayer(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.doorLayer) return;

    // Validate door layer exists
    if (!gameState.doorLayer || !Array.isArray(gameState.doorLayer) || gameState.doorLayer.length === 0) {
        return; // No door layer to render
    }

    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;

            // Check bounds and validate row exists
            if (worldX >= 0 && worldX < MAP_WIDTH && worldY >= 0 && worldY < MAP_HEIGHT &&
                gameState.doorLayer[worldY] && gameState.doorLayer[worldY][worldX] !== undefined) {

                const doorTile = gameState.doorLayer[worldY][worldX];

                // Skip empty tiles
                if (doorTile === 0) {
                    continue;
                }

                // Get the sprite for this door
                const doorSprite = getCozyHouseSprite(gameState, doorTile, worldX, worldY, TILE_SIZE) || getTileSprite(doorTile);
                if (doorSprite) {
                    const screenPos = worldToScreen(worldX, worldY);

                    // IMPORTANTE: Las puertas siempre deben ser visibles, especialmente
                    // las del edificio actual, ya que son necesarias para entrar/salir
                    if (gameState.playerInBuilding && gameState.currentBuilding) {
                        // Comprobar si esta puerta pertenece al edificio actual
                        const building = gameState.currentBuilding;

                        // Ampliamos el margen para asegurarnos de incluir las puertas en el perímetro
                        const margin = 1;
                        const isDoorOfCurrentBuilding =
                            worldX >= building.x - margin && worldX <= building.x + building.width + margin &&
                            worldY >= building.y - margin && worldY <= building.y + building.height + margin;

                        // Si NO es una puerta del edificio actual y estamos dentro de un edificio,
                        // aplicamos un filtro de transparencia pero sin ocultarla completamente
                        if (!isDoorOfCurrentBuilding) {
                            ctx.globalAlpha = 0.7; // Transparencia para puertas de otros edificios
                            ctx.drawImage(doorSprite, screenPos.x, screenPos.y);
                            ctx.globalAlpha = 1.0; // Restaurar para el resto de elementos
                            continue;
                        }
                        // Las puertas del edificio actual se dibujan normalmente
                    }

                    // Dibujar la puerta en su posición
                    ctx.drawImage(doorSprite, screenPos.x, screenPos.y);
                }
            }
        }
    }
}

/**
 * Render the window layer (windows above doors and regular windows)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderWindowLayer(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.windowLayer) return;

    // Validate window layer exists
    if (!gameState.windowLayer || !Array.isArray(gameState.windowLayer) || gameState.windowLayer.length === 0) {
        return;
    }


    // Luz de noche de las ventanas: si se ven todas (el jugador no está en ningún edificio), van en un
    // grupo fijo del mapa (NightLight lo suma con las farolas: ningún dibujo más por fotograma); si
    // alguna está oculta, una a una como antes
    const shown = [];
    let hidden = !!gameState.playerInBuilding;
    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;

            // Check bounds and validate row exists
            if (worldX >= 0 && worldX < MAP_WIDTH && worldY >= 0 && worldY < MAP_HEIGHT &&
                gameState.windowLayer[worldY] && gameState.windowLayer[worldY][worldX] !== undefined) {

                const windowTile = gameState.windowLayer[worldY][worldX];

                // Skip empty tiles
                if (windowTile === 0) {
                    continue;
                }

                // Check if this window should be rendered
                const shouldShow = shouldRenderWindow(worldX, worldY);

                if (shouldShow) {
                    const sprite = getCozyHouseSprite(gameState, windowTile, worldX, worldY, TILE_SIZE) || getTileSprite(windowTile);
                    if (sprite) {
                        const screenPos = worldToScreen(worldX, worldY);
                        ctx.drawImage(sprite, screenPos.x, screenPos.y);
                        shown.push(screenPos);
                    }
                } else hidden = true;
            }
        }
    }
    if (hidden) {
        for (const p of shown) addWindowLight(p.x, p.y, TILE_SIZE); // de noche brillan
    } else {
        const o = worldToScreen(0, 0);
        addStaticLights(windowGroupKey(gameState.windowLayer, TILE_SIZE), () => windowLights(gameState.windowLayer, TILE_SIZE), o.x, o.y);
    }
}

const windowGroupKeys = new WeakMap();
/** Clave del grupo de ventanas: la capa de ventanas del mapa y el tamaño de casilla */
function windowGroupKey(layer, s) {
    let m = windowGroupKeys.get(layer);
    if (!m) { m = new Map(); windowGroupKeys.set(layer, m); }
    if (!m.has(s)) m.set(s, {});
    return m.get(s);
}

/** Luces de todas las ventanas del mapa en píxeles del mundo (las mismas que addWindowLight) */
export function windowLights(layer, s) {
    const out = [];
    for (let y = 0; y < layer.length; y++) {
        const row = layer[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) if (row[x]) out.push({ x: x * s + s / 2, y: y * s + s / 2, r: s * 1.4, i: 0.4, c: [255, 200, 120] });
    }
    return out;
}

/**
 * Render the prop layer (decorative and interactive objects)
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderPropLayer(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.propLayer) return;
    
    // Validate prop layer exists
    if (!gameState.propLayer || !Array.isArray(gameState.propLayer) || gameState.propLayer.length === 0) {
        return; // No prop layer to render
    }

    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;

            // Check bounds and validate row exists
            if (worldX >= 0 && worldX < MAP_WIDTH && worldY >= 0 && worldY < MAP_HEIGHT &&
                gameState.propLayer[worldY] && gameState.propLayer[worldY][worldX] !== undefined) {
                
                const propTile = gameState.propLayer[worldY][worldX];
                
                // Skip empty tiles
                if (propTile === 0) {
                    continue;
                }
                
                // Mismo estilo que el mapa base (cozy); nunca césped para tiles desconocidos
                const prop = resolvePropSprite(sprites, gameState, propTile, worldX, worldY, TILE_SIZE, getTileSprite);
                if (prop) {
                    const screenPos = worldToScreen(worldX, worldY);
                    // Si el jugador está dentro de un edificio, el exterior se ve atenuado
                    const dim = gameState.playerInBuilding && !isInsideCurrentBuilding(worldX, worldY);
                    if (dim) ctx.globalAlpha = 0.7;
                    ctx.drawImage(prop.sprite, screenPos.x + prop.dx, screenPos.y + prop.dy);
                    if (dim) ctx.globalAlpha = 1.0;
                }
            }
        }
    }
}

/**
 * Render the roof layer on top of everything else
 * @param {Object} camera - Camera position {x, y}
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 */
export function renderRoofLayer(camera, ctx) {
    // Skip rendering if layer is disabled in debug mode
    if (!layerVisibility.roofLayer) {
        return;
    }

    // Sin tejados en este mapa solo se pintan los de los mapas contiguos
    const ownRoofs = Array.isArray(gameState.roofLayer) && gameState.roofLayer.length > 0;

    for (let vy = 0; vy < CONFIG.VIEWPORT_HEIGHT; vy++) {
        for (let vx = 0; vx < CONFIG.VIEWPORT_WIDTH; vx++) {
            const worldX = camera.x + vx;
            const worldY = camera.y + vy;

            // Mundo continuo: tejados de las casas del mapa contiguo
            if (worldX < 0 || worldX >= MAP_WIDTH || worldY < 0 || worldY >= MAP_HEIGHT) {
                drawNeighborRoof(ctx, worldX, worldY);
                continue;
            }
            // Check bounds and validate row exists
            if (ownRoofs && worldX >= 0 && worldX < MAP_WIDTH && worldY >= 0 && worldY < MAP_HEIGHT &&
                gameState.roofLayer[worldY] && gameState.roofLayer[worldY][worldX]) {

                const roofTile = gameState.roofLayer[worldY][worldX];

                // Skip empty roof tiles
                if (roofTile === 0) {
                    continue;
                }

                // Check if this roof should be rendered
                // If player is in this building, on a door, or has visited it before, don't render the roof
                const shouldShow = shouldRenderRoof(worldX, worldY);

                if (shouldShow) {
                    const sprite = getCozyHouseSprite(gameState, roofTile, worldX, worldY, TILE_SIZE) || getTileSprite(roofTile);
                    if (sprite) {
                        const screenPos = worldToScreen(worldX, worldY);
                        ctx.drawImage(sprite, screenPos.x, screenPos.y);
                    }
                }
            }
        }
    }
}
