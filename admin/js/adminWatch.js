/**
 * Admin: modo «Ver». Muestra en directo lo que ve un jugador online (o bot), una criatura
 * o un NPC de ciudad: su ventana de 20×13 casillas, con la cámara como en el juego.
 *
 * Servidor (calima-online-server: systems/WatchView.js):
 *   GET /api/admin/watch             → { targets: { players, npcs, towns } }
 *   GET /api/admin/watch/:kind/:id   → { view: { subject, map, camera, players, npcs, towns } }
 * El terreno se pinta en el navegador con los mismos JSON de mapas (js/world/maps) y los
 * mismos sprites del juego; el servidor solo dice quién está dónde. Se refresca cada segundo
 * mientras la sección está abierta.
 */
import { generateCozyTerrainSprites, getCozyBaseSprite, getTransitionOverlay } from '../../js/graphics/sprites/CozyTerrain.js';
import { generateCozyObjectSprites, pickTreeSprite, treeDrawOffset } from '../../js/graphics/sprites/CozyObjects.js';
import { generateCozyNatureSprites, getCozyNatureSprite } from '../../js/graphics/sprites/CozyNature.js';
import { NPC_DEFINITIONS } from '../../js/entities/NPCTypes.js';
import { characterIcon, enemySprite, npcSprite } from './adminIcons.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const TILE = 32;
export const REFRESH_MS = 1000;
export const TABS = { players: 'Jugadores', npcs: 'Criaturas', towns: 'NPCs de ciudad' };
const KIND_OF_TAB = { players: 'player', npcs: 'npc', towns: 'town' };

// Colores de reserva para casillas sin sprite propio (mismos tonos que tools/renderWorldMap.mjs)
export const TILE_COLORS = {
    0: '#5c803e', 1: '#305c8a', 2: '#807e76', 3: '#2c5628', 4: '#605850', 5: '#964e3a', 6: '#60564a',
    7: '#24201e', 8: '#a88e62', 9: '#968264', 10: '#5a4a3c', 11: '#b0a692', 12: '#8a4a36', 13: '#6a7a8a',
    14: '#baac8c', 15: '#a8805c', 16: '#6a5038', 17: '#786450', 18: '#6a5038', 19: '#786450', 20: '#cebc8a',
    21: '#b4a078', 22: '#766c62', 23: '#565250', 24: '#2e2a2a', 25: '#d0502a', 26: '#4a7a3a', 27: '#4a7a3a',
    28: '#8c785a', 29: '#3a2a26', 30: '#1e1a22', 31: '#4a4644', 32: '#968e86', 34: '#54463a', 36: '#6e6860',
    37: '#a09e96', 38: '#7c5634'
};

const state = { ctx: null, targets: null, tab: 'players', query: '', selected: null, view: null, error: '', timer: null };
const mapCache = new Map();
let sprites = null;

function gameSprites() {
    if (!sprites) {
        try {
            sprites = { ...generateCozyTerrainSprites(TILE), ...generateCozyObjectSprites(TILE), ...generateCozyNatureSprites(TILE) };
        } catch (e) {
            console.warn('Sprites del terreno no disponibles:', e.message);
            sprites = {};
        }
    }
    return sprites;
}

async function api(path) {
    const res = await fetch(`${state.ctx.apiUrl()}${path}`, { headers: { Authorization: `Bearer ${state.ctx.token()}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || `HTTP ${res.status}`);
    return data;
}

async function loadMap(id) {
    if (!mapCache.has(id)) {
        mapCache.set(id, fetch(`../js/world/maps/${encodeURIComponent(id)}.json`)
            .then(r => (r.ok ? r.json() : null)).catch(() => null));
    }
    return mapCache.get(id);
}

// ---------- Lógica pura (tests: tests/adminWatch.test.mjs) ----------

const matches = (q, ...texts) => !q || texts.some(t => String(t ?? '').toLowerCase().includes(q));

export function filterTargets(targets, tab, query) {
    const q = query.trim().toLowerCase();
    return (targets?.[tab] || []).filter(t => matches(q, t.name, t.mapName, t.map, t.npcType));
}

/** Posición en % dentro de la ventana visible (para colocar los sprites sobre el lienzo) */
export function screenPos(e, camera) {
    return { left: ((e.x - camera.x) / camera.width) * 100, top: ((e.y - camera.y) / camera.height) * 100 };
}

export function townSpriteKey(type) {
    return NPC_DEFINITIONS[type]?.sprite || (String(type).startsWith('guard') ? 'npc_guard' : 'npc');
}

export function entitySprite(e, size = TILE) {
    if (e.kind === 'player') return characterIcon(e.race || 'human', size);
    if (e.kind === 'town') return npcSprite(townSpriteKey(e.npcType), size);
    return enemySprite(e.look || 'enemy', size);
}

const hpPct = (e) => (e.maxHp ? Math.max(0, Math.min(100, Math.round((e.hp / e.maxHp) * 100))) : null);

export function entityHtml(e, camera, subject) {
    const { left, top } = screenPos(e, camera);
    const w = 100 / camera.width, h = 100 / camera.height;
    const isSubject = subject && e.kind === subject.kind && e.id === subject.id;
    const cls = ['watch-entity', `watch-${e.kind}`, isSubject ? 'is-subject' : '', e.isHidden ? 'is-hidden' : '',
        e.isGhost ? 'is-ghost' : '', e.hostile ? 'is-hostile' : ''].filter(Boolean).join(' ');
    const pct = hpPct(e);
    const flags = [e.isHidden ? 'oculto' : '', e.isGhost ? 'fantasma' : '', e.isBot ? 'bot' : ''].filter(Boolean).join(', ');
    const title = `${e.name}${e.level ? ` (niv. ${e.level})` : ''}${flags ? ` - ${flags}` : ''} (${e.x}, ${e.y})`;
    return `<div class="${cls}" style="left:${left}%;top:${top}%;width:${w}%;height:${h}%" title="${esc(title)}"
        data-kind="${esc(e.kind)}" data-id="${esc(e.id)}">
        ${entitySprite(e)}
        <span class="watch-name">${esc(e.name)}</span>
        ${pct !== null && e.kind !== 'town' ? `<span class="watch-hp"><i style="width:${pct}%"></i></span>` : ''}
    </div>`;
}

export function subjectInfoHtml(v) {
    const s = v.subject;
    const rows = [
        ['Mapa', `${esc(v.map.name)}${v.map.safeZone ? ' (zona segura)' : ''}`],
        ['Posición', `(${s.x}, ${s.y})`],
        s.level ? ['Nivel', s.level] : null,
        s.maxHp ? ['Vida', `${s.hp}/${s.maxHp}`] : null,
        s.kind === 'player' ? ['Estado', [s.isGhost ? 'Fantasma' : 'Vivo', s.isHidden ? 'oculto' : '', s.isBot ? 'bot' : ''].filter(Boolean).join(', ')] : null,
        s.kind === 'npc' ? ['Objetivo', s.target ? esc(s.target.name || s.target.type) : (s.hostile ? 'Buscando presa' : 'Pacífico')] : null,
        s.pet ? ['Mascota de', esc(s.pet === true ? '?' : s.pet)] : null,
        ['Ve', `${v.players.length} jugador(es), ${v.npcs.length} criatura(s), ${v.towns.length} NPC(s)`]
    ].filter(Boolean);
    return `<div class="watch-subject">${entitySprite(s, 40)}<div><h3>${esc(s.name)}</h3>
        <small>${s.kind === 'player' ? 'Jugador' : s.kind === 'npc' ? 'Criatura' : 'NPC de ciudad'}</small></div></div>
        <dl class="watch-facts">${rows.map(([k, val]) => `<dt>${k}</dt><dd>${val}</dd>`).join('')}</dl>`;
}

export function targetListHtml(list, tab, selected) {
    if (!list.length) return `<div class="watch-empty">${tab === 'players' ? 'No hay jugadores online' : 'Nada que mostrar'}</div>`;
    const kind = KIND_OF_TAB[tab];
    return list.map(t => {
        const on = selected && selected.kind === kind && selected.id === t.id;
        const extra = [t.level ? `niv. ${t.level}` : '', t.isBot ? 'bot' : '', t.isGhost ? 'fantasma' : '', t.isHidden ? 'oculto' : '']
            .filter(Boolean).join(' · ');
        return `<button type="button" class="watch-target${on ? ' active' : ''}" onclick="watchSelect('${kind}', '${esc(t.id)}')">
            ${entitySprite(t, 28)}<span><b>${esc(t.name)}</b><small>${esc(t.mapName || t.map)}${extra ? ` · ${extra}` : ''}</small></span>
        </button>`;
    }).join('');
}

// ---------- Dibujo del terreno ----------

export function drawTerrain(canvas, mapData, camera) {
    const ctx = canvas.getContext('2d');
    canvas.width = camera.width * TILE;
    canvas.height = camera.height * TILE;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const base = mapData?.layers?.base;
    if (!base) return;
    const roofs = mapData.layers.roofs || [];
    const sp = gameSprites();
    const trees = [];
    for (let vy = 0; vy < camera.height; vy++) {
        for (let vx = 0; vx < camera.width; vx++) {
            const x = camera.x + vx, y = camera.y + vy;
            const tile = base[y]?.[x];
            if (tile === undefined) continue;
            const px = vx * TILE, py = vy * TILE;
            let sprite = null;
            try { sprite = getCozyNatureSprite(sp, base, tile, x, y, TILE) || getCozyBaseSprite(sp, tile, x, y); } catch { sprite = null; }
            if (sprite) ctx.drawImage(sprite, px, py, TILE, TILE);
            else { ctx.fillStyle = TILE_COLORS[tile] || '#6e6e6e'; ctx.fillRect(px, py, TILE, TILE); }
            try {
                const overlay = getTransitionOverlay(base, tile, x, y, TILE);
                if (overlay) ctx.drawImage(overlay, px, py, TILE, TILE);
            } catch { /* sin transición */ }
            const tree = pickTreeSprite(sp, tile, x, y);
            if (tree) trees.push([tree, px, py, x, y]);
            // Tejados: velo para que se vea el interior (el jugador puede estar dentro)
            if (roofs[y]?.[x]) { ctx.fillStyle = 'rgba(140, 70, 50, 0.35)'; ctx.fillRect(px, py, TILE, TILE); }
        }
    }
    for (const [tree, px, py, x, y] of trees) {
        const { dx, dy } = treeDrawOffset(x, y, TILE);
        ctx.drawImage(tree, px + dx, py + dy);
    }
}

// ---------- Sección ----------

export function initWatchAdmin(ctx) {
    state.ctx = ctx;
    Object.assign(window, {
        watchRefresh: () => loadWatch(),
        watchTab: (t) => { state.tab = t; renderTargets(); },
        watchSearch: (q) => { state.query = q; renderTargets(); },
        watchSelect: (kind, id) => select(kind, id),
        watchStop: () => { state.selected = null; state.view = null; stopTimer(); renderShell(); },
        /** Desde otras secciones (Jugadores online, NPCs): abre «Ver» siguiendo a esa entidad */
        watchEntity: (kind, id) => {
            state.selected = { kind, id: String(id) };
            state.tab = { player: 'players', npc: 'npcs', town: 'towns' }[kind] || 'players';
            document.querySelector('.nav-item[data-section="watch"]')?.click();
        }
    });
}

const sectionOpen = () => document.getElementById('watchSection')?.classList.contains('active');
function stopTimer() { clearTimeout(state.timer); state.timer = null; }

function renderShell() {
    const box = document.getElementById('watchBox');
    if (!box) return;
    box.innerHTML = `<div class="watch-layout">
        <aside class="watch-side">
            <div class="watch-tabs">${Object.entries(TABS).map(([k, label]) =>
                `<button type="button" class="${state.tab === k ? 'active' : ''}" onclick="watchTab('${k}')">${label}
                 <span>${state.targets?.[k]?.length ?? 0}</span></button>`).join('')}</div>
            <input type="search" class="watch-search" placeholder="Buscar por nombre o mapa" value="${esc(state.query)}"
                oninput="watchSearch(this.value)">
            <div id="watchTargets" class="watch-targets"></div>
        </aside>
        <section class="watch-main">
            <div id="watchScreen" class="watch-screen">
                <div class="watch-empty">Elige un jugador, una criatura o un NPC para ver lo que está viendo.</div>
            </div>
            <div id="watchInfo" class="watch-info"></div>
        </section>
    </div>`;
    renderTargets();
    renderView();
}

function renderTargets() {
    const el = document.getElementById('watchTargets');
    if (!el) return;
    document.querySelectorAll('.watch-tabs button').forEach((b, i) =>
        b.classList.toggle('active', Object.keys(TABS)[i] === state.tab));
    el.innerHTML = state.targets ? targetListHtml(filterTargets(state.targets, state.tab, state.query), state.tab, state.selected)
        : '<div class="watch-empty">Cargando...</div>';
}

async function renderView() {
    const screen = document.getElementById('watchScreen');
    const info = document.getElementById('watchInfo');
    if (!screen || !info) return;
    if (state.error) {
        screen.innerHTML = `<div class="watch-empty">${esc(state.error)}</div>`;
        info.innerHTML = '';
        return;
    }
    const v = state.view;
    if (!v) return;
    let canvas = screen.querySelector('canvas');
    let layer = screen.querySelector('.watch-entities');
    if (!canvas) {
        screen.innerHTML = '<canvas></canvas><div class="watch-entities"></div><div class="watch-live">EN DIRECTO</div>';
        canvas = screen.querySelector('canvas');
        layer = screen.querySelector('.watch-entities');
    }
    screen.style.aspectRatio = `${v.camera.width} / ${v.camera.height}`;
    // El terreno solo se repinta si cambia el mapa o la cámara
    const key = `${v.map.id}@${v.camera.x},${v.camera.y}`;
    if (canvas.dataset.key !== key) {
        canvas.dataset.key = key;
        drawTerrain(canvas, await loadMap(v.map.id), v.camera);
    }
    const all = [...v.towns, ...v.npcs, ...v.players].sort((a, b) => a.y - b.y);
    layer.innerHTML = all.map(e => entityHtml(e, v.camera, v.subject)).join('');
    info.innerHTML = `${subjectInfoHtml(v)}<button type="button" class="btn btn-secondary watch-stop" onclick="watchStop()">Dejar de ver</button>`;
}

async function refreshView() {
    stopTimer();
    if (!state.selected || !sectionOpen()) return;
    const { kind, id } = state.selected;
    try {
        const { view } = await api(`/admin/watch/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`);
        if (state.selected?.kind !== kind || state.selected?.id !== id) return;
        state.view = view;
        state.error = '';
    } catch (e) {
        state.view = null;
        state.error = `No se puede ver: ${e.message}`;
        const screen = document.getElementById('watchScreen');
        if (screen) screen.innerHTML = '';
    }
    await renderView();
    if (state.view && sectionOpen()) state.timer = setTimeout(refreshView, REFRESH_MS);
}

function select(kind, id) {
    state.selected = { kind, id: String(id) };
    state.error = '';
    renderTargets();
    // En móvil la lista va encima: llevar la vista a pantalla
    if (window.innerWidth < 1024) document.getElementById('watchScreen')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    refreshView();
}

export async function loadWatch() {
    const box = document.getElementById('watchBox');
    if (!box) return;
    stopTimer();
    state.error = '';
    try {
        state.targets = (await api('/admin/watch')).targets;
    } catch (e) {
        state.targets = { players: [], npcs: [], towns: [] };
        state.error = `No se pudo cargar la lista: ${e.message}`;
    }
    renderShell();
    if (state.selected && !state.error) refreshView();
}
