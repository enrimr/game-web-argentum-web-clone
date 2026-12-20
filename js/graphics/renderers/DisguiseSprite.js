/**
 * DisguiseSprite.js
 * 🎭 Árbol o piedra del Trampantojo: copia el árbol o la roca más cercanos del mapa
 * (mismo tipo y misma variante de dibujo, sin borde de entidad) para no levantar sospechas.
 * Lo calcula cada cliente con el mismo mapa, así que todos ven la misma copia.
 */
import { TILES } from '../../world/TileTypes.js';
import { hash2 } from '../sprites/CozyTerrain.js';
import { pickTreeSprite, treeDrawOffset } from '../sprites/CozyObjects.js';
import { findDisguiseSource, STILL_FORMS } from '../../systems/Shapeshift.js';

/** Dibujo (sin suelo) de una casilla de árbol o roca, con la variante que tendría en (x, y) */
export function disguiseTopSprite(sprites, tile, x, y) {
    const i3 = (seed) => Math.floor(hash2(x, y, seed) * 3);
    const i2 = hash2(x, y, 46) < 0.5 ? 0 : 1;
    switch (tile) {
        case TILES.TREE:
        case TILES.DEAD_TREE:
            return pickTreeSprite(sprites, tile, x, y) || (tile === TILES.TREE ? sprites.cozyTree || sprites.tree : sprites.deadTree) || null;
        case TILES.PALM_TREE: return sprites.cozyPalms?.[i2] || sprites.palmTree || null;
        case TILES.CACTUS: return sprites.cozyCacti?.[i2] || sprites.cactus || null;
        case TILES.DRAGO: return sprites.drago || null;
        case TILES.CANARY_PINE: return sprites.canaryPine || null;
        case TILES.CARDON: return sprites.cardon || null;
        case TILES.TABAIBA: return sprites.tabaiba || null;
        case TILES.ROCK: return sprites.cozyRocks?.[i3(41)] || sprites.rock || null;
        case TILES.STONE: return sprites.cozyStones?.[i3(41)] || sprites.cozyBoulder || sprites.stone || null;
        case TILES.VOLCANIC_ROCK: return sprites.cozyBasalt?.[i3(45)] || sprites.volcanicRock || null;
        default: return null;
    }
}

/**
 * Árbol o piedra que imita el jugador (cacheado en el propio jugador mientras no cambie
 * de forma, de sitio ni de mapa).
 * @returns {{sprite:any, dx:number, dy:number}|null} null si no es forma quieta o no hay nada que copiar
 */
export function resolveDisguise(sprites, player, world, TILE_SIZE) {
    const form = player?.shapeshift;
    if (!sprites || !STILL_FORMS.includes(form)) return null;
    const px = Math.round(player.x), py = Math.round(player.y);
    const key = `${form}:${px}:${py}:${world?.mapId || ''}`;
    const cached = player._disguise;
    if (cached && cached.key === key && cached.sprites === sprites) return cached.result;
    const src = findDisguiseSource(world, px, py, form);
    const sprite = src && disguiseTopSprite(sprites, src.tile, src.x, src.y);
    let result = null;
    if (sprite) {
        const big = (src.tile === TILES.TREE || src.tile === TILES.DEAD_TREE) && sprite === pickTreeSprite(sprites, src.tile, src.x, src.y);
        // Árbol grande: mismo encuadre que los del mapa (pie en la casilla, copa por arriba)
        const off = big ? treeDrawOffset(src.x, src.y, TILE_SIZE) : { dx: Math.round((TILE_SIZE - sprite.width) / 2), dy: TILE_SIZE - sprite.height };
        result = { sprite, dx: off.dx, dy: off.dy };
    }
    Object.defineProperty(player, '_disguise', { value: { key, sprites, result }, writable: true, configurable: true, enumerable: false });
    return result;
}
