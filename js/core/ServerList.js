/**
 * Server list / selection (multi-server + unofficial servers with the official client).
 *
 * - Official servers come from env.js: window.ENV.SERVERS = [{ id, name, url, region }]
 *   (url = server base, e.g. https://eu.calima.example; API = url + '/api', WS = url).
 *   Without SERVERS, a single "Oficial" server is built from API_URL / WS_URL (old behaviour).
 * - Players can add their own (unofficial) servers; they are stored in localStorage.
 * - A link like https://client/?server=https://my-server.example offers that server; it is only
 *   added/selected after the player confirms (a link must never switch servers silently).
 * - The session (JWT + user data) is stored per server (sessionKeys), so a token issued by one
 *   server is never sent to another one. Changing server reloads the page, so API client,
 *   socket, branding and content are rebuilt against the new server.
 */

export const STORAGE_SELECTED = 'calima_server';
export const STORAGE_CUSTOM = 'calima_custom_servers';
export const LEGACY_AUTH_KEYS = ['authToken', 'user_data'];
const FALLBACK = { API_URL: 'http://localhost:3000/api', WS_URL: 'http://localhost:3000' };

/** "my-server.com/" → "https://my-server.com"; strips a trailing /api. null if invalid. */
export function normalizeServerUrl(input) {
    let s = String(input || '').trim();
    if (!s) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
        s = (/^(localhost|127\.|\[::1\])/i.test(s) ? 'http://' : 'https://') + s;
    }
    let u;
    try { u = new URL(s); } catch { return null; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const path = u.pathname.replace(/\/+$/, '').replace(/\/api$/i, '');
    return `${u.protocol}//${u.host.toLowerCase()}${path}`;
}

export function serverId(url) {
    return 'custom:' + url;
}

function readJson(storage, key, fallback) {
    try {
        const v = JSON.parse(storage?.getItem(key) ?? 'null');
        return v ?? fallback;
    } catch { return fallback; }
}

export function getOfficialServers(env = {}) {
    let list = env.SERVERS;
    if (typeof list === 'string') {
        try { list = JSON.parse(list); } catch { list = []; }
    }
    if (!Array.isArray(list)) list = [];
    const official = list
        .map((s, i) => {
            const url = normalizeServerUrl(s?.url);
            if (!url) return null;
            return {
                id: String(s.id || `official-${i}`),
                name: String(s.name || url),
                region: s.region ? String(s.region) : '',
                url,
                official: true,
            };
        })
        .filter(Boolean);
    if (official.length) return official;
    const apiUrl = env.API_URL || FALLBACK.API_URL;
    const wsUrl = env.WS_URL || FALLBACK.WS_URL;
    return [{
        id: 'official',
        name: 'Oficial',
        region: '',
        url: normalizeServerUrl(wsUrl) || wsUrl,
        apiUrl,
        wsUrl,
        official: true,
    }];
}

export function getCustomServers(storage) {
    const raw = readJson(storage, STORAGE_CUSTOM, []);
    if (!Array.isArray(raw)) return [];
    return raw
        .map(s => {
            const url = normalizeServerUrl(s?.url);
            return url ? { id: serverId(url), name: String(s.name || url), region: '', url, official: false } : null;
        })
        .filter(Boolean);
}

export function listServers(env, storage) {
    const official = getOfficialServers(env);
    const urls = new Set(official.map(s => s.url));
    return [...official, ...getCustomServers(storage).filter(s => !urls.has(s.url))];
}

export function getSelectedServer(env, storage) {
    const all = listServers(env, storage);
    const id = storage?.getItem?.(STORAGE_SELECTED);
    return all.find(s => s.id === id) || all[0];
}

export function serverUrls(server) {
    return {
        API_URL: server.apiUrl || `${server.url}/api`,
        WS_URL: server.wsUrl || server.url,
    };
}

/** localStorage keys holding the session of a given server (one session per server). */
export function sessionKeys(serverOrUrl) {
    const url = typeof serverOrUrl === 'string'
        ? (normalizeServerUrl(serverOrUrl) || serverOrUrl)
        : (serverOrUrl?.url || '');
    return { token: `authToken@${url}`, user: `user_data@${url}` };
}

function clearAuth(storage, server) {
    const keys = server ? Object.values(sessionKeys(server)) : [];
    [...keys, ...LEGACY_AUTH_KEYS].forEach(k => { try { storage?.removeItem(k); } catch { /* ignore */ } });
}

/**
 * Old clients stored a single session (authToken/user_data) for whatever server was selected.
 * Move it to that server's keys once, so it can never be sent to a different server.
 */
export function migrateLegacySession(server, storage) {
    if (!storage) return;
    const token = storage.getItem('authToken');
    const user = storage.getItem('user_data');
    if (server && token) {
        const keys = sessionKeys(server);
        if (!storage.getItem(keys.token)) {
            storage.setItem(keys.token, token);
            if (user) storage.setItem(keys.user, user);
        }
    }
    LEGACY_AUTH_KEYS.forEach(k => storage.removeItem(k));
}

/** Selects a server. Returns true if it changed (caller should reload). */
export function selectServer(id, env, storage) {
    const prev = getSelectedServer(env, storage);
    const next = listServers(env, storage).find(s => s.id === id);
    if (!next) return false;
    storage.setItem(STORAGE_SELECTED, next.id);
    return !(prev && prev.id === next.id);
}

/** Adds (or updates the name of) an unofficial server. Returns the server or null if invalid. */
export function addCustomServer(url, name, env, storage) {
    const norm = normalizeServerUrl(url);
    if (!norm) return null;
    const existing = listServers(env, storage).find(s => s.url === norm);
    if (existing?.official) return existing;
    const raw = readJson(storage, STORAGE_CUSTOM, []);
    const list = (Array.isArray(raw) ? raw : []).filter(s => normalizeServerUrl(s?.url) !== norm);
    list.push({ url: norm, name: String(name || '').trim().slice(0, 40) || norm });
    storage.setItem(STORAGE_CUSTOM, JSON.stringify(list));
    return getCustomServers(storage).find(s => s.url === norm);
}

export function removeCustomServer(id, env, storage) {
    const wasSelected = getSelectedServer(env, storage)?.id === id;
    const removed = getCustomServers(storage).find(s => s.id === id);
    if (removed) clearAuth(storage, removed);
    const list = getCustomServers(storage).filter(s => s.id !== id).map(s => ({ url: s.url, name: s.name }));
    storage.setItem(STORAGE_CUSTOM, JSON.stringify(list));
    if (wasSelected) {
        storage.removeItem(STORAGE_SELECTED);
    }
    return wasSelected;
}

/**
 * Applies ?server=<url|officialId> (shareable link). Returns true if the selection changed.
 * Switching to a different server ALWAYS requires confirm(server) to return true; without a
 * confirm callback (or if the player declines) nothing is added or selected.
 */
export function applyServerFromQuery(search, env, storage, confirm = null) {
    let param;
    try { param = new URLSearchParams(search || '').get('server'); } catch { return false; }
    if (!param) return false;
    const current = getSelectedServer(env, storage);
    const official = getOfficialServers(env).find(s => s.id === param);
    const url = official ? official.url : normalizeServerUrl(param);
    if (!url || current?.url === url) return false;
    const known = official || listServers(env, storage).find(s => s.url === url);
    const candidate = known || { id: serverId(url), name: url, region: '', url, official: false };
    if (typeof confirm !== 'function') return false;
    let ok = false;
    try { ok = confirm(candidate) === true; } catch { ok = false; }
    if (!ok) return false;
    const server = known || addCustomServer(url, '', env, storage);
    return server ? selectServer(server.id, env, storage) : false;
}

/** SERVER_CONFIG for the current page load. Never throws (falls back to env / localhost). */
export function resolveServerConfig(env = {}, storage = null, search = '', confirm = null) {
    try {
        if (storage) applyServerFromQuery(search, env, storage, confirm);
        const server = getSelectedServer(env, storage);
        if (storage) migrateLegacySession(server, storage);
        const keys = sessionKeys(server);
        return { ...serverUrls(server), SERVER: server, AUTH_TOKEN_KEY: keys.token, USER_DATA_KEY: keys.user };
    } catch {
        const url = normalizeServerUrl(env.WS_URL || env.API_URL || FALLBACK.WS_URL) || FALLBACK.WS_URL;
        const keys = sessionKeys(url);
        return {
            API_URL: env.API_URL || FALLBACK.API_URL, WS_URL: env.WS_URL || FALLBACK.WS_URL, SERVER: null,
            AUTH_TOKEN_KEY: keys.token, USER_DATA_KEY: keys.user,
        };
    }
}
