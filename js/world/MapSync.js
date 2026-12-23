/**
 * MapSync.js
 * Sincroniza los mapas con el servidor (el servidor es el maestro de los mapas).
 *
 * Flujo al entrar en una partida online:
 *  1. Lee la caché local (localStorage) con { version, maps: { id: { hash, data } } }.
 *  2. Si la versión cacheada coincide con la que anuncia el servidor en game_joined, no hace peticiones.
 *  3. Si no, pide GET /api/maps/manifest, compara hashes y descarga solo los mapas
 *     nuevos/modificados con GET /api/maps/bundle?ids=... (una sola petición).
 *  4. Guarda la caché y publica los mapas en window.__PRELOADED_MAPS__, sustituyendo
 *     a los JSON empaquetados con el cliente.
 * Si el servidor no responde se usan los mapas cacheados o, en su defecto, los empaquetados.
 */

import { SERVER_CONFIG } from '../config.js';
import { fetchWithTimeout } from '../core/SafeRun.js';

export const MAP_CACHE_KEY = 'calima_server_maps_v1';

/** Ids de mapas que vienen del servidor (PreloadedMaps no debe pisarlos) */
if (typeof window !== 'undefined') {
    window.__SERVER_MAP_IDS__ = window.__SERVER_MAP_IDS__ || new Set();
}

function readCache(storage) {
    try {
        const raw = storage?.getItem(MAP_CACHE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object' && parsed.maps) return parsed;
    } catch (e) {
        console.warn('⚠️ Caché de mapas corrupta, se descarta', e);
    }
    return { version: null, maps: {} };
}

function writeCache(storage, cache) {
    try {
        storage?.setItem(MAP_CACHE_KEY, JSON.stringify(cache));
    } catch (e) {
        // Cuota excedida u otro error: los mapas siguen en memoria para esta sesión
        console.warn('⚠️ No se pudo guardar la caché de mapas:', e.message);
    }
}

/**
 * Calcula qué mapas hay que descargar comparando el manifiesto con la caché.
 * @returns {{ toDownload: string[], toRemove: string[] }}
 */
export function diffManifest(manifest, cache) {
    const serverIds = new Set(manifest.maps.map(m => m.id));
    const toDownload = manifest.maps
        .filter(m => cache.maps[m.id]?.hash !== m.hash)
        .map(m => m.id);
    const toRemove = Object.keys(cache.maps).filter(id => !serverIds.has(id));
    return { toDownload, toRemove };
}

function publish(cache, target) {
    for (const [id, entry] of Object.entries(cache.maps)) {
        target[id] = entry.data;
        window.__SERVER_MAP_IDS__?.add(id);
    }
}

/**
 * Sincroniza los mapas con el servidor.
 * @param {Object} [opts]
 * @param {string} [opts.expectedVersion] - mapsVersion recibido en game_joined
 * @param {string} [opts.apiUrl]
 * @param {Function} [opts.fetchFn]
 * @param {number} [opts.timeoutMs=10000] - Tiempo máximo por petición
 * @param {Storage} [opts.storage]
 * @param {Object} [opts.target] - Destino de los mapas (por defecto window.__PRELOADED_MAPS__)
 * @returns {Promise<{ version: string|null, downloaded: string[], removed: string[], fromCache: boolean, error?: string }>}
 */
export async function syncMapsFromServer(opts = {}) {
    const apiUrl = opts.apiUrl || SERVER_CONFIG.API_URL;
    const rawFetch = opts.fetchFn || ((...a) => fetch(...a));
    // Sin tiempo límite, una petición colgada dejaba el juego sin arrancar (mapa negro)
    // con el personaje ya conectado en el servidor. Si vence, se usan caché/mapas locales.
    const timeoutMs = opts.timeoutMs ?? 10000;
    const fetchFn = (url, ms = timeoutMs) => fetchWithTimeout(rawFetch, url, ms);
    const storage = opts.storage !== undefined ? opts.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!opts.target) window.__PRELOADED_MAPS__ = window.__PRELOADED_MAPS__ || {};
    const target = opts.target || window.__PRELOADED_MAPS__;

    const cache = readCache(storage);

    // Atajo: la caché ya está en la versión que anuncia el servidor
    if (opts.expectedVersion && cache.version === opts.expectedVersion && Object.keys(cache.maps).length > 0) {
        publish(cache, target);
        console.log(`🗺️ Mapas al día (versión ${cache.version}, ${Object.keys(cache.maps).length} mapas en caché)`);
        return { version: cache.version, downloaded: [], removed: [], fromCache: true };
    }

    try {
        const manifestRes = await fetchFn(`${apiUrl}/maps/manifest`);
        if (!manifestRes.ok) throw new Error(`manifest HTTP ${manifestRes.status}`);
        const manifest = await manifestRes.json();
        if (!Array.isArray(manifest.maps)) throw new Error('manifest sin lista de mapas');

        const { toDownload, toRemove } = diffManifest(manifest, cache);

        if (toDownload.length > 0) {
            console.log(`⬇️ Descargando ${toDownload.length} mapa(s) del servidor: ${toDownload.join(', ')}`);
            // El bundle puede pesar varios MB: más margen que el manifest
            const bundleRes = await fetchFn(`${apiUrl}/maps/bundle?ids=${encodeURIComponent(toDownload.join(','))}`, timeoutMs * 3);
            if (!bundleRes.ok) throw new Error(`bundle HTTP ${bundleRes.status}`);
            const bundle = await bundleRes.json();
            for (const [id, entry] of Object.entries(bundle.maps || {})) {
                cache.maps[id] = { hash: entry.hash, data: entry.data };
            }
        }
        for (const id of toRemove) delete cache.maps[id];

        // Solo damos la versión por buena si se descargó todo lo pendiente
        const incomplete = toDownload.filter(id => !cache.maps[id] || cache.maps[id].hash !== manifest.maps.find(m => m.id === id)?.hash);
        cache.version = incomplete.length === 0 ? manifest.version : null;
        writeCache(storage, cache);
        publish(cache, target);

        console.log(`✅ Mapas sincronizados con el servidor (versión ${manifest.version}): ${toDownload.length} descargados, ${toRemove.length} eliminados`);
        return { version: manifest.version, downloaded: toDownload, removed: toRemove, fromCache: false };
    } catch (error) {
        console.warn('⚠️ No se pudieron sincronizar los mapas con el servidor, se usan los locales:', error.message);
        publish(cache, target);
        return { version: cache.version, downloaded: [], removed: [], fromCache: true, error: error.message };
    }
}
