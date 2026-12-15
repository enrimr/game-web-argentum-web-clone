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

const state = { ctx: null, collections: [], collection: 'npcTypes', entries: [], deleted: [], filter: '', selected: null };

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
    el.querySelector('#cntCollection').onchange = (e) => { state.selected = null; state.filter = ''; loadCollection(e.target.value).catch(err => notify(err.message, 'error')); };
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
        render();
        document.getElementById('cntEditor')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    el.querySelector('#cntNew').onclick = () => { state.selected = null; state.creating = true; render(); };
    bindEditor(el);
}

function editorHtml() {
    if (state.creating) {
        const sample = state.entries.find(e => e.data && typeof e.data === 'object');
        return `<label class="cnt-label">Id de la nueva entrada<input id="cntNewId" type="text" placeholder="p. ej. 40 o MAGIC_BREAD"></label>
            <textarea id="cntJson" spellcheck="false">${esc(JSON.stringify(sample ? sample.data : {}, null, 2))}</textarea>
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
        <textarea id="cntJson" spellcheck="false">${esc(JSON.stringify(entry.data, null, 2))}</textarea>
        <div class="cnt-actions">
            <button type="button" id="cntSave" class="btn btn-primary">Guardar</button>
            ${entry.state !== 'file' ? '<button type="button" id="cntReset" class="btn btn-secondary">Restablecer</button>' : ''}
            <button type="button" id="cntDelete" class="btn btn-danger">Borrar</button>
        </div>`;
}

function bindEditor(el) {
    const col = () => `/${encodeURIComponent(state.collection)}`;
    const run = async (fn, okMsg) => {
        try { await fn(); notify(okMsg, 'success'); await loadContent(); } catch (err) { notify(err.message, 'error'); }
    };
    const save = el.querySelector('#cntSave');
    if (save) save.onclick = () => {
        const parsed = parseEditor(el.querySelector('#cntJson').value);
        if (parsed.error) return notify(parsed.error, 'error');
        const id = state.creating ? el.querySelector('#cntNewId').value.trim() : state.selected;
        if (!id) return notify('Pon un id', 'error');
        run(async () => {
            await api(`${col()}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ data: parsed.data }) });
            state.selected = id; state.creating = false;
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
