/**
 * game-catalog.js
 * Objetos, hechizos y monstruos del manual generados con los MISMOS datos e iconos que el juego web:
 *  - Objetos: js/systems/ItemTypes.js + iconos pixel-art de js/graphics/sprites/CozyItems.js
 *  - Hechizos: js/systems/SpellTypes.js + iconos de js/graphics/sprites/SpellIcons.js
 *  - Precios: tiendas de js/entities/NPCTypes.js
 *  - Monstruos: ./enemies-data.js (valores del servidor) dibujados con GodotEnemySprites y
 *    animados con el mismo EnemyAnimator que usa el mapa (respirar, caminar, atacar, recibir golpe).
 */

import { ITEM_TYPES } from '../../js/systems/ItemTypes.js';
import { SPELLS, SPELL_TYPES } from '../../js/systems/SpellTypes.js';
import { NPC_DEFINITIONS } from '../../js/entities/NPCTypes.js';
import { getItemIconURL } from '../../js/graphics/sprites/CozyItems.js';
import { getSpellIconURL } from '../../js/graphics/sprites/SpellIcons.js';
import { generateGodotEnemySprites } from '../../js/graphics/sprites/GodotEnemySprites.js';
import { getEnemyPose, drawAnimatedEnemy, notifyEnemyAttack, getMotionStyle } from '../../js/graphics/renderers/EnemyAnimator.js';
import { enemiesData } from './enemies-data.js';

// Valores del servidor (calima-online-server/src/config/balance.js)
const WEAPON_BONUS = { SWORD: 5, SWORD_IRON: 10, BOW: 4, BOW_ELVEN: 8, AXE: 3, AXE_IRON: 5, PICKAXE: 2, PICKAXE_IRON: 4 };
const ARMOR_REDUCTION = {
    SHIELD: 5, SHIELD_IRON: 10, ARMOR_LEATHER: 8, ARMOR_PLATE: 15, ARMOR_PLATE_GOLD: 20, ROBE_MAGE: 3,
    HELMET_LEATHER: 4, HELMET_FULL: 7, HELMET_GOLD: 10, HOOD_MAGE: 2
};
const SPELL_PER_LEVEL = { MAGIC_ARROW: 3, FIREBALL: 3, LIGHTNING: 3 };

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Number(n).toLocaleString('es-ES');
const secs = ms => `${+(ms / 1000).toFixed(1)} s`;

/** itemType -> [{ npc, price }] ordenado por precio */
function buildShopIndex() {
    const idx = {};
    for (const npc of Object.values(NPC_DEFINITIONS)) {
        for (const entry of npc.inventory || []) {
            (idx[entry.itemType] ||= []).push({ npc: npc.name, price: entry.price });
        }
    }
    Object.values(idx).forEach(list => list.sort((a, b) => a.price - b.price));
    return idx;
}

function stat(label, value) {
    return `<div class="stat-line"><span class="stat-label">${esc(label)}:</span><span class="stat-value">${esc(value)}</span></div>`;
}

function iconImg(url, alt) {
    return url ? `<img class="game-icon" src="${url}" alt="${esc(alt)}" width="32" height="32">` : '';
}

// ── Objetos ────────────────────────────────────────────────────────────────

const ITEM_GROUPS = [
    { title: '⚔️ Armas', tag: ['tag-weapon', 'Arma'], test: i => i.type === 'weapon' },
    { title: '🛡️ Escudos', tag: ['tag-armor', 'Escudo'], test: i => i.slot === 'shield' },
    { title: '🦺 Armaduras y túnicas', tag: ['tag-armor', 'Armadura'], test: i => i.slot === 'body' },
    { title: '🪖 Cascos y capuchas', tag: ['tag-armor', 'Casco'], test: i => i.slot === 'head' },
    { title: '🪓 Herramientas', tag: ['tag-weapon', 'Herramienta'], test: i => i.type === 'tool' },
    { title: '🧪 Pociones y munición', tag: ['tag-consumable', 'Consumible'], test: i => (i.type === 'consumable' && !i.id.startsWith('FISH')) || i.type === 'ammunition' },
    { title: '📖 Libros y pergaminos de hechizos', tag: ['tag-spell', 'Hechizo'], test: i => i.type === 'spell' },
    { title: '🪵 Recursos y pesca', tag: ['tag-consumable', 'Recurso'], test: i => i.type === 'resource' || i.id.startsWith('FISH') },
];

function itemCard(item, tag, shops) {
    const lines = [];
    const online = WEAPON_BONUS[item.id] !== undefined || ARMOR_REDUCTION[item.id] !== undefined;
    if (WEAPON_BONUS[item.id] !== undefined) lines.push(stat('Daño extra', `+${WEAPON_BONUS[item.id]}`));
    else if (item.damage) lines.push(stat('Daño', `+${item.damage}`));
    if (item.range) lines.push(stat('Alcance', `${item.range} casillas`));
    if (item.defense && !ARMOR_REDUCTION[item.id]) lines.push(stat('Defensa', `+${item.defense}`));
    if (ARMOR_REDUCTION[item.id]) lines.push(stat('Reduce daño', `${ARMOR_REDUCTION[item.id]}%`));
    if (item.spellKey && SPELLS[item.spellKey]) lines.push(stat('Enseña', SPELLS[item.spellKey].name));
    if (item.stackable) lines.push(stat('Se apila hasta', fmt(item.maxStack)));
    const shop = shops[item.id];
    lines.push(stat('Precio', shop ? `${fmt(shop[0].price)} oro` : 'No se vende'));
    if (shop) lines.push(stat('Lo vende', [...new Set(shop.map(s => s.npc))].join(', ')));
    return `<div class="card" data-item="${esc(item.id)}">
        <div class="card-title">${iconImg(getItemIconURL(item.id), item.name)}<span>${esc(item.name)}</span></div>
        <span class="tag ${tag[0]}">${esc(tag[1])}</span>
        ${lines.join('')}
        ${online && /\+\d/.test(item.description) ? '' : `<div class="description">${esc(item.description)}</div>`}
    </div>`;
}

function renderItems(container) {
    const shops = buildShopIndex();
    const items = Object.entries(ITEM_TYPES).map(([id, def]) => ({ id, ...def }));
    const used = new Set();
    container.innerHTML = ITEM_GROUPS.map(group => {
        const list = items.filter(i => !used.has(i.id) && group.test(i));
        list.forEach(i => used.add(i.id));
        if (!list.length) return '';
        return `<h3>${group.title}</h3><div class="grid">${list.map(i => itemCard(i, group.tag, shops)).join('')}</div>`;
    }).join('');
}

// ── Hechizos ───────────────────────────────────────────────────────────────

const SPELL_GROUPS = [
    { title: '🔥 Hechizos ofensivos', tag: ['tag-damage', 'Daño'], types: [SPELL_TYPES.DAMAGE] },
    { title: '💚 Curación y apoyo', tag: ['tag-heal', 'Apoyo'], types: [SPELL_TYPES.HEAL, SPELL_TYPES.BUFF] },
    { title: '😈 Debilitamiento', tag: ['tag-debuff', 'Debilitamiento'], types: [SPELL_TYPES.DEBUFF] },
];

function spellCard(key, spell, tag, books, shops) {
    const lines = [stat('Maná', spell.manaRequired)];
    if (spell.minSkillRequired) lines.push(stat('Magia mínima', spell.minSkillRequired));
    if (spell.damage) {
        const per = SPELL_PER_LEVEL[key];
        const tick = spell.damage.ticks ? ` × ${spell.damage.ticks} golpes` : '';
        lines.push(stat('Daño', `${spell.damage.min}-${spell.damage.max}${per ? ` +${per}/nivel` : ''}${tick}`));
    }
    if (spell.healing) {
        lines.push(stat('Cura', `${spell.healing.min}-${spell.healing.max}${spell.healing.perLevel ? ` +${spell.healing.perLevel}/nivel` : ''}`));
    }
    if (spell.range) lines.push(stat('Alcance', `${spell.range} casillas`));
    if (spell.duration) lines.push(stat('Duración', secs(spell.duration)));
    if (spell.cooldown) lines.push(stat('Enfriamiento', secs(spell.cooldown)));
    if (spell.words) lines.push(stat('Palabras', spell.words));
    const book = books[key];
    if (book) {
        const price = shops[book.id]?.[0];
        lines.push(stat('Se aprende con', `${book.name}${price ? ` (${fmt(price.price)} oro)` : ''}`));
    }
    return `<div class="card" data-spell="${esc(key)}">
        <div class="card-title">${iconImg(getSpellIconURL(key), spell.name)}<span>${esc(spell.name)}</span></div>
        <span class="tag ${tag[0]}">${esc(tag[1])}</span>
        ${lines.join('')}
        <div class="description">${esc(spell.description)}</div>
    </div>`;
}

function renderSpells(container) {
    const shops = buildShopIndex();
    const books = {};
    for (const [id, def] of Object.entries(ITEM_TYPES)) if (def.spellKey) books[def.spellKey] = { id, ...def };
    container.innerHTML = SPELL_GROUPS.map(group => {
        const list = Object.entries(SPELLS).filter(([, s]) => group.types.includes(s.type));
        if (!list.length) return '';
        return `<h3>${group.title}</h3><div class="grid">${list.map(([k, s]) => spellCard(k, s, group.tag, books, shops)).join('')}</div>`;
    }).join('');
}

// ── Monstruos animados ─────────────────────────────────────────────────────

const STAGE_W = 132, STAGE_H = 76, SPRITE = 44, CYCLE = 5200;
const MOTION_NAMES = { walk: 'Camina', gallop: 'Galopa', scuttle: 'Corretea', blob: 'Salta', hover: 'Vuela' };

/** Pequeña escena en bucle: respira, avanza, embiste, recibe un golpe y vuelve */
function sceneAt(i, t) {
    const p = ((t + i * 900) % CYCLE) / CYCLE;
    const tileX = p >= 0.22 && p < 0.78 ? 1 : 0;
    const hp = p >= 0.6 && p < 0.92 ? 90 : 100;
    const attack = p >= 0.4 && p < 0.42;
    return { tileX, hp, attack };
}

function renderEnemies(container) {
    const sprites = generateGodotEnemySprites(SPRITE);
    container.innerHTML = `<div class="grid enemy-grid">${enemiesData.map((e, i) => `
        <div class="card enemy-card${e.boss ? ' boss' : ''}" data-enemy="${esc(e.look)}">
            <canvas class="enemy-stage" width="${STAGE_W}" height="${STAGE_H}" data-index="${i}" aria-label="${esc(e.name)} animado"></canvas>
            <div class="card-title"><span>${esc(e.name)}</span></div>
            <span class="tag ${e.boss ? 'tag-debuff' : 'tag-damage'}">${e.boss ? 'Jefe · ' : ''}Nivel ${e.level}</span>
            ${stat('Vida', fmt(e.hp))}
            ${stat('Golpe', `${e.minHit}-${e.maxHit}`)}
            ${stat('Defensa / Evasión', `${e.defense} / ${e.evasion}`)}
            ${stat('Experiencia', fmt(e.experience))}
            ${stat('Oro', fmt(e.gold))}
            ${e.poison ? stat('Veneno', `${e.poison} por golpe`) : ''}
            ${stat('Movimiento', MOTION_NAMES[getMotionStyle(e.look)] || 'Camina')}
            ${stat('Reaparece', `${e.respawn} s`)}
            <div class="description">${esc(e.description)}.<br><strong>Dónde:</strong> ${e.zones.map(esc).join(', ')}</div>
        </div>`).join('')}</div>`;

    const canvases = [...container.querySelectorAll('canvas.enemy-stage')];
    const visible = new Set(canvases);
    if ('IntersectionObserver' in window) {
        visible.clear();
        const io = new IntersectionObserver(entries => entries.forEach(en =>
            en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
        canvases.forEach(c => io.observe(c));
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const baseX = (STAGE_W - SPRITE * 2) / 2, baseY = STAGE_H - SPRITE - 6;

    const draw = (canvas, now) => {
        const i = +canvas.dataset.index;
        const e = enemiesData[i];
        const key = `manual-${i}`;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, STAGE_W, STAGE_H);
        // Suelo
        ctx.fillStyle = 'rgba(83, 168, 182, 0.18)';
        ctx.fillRect(0, STAGE_H - 8, STAGE_W, 8);
        const s = reduceMotion ? { tileX: 0, hp: 100, attack: false } : sceneAt(i, now);
        const pose = getEnemyPose(key, s.tileX, 0, s.hp, now, e.look);
        if (s.attack) notifyEnemyAttack(key, s.tileX + 1, 0, now);
        const sprite = sprites[e.look] || sprites.enemy;
        drawAnimatedEnemy(ctx, sprite, Math.round(baseX + pose.x * SPRITE), baseY, SPRITE, pose);
    };

    const frame = now => {
        const t = Date.now();
        visible.forEach(c => draw(c, t));
        if (!reduceMotion) requestAnimationFrame(frame);
    };
    canvases.forEach(c => draw(c, Date.now()));
    requestAnimationFrame(frame);
}

export function renderGameCatalog() {
    const items = document.getElementById('catalog-items');
    const spells = document.getElementById('catalog-spells');
    const enemies = document.getElementById('catalog-enemies');
    if (items) renderItems(items);
    if (spells) renderSpells(spells);
    if (enemies) renderEnemies(enemies);
}
