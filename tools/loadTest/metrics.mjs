// Métricas puras de la prueba de carga (sin red): percentiles, resumen de un escalón y
// decisión de si el servidor/front ya está saturado. Se prueban en tests/loadTestMetrics.test.mjs.

export function percentile(values, p) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
}

export function summarize(values) {
    if (!values.length) return { n: 0, p50: null, p95: null, p99: null, max: null, avg: null };
    const sum = values.reduce((a, b) => a + b, 0);
    const r = (v) => Math.round(v * 10) / 10;
    return { n: values.length, p50: r(percentile(values, 50)), p95: r(percentile(values, 95)), p99: r(percentile(values, 99)), max: r(values.reduce((a, b) => (b > a ? b : a), -Infinity)), avg: r(sum / values.length) };
}

export const DEFAULT_SERVER_LIMITS = { moveP95: 250, healthP95: 1000, joinFailRate: 0.02, deliveryMin: 0.9, disconnects: 0 };
export const DEFAULT_FRONT_LIMITS = { p95: 1000, errorRate: 0.01 };

/**
 * ¿Aguanta el servidor este escalón? Devuelve los motivos por los que no (vacío = aguanta).
 * step: { players, joined, joinFailed, move: summarize(), health: summarize(), delivery (0..1), disconnects }
 */
export function serverStepProblems(step, limits = DEFAULT_SERVER_LIMITS) {
    const out = [];
    const tried = step.joined + step.joinFailed;
    if (tried && step.joinFailed / tried > limits.joinFailRate) out.push(`fallan ${step.joinFailed}/${tried} entradas al juego`);
    if (step.move?.p95 != null && step.move.p95 > limits.moveP95) out.push(`movimiento p95 ${step.move.p95} ms > ${limits.moveP95} ms`);
    if (step.health?.p95 != null && step.health.p95 > limits.healthP95) out.push(`/health p95 ${step.health.p95} ms > ${limits.healthP95} ms`);
    if (step.delivery != null && step.delivery < limits.deliveryMin) out.push(`solo llega el ${Math.round(step.delivery * 100)}% de los movimientos a los demás`);
    if (step.disconnects > limits.disconnects) out.push(`${step.disconnects} desconexiones inesperadas`);
    return out;
}

/** ¿Aguanta el front (servidor estático) esta concurrencia? step: { requests, errors, latency: summarize() } */
export function frontStepProblems(step, limits = DEFAULT_FRONT_LIMITS) {
    const out = [];
    if (step.requests && step.errors / step.requests > limits.errorRate) out.push(`${step.errors}/${step.requests} peticiones fallidas`);
    if (step.latency?.p95 != null && step.latency.p95 > limits.p95) out.push(`p95 ${step.latency.p95} ms > ${limits.p95} ms`);
    return out;
}

/** Último escalón que aguantó (o null si ni el primero). steps: [{ load, problems: [] }] */
export function capacity(steps) {
    let best = null;
    for (const s of steps) { if (s.problems.length) break; best = s.load; }
    return best;
}

/** Recursos que carga index.html (scripts, hojas de estilo, iconos), como rutas absolutas del mismo origen. */
export function extractAssets(html) {
    const set = new Set(['/']);
    for (const m of html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"'#?]+)[^"']*["']/gi)) {
        const u = m[1];
        if (/^(?:[a-z]+:)?\/\//i.test(u) || u.startsWith('data:')) continue;
        set.add(u.startsWith('/') ? u : '/' + u.replace(/^\.\//, ''));
    }
    return [...set];
}
