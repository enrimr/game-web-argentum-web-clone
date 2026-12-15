/**
 * Game content served by the game server (GET /api/content), with the server's mods applied.
 *
 * The client still ships the base content (ItemTypes.js, SpellTypes.js…) so local mode works
 * offline. When the server answers, its entries are merged INTO those same objects, so every
 * system that already imports them sees modded/new items, spells, monsters, NPCs and classes.
 * Entries are only added or changed, never removed (a removed entry just stops being used by
 * the server). The response is cached in localStorage by content version.
 */
import { BASE_ITEM_TYPES } from '../systems/ItemTypes.js';
import { SPELLS } from '../systems/SpellTypes.js';
import { ENEMY_STATS } from '../entities/EnemyTypes.js';
import { NPC_DEFINITIONS } from '../entities/NPCTypes.js';
import { CHARACTER_CLASSES } from '../systems/Classes.js';

const TARGETS = { items: BASE_ITEM_TYPES, spells: SPELLS, monsters: ENEMY_STATS, npcs: NPC_DEFINITIONS, classes: CHARACTER_CLASSES };
const CACHE_KEY = 'gameContent';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Deep merge in place: keeps client-only fields (functions, sprites) of existing entries */
export function mergeInto(target, patch) {
    for (const [k, v] of Object.entries(patch)) {
        if (isObj(v) && isObj(target[k])) mergeInto(target[k], v);
        else target[k] = v;
    }
    return target;
}

export function applyContent(content, targets = TARGETS) {
    let changed = 0;
    for (const [name, target] of Object.entries(targets)) {
        const entries = content?.[name];
        if (!isObj(entries)) continue;
        for (const [id, entry] of Object.entries(entries)) {
            if (!isObj(entry)) continue;
            if (isObj(target[id])) mergeInto(target[id], entry);
            else target[id] = structuredClone(entry);
            changed++;
        }
    }
    return changed;
}

let loaded = null;
export function getLoadedContent() { return loaded; }

export async function loadServerContent({ apiUrl, fetchImpl = fetch, storage = globalThis.localStorage, timeoutMs = 4000 } = {}) {
    if (!apiUrl) return null;
    let cached = null;
    try { cached = JSON.parse(storage?.getItem(CACHE_KEY) || 'null'); } catch { /* ignore */ }
    try {
        const headers = cached?.version ? { 'If-None-Match': `"${cached.version}"` } : {};
        const res = await fetchImpl(`${apiUrl}/content`, { headers, signal: AbortSignal.timeout(timeoutMs) });
        if (res.status === 304 && cached) loaded = cached;
        else if (res.ok) {
            loaded = await res.json();
            try { storage?.setItem(CACHE_KEY, JSON.stringify(loaded)); } catch { /* quota */ }
        }
    } catch {
        loaded = cached; // offline: last known server content
    }
    if (loaded?.content) {
        const n = applyContent(loaded.content);
        console.log(`📦 Server content ${loaded.version}: ${n} entries` + (loaded.mods?.length ? ` · mods: ${loaded.mods.map(m => m.id).join(', ')}` : ''));
    }
    return loaded;
}
