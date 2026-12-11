/**
 * Admin: bots del multijugador (generados por el servidor).
 * Crear, editar (vida, nivel, equipo...), resucitar, cargar en un mapa, retirar y borrar.
 * API: /api/admin/bots
 */
import { ITEM_TYPES } from '../../js/systems/ItemTypes.js';
import { itemIcon, uiIcon, characterIcon } from './adminIcons.js';

// Huecos de equipo del bot -> `slot` de ItemTypes
export const BOT_EQUIP_SLOTS = [
    { key: 'weapon', label: 'Arma', slot: 'weapon' },
    { key: 'shield', label: 'Escudo', slot: 'shield' },
    { key: 'helmet', label: 'Casco', slot: 'head' },
    { key: 'armor', label: 'Armadura', slot: 'body' }
];
const CLASSES = ['guerrero', 'mago', 'arquero', 'clerigo', 'asesino', 'paladin', 'bardo', 'pirata'];
const RACES = { human: 'Humano', dwarf: 'Enano', creature: 'Criatura' };
const FACTIONS = ['ciudadano', 'criminal', 'armada', 'caos', 'neutral'];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function itemsForSlot(slot) {
    return Object.entries(ITEM_TYPES).filter(([, it]) => it.slot === slot);
}

const state = { bots: [], maps: [], ctx: null };

async function api(path, method = 'GET', body) {
    const { apiUrl, token } = state.ctx;
    const res = await fetch(`${apiUrl()}/admin/bots${path}`, {
        method,
        headers: { 'Authorization': `Bearer ${token()}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({ success: false, message: 'Respuesta no válida' }));
    if (!data.success) throw new Error(data.message || `Error ${res.status}`);
    return data;
}

export function initBotsAdmin(ctx) {
    state.ctx = ctx;
    Object.assign(window, {
        botNew: () => showBotForm(null),
        botEdit: (id) => showBotForm(state.bots.find(b => b.id === id)),
        botSave, botResurrect, botToggle, botDelete, botMove,
        botMoveForm: (id) => showMoveForm(state.bots.find(b => b.id === id))
    });
}

export async function loadBots() {
    const grid = document.getElementById('botsGrid');
    grid.innerHTML = '<div class="loading-card">Cargando bots...</div>';
    try {
        const data = await api('');
        state.bots = data.bots || [];
        state.maps = data.maps || [];
        renderBots();
    } catch (e) {
        grid.innerHTML = `<div class="loading-card">Error: ${esc(e.message)}</div>`;
    }
}

function renderBots() {
    const grid = document.getElementById('botsGrid');
    const alive = state.bots.filter(b => b.isAlive).length;
    document.getElementById('botsSummary').innerHTML =
        `Total: <strong>${state.bots.length}</strong> | En juego: <strong>${state.bots.filter(b => b.active).length}</strong> | Vivos: <strong>${alive}</strong>`;
    if (!state.bots.length) {
        grid.innerHTML = '<div class="loading-card">No hay bots. Pulsa «Nuevo bot» para meter uno en el juego.</div>';
        return;
    }
    grid.innerHTML = state.bots.map(b => {
        const equip = BOT_EQUIP_SLOTS.map(s => b.equipment?.[s.key]).filter(Boolean)
            .map(id => `<span class="bot-equip" title="${esc(ITEM_TYPES[id]?.name || id)}">${itemIcon(id, 20)}</span>`).join('');
        const hpPct = Math.round((b.hp / Math.max(1, b.maxHp)) * 100);
        return `
        <div class="online-player-card bot-card ${b.isAlive ? '' : 'ghost'} ${b.active ? '' : 'inactive'}" data-bot="${esc(b.id)}">
            <h4>${characterIcon(b.race, 24)} ${esc(b.name)} ${uiIcon(b.isAlive ? 'alive' : 'dead', 18)}</h4>
            <div class="player-details">
                <p><strong>Nivel:</strong> ${b.level} · ${esc(b.class)}</p>
                <p><strong>Mapa:</strong> ${esc(b.map)} (${b.x}, ${b.y})</p>
                <p><strong>HP:</strong> ${b.hp}/${b.maxHp}</p>
                <div class="bot-hp"><div style="width:${hpPct}%"></div></div>
                <p><strong>Estado:</strong> ${b.active ? (b.isAlive ? 'En juego' : 'Fantasma') : 'Retirado'} · ${b.behavior === 'wander' ? 'Pasea' : 'Quieto'}</p>
                <p class="icon-line"><strong>Equipo:</strong> ${equip || '<span class="muted">nada</span>'}</p>
            </div>
            <div class="bot-actions">
                <button class="btn btn-sm btn-warning" onclick="botEdit('${esc(b.id)}')">Editar</button>
                <button class="btn btn-sm btn-primary" onclick="botMoveForm('${esc(b.id)}')">Mapa</button>
                ${b.isAlive ? '' : `<button class="btn btn-sm btn-success" onclick="botResurrect('${esc(b.id)}')">Resucitar</button>`}
                <button class="btn btn-sm btn-secondary" onclick="botToggle('${esc(b.id)}')">${b.active ? 'Retirar' : 'Meter'}</button>
                <button class="btn btn-sm btn-danger" onclick="botDelete('${esc(b.id)}')">Borrar</button>
            </div>
        </div>`;
    }).join('');
}

const opt = (v, label, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(label)}</option>`;
const mapOptions = (sel) => (state.maps.length ? state.maps : [sel || 'newbie_city']).map(m => opt(m, m, sel)).join('');

function showBotForm(bot) {
    const b = bot || { name: '', class: 'guerrero', race: 'human', faction: 'ciudadano', level: 1, hp: 100, maxHp: 100, equipment: {}, map: 'newbie_city', behavior: 'wander', active: true };
    const equipFields = BOT_EQUIP_SLOTS.map(s => `
        <div class="form-group">
            <label>${itemIcon(itemsForSlot(s.slot)[0]?.[0], 18)} ${s.label}</label>
            <select id="botEq_${s.key}">
                ${opt('', '— Nada —', b.equipment?.[s.key] || '')}
                ${itemsForSlot(s.slot).map(([id, it]) => opt(id, it.name, b.equipment?.[s.key])).join('')}
            </select>
        </div>`).join('');
    document.getElementById('modalContent').innerHTML = `
        <h2>${bot ? `Editar bot: ${esc(bot.name)}` : 'Nuevo bot'}</h2>
        <form id="botForm" class="bot-form" onsubmit="event.preventDefault(); botSave(${bot ? `'${esc(bot.id)}'` : 'null'})">
            <div class="form-group"><label>Nombre</label><input id="botName" maxlength="24" required value="${esc(b.name)}"></div>
            <div class="bot-form-row">
                <div class="form-group"><label>Clase</label><select id="botClass">${CLASSES.map(c => opt(c, c, b.class)).join('')}</select></div>
                <div class="form-group"><label>Raza</label><select id="botRace">${Object.entries(RACES).map(([k, v]) => opt(k, v, b.race)).join('')}</select></div>
            </div>
            <div class="bot-form-row">
                <div class="form-group"><label>Nivel</label><input id="botLevel" type="number" min="1" max="100" value="${b.level}"></div>
                <div class="form-group"><label>Facción</label><select id="botFaction">${FACTIONS.map(f => opt(f, f, b.faction)).join('')}</select></div>
            </div>
            <div class="bot-form-row">
                <div class="form-group"><label>${uiIcon('alive', 16)} Vida</label><input id="botHp" type="number" min="0" value="${b.hp}"></div>
                <div class="form-group"><label>Vida máx.</label><input id="botMaxHp" type="number" min="1" value="${b.maxHp}"></div>
            </div>
            <h3>${uiIcon('equipment', 18)} Equipamiento</h3>
            <div class="bot-form-row bot-form-wrap">${equipFields}</div>
            <div class="bot-form-row">
                <div class="form-group"><label>Comportamiento</label><select id="botBehavior">${opt('wander', 'Pasea', b.behavior)}${opt('idle', 'Quieto', b.behavior)}</select></div>
                ${bot ? '' : `<div class="form-group"><label>${uiIcon('map', 16)} Mapa</label><select id="botMap">${mapOptions(b.map)}</select></div>`}
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn btn-primary">${bot ? 'Guardar' : 'Crear y meter en el juego'}</button>
            </div>
        </form>`;
    state.ctx.showModal();
}

function showMoveForm(bot) {
    document.getElementById('modalContent').innerHTML = `
        <h2>${uiIcon('map', 22)} Cargar «${esc(bot.name)}» en un mapa</h2>
        <form class="bot-form" onsubmit="event.preventDefault(); botMove('${esc(bot.id)}')">
            <div class="form-group"><label>Mapa</label><select id="botMoveMap">${mapOptions(bot.map)}</select></div>
            <div class="bot-form-row">
                <div class="form-group"><label>X (opcional)</label><input id="botMoveX" type="number" min="0" placeholder="aleatoria"></div>
                <div class="form-group"><label>Y (opcional)</label><input id="botMoveY" type="number" min="0" placeholder="aleatoria"></div>
            </div>
            <small class="muted">Si la casilla no es caminable se elige una al azar del mapa.</small>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn btn-primary">Cargar en el mapa</button>
            </div>
        </form>`;
    state.ctx.showModal();
}

const val = (id) => document.getElementById(id)?.value;

async function run(fn, okMsg) {
    try {
        await fn();
        state.ctx.notify(okMsg, 'success');
        window.closeModal?.();
        await loadBots();
    } catch (e) {
        state.ctx.notify(e.message, 'error');
    }
}

async function botSave(id) {
    const body = {
        name: val('botName'), class: val('botClass'), race: val('botRace'), faction: val('botFaction'),
        level: Number(val('botLevel')), hp: Number(val('botHp')), maxHp: Number(val('botMaxHp')),
        behavior: val('botBehavior'),
        equipment: Object.fromEntries(BOT_EQUIP_SLOTS.map(s => [s.key, val(`botEq_${s.key}`) || null]))
    };
    if (!id) body.map = val('botMap');
    await run(() => id ? api(`/${id}`, 'PUT', body) : api('', 'POST', body), id ? 'Bot actualizado' : 'Bot creado');
}

async function botMove(id) {
    const x = val('botMoveX'), y = val('botMoveY');
    const body = { map: val('botMoveMap') };
    if (x !== '' && y !== '') Object.assign(body, { x: Number(x), y: Number(y) });
    await run(() => api(`/${id}/teleport`, 'POST', body), 'Bot cargado en el mapa');
}

const botResurrect = (id) => run(() => api(`/${id}/resurrect`, 'POST'), 'Bot resucitado');
const botToggle = (id) => {
    const b = state.bots.find(x => x.id === id);
    return run(() => api(`/${id}`, 'PUT', { active: !b.active }), b.active ? 'Bot retirado del juego' : 'Bot de vuelta en el juego');
};
const botDelete = (id) => {
    const b = state.bots.find(x => x.id === id);
    if (!confirm(`¿Borrar el bot «${b?.name}»?`)) return;
    return run(() => api(`/${id}`, 'DELETE'), 'Bot borrado');
};
