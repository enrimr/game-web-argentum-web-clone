/**
 * SafeRun.js
 * Utilidades para que un fallo puntual no deje el juego en negro:
 * - safeCall: ejecuta un paso y registra el error sin propagarlo.
 * - withTimeout / fetchWithTimeout: una petición colgada no bloquea el arranque.
 *
 * Antes, una sola excepción en un fotograma paraba el bucle requestAnimationFrame
 * para siempre: el HUD seguía actualizándose por socket, pero el mapa quedaba negro
 * con el personaje ya conectado (y recibiendo ataques).
 */

const lastReport = new Map();
const errorCounts = new Map();

/**
 * Registra un error como mucho una vez cada `intervalMs` por etiqueta
 * (un fallo en cada fotograma inundaría la consola a 60 fps).
 */
export function reportError(label, error, intervalMs = 5000, now = Date.now()) {
    errorCounts.set(label, (errorCounts.get(label) || 0) + 1);
    const last = lastReport.get(label);
    if (last !== undefined && now - last < intervalMs) return false;
    lastReport.set(label, now);
    const count = errorCounts.get(label);
    console.error(`❌ [${label}] ${count > 1 ? `(${count} veces) ` : ''}`, error);
    return true;
}

export function getErrorCount(label) {
    return errorCounts.get(label) || 0;
}

/** Ejecuta fn y, si lanza, registra el error y devuelve `fallback`. */
export function safeCall(label, fn, fallback = undefined) {
    try {
        return fn();
    } catch (error) {
        reportError(label, error);
        return fallback;
    }
}

/** Rechaza si la promesa no termina en `ms` milisegundos. */
export function withTimeout(promise, ms, label = 'operación') {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}: tiempo de espera agotado (${ms} ms)`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** fetch con tiempo límite: aborta la petición si el navegador lo permite. */
export function fetchWithTimeout(fetchFn, url, ms, init = {}) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const req = fetchFn(url, controller ? { ...init, signal: controller.signal } : init);
    return withTimeout(Promise.resolve(req), ms, `GET ${url}`).catch((error) => {
        controller?.abort();
        throw error;
    });
}
