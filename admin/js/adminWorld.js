/**
 * Admin: «Mundo». Catálogo de mapas y criaturas tal y como los tiene el servidor
 * (calima-online-server: systems/WorldCatalog.js → GET /api/admin/world), con la imagen
 * del mapa del mundo (img/world_map.png, tools/renderWorldMap.mjs) y el sprite de cada criatura.
 * Si el servidor no responde, se muestran al menos los mapas del cliente (WorldMapLayout.js).
 */
import { WORLD_MAP_LAYOUT } from '../../js/world/WorldMapLayout.js';
import { enemySprite } from './adminIcons.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const IMAGE = `../${WORLD_MAP_LAYOUT.image}`;
const THUMB_W = 180;

export const MAP_TYPES = {
    city: 'Ciudad', field: 'Campo', forest: 'Bosque', dungeon: 'Mazmorra', mountain: 'Montaña',
    desert: 'Desierto', beach: 'Playa', volcanic: 'Volcán', island: 'Isla'
};
export const KINDS = { monster: 'Monstruo', boss: 'Jefe', animal: 'Animal' };
const DIRS = { north: 'N', south: 'S', east: 'E', west: 'O' };

const state = { ctx: null, world: null, view: 'maps', query: '', offline: false };

/** Recorte de img/world_map.png que corresponde al mapa (o null si no está en la imagen) */
export function thumbStyle(mapId, width = THUMB_W, layout = WORLD_MAP_LAYOUT) {
    const r = layout.maps?.[mapId];
    if (!r || !r.w) return null;
    const s = width / r.w;
    const px = n => `${Math.round(n * s)}px`;
    return `width:${px(r.w)};height:${px(r.h)};background-image:url('${IMAGE}');` +
        `background-size:${px(layout.width)} ${px(layout.height)};background-position:-${px(r.x)} -${px(r.y)}`;
}

/** Mapas mínimos a partir de la imagen del cliente (sin servidor) */
export function worldFromLayout(layout = WORLD_MAP_LAYOUT) {
    const maps = Object.entries(layout.maps).map(([id, m]) => {
        const lv = /Niveles?\s+(\d+)\s*[-–]\s*(\d+)/i.exec(m.description || '');
        return {
            id, name: m.name, description: m.description || '', type: m.type, safeZone: m.type === 'city',
            levels: lv ? [Number(lv[1]), Number(lv[2])] : null, width: 0, height: 0, adjacent: {},
            portals: (m.portals || []).map(p => ({ to: p.to, name: p.name })), npcs: [], monsters: [], animals: []
        };
    }).sort(byLevel);
    return {
        summary: { maps: maps.length, towns: maps.filter(m => m.safeZone).length, monsters: 0, animals: 0 },
        maps, creatures: []
    };
}

/** Ciudades primero, luego por nivel; mapas sin niveles (pruebas) al final */
export const byLevel = (a, b) => {
    const k = m => m.levels?.[0] ?? (m.safeZone ? 0 : 999);
    return k(a) - k(b) || a.name.localeCompare(b.name, 'es');
};

const matches = (q, ...texts) => !q || texts.some(t => String(t ?? '').toLowerCase().includes(q));

export function filterMaps(world, query) {
    const q = query.trim().toLowerCase();
    return world.maps.filter(m => matches(q, m.id, m.name, m.description, MAP_TYPES[m.type],
        ...m.monsters.map(c => c.name), ...m.animals.map(c => c.name)));
}

export function filterCreatures(world, query) {
    const q = query.trim().toLowerCase();
    const mapName = Object.fromEntries(world.maps.map(m => [m.id, m.name]));
    return world.creatures.filter(c => matches(q, c.name, c.look, KINDS[c.kind], ...c.maps.map(m => mapName[m.map] || m.map)));
}

const levels = (lv) => (lv ? `Niv. ${lv[0]}-${lv[1]}` : 'Sin monstruos');

function creatureChips(list, byId) {
    return list.map(c => `<span class="world-chip" title="${esc(c.name)} ×${c.count}">${enemySprite(byId[c.id]?.look || 'enemy', 22)}
        ${esc(c.name)} <b>×${c.count}</b></span>`).join('');
}

export function mapCardHtml(m, world) {
    const byId = Object.fromEntries(world.creatures.map(c => [c.id, c]));
    const nameOf = Object.fromEntries(world.maps.map(x => [x.id, x.name]));
    const thumb = thumbStyle(m.id);
    const near = Object.entries(m.adjacent || {}).map(([d, id]) => `${DIRS[d] || d}: ${esc(nameOf[id] || id)}`);
    const portals = (m.portals || []).map(p => `↪ ${esc(nameOf[p.to] || p.to)}`);
    return `<div class="world-map-card" data-map="${esc(m.id)}">
        ${thumb ? `<div class="world-thumb" style="${thumb}" role="img" aria-label="${esc(m.name)}"></div>` : '<div class="world-thumb world-thumb-none">Sin imagen</div>'}
        <div class="world-map-body">
            <h4>${esc(m.name)}</h4>
            <div class="world-tags">
                <span class="world-tag world-type-${esc(m.type)}">${esc(MAP_TYPES[m.type] || m.type)}</span>
                ${m.levels || !m.safeZone ? `<span class="world-tag">${levels(m.levels)}</span>` : ''}
                ${m.safeZone ? '<span class="world-tag world-safe">Zona segura</span>' : ''}
                ${m.width ? `<span class="world-tag">${m.width}×${m.height}</span>` : ''}
            </div>
            <p class="world-desc">${esc(m.description)}</p>
            ${m.monsters.length ? `<div class="world-row"><small>Monstruos</small><div class="world-chips">${creatureChips(m.monsters, byId)}</div></div>` : ''}
            ${m.animals.length ? `<div class="world-row"><small>Animales</small><div class="world-chips">${creatureChips(m.animals, byId)}</div></div>` : ''}
            ${m.npcs.length ? `<div class="world-row"><small>NPCs</small><div class="world-text">${m.npcs.map(n => esc(n.name)).join(' · ')}</div></div>` : ''}
            ${near.length || portals.length ? `<div class="world-row"><small>Conexiones</small><div class="world-text">${[...near, ...portals].join(' · ')}</div></div>` : ''}
            <small class="world-id">${esc(m.id)}</small>
        </div>
    </div>`;
}

export function creatureRowHtml(c, world) {
    const nameOf = Object.fromEntries(world.maps.map(x => [x.id, x.name]));
    const where = c.maps.length
        ? c.maps.map(m => `<span class="world-where-item">${esc(nameOf[m.map] || m.map)} <b>×${m.count}</b></span>`).join('')
        : '<span class="world-muted">No aparece en ningún mapa</span>';
    return `<tr>
        <td class="cell-title"><div class="world-creature">${enemySprite(c.look || 'enemy', 40)}
            <div><strong>${esc(c.name)}</strong><br><small class="world-muted">#${c.id} · ${esc(c.look || '-')}</small></div></div></td>
        <td data-label="Tipo"><span class="world-tag world-kind-${esc(c.kind)}">${esc(KINDS[c.kind] || c.kind)}</span></td>
        <td class="num" data-label="Nivel">${c.level}</td><td class="num" data-label="Vida">${c.hp}</td>
        <td class="num" data-label="Daño">${c.minHit}-${c.maxHit}</td><td class="num" data-label="Defensa">${c.defense}</td>
        <td class="num" data-label="Esquiva">${c.evasion}</td><td class="num" data-label="Experiencia">${c.experience}</td>
        <td class="num" data-label="Oro">${c.gold}</td>
        <td class="world-where" data-label="Dónde aparece"><div>${where}</div></td></tr>`;
}

export function render(world) {
    const s = world.summary;
    const cards = [['Mapas', s.maps], ['Ciudades', s.towns], ['Monstruos', s.monsters], ['Animales', s.animals]]
        .map(([l, v]) => `<div class="stat-card world-stat"><div class="stat-value">${v}</div><div class="stat-label">${l}</div></div>`).join('');
    const tab = (v, label) => `<button class="btn btn-sm ${state.view === v ? 'btn-primary' : 'btn-secondary'}" onclick="worldSetView('${v}')">${label}</button>`;
    return `
    ${state.offline ? '<div class="loading-card world-warn">El servidor no ha respondido: solo se muestran los mapas del cliente, sin criaturas.</div>' : ''}
    <div class="world-stats">${cards}</div>
    <details class="world-overview">
        <summary>Mapa del mundo completo</summary>
        <img src="${IMAGE}" alt="Mapa del mundo" loading="lazy">
    </details>
    <div class="section-toolbar world-toolbar">
        <div class="world-tabs">${tab('maps', `Mapas (${world.maps.length})`)}${tab('creatures', `Criaturas (${world.creatures.length})`)}</div>
        <input type="search" id="worldSearch" class="search-input" placeholder="Buscar mapa, criatura, tipo..." value="${esc(state.query)}" oninput="worldSearch(this.value)">
        <button class="btn btn-secondary btn-sm" onclick="worldRefresh()">Actualizar</button>
    </div>
    <div id="worldList"></div>`;
}

function renderList() {
    const el = document.getElementById('worldList');
    const w = state.world;
    if (!el || !w) return;
    if (state.view === 'creatures') {
        const list = filterCreatures(w, state.query);
        el.innerHTML = list.length ? `<div class="table-container"><table class="data-table world-table">
            <thead><tr><th>Criatura</th><th>Tipo</th><th>Nivel</th><th>Vida</th><th>Daño</th><th>Def.</th><th>Esquiva</th><th>Exp.</th><th>Oro</th><th>Dónde aparece</th></tr></thead>
            <tbody>${list.map(c => creatureRowHtml(c, w)).join('')}</tbody></table></div>`
            : `<div class="loading-card">${w.creatures.length ? 'Ninguna criatura coincide' : 'Sin datos de criaturas'}</div>`;
    } else {
        const list = filterMaps(w, state.query);
        el.innerHTML = list.length ? `<div class="world-grid">${list.map(m => mapCardHtml(m, w)).join('')}</div>`
            : '<div class="loading-card">Ningún mapa coincide</div>';
    }
}

async function fetchWorld() {
    const { apiUrl, token } = state.ctx;
    const res = await fetch(`${apiUrl()}/admin/world`, { headers: { 'Authorization': `Bearer ${token()}` } });
    const data = await res.json().catch(() => ({ success: false, message: 'Respuesta no válida' }));
    if (!data.success) throw new Error(data.message || `Error ${res.status}`);
    return data.world;
}

export function initWorldAdmin(ctx) {
    state.ctx = ctx;
    Object.assign(window, {
        worldRefresh: () => loadWorld(),
        worldSetView: (v) => { state.view = v; draw(); },
        worldSearch: (q) => { state.query = q; renderList(); }
    });
}

function draw() {
    const box = document.getElementById('worldBox');
    if (!box || !state.world) return;
    box.innerHTML = render(state.world);
    renderList();
}

export async function loadWorld() {
    const box = document.getElementById('worldBox');
    if (!box) return;
    box.innerHTML = '<div class="loading-card">Cargando mapas y criaturas...</div>';
    try {
        state.world = await fetchWorld();
        state.world.maps.sort(byLevel);
        state.offline = false;
    } catch (e) {
        console.warn('Catálogo del mundo no disponible:', e.message);
        state.world = worldFromLayout();
        state.offline = true;
    }
    draw();
}
