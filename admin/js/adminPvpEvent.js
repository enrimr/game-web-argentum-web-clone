/**
 * Admin: evento «todos contra todos». Las ciudades son zona segura para todos los jugadores;
 * solo un admin o moderador puede abrirlas al PvP durante un tiempo (sin criminalidad).
 * API: /api/admin/pvp-event (GET estado · POST {minutes, maps?} · DELETE terminar)
 */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { ctx: null, timer: null };

async function api(method = 'GET', body) {
    const { apiUrl, token } = state.ctx;
    const res = await fetch(`${apiUrl()}/admin/pvp-event`, {
        method,
        headers: { 'Authorization': `Bearer ${token()}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({ success: false, message: 'Respuesta no válida' }));
    if (!data.success) throw new Error(data.message || `Error ${res.status}`);
    return data;
}

export function formatRemaining(endsAt, now = Date.now()) {
    const s = Math.max(0, Math.round((endsAt - now) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function initPvpEventAdmin(ctx) {
    state.ctx = ctx;
    Object.assign(window, { pvpEventStart, pvpEventStop });
}

export async function loadPvpEvent() {
    const box = document.getElementById('pvpEventBox');
    box.innerHTML = '<div class="loading-card">Cargando...</div>';
    try {
        render(await api());
    } catch (e) {
        box.innerHTML = `<div class="loading-card">Error: ${esc(e.message)}</div>`;
    }
}

function render({ event, cities = [] }) {
    clearInterval(state.timer);
    const box = document.getElementById('pvpEventBox');
    const status = event?.active
        ? `<div class="pvp-status on">⚔️ Activo en <b>${esc(event.maps ? event.maps.join(', ') : 'todas las ciudades')}</b>
             · lo activó ${esc(event.startedBy)} · quedan <b id="pvpRemaining">${formatRemaining(event.endsAt)}</b></div>
           <button class="btn btn-danger" onclick="pvpEventStop()">Terminar evento</button>`
        : `<div class="pvp-status">🛡️ Sin evento: en las ciudades nadie puede atacar a otros jugadores.</div>`;
    box.innerHTML = `
        <div class="pvp-card">
            <p class="pvp-help">Mientras dure el evento se puede pelear entre jugadores en las ciudades elegidas
               y no se gana criminalidad. Al terminar, las ciudades vuelven a ser zona segura.</p>
            ${status}
            <form class="bot-form" onsubmit="event.preventDefault(); pvpEventStart(this)">
                <h3>${event?.active ? 'Cambiar evento' : 'Activar evento'}</h3>
                <div class="bot-form-row">
                    <div class="form-group">
                        <label for="pvpMinutes">Duración (minutos)</label>
                        <input id="pvpMinutes" name="minutes" type="number" min="1" max="240" value="30" required>
                    </div>
                </div>
                <label>Ciudades (ninguna marcada = todas)</label>
                <div class="pvp-cities">
                    ${cities.map(c => `<label class="pvp-city"><input type="checkbox" name="maps" value="${esc(c)}"
                        ${event?.maps?.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('') || '<em>No hay ciudades</em>'}
                </div>
                <button class="btn btn-primary" type="submit">⚔️ ${event?.active ? 'Actualizar' : 'Activar'} todos contra todos</button>
            </form>
        </div>`;
    if (event?.active) {
        state.timer = setInterval(() => {
            const el = document.getElementById('pvpRemaining');
            if (!el) return clearInterval(state.timer);
            el.textContent = formatRemaining(event.endsAt);
            if (Date.now() >= event.endsAt) loadPvpEvent();
        }, 1000);
    }
}

async function pvpEventStart(form) {
    const minutes = Number(form.minutes.value);
    const maps = [...form.querySelectorAll('input[name="maps"]:checked')].map(i => i.value);
    try {
        render(await api('POST', { minutes, maps }));
        state.ctx.notify('Evento todos contra todos activado', 'success');
    } catch (e) {
        state.ctx.notify(e.message, 'error');
    }
}

async function pvpEventStop() {
    if (!confirm('¿Terminar el evento? Las ciudades volverán a ser zona segura.')) return;
    try {
        render(await api('DELETE'));
        state.ctx.notify('Evento terminado', 'success');
    } catch (e) {
        state.ctx.notify(e.message, 'error');
    }
}
