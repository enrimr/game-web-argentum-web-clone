/**
 * Admin: «Contenido». Editor del contenido del juego guardado en la base de datos
 * (calima-online-server: content/ContentStore.js → /api/admin/content).
 * Los ficheros (content/base, src/data, mods) se copian a la BD al arrancar el servidor;
 * lo que se edita aquí se guarda en la BD, se aplica al momento y gana a los ficheros.
 */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Nombre legible de cada colección (las desconocidas se muestran tal cual) */
export const COLLECTION_LABELS = {
    npcTypes: 'Enemigos y animales (servidor)',
    monsters: 'Monstruos (cliente)',
    npcs: 'NPCs',
    items: 'Objetos',
    spells: 'Hechizos',
    classes: 'Clases',
    monsterLoot: 'Botín de monstruos',
    shops: 'Tiendas',
    shopStock: 'Existencias de tiendas',
    sellPrices: 'Precios de venta',
    resources: 'Recursos',
    recipes: 'Recetas',
    spellRules: 'Reglas de hechizos',
    classStats: 'Stats iniciales de clase',
    classSkillMods: 'Modificadores de clase',
    startingKits: 'Equipo inicial',
    bonfires: 'Hogueras'
};

export const STATES = {
    file: { label: 'Fichero', cls: 'cnt-file' },
    edited: { label: 'Editado', cls: 'cnt-edited' },
    added: { label: 'Añadido', cls: 'cnt-added' },
    deleted: { label: 'Borrado', cls: 'cnt-deleted' }
};

const state = { ctx: null, collections: [], collection: 'npcTypes', entries: [], deleted: [], filter: '', selected: null, mode: 'form', draft: null };

/**
 * Formulario para los tipos de NPC del servidor (colección npcTypes). Cada campo es una ruta
 * dentro de la ficha; lo que no sale aquí (puntos de aparición, sonidos…) se conserva tal cual.
 */
export const NPC_FORM = [
    { title: 'General', fields: [
        { path: 'name', label: 'Nombre', type: 'text' },
        { path: 'description', label: 'Descripción', type: 'text', wide: true },
        { path: 'type', label: 'Tipo', type: 'select', options: [['enemy', 'Enemigo'], ['animal', 'Animal'], ['priest', 'Sacerdote']] },
        { path: 'appearance.body', label: 'Dibujo base', type: 'select', number: true, options: [[301, 'Goblin (301)'], [302, 'Araña (302)'], [303, 'Lobo (303)']] },
        { path: 'look', label: 'Dibujo (look, opcional)', type: 'text', placeholder: 'p. ej. dragon' },
        { path: 'isActive', label: 'Activo', type: 'checkbox' }
    ] },
    { title: 'Combate', fields: [
        { path: 'stats.level', label: 'Nivel', type: 'number' },
        { path: 'stats.hp', label: 'Vida', type: 'number' },
        { path: 'stats.minHit', label: 'Golpe mín.', type: 'number' },
        { path: 'stats.maxHit', label: 'Golpe máx.', type: 'number' },
        { path: 'stats.defense', label: 'Defensa', type: 'number' },
        { path: 'stats.magicDefense', label: 'Defensa mágica', type: 'number' },
        { path: 'stats.evasion', label: 'Esquiva', type: 'number' }
    ] },
    { title: 'Recompensas', fields: [
        { path: 'rewards.experience', label: 'Experiencia', type: 'number' },
        { path: 'rewards.gold', label: 'Oro', type: 'number' }
    ] },
    { title: 'Comportamiento', fields: [
        { path: 'behavior.hostile', label: 'Hostil', type: 'checkbox' },
        { path: 'behavior.attackable', label: 'Se puede atacar', type: 'checkbox' },
        { path: 'behavior.movement', label: 'Movimiento', type: 'select', options: [['random', 'Aleatorio'], ['chase', 'Persigue'], ['static', 'Quieto']] },
        { path: 'behavior.movementSpeed', label: 'Pausa al moverse (ms)', type: 'number' },
        { path: 'behavior.attackRange', label: 'Alcance de ataque', type: 'number' },
        { path: 'behavior.chaseRange', label: 'Distancia de persecución', type: 'number' }
    ] },
    { title: 'Habilidades', fields: [
        { path: 'abilities.canPoison', label: 'Envenena', type: 'checkbox' },
        { path: 'abilities.poisonDamage', label: 'Daño de veneno', type: 'number' },
        { path: 'abilities.canParalyze', label: 'Paraliza', type: 'checkbox' }
    ] },
    { title: 'Aparición', fields: [
        { path: 'spawnConfig.respawnTime', label: 'Reaparece tras (ms)', type: 'number' },
        { path: 'spawnConfig.maxInstances', label: 'Máximo a la vez', type: 'number' }
    ] }
];
const FORM_FIELDS = NPC_FORM.flatMap(g => g.fields);
export const hasForm = (collection) => collection === 'npcTypes';

const getPath = (obj, path) => path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    for (const k of keys.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }
    if (value === undefined) delete o[keys.at(-1)]; else o[keys.at(-1)] = value;
}

export function npcFormHtml(data) {
    const d = data && typeof data === 'object' ? data : {};
    const field = (f) => {
        const v = getPath(d, f.path);
        const id = `cntF_${f.path.replace(/\./g, '_')}`;
        const attrs = `id="${id}" data-path="${esc(f.path)}"`;
        if (f.type === 'checkbox') return `<label class="cnt-check"><input type="checkbox" ${attrs}${v ? ' checked' : ''}> ${esc(f.label)}</label>`;
        let input;
        if (f.type === 'select') {
            const opts = [...f.options];
            if (v != null && v !== '' && !opts.some(([o]) => String(o) === String(v))) opts.push([v, String(v)]);
            input = `<select ${attrs}>${opts.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        } else if (f.type === 'number') {
            input = `<input type="number" inputmode="numeric" step="any" ${attrs} value="${esc(v ?? '')}">`;
        } else {
            input = `<input type="text" ${attrs} value="${esc(v ?? '')}"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}>`;
        }
        return `<label class="cnt-field${f.wide ? ' cnt-wide' : ''}" for="${id}"><span>${esc(f.label)}</span>${input}</label>`;
    };
    return `<div class="cnt-form">${NPC_FORM.map(g => `<fieldset class="cnt-group"><legend>${esc(g.title)}</legend><div class="cnt-grid">${g.fields.map(field).join('')}</div></fieldset>`).join('')}</div>`;
}

/**
 * Aplica los valores del formulario ({ ruta: valor }) sobre la ficha base sin perder lo demás.
 * @returns {{ data } | { error }}
 */
export function applyNpcForm(base, values) {
    const data = structuredClone(base && typeof base === 'object' ? base : {});
    for (const f of FORM_FIELDS) {
        if (!(f.path in values)) continue;
        const raw = values[f.path];
        if (f.type === 'checkbox') { setPath(data, f.path, !!raw); continue; }
        const text = String(raw ?? '').trim();
        if (text === '') {
            if (f.path === 'name') return { error: 'El nombre es obligatorio' };
            setPath(data, f.path, undefined);
            continue;
        }
        if (f.type === 'number' || f.number) {
            const n = Number(text);
            if (!Number.isFinite(n)) return { error: `«${f.label}» debe ser un número` };
            if (n < 0) return { error: `«${f.label}» no puede ser negativo` };
            setPath(data, f.path, n);
        } else setPath(data, f.path, text);
    }
    if (data.stats && typeof data.stats.hp === 'number') data.stats.maxHp = data.stats.hp;
    if (data.stats && data.stats.minHit > data.stats.maxHit) return { error: 'El golpe mínimo no puede ser mayor que el máximo' };
    return { data };
}

function readForm(el) {
    const values = {};
    el.querySelectorAll('.cnt-form [data-path]').forEach(input => {
        values[input.dataset.path] = input.type === 'checkbox' ? input.checked : input.value;
    });
    return values;
}

/** Texto con el que se busca y se muestra cada entrada */
export function entryLabel(entry) {
    const d = entry.data;
    const name = d && typeof d === 'object' ? (d.name || d.result || d.title || '') : String(d);
    return name ? `${entry.id} · ${name}` : entry.id;
}

export function filterEntries(entries, filter) {
    const q = String(filter || '').trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(e => entryLabel(e).toLowerCase().includes(q));
}

/** Lee el JSON del editor; devuelve { data } o { error } */
export function parseEditor(text) {
    try { return { data: JSON.parse(text) }; } catch (err) { return { error: `JSON no válido: ${err.message}` }; }
}

export function initContentAdmin(ctx) { state.ctx = ctx; }

async function api(path, opts = {}) {
    const res = await fetch(`${state.ctx.apiUrl()}/admin/content${path}`, {
        ...opts,
        headers: { 'Authorization': `Bearer ${state.ctx.token()}`, 'Content-Type': 'application/json', ...(opts.headers || {}) }
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.success === false) throw new Error(body.message || `HTTP ${res.status}`);
    return body;
}

const box = () => document.getElementById('contentBox');
const notify = (msg, type) => state.ctx.notify?.(msg, type);

export async function loadContent() {
    const el = box();
    if (!el) return;
    el.innerHTML = '<div class="loading-card">Cargando...</div>';
    try {
        const list = await api('');
        state.collections = list.collections;
        if (!state.collections.some(c => c.name === state.collection)) state.collection = state.collections[0]?.name;
        state.synced = list.synced;
        await loadCollection(state.collection);
    } catch (err) {
        el.innerHTML = `<div class="error-card">No se pudo cargar el contenido: ${esc(err.message)}</div>`;
    }
}

async function loadCollection(name) {
    const data = await api(`/${encodeURIComponent(name)}`);
    state.collection = name;
    state.entries = data.entries;
    state.deleted = data.deleted;
    if (state.selected && !state.entries.some(e => e.id === state.selected)) state.selected = null;
    render();
}

export function listHtml(entries, deleted, selected) {
    const rows = entries.map(e => {
        const st = STATES[e.state] || STATES.file;
        return `<button type="button" class="cnt-row${e.id === selected ? ' active' : ''}" data-id="${esc(e.id)}">
            <span class="cnt-name">${esc(entryLabel(e))}</span><span class="cnt-badge ${st.cls}">${st.label}</span></button>`;
    }).join('');
    const del = deleted.map(id => `<button type="button" class="cnt-row cnt-row-deleted" data-id="${esc(id)}" data-deleted="1">
            <span class="cnt-name">${esc(id)}</span><span class="cnt-badge cnt-deleted">Borrado</span></button>`).join('');
    return rows + del || '<div class="empty-state">Sin resultados</div>';
}

function render() {
    const el = box();
    const options = state.collections.map(c => `<option value="${esc(c.name)}"${c.name === state.collection ? ' selected' : ''}>${esc(COLLECTION_LABELS[c.name] || c.name)} (${c.count}${c.edited ? ` · ${c.edited} cambios` : ''})</option>`).join('');
    const shown = filterEntries(state.entries, state.filter);
    const deleted = filterEntries(state.deleted.map(id => ({ id })), state.filter).map(e => e.id);
    el.innerHTML = `
        <p class="cnt-help">El contenido se define en ficheros y se copia a la base de datos al arrancar el servidor.
        Lo que cambies aquí se guarda en la base de datos, se aplica al momento y se mantiene aunque se actualicen los ficheros.
        «Restablecer» vuelve al valor del fichero.${state.synced ? '' : ' <strong>El servidor aún no ha sincronizado con la base de datos: no se puede guardar.</strong>'}</p>
        <div class="cnt-toolbar">
            <select id="cntCollection" aria-label="Colección">${options}</select>
            <input id="cntFilter" type="search" placeholder="Buscar…" value="${esc(state.filter)}" aria-label="Buscar">
            <button type="button" id="cntNew" class="btn btn-sm btn-primary">Nueva</button>
        </div>
        <div class="cnt-layout">
            <div class="cnt-list" id="cntList">${listHtml(shown, deleted, state.selected)}</div>
            <div class="cnt-editor" id="cntEditor">${editorHtml()}</div>
        </div>`;
    el.querySelector('#cntCollection').onchange = (e) => { state.selected = null; state.filter = ''; state.creating = false; state.draft = null; loadCollection(e.target.value).catch(err => notify(err.message, 'error')); };
    el.querySelector('#cntFilter').oninput = (e) => {
        state.filter = e.target.value;
        el.querySelector('#cntList').innerHTML = listHtml(filterEntries(state.entries, state.filter),
            filterEntries(state.deleted.map(id => ({ id })), state.filter).map(x => x.id), state.selected);
    };
    el.querySelector('#cntList').onclick = (e) => {
        const row = e.target.closest('.cnt-row');
        if (!row) return;
        state.selected = row.dataset.id;
        state.creating = false;
        state.draft = null;
        render();
        document.getElementById('cntEditor')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    el.querySelector('#cntNew').onclick = () => { state.selected = null; state.creating = true; state.draft = null; render(); };
    bindEditor(el);
}

const useForm = () => hasForm(state.collection) && state.mode === 'form';

/** Cuerpo del editor: formulario (npcTypes) o JSON, con pestañas para cambiar */
function bodyHtml(data) {
    if (state.draft !== null) data = state.draft;
    const tabs = hasForm(state.collection) ? `<div class="cnt-tabs" role="tablist">
            <button type="button" role="tab" class="cnt-tab${useForm() ? ' active' : ''}" data-mode="form" aria-selected="${useForm()}">Formulario</button>
            <button type="button" role="tab" class="cnt-tab${useForm() ? '' : ' active'}" data-mode="json" aria-selected="${!useForm()}">JSON</button></div>` : '';
    return tabs + (useForm() ? npcFormHtml(data) : `<textarea id="cntJson" spellcheck="false">${esc(JSON.stringify(data, null, 2))}</textarea>`);
}

function newEntryTemplate() {
    const sample = state.entries.find(e => e.data && typeof e.data === 'object');
    if (!sample) return {};
    if (!hasForm(state.collection)) return sample.data;
    const t = structuredClone(sample.data);
    t.name = ''; t.description = ''; delete t.look;
    if (t.spawnConfig) t.spawnConfig.spawnMaps = [];
    return t;
}

function editorHtml() {
    if (state.creating) {
        return `<label class="cnt-label">Id de la nueva entrada<input id="cntNewId" type="text" placeholder="${hasForm(state.collection) ? 'p. ej. 40' : 'p. ej. 40 o MAGIC_BREAD'}"></label>
            ${bodyHtml(newEntryTemplate())}
            <div class="cnt-actions"><button type="button" id="cntSave" class="btn btn-primary">Crear</button></div>`;
    }
    const entry = state.entries.find(e => e.id === state.selected);
    if (!entry) {
        if (state.deleted.includes(state.selected)) {
            return `<h3 class="cnt-title">${esc(state.selected)}</h3><p>Borrado desde el admin.</p>
                <div class="cnt-actions"><button type="button" id="cntReset" class="btn btn-secondary">Restablecer desde el fichero</button></div>`;
        }
        return '<div class="empty-state">Elige una entrada para editarla</div>';
    }
    const st = STATES[entry.state] || STATES.file;
    return `<h3 class="cnt-title">${esc(entryLabel(entry))} <span class="cnt-badge ${st.cls}">${st.label}</span></h3>
        ${bodyHtml(entry.data)}
        <div class="cnt-actions">
            <button type="button" id="cntSave" class="btn btn-primary">Guardar</button>
            ${entry.state !== 'file' ? '<button type="button" id="cntReset" class="btn btn-secondary">Restablecer</button>' : ''}
            <button type="button" id="cntDelete" class="btn btn-danger">Borrar</button>
        </div>`;
}

function bindEditor(el) {
    const col = () => `/${encodeURIComponent(state.collection)}`;
    const run = async (fn, okMsg) => {
        try { await fn(); state.draft = null; notify(okMsg, 'success'); await loadContent(); } catch (err) { notify(err.message, 'error'); }
    };
    const baseData = () => state.creating ? newEntryTemplate() : state.entries.find(e => e.id === state.selected)?.data;
    /** Ficha que hay ahora mismo en el editor (formulario o JSON) */
    const current = () => {
        if (el.querySelector('.cnt-form')) return applyNpcForm(state.draft ?? baseData(), readForm(el));
        return parseEditor(el.querySelector('#cntJson').value);
    };
    el.querySelectorAll('.cnt-tab').forEach(tab => tab.onclick = () => {
        if (tab.dataset.mode === state.mode) return;
        const parsed = current();
        if (parsed.error) return notify(parsed.error, 'error');
        const newId = el.querySelector('#cntNewId')?.value;
        state.draft = parsed.data;
        state.mode = tab.dataset.mode;
        el.querySelector('#cntEditor').innerHTML = editorHtml();
        if (newId) el.querySelector('#cntNewId').value = newId;
        bindEditor(el);
    });
    const save = el.querySelector('#cntSave');
    if (save) save.onclick = () => {
        const parsed = current();
        if (parsed.error) return notify(parsed.error, 'error');
        const id = state.creating ? el.querySelector('#cntNewId').value.trim() : state.selected;
        if (!id) return notify('Pon un id', 'error');
        run(async () => {
            await api(`${col()}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ data: parsed.data }) });
            state.selected = id; state.creating = false; state.draft = null;
        }, 'Guardado en la base de datos');
    };
    const reset = el.querySelector('#cntReset');
    if (reset) reset.onclick = () => run(() => api(`${col()}/${encodeURIComponent(state.selected)}/reset`, { method: 'POST' }), 'Restablecido al valor del fichero');
    const del = el.querySelector('#cntDelete');
    if (del) del.onclick = () => {
        if (!confirm(`¿Borrar «${state.selected}»?`)) return;
        run(() => api(`${col()}/${encodeURIComponent(state.selected)}`, { method: 'DELETE' }), 'Borrado');
    };
}
