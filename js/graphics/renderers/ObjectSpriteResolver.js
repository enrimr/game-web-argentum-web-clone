/**
 * ObjectSpriteResolver.js
 * Decide qué sprite usa cada objeto de las capas de objetos (recursos y props)
 * para que se vean con el mismo estilo que el resto del mapa y nunca se
 * dibuje un sprite equivocado (p. ej. césped) ni queden invisibles.
 */

import { TILES } from '../../world/TileTypes.js';
import { pickTreeSprite, treeDrawOffset, getCozyHouseSprite } from '../sprites/CozyObjects.js';
import { getCozyBaseSprite } from '../sprites/CozyTerrain.js';
import { getCozyNatureSprite } from '../sprites/CozyNature.js';

const KNOWN_TILES = new Set(Object.values(TILES));

// Filones: sprite cozy por tipo de recurso o por nombre de sprite antiguo
const COZY_VEINS = {
    IRON_VEIN: 'cozyIronVein', ironVein: 'cozyIronVein',
    SILVER_VEIN: 'cozySilverVein', silverVein: 'cozySilverVein',
    GOLD_VEIN: 'cozyGoldVein', goldVein: 'cozyGoldVein',
};

/**
 * Sprite de un recurso recolectable (árbol, veta, oveja).
 * @returns {{sprite: any, dx: number, dy: number, alpha: number}|null}
 */
export function resolveResourceSprite(sprites, obj, TILE_SIZE) {
    const isTree = obj.resourceType === 'TREE' || obj.sprite === 'tree';
    const depleted = obj.depleted && (obj.remainingResources === undefined || obj.remainingResources <= 0);

    if (isTree) {
        if (depleted) return sprites.treeStump ? { sprite: sprites.treeStump, dx: 0, dy: 0, alpha: 0.6 } : null;
        // Mismo árbol grande que los árboles del mapa
        const big = pickTreeSprite(sprites, TILES.TREE, obj.x, obj.y);
        if (big) {
            const off = treeDrawOffset(obj.x, obj.y, TILE_SIZE);
            return { sprite: big, dx: off.dx, dy: off.dy, alpha: 1 };
        }
        const small = sprites.cozyTree || sprites.tree;
        return small ? { sprite: small, dx: 0, dy: 0, alpha: 1 } : null;
    }

    // Vetas y demás: su propio sprite (atenuado si está agotado, nunca un tocón)
    const cozyKey = COZY_VEINS[obj.resourceType] || COZY_VEINS[obj.sprite];
    const sprite = (cozyKey && sprites[cozyKey]) || sprites[obj.sprite];
    if (!sprite) return null;
    return { sprite, dx: 0, dy: 0, alpha: depleted ? 0.4 : 1 };
}

/**
 * Sprite de un tile de la capa de props, con el mismo orden de preferencia
 * que el mapa base (estilo cozy primero). Devuelve offsets para los árboles
 * grandes. Si el tile no existe, devuelve null en vez de pintar césped.
 * @returns {{sprite: any, dx: number, dy: number}|null}
 */
export function resolvePropSprite(sprites, state, tile, x, y, TILE_SIZE, legacySprite) {
    if (!tile || !KNOWN_TILES.has(tile)) return null;

    const big = pickTreeSprite(sprites, tile, x, y);
    if (big) {
        const off = treeDrawOffset(x, y, TILE_SIZE);
        return { sprite: big, dx: off.dx, dy: off.dy };
    }

    const sprite = getCozyNatureSprite(sprites, state.map, tile, x, y, TILE_SIZE) ||
        getCozyBaseSprite(sprites, tile, x, y) ||
        getCozyHouseSprite(state, tile, x, y, TILE_SIZE) ||
        (legacySprite ? legacySprite(tile) : null);
    return sprite ? { sprite, dx: 0, dy: 0 } : null;
}

/**
 * Copa de un recurso (árbol talable): la franja del sprite que sobresale por
 * encima de su casilla. Se repinta sobre las entidades para que quien pasa por
 * detrás del árbol quede oculto. null si el recurso no tiene copa (vetas,
 * tocones, árboles de una casilla).
 * @returns {{sprite: any, h: number, dx: number, dy: number, alpha: number}|null}
 */
export function resolveResourceCanopy(sprites, obj, TILE_SIZE) {
    const resolved = resolveResourceSprite(sprites, obj, TILE_SIZE);
    if (!resolved || resolved.dy >= 0) return null;
    const h = Math.min(resolved.sprite.height ?? -resolved.dy, -resolved.dy);
    return h > 0 ? { ...resolved, h } : null;
}
