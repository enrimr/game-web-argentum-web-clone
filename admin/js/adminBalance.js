/**
 * Admin: «Balanceo». Resumen de la simulación de combates del servidor
 * (calima-online-server: systems/BalanceReport.js → GET /api/admin/balance).
 * Todos los monstruos contra un jugador de varios niveles con cada arma y hechizo,
 * diagnóstico a nivel de diseño de cada zona y progresión de cada clase.
 */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { ctx: null, report: null, loadout: 'SWORD', metric: 'hits' };

export const VERDICTS = {
    easy: { label: 'Demasiado fácil', cls: 'bal-easy' },
    ok: { label: 'Equilibrado', cls: 'bal-ok' },
    slow: { label: 'Muy lento', cls: 'bal-slow' },
    hard: { label: 'Muy difícil', cls: 'bal-hard' }
};

export const METRICS = {
    hits: { label: 'Golpes para matar', unit: '' },
    seconds: { label: 'Segundos de combate', unit: ' s' },
    loss: { label: 'Vida perdida', unit: '%' },
    win: { label: 'Victorias', unit: '%' }
};

/** Color de una celda del mapa de calor según la métrica (los mismos umbrales que el servidor). */
export function cellClass(metric, v, targets = { minHits: 4, maxHits: 12, minLossPct: 15, maxLossPct: 50 }) {
    if (metric === 'hits') return v < 2 ? 'bal-h0' : v < targets.minHits ? 'bal-easy' : v <= targets.maxHits ? 'bal-ok' : 'bal-slow';
    if (metric === 'seconds') return v < 3 ? 'bal-h0' : v < 5 ? 'bal-easy' : v <= 18 ? 'bal-ok' : 'bal-slow';
    if (metric === 'loss') return v < 5 ? 'bal-h0' : v < targets.minLossPct ? 'bal-easy' : v <= targets.maxLossPct ? 'bal-ok' : 'bal-hard';
    return v >= 100 ? 'bal-ok' : v >= 50 ? 'bal-slow' : 'bal-hard';
}

/** Frases de resumen para el administrador. */
export function insights(report) {
    const out = [];
    const normal = report.atDesign.filter(m => !m.boss && !m.hardZone);
    const easy = normal.filter(m => m.sword.verdict === 'easy');
    if (easy.length) out.push(`${easy.length} monstruo(s) caen demasiado rápido a su nivel con Espada: ${easy.map(m => `${m.name} (${m.sword.hits} golpes)`).join(', ')}.`);
    const hard = report.atDesign.filter(m => m.sword.verdict === 'hard');
    if (hard.length) out.push(`Muy difíciles en solitario a su nivel: ${hard.map(m => `${m.name} (${m.sword.loss}% de vida, gana ${m.sword.win}%)`).join(', ')}.`);
    const s = report.summary;
    if (s.earlyAvgHits != null) out.push(`Niveles 1-5: de media ${s.earlyAvgHits} golpes por monstruo y ${s.earlyAvgLoss}% de vida perdida (objetivo ${report.targets.minHits}-${report.targets.maxHits} golpes y ${report.targets.minLossPct}-${report.targets.maxLossPct}%).`);
    const times = report.classes.filter(c => c.hoursToTarget != null);
    if (times.length) {
        const fast = times.reduce((a, b) => (b.hoursToTarget < a.hoursToTarget ? b : a));
        const slow = times.reduce((a, b) => (b.hoursToTarget > a.hoursToTarget ? b : a));
        out.push(`Subir al nivel 28: de ${fast.hoursToTarget} h (${fast.cls}) a ${slow.hoursToTarget} h (${slow.cls}).`);
    }
    if (!easy.length && !hard.filter(m => !m.boss && !m.hardZone).length) out.push('Todas las zonas normales están dentro de los objetivos.');
    return out;
}

async function fetchReport(refresh) {
    const { apiUrl, token } = state.ctx;
    const res = await fetch(`${apiUrl()}/admin/balance${refresh ? '?refresh=1' : ''}`, { headers: { 'Authorization': `Bearer ${token()}` } });
    const data = await res.json().catch(() => ({ success: false, message: 'Respuesta no válida' }));
    if (!data.success) throw new Error(data.message || `Error ${res.status}`);
    return data.report;
}

export function initBalanceAdmin(ctx) {
    state.ctx = ctx;
    Object.assign(window, {
        balanceRefresh: () => loadBalance(true),
        balanceSetLoadout: (v) => { state.loadout = v; renderHeatmap(); },
        balanceSetMetric: (v) => { state.metric = v; renderHeatmap(); }
    });
}

export async function loadBalance(refresh = false) {
    const box = document.getElementById('balanceBox');
    if (!box) return;
    box.innerHTML = '<div class="loading-card">Simulando combates...</div>';
    try {
        state.report = await fetchReport(refresh);
        box.innerHTML = render(state.report);
        renderHeatmap();
    } catch (e) {
        box.innerHTML = `<div class="loading-card">Error: ${esc(e.message)}</div>`;
    }
}

const badge = (v) => `<span class="bal-badge ${VERDICTS[v]?.cls || ''}">${esc(VERDICTS[v]?.label || v)}</span>`;

export function render(r) {
    const counts = r.summary.verdicts || {};
    const cards = ['easy', 'ok', 'slow', 'hard'].map(v => `<div class="bal-card ${VERDICTS[v].cls}">
        <div class="bal-card-value">${counts[v] || 0}</div><div class="bal-card-label">${VERDICTS[v].label}</div></div>`).join('');
    const pm = r.rules.playerMelee;
    const rows = r.atDesign.map(m => `<tr>
        <td>${esc(m.name)}${m.boss ? ' <small>(jefe)</small>' : ''}${m.hardZone ? ' <small>(isla)</small>' : ''}</td>
        <td class="num">${m.designLevel}</td><td class="num">${m.hp}</td>
        <td class="num">${m.sword.hits}</td><td class="num">${m.sword.seconds} s</td><td class="num">${m.sword.loss}%</td>
        <td>${badge(m.sword.verdict)}</td>
        <td class="num">${m.magicArrow.hits}</td><td class="num">${m.magicArrow.loss}%</td><td>${badge(m.magicArrow.verdict)}</td></tr>`).join('');
    const classRows = r.classes.map(c => `<tr><td>${esc(c.cls)}</td><td>${esc(c.style)}</td><td class="num">${c.hp1}</td>
        <td class="num">${c.minutesTo5 ?? '-'}</td><td class="num">${c.minutesTo10 ?? '-'}</td><td class="num">${c.hoursToTarget ?? '-'}</td>
        <td class="num">${c.deaths}</td><td class="bal-small">${c.killsPerLevel.join(' · ')}</td></tr>`).join('');
    const options = r.loadouts.map(l => `<option value="${esc(l.id)}"${l.id === state.loadout ? ' selected' : ''}>${esc(l.name)}${l.kind === 'spell' ? ' (hechizo)' : ''}</option>`).join('');
    const metrics = Object.entries(METRICS).map(([k, m]) => `<option value="${k}"${k === state.metric ? ' selected' : ''}>${m.label}</option>`).join('');
    return `
    <div class="bal-head">
        <div class="bal-cards">${cards}</div>
        <button class="btn btn-secondary btn-sm" onclick="balanceRefresh()">Volver a simular</button>
    </div>
    <ul class="bal-insights">${insights(r).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="bal-note">Reglas del servidor: golpe ${pm.min}-${pm.max} + ${pm.perLevel}/nivel + bonus del arma, cada ${r.rules.playerAttackEverySeconds} s;
        los monstruos pegan cada ${r.rules.npcAttackEverySeconds} s. ${esc(r.rules.notes)} ${r.fightsPerCell} combates por casilla ·
        generado ${esc(new Date(r.generatedAt).toLocaleString('es-ES'))} en ${r.ms} ms.</p>

    <h3 class="bal-title">Cada monstruo en su zona (jugador de su nivel de diseño)</h3>
    <div class="table-container"><table class="data-table bal-table">
        <thead><tr><th>Monstruo</th><th>Nivel</th><th>Vida</th><th colspan="4">Guerrero con Espada</th><th colspan="3">Mago con Flecha mágica</th></tr>
        <tr><th></th><th></th><th></th><th>Golpes</th><th>Tiempo</th><th>Vida perdida</th><th>Veredicto</th><th>Golpes</th><th>Vida perdida</th><th>Veredicto</th></tr></thead>
        <tbody>${rows}</tbody></table></div>

    <h3 class="bal-title">Todos los monstruos por nivel del jugador</h3>
    <div class="bal-controls">
        <label>Arma / hechizo <select id="balanceLoadout" onchange="balanceSetLoadout(this.value)">${options}</select></label>
        <label>Métrica <select id="balanceMetric" onchange="balanceSetMetric(this.value)">${metrics}</select></label>
    </div>
    <div class="table-container" id="balanceHeatmap"></div>

    <h3 class="bal-title">Partida completa por clase (hasta nivel 28, con su kit y comprando equipo)</h3>
    <div class="table-container"><table class="data-table bal-table">
        <thead><tr><th>Clase</th><th>Estilo</th><th>Vida niv. 1</th><th>Min. a niv. 5</th><th>Min. a niv. 10</th><th>Horas a niv. 28</th><th>Muertes</th><th>Combates por nivel (1→10)</th></tr></thead>
        <tbody>${classRows}</tbody></table></div>`;
}

export function heatmapHtml(r, loadout, metric) {
    const unit = METRICS[metric].unit;
    const head = `<tr><th>Monstruo</th><th>Zona</th>${r.levels.map(l => `<th class="num">Niv ${l}</th>`).join('')}</tr>`;
    const body = r.monsters.map(m => {
        const cells = (r.matrix[m.id]?.[loadout] || []).map(c => {
            const dim = c.level < m.designLevel - 5 || c.level > m.designLevel + 10 ? ' bal-dim' : '';
            const here = c.level === m.designLevel ? ' bal-here' : '';
            return `<td class="num ${cellClass(metric, c[metric], r.targets)}${dim}${here}" title="${esc(m.name)} · nivel ${c.level}: ${c.hits} golpes, ${c.seconds} s, ${c.loss}% vida, gana ${c.win}%">${c[metric]}${unit}</td>`;
        }).join('');
        return `<tr><td>${esc(m.name)}</td><td class="num">${m.designLevel}</td>${cells}</tr>`;
    }).join('');
    return `<table class="data-table bal-table bal-heat"><thead>${head}</thead><tbody>${body}</tbody></table>
        <p class="bal-note">Atenuadas: niveles lejos de la zona del monstruo. Recuadro: su nivel de diseño.</p>`;
}

function renderHeatmap() {
    const el = document.getElementById('balanceHeatmap');
    if (el && state.report) el.innerHTML = heatmapHtml(state.report, state.loadout, state.metric);
}
