/**
 * Admin: grabaciones de partidas online simuladas.
 * Los vídeos y su informe los genera `node tools/onlineMatch.mjs` en admin/recordings/
 * (manifest.json + <id>.json + <id>-<jugador>.webm) y se sirven como estáticos junto al panel.
 */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BASE = new URL('../recordings/', import.meta.url);

async function getJson(file) {
    const res = await fetch(new URL(file, BASE), { cache: 'no-store' });
    if (!res.ok) throw new Error(`No se pudo leer ${file} (${res.status})`);
    return res.json();
}

export function summarize(report) {
    const s = report?.stats || {};
    const rej = Object.entries(s.attackRejections || {}).map(([k, v]) => `${k}: ${v}`).join(' · ');
    return [
        ['Jugadores', `${report.players} (${(report.roster || []).filter(r => /navegador/.test(r.kind)).length} grabados)`],
        ['Duración', `${report.seconds} s`],
        ['Entraron al juego', s.joined],
        ['Mensajes de chat recibidos', s.chatReceived],
        ['Golpes PvP acertados', s.hits],
        ['Muertes', s.deaths],
        ['Ataques rechazados', rej || '0'],
    ];
}

export async function loadRecordings() {
    const box = document.getElementById('recordingsBox');
    box.innerHTML = '<div class="loading-card">Cargando...</div>';
    try {
        const { recordings = [] } = await getJson('manifest.json');
        if (!recordings.length) { box.innerHTML = '<div class="loading-card">Todavía no hay grabaciones.</div>'; return; }
        const reports = await Promise.all(recordings.map(r => getJson(r.report).catch(() => null)));
        box.innerHTML = recordings.map((r, i) => render(r, reports[i])).join('');
    } catch (e) {
        box.innerHTML = `<div class="loading-card">Error: ${esc(e.message)}</div>`;
    }
}

function render(rec, report) {
    const date = new Date(rec.date).toLocaleString('es-ES');
    const videos = (rec.videos || []).map(v => `
        <figure class="rec-video">
            <video controls preload="metadata" playsinline src="${esc(new URL(v.file, BASE).href)}"></video>
            <figcaption>Pantalla de <strong>${esc(v.player)}</strong></figcaption>
        </figure>`).join('');
    const stats = report ? `<dl class="rec-stats">${summarize(report).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
    const roster = report?.roster ? `<p class="rec-roster">${report.roster.map(p => `${esc(p.name)} <small>(${esc(p.class)}, ${esc(p.kind)})</small>`).join(' · ')}</p>` : '';
    const timeline = report?.timeline ? `<details class="rec-timeline"><summary>Eventos de la partida</summary><ul>${report.timeline
        .filter(t => !/entra en/.test(t.msg)).map(t => `<li><b>${esc(t.t)} s</b> ${esc(t.who)}: ${esc(t.msg)}</li>`).join('')}</ul></details>` : '';
    return `
        <article class="rec-card">
            <h3>${esc(rec.title)} <small>${esc(date)}</small></h3>
            <p class="pvp-help">${esc(rec.description)}</p>
            <div class="rec-videos">${videos}</div>
            ${stats}${roster}${timeline}
        </article>`;
}
