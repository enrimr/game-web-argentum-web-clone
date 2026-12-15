/**
 * Configurable game name and logo.
 *
 * Sources (first wins): window.ENV.GAME_NAME / LOGO_URL (env.js, generated from the client's
 * environment) → `branding` served by the game server (GET /api/content/version) → defaults.
 *
 * Markup: elements with [data-brand-name] get the name as text; [data-brand-logo] get the logo
 * (an <img> changes its src; any other element gets an <img> inside). Elements added later
 * (e.g. the login screen) are branded too.
 */
export const DEFAULT_BRANDING = { name: 'Calima Online', logoUrl: null, tagline: null };

let current = { ...DEFAULT_BRANDING };
const baseTitle = typeof document !== 'undefined' ? document.title : '';

export function getBranding() { return current; }

export function resolveBranding(env = {}, server = {}) {
    const pick = (...v) => v.find(x => typeof x === 'string' && x.trim()) || null;
    return {
        name: pick(env.GAME_NAME, server?.name) || DEFAULT_BRANDING.name,
        logoUrl: pick(env.LOGO_URL, server?.logoUrl),
        tagline: pick(env.GAME_TAGLINE, server?.tagline)
    };
}

function brandElement(el) {
    if (el.hasAttribute('data-brand-name')) el.textContent = current.name;
    if (el.hasAttribute('data-brand-alt')) el.setAttribute('alt', current.name);
    if (el.hasAttribute('data-brand-logo') && current.logoUrl) {
        if (el.tagName === 'IMG') {
            el.src = current.logoUrl;
            el.alt = current.name;
        } else {
            const img = document.createElement('img');
            img.src = current.logoUrl;
            img.alt = current.name;
            img.className = 'brand-logo-img';
            el.replaceChildren(img);
        }
    }
}

function brandTree(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches('[data-brand-name],[data-brand-logo],[data-brand-alt]')) brandElement(root);
    root.querySelectorAll('[data-brand-name],[data-brand-logo],[data-brand-alt]').forEach(brandElement);
}

export function applyBranding(branding) {
    current = { ...DEFAULT_BRANDING, ...branding };
    document.title = baseTitle.replace(DEFAULT_BRANDING.name, current.name) || current.name;
    brandTree(document.body);
}

let observer = null;
/** Applies env.js branding now, keeps new DOM branded and refines with the server's branding */
export async function initBranding({ apiUrl, fetchImpl = fetch, timeoutMs = 3000 } = {}) {
    const env = window.ENV || {};
    applyBranding(resolveBranding(env));
    if (!observer && typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(brandTree)));
        observer.observe(document.body, { childList: true, subtree: true });
    }
    if (!apiUrl) return current;
    try {
        const res = await fetchImpl(`${apiUrl}/content/version`, { signal: AbortSignal.timeout(timeoutMs) });
        if (res.ok) applyBranding(resolveBranding(env, (await res.json()).branding));
    } catch { /* offline / old server: keep local branding */ }
    return current;
}
