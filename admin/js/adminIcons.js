/**
 * Iconos del admin: los mismos gráficos pixel-art del juego (objetos, hechizos,
 * NPCs, monstruos y personajes) en lugar de emojis.
 */
import { getItemIconURL } from '../../js/graphics/sprites/CozyItems.js';
import { getSpellIconURL } from '../../js/graphics/sprites/SpellIcons.js';
import { generateNPCSprites } from '../../js/graphics/sprites/NPCSprites.js';
import { generateEnemySprites } from '../../js/graphics/sprites/EnemySprites.js';
import { generateCustomCharacterSprites } from '../../js/graphics/sprites/CustomCharacterSprites.js';
import { getMonsterLook } from '../../js/entities/MonsterLook.js';

const TILE = 32;
let npcSprites = null;
let enemySprites = null;
const urlCache = new Map();

function cachedURL(key, make) {
    if (urlCache.has(key)) return urlCache.get(key);
    let url = null;
    try { url = make()?.toDataURL?.() || null; } catch { url = null; }
    urlCache.set(key, url);
    return url;
}

function img(url, size, cls = '') {
    return url
        ? `<img class="game-icon ${cls}" src="${url}" width="${size}" height="${size}" alt="" draggable="false">`
        : '';
}

/** Icono de un objeto del juego (ITEM_TYPES) */
export function itemIcon(itemId, size = 20, cls = '') {
    return img(getItemIconURL(itemId), size, cls);
}

/** Icono de un hechizo del juego (SPELLS) */
export function spellIcon(spellId, size = 20, cls = '') {
    return img(getSpellIconURL(spellId), size, cls);
}

/** Sprite de personaje (apariencia de raza) */
export function characterIcon(race = 'human', size = 20, cls = '') {
    const url = cachedURL(`char:${race}`, () => generateCustomCharacterSprites({ race }, TILE).player);
    return img(url, size, cls);
}

/** Sprite de un NPC por clave (npc, npc_merchant, npc_guard…) */
export function npcSprite(key = 'npc', size = 20, cls = '') {
    const url = cachedURL(`npc:${key}`, () => {
        npcSprites ||= generateNPCSprites(TILE);
        return npcSprites[key] || npcSprites.npc;
    });
    return img(url, size, cls);
}

/** Sprite de un monstruo por look (goblin, wolf, dragon…) */
export function enemySprite(look = 'goblin', size = 20, cls = '') {
    const url = cachedURL(`enemy:${look}`, () => {
        enemySprites ||= generateEnemySprites(TILE);
        return enemySprites[look] || enemySprites.enemy;
    });
    return img(url, size, cls);
}

/** Sprite de una instancia de NPC del servidor, igual que en el juego */
export function npcInstanceIcon(npc, size = 32, cls = '') {
    if (npc?.behavior && !npc.behavior.hostile) return npcSprite('npc', size, cls);
    const look = getMonsterLook(npc);
    return look === 'priest' ? npcSprite('npc_healer', size, cls) : enemySprite(look, size, cls);
}

/** Iconos de interfaz, todos sacados de gráficos existentes del juego */
const UI = {
    stats: (s, c) => itemIcon('SPELLBOOK_MAGIC_ARROW', s, c),
    users: (s, c) => characterIcon('human', s, c),
    characters: (s, c) => itemIcon('SWORD_IRON', s, c),
    online: (s, c) => npcSprite('npc_trainer', s, c),
    npcs: (s, c) => enemySprite('goblin', s, c),
    bots: (s, c) => npcSprite('npc_blacksmith', s, c),
    maintenance: (s, c) => itemIcon('CARPENTER_SAW', s, c),
    gold: (s, c) => itemIcon('GOLD_ORE', s, c),
    alive: (s, c) => itemIcon('POTION_RED', s, c),
    dead: (s, c) => enemySprite('skeleton', s, c),
    inventory: (s, c) => itemIcon('WOOL', s, c),
    equipment: (s, c) => itemIcon('SHIELD_IRON', s, c),
    faction: (s, c) => npcSprite('npc_guard', s, c),
    spells: (s, c) => itemIcon('SPELLBOOK_FIREBALL', s, c),
    skills: (s, c) => itemIcon('PICKAXE_IRON', s, c),
    attributes: (s, c) => spellIcon('STRENGTHEN', s, c),
    map: (s, c) => itemIcon('SCROLL_LIGHTNING', s, c),
    hostile: (s, c) => itemIcon('SWORD', s, c),
    server: (s, c) => itemIcon('IRON_ORE', s, c),
    spawn: (s, c) => itemIcon('ELVEN_WOOD', s, c),
    clean: (s, c) => itemIcon('AXE_IRON', s, c),
    respawn: (s, c) => spellIcon('HEAL_WOUNDS', s, c),
    reset: (s, c) => spellIcon('LIGHTNING', s, c),
    priest: (s, c) => npcSprite('npc_healer', s, c),
    top: (s, c) => itemIcon('HELMET_GOLD', s, c),
    game: (s, c) => itemIcon('SWORD', s, c),
    pvpEvent: (s, c) => itemIcon('SWORD_IRON', s, c),
    recordings: (s, c) => spellIcon('LIGHTNING', s, c),
    balance: (s, c) => itemIcon('SHIELD', s, c),
    content: (s, c) => itemIcon('SPELLBOOK_FIREBALL', s, c),
    world: (s, c) => enemySprite('dragon', s, c),
    watch: (s, c) => npcSprite('npc_mage', s, c),
};

export function uiIcon(name, size = 20, cls = '') {
    return UI[name]?.(size, cls) || '';
}

/** Sustituye los <span data-icon="nombre"> estáticos del HTML por su gráfico */
export function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach(el => {
        el.innerHTML = uiIcon(el.dataset.icon, Number(el.dataset.iconSize) || 20);
    });
}

/** Avatar del personaje según su raza (1 humano, 2 enano, 3 criatura) */
export const RACE_KEYS = { 1: 'human', 2: 'dwarf', 3: 'creature', 4: 'triton', 5: 'gallotia', 6: 'elf', 7: 'orc', 8: 'drago' };
