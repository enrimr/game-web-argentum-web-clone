/**
 * Motivos estacionales: según la fecha real se activa una temporada que decora
 * el mundo (nieve y luces en los árboles en Navidad, fuegos artificiales en
 * Fin de Año, la estrella y polvo dorado en Reyes).
 *
 *   Navidad      1 dic – 30 dic
 *   Fin de Año  31 dic –  1 ene
 *   Reyes        2 ene –  6 ene
 *
 * Para probar: ?season=christmas|newyear|reyes|off o
 * localStorage.calima_season con los mismos valores.
 */

export const SEASONS = {
    christmas: { id: 'christmas', greeting: '¡Feliz Navidad!', sub: 'Nieva sobre las islas y los árboles se visten de luces', icon: '🎄' },
    newyear:   { id: 'newyear',   greeting: '¡Feliz Año Nuevo!', sub: 'Fuegos artificiales iluminan el cielo', icon: '🎆' },
    reyes:     { id: 'reyes',     greeting: '¡Felices Reyes!', sub: 'La estrella guía a los Reyes Magos', icon: '👑' }
};

/** Temporada para una fecha (hora local), o null */
export function seasonForDate(date = new Date()) {
    const m = date.getMonth() + 1, d = date.getDate();
    if (m === 12 && d === 31) return 'newyear';
    if (m === 12) return 'christmas';
    if (m === 1 && d === 1) return 'newyear';
    if (m === 1 && d <= 6) return 'reyes';
    return null;
}

function forcedSeason() {
    try {
        const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('season');
        if (q) return q;
        const s = typeof localStorage !== 'undefined' && localStorage.getItem('calima_season');
        if (s) return s;
    } catch { /* sin acceso a location/localStorage */ }
    return null;
}

/** Temporada activa ('christmas' | 'newyear' | 'reyes' | null) */
export function getActiveSeason(date = new Date(), forced = forcedSeason()) {
    if (forced === 'off' || forced === 'none') return null;
    if (forced && SEASONS[forced]) return forced;
    return seasonForDate(date);
}

/** Clave de "ya felicitado" (una vez por temporada y año) */
export function greetingKey(season, date = new Date()) {
    // Fin de Año y Reyes cruzan el cambio de año: cuentan para el año en que empiezan
    const y = date.getFullYear() - (date.getMonth() === 0 ? 1 : 0);
    return `calima_season_greeted_${season}_${y}`;
}

let cached = null, cachedAt = -Infinity;
/** Temporada activa cacheada (se recalcula cada minuto; para el bucle de render) */
export function currentSeason(now = Date.now()) {
    if (now - cachedAt > 60000) { cached = getActiveSeason(new Date(now)); cachedAt = now; }
    return cached;
}
/** Olvida la temporada cacheada (herramientas de medida y tests que cambian ?season / localStorage) */
export function resetSeasonCache() { cached = null; cachedAt = -Infinity; }

let bannerTimer = null;

/**
 * Muestra una felicitación una vez por temporada (si hay temporada activa).
 * delay: para no solaparse con el cartel de zona al entrar.
 * Devuelve la temporada felicitada o null.
 */
export function showSeasonGreeting({ date = new Date(), doc = typeof document !== 'undefined' ? document : null,
    storage = typeof localStorage !== 'undefined' ? localStorage : null, delay = 4500, force = false } = {}) {
    const season = getActiveSeason(date);
    if (!season || !doc?.body) return null;
    const key = greetingKey(season, date);
    try { if (!force && storage?.getItem(key)) return null; storage?.setItem(key, '1'); } catch { /* sin almacenamiento */ }
    const info = SEASONS[season];
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
        let el = doc.getElementById('season-banner');
        if (!el) {
            el = doc.createElement('div');
            el.id = 'season-banner';
            el.setAttribute('role', 'status');
            doc.body.appendChild(el);
        }
        el.className = `season-banner season-${season}`;
        el.innerHTML = '';
        for (const [cls, text] of [['season-banner-icon', info.icon], ['season-banner-title', info.greeting], ['season-banner-sub', info.sub]]) {
            const d = doc.createElement('div');
            d.className = cls;
            d.textContent = text;
            el.appendChild(d);
        }
        void el.offsetWidth;
        el.classList.add('visible');
        bannerTimer = setTimeout(() => el.classList.remove('visible'), 5000);
    }, delay);
    return season;
}
