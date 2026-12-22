/**
 * world-catalog.js
 * Clases, habilidades, recursos, NPCs y mapas del manual con los MISMOS dibujos y datos que el juego:
 *  - Clases: cifras del servidor (./server-data.js) + personaje dibujado con CustomCharacterSprites
 *    y su equipo inicial con los iconos de CozyItems.
 *  - NPCs: NPC_DEFINITIONS (js/entities/NPCTypes.js) dibujados con NPCSprites; ubicación sacada de
 *    los mapas reales (js/world/maps/*.json).
 *  - Mapas: imagen del mundo (img/world_map.png) y disposición de js/world/WorldMapLayout.js.
 */

import { CHARACTER_CLASSES } from '../../js/systems/Classes.js';
import { ITEM_TYPES } from '../../js/systems/ItemTypes.js';
import { NPC_DEFINITIONS } from '../../js/entities/NPCTypes.js';
import { getItemIconURL } from '../../js/graphics/sprites/CozyItems.js';
import { getSpellIconURL } from '../../js/graphics/sprites/SpellIcons.js';
import { generateCustomCharacterSprites } from '../../js/graphics/sprites/CustomCharacterSprites.js';
import { generateNPCSprites } from '../../js/graphics/sprites/NPCSprites.js';
import { WORLD_MAP_LAYOUT } from '../../js/world/WorldMapLayout.js';
import { CLASS_START_STATS, CLASS_LEVEL_MODS, CLASS_STARTING_KITS, PLAYER_MELEE, weaponBonus, classMaxStats } from './server-data.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Number(n).toLocaleString('es-ES');
const stat = (label, value) => `<div class="stat-line"><span class="stat-label">${esc(label)}:</span><span class="stat-value">${value}</span></div>`;
const itemIcon = (id, size = 24) => {
    const url = getItemIconURL(id);
    return url ? `<img class="game-icon" src="${url}" alt="${esc(ITEM_TYPES[id]?.name || id)}" title="${esc(ITEM_TYPES[id]?.name || id)}" width="${size}" height="${size}">` : '';
};
const canvasURL = c => (c && c.toDataURL ? c.toDataURL() : '');

// ── Clases ─────────────────────────────────────────────────────────────────

/** Clase del servidor (español) -> clave de CHARACTER_CLASSES del web + túnica con la que se dibuja */
const CLASS_INFO = {
    guerrero:   { web: 'WARRIOR',  tunic: 'red',    group: 'combat' },
    paladin:    { web: 'PALADIN',  tunic: 'yellow', group: 'combat' },
    bandido:    { web: 'BANDIT',   tunic: 'orange', group: 'combat' },
    pirata:     { web: 'PIRATE',   tunic: 'blue',   group: 'combat' },
    arquero:    { web: null,       tunic: 'green',  group: 'ranged', name: 'Arquero', icon: '🏹', description: 'Tirador experto con arco, ataca desde lejos' },
    cazador:    { web: 'HUNTER',   tunic: 'green',  group: 'ranged' },
    asesino:    { web: 'ASSASSIN', tunic: 'black',  group: 'ranged' },
    ladron:     { web: 'THIEF',    tunic: 'purple', group: 'combat' },
    mago:       { web: 'MAGE',     tunic: 'blue',   group: 'magic' },
    clerigo:    { web: 'CLERIC',   tunic: 'white',  group: 'magic' },
    druida:     { web: 'DRUID',    tunic: 'green',  group: 'magic' },
    bardo:      { web: 'BARD',     tunic: 'pink',   group: 'magic' },
    trabajador: { web: 'WORKER',   tunic: 'brown',  group: 'work' },
    trampantojo: { web: 'SHAPESHIFTER', tunic: 'green', group: 'magic' }
};
const CLASS_GROUPS = [
    ['combat', '⚔️ Cuerpo a cuerpo'],
    ['ranged', '🏹 A distancia (arco)'],
    ['magic', '🔮 Magia'],
    ['work', '⛏️ Trabajo']
];
const SLOT_NAMES = { weapon: 'Arma', shield: 'Escudo', helmet: 'Casco', armor: 'Armadura' };

function classCard(key) {
    const info = CLASS_INFO[key];
    const web = info.web ? CHARACTER_CLASSES[info.web] : null;
    const name = web?.name || info.name;
    const s = CLASS_START_STATS[key], m = CLASS_LEVEL_MODS[key], kit = CLASS_STARTING_KITS[key];
    const sprites = generateCustomCharacterSprites({ race: 'human', skinColor: 'light', tunicColor: info.tunic }, 48);
    const lv30 = classMaxStats(key, 30);
    const weapon = kit.equipment.weapon;
    const lv1 = Math.round(PLAYER_MELEE.perLevel);
    const melee = `${PLAYER_MELEE.min + lv1}-${PLAYER_MELEE.max + lv1}${weapon ? ` +${weaponBonus(weapon)}` : ''}`;
    const equip = Object.entries(kit.equipment).map(([slot, id]) =>
        `<span class="kit-item">${itemIcon(id)}<span>${esc(SLOT_NAMES[slot] || slot)}: ${esc(ITEM_TYPES[id]?.name || id)}</span></span>`).join('');
    const bag = Object.entries(kit.items).map(([id, n]) =>
        `<span class="kit-item">${itemIcon(id)}<span>${n > 1 ? `${fmt(n)} × ` : ''}${esc(ITEM_TYPES[id]?.name || id)}</span></span>`).join('');
    return `<div class="card class-card" data-class="${esc(key)}">
        <div class="class-figure">
            <img class="pixel" src="${canvasURL(sprites.player)}" alt="${esc(name)}" width="48" height="48">
            <img class="pixel" src="${canvasURL(sprites.playerRight)}" alt="" width="48" height="48">
        </div>
        <div class="card-title"><span>${esc(name)}</span></div>
        ${web?.canUseMagic ? '<span class="tag tag-spell">Magia</span>' : ''}${web?.canUseHeavyArmor ? '<span class="tag tag-armor">Armadura pesada</span>' : ''}
        ${stat('Vida / Maná (nv. 1)', `${s.maxHp} / ${s.maxMana}`)}
        ${stat('Vida / Maná (nv. 30)', `${fmt(lv30.maxHp)} / ${fmt(lv30.maxMana)}`)}
        ${stat('Por nivel', `+${m.hp} vida, +${m.mana} maná (+CON/10, +INT/10)`)}
        ${stat('FUE · AGI · INT · CON · CAR', `${s.strength} · ${s.dexterity} · ${s.intelligence} · ${s.constitution} · ${s.charisma}`)}
        ${stat('Golpe online (nv. 1)', melee)}
        <div class="kit"><strong>Empieza con:</strong>${equip}${bag}</div>
        <div class="description">${esc(web?.description || info.description)}.</div>
    </div>`;
}

function renderClasses(container) {
    container.innerHTML = CLASS_GROUPS.map(([group, title]) => {
        const keys = Object.keys(CLASS_INFO).filter(k => CLASS_INFO[k].group === group && CLASS_START_STATS[k]);
        return `<h3>${title}</h3><div class="grid">${keys.map(classCard).join('')}</div>`;
    }).join('');
}

// ── Habilidades y recursos: iconos del juego en lugar de emojis ────────────

const SKILL_ICONS = {
    'Combate con Armas': ['item', 'SWORD'], 'Defensa con Escudos': ['item', 'SHIELD'], 'Combate a Distancia': ['item', 'BOW'],
    'Magia': ['spell', 'MAGIC_ARROW'], 'Meditar': ['item', 'POTION_BLUE'], 'Minería': ['item', 'PICKAXE'],
    'Talar': ['item', 'AXE'], 'Pesca': ['item', 'FISHING_ROD'], 'Herrería': ['item', 'SWORD_IRON'],
    'Carpintería': ['item', 'WOOD'], 'Supervivencia': ['item', 'POTION_GREEN'], 'Apuñalar': ['item', 'SWORD'],
    'Combate Cuerpo a Cuerpo': ['item', 'HELMET_LEATHER'], 'Comercio': ['item', 'POTION_RED']
};
const RESOURCE_ICONS = { 'Árbol': 'WOOD', 'Veta de Hierro': 'IRON_ORE', 'Veta de Plata': 'SILVER_ORE', 'Veta de Oro': 'GOLD_ORE', 'Zona de Pesca': 'FISH' };

function decorateSkills(section) {
    section.querySelectorAll('table tbody tr td:first-child').forEach(cell => {
        const name = cell.textContent.replace(/^[^\p{L}]+/u, '').trim();
        const icon = SKILL_ICONS[name];
        if (!icon) return;
        const url = icon[0] === 'spell' ? getSpellIconURL(icon[1]) : getItemIconURL(icon[1]);
        if (url) cell.innerHTML = `<span class="icon-cell"><img class="game-icon" src="${url}" alt="" width="24" height="24"><span>${esc(name)}</span></span>`;
    });
}

function decorateResources(section) {
    section.querySelectorAll('.card-title').forEach(title => {
        const icon = title.querySelector('.icon');
        const id = RESOURCE_ICONS[title.textContent.replace(icon?.textContent || '', '').trim()];
        if (icon && id) icon.innerHTML = itemIcon(id, 32);
    });
}

// ── NPCs ───────────────────────────────────────────────────────────────────

const NPC_TYPE_NAMES = {
    merchant: ['Comerciante', 'tag-consumable'], blacksmith: ['Herrero', 'tag-weapon'], carpenter: ['Carpintero', 'tag-weapon'],
    banker: ['Banquero', 'tag-buff'], guard: ['Guardia', 'tag-armor'], trainer: ['Entrenador', 'tag-buff'],
    alchemist: ['Alquimista', 'tag-consumable'], healer: ['Sacerdote', 'tag-heal'], mage: ['Mago', 'tag-spell'],
    quest_giver: ['Reclutador de facción', 'tag-debuff']
};
/** Tipos genéricos que usan los mapas (sin entrada en NPC_DEFINITIONS) -> sprite */
const MAP_NPC_SPRITES = { priest: 'npc_healer', guide: 'npc_trainer', training_master: 'npc_trainer', merchant: 'npc_merchant', blacksmith: 'npc_blacksmith', guard: 'npc_guard', banker: 'npc_banker' };

function renderNPCs(container, npcSprites) {
    const cards = Object.entries(NPC_DEFINITIONS).map(([id, npc]) => {
        const [typeName, tagClass] = NPC_TYPE_NAMES[npc.type] || ['NPC', 'tag-buff'];
        const sprite = npcSprites[npc.sprite] || npcSprites.npc;
        const goods = (npc.inventory || []).map(e =>
            `<li>${itemIcon(e.itemType, 20)}<span>${esc(ITEM_TYPES[e.itemType]?.name || e.itemType)}</span><span class="price">${fmt(e.price)} oro</span></li>`).join('');
        return `<div class="card npc-card" data-npc="${esc(id)}">
            <div class="card-title"><img class="pixel npc-sprite" src="${canvasURL(sprite)}" alt="" width="48" height="48"><span>${esc(npc.name)}</span></div>
            <span class="tag ${tagClass}">${esc(typeName)}</span>
            <div class="stat-line"><span class="stat-label">Dónde:</span><span class="stat-value npc-where">—</span></div>
            ${npc.dialogue?.greeting ? `<div class="description">«${esc(npc.dialogue.greeting)}»</div>` : ''}
            ${goods ? `<ul class="shop-list">${goods}</ul>` : ''}
        </div>`;
    }).join('');
    container.innerHTML = `<div class="grid">${cards}</div><div id="npc-others"></div>`;
}

/** Rellena «Dónde» de cada NPC y la lista de NPCs que solo están en los mapas */
function fillNPCLocations(container, npcSprites, maps) {
    const where = {}, others = [];
    for (const [mapId, map] of Object.entries(maps)) {
        const mapName = WORLD_MAP_LAYOUT.maps[mapId]?.name || map.name || mapId;
        for (const n of map.npcs || []) {
            if (NPC_DEFINITIONS[n.type]) (where[n.type] ||= new Set()).add(mapName);
            else others.push({ ...n, mapName });
        }
    }
    container.querySelectorAll('.npc-card').forEach(card => {
        const list = where[card.dataset.npc];
        card.querySelector('.npc-where').textContent = list ? [...list].join(', ') : 'No aparece en el mundo online';
    });
    if (!others.length) return;
    container.querySelector('#npc-others').innerHTML = `<h3>🧭 Otros personajes del mundo</h3><div class="grid">${others.map(n => {
        const sprite = npcSprites[MAP_NPC_SPRITES[n.type]] || npcSprites.npc;
        return `<div class="card npc-card">
            <div class="card-title"><img class="pixel npc-sprite" src="${canvasURL(sprite)}" alt="" width="48" height="48"><span>${esc(n.name || n.type)}</span></div>
            ${stat('Dónde', esc(n.mapName))}
            ${n.dialogue?.greeting ? `<div class="description">«${esc(n.dialogue.greeting)}»</div>` : ''}
        </div>`;
    }).join('')}</div>`;
}

// ── Mapas ──────────────────────────────────────────────────────────────────

const MAP_TYPES = { city: '🏘️ Ciudad', town: '🏘️ Ciudad', forest: '🌲 Bosque', field: '🌾 Campo', dungeon: '🕳️ Cueva / mazmorra', mountain: '⛰️ Montaña', desert: '🏜️ Desierto', beach: '🏖️ Costa', volcanic: '🌋 Volcán', island: '🏝️ Isla' };

function renderMaps(container) {
    const L = WORLD_MAP_LAYOUT;
    const img = `/${L.image}`;
    const entries = Object.entries(L.maps).sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x);
    const cards = entries.map(([id, m]) => {
        const scale = 1.4;
        const exits = [...new Set((m.portals || []).map(p => L.maps[p.to]?.name || p.to))];
        return `<div class="card map-card" data-map="${esc(id)}">
            <div class="map-crop" style="width:${m.w * scale}px;height:${m.h * scale}px;background-image:url('${img}');background-size:${L.width * scale}px ${L.height * scale}px;background-position:-${m.x * scale}px -${m.y * scale}px" role="img" aria-label="${esc(m.name)}"></div>
            <div class="card-title"><span>${esc(m.name)}</span></div>
            <span class="tag tag-buff">${esc(MAP_TYPES[m.type] || m.type)}</span>
            <span class="map-safe"></span>
            <div class="description">${esc(m.description)}</div>
            ${exits.length ? stat('Conecta con', exits.map(esc).join(', ')) : ''}
            <div class="map-npcs"></div>
        </div>`;
    }).join('');
    container.innerHTML = `
        <div class="world-map-figure">
            <img src="${img}" alt="Mapa del mundo de Calima Online" width="${L.width}" height="${L.height}" loading="lazy">
            <p class="caption">Es el mismo mapa que abres en el juego desde el menú → Mapa del mundo. Las cuevas y mazmorras aparecen en su celda con marco de roca.</p>
        </div>
        <h3>📍 Zonas</h3>
        <div class="grid map-grid">${cards}</div>`;
}

function fillMapNPCs(container, maps) {
    container.querySelectorAll('.map-card').forEach(card => {
        const map = maps[card.dataset.map];
        if (!map) return;
        if (map.safeZone === true) card.querySelector('.map-safe').innerHTML = '<span class="tag tag-heal">Zona segura</span>';
        const names = (map.npcs || []).map(n => n.name || NPC_DEFINITIONS[n.type]?.name).filter(Boolean);
        if (names.length) card.querySelector('.map-npcs').innerHTML = stat('Personajes', [...new Set(names)].map(esc).join(', '));
    });
}

async function loadMaps() {
    const ids = Object.keys(WORLD_MAP_LAYOUT.maps);
    const results = await Promise.all(ids.map(id =>
        fetch(new URL(`../../js/world/maps/${id}.json`, import.meta.url)).then(r => (r.ok ? r.json() : null)).catch(() => null)));
    const maps = {};
    ids.forEach((id, i) => { if (results[i]) maps[id] = results[i]; });
    return maps;
}

export function renderWorldCatalog() {
    const classes = document.getElementById('catalog-classes');
    const npcs = document.getElementById('catalog-npcs');
    const mapsEl = document.getElementById('catalog-maps');
    const skills = document.getElementById('habilidades');
    const resources = document.getElementById('recursos');
    if (classes) renderClasses(classes);
    if (skills) decorateSkills(skills);
    if (resources) decorateResources(resources);
    const npcSprites = generateNPCSprites(48);
    if (npcs) renderNPCs(npcs, npcSprites);
    if (mapsEl) renderMaps(mapsEl);
    if (npcs || mapsEl) {
        loadMaps().then(maps => {
            if (npcs) fillNPCLocations(npcs, npcSprites, maps);
            if (mapsEl) fillMapNPCs(mapsEl, maps);
        });
    }
}
