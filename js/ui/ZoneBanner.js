/**
 * ZoneBanner.js
 * Cartel grande al entrar en un mapa con rango de niveles («Zona nivel 9–12»).
 * Color según el peligro para tu nivel: verde (asequible), ámbar (exigente), rojo (peligrosa),
 * rojo intermitente con calavera (letal).
 */
import { parseLevelRange, PORTAL_DANGER_LEVEL_GAP, PORTAL_LETHAL_LEVEL_GAP } from '../world/PortalStep.js';
import { trainingZoneHint } from '../systems/CityAnimalGuard.js';

/** Hasta este nivel, al entrar en una ciudad se indica dónde está la zona de entrenamiento */
export const TRAINING_HINT_MAX_LEVEL = 8;

export const ZONE_BANNER_MS = 4000;

/**
 * Datos del cartel para un mapa, o null si el mapa no indica niveles (ciudades, zonas seguras).
 * @param {{name?: string, description?: string}} mapInfo
 * @param {number} playerLevel
 */
export function zoneBannerInfo(mapInfo, playerLevel, getMap) {
    const range = parseLevelRange(mapInfo?.description);
    const level = Number(playerLevel) || 1;
    if (!range) {
        // Ciudades: a los novatos se les indica por dónde se sale a entrenar
        if (!mapInfo?.safeZone || level > TRAINING_HINT_MAX_LEVEL) return null;
        const z = trainingZoneHint(mapInfo, getMap);
        if (!z) return null;
        return {
            name: (mapInfo.name || '').replace(/^[^\p{L}\p{N}]+/u, ''),
            title: 'Zona segura',
            hint: `🏞️ Para entrenar: ${z.name}, salida ${z.direction}`,
            danger: 'low'
        };
    }
    const gap = range.min - level;
    const danger = gap >= PORTAL_LETHAL_LEVEL_GAP ? 'lethal' : gap >= PORTAL_DANGER_LEVEL_GAP ? 'high' : gap > 0 ? 'medium' : 'low';
    const name = (mapInfo.name || '').replace(/^[^\p{L}\p{N}]+/u, '');
    const hint = danger === 'lethal' ? `💀 LETAL para tu nivel (${level})`
        : danger === 'high' ? `Peligrosa para tu nivel (${level})`
        : danger === 'medium' ? `Exigente para tu nivel (${level})` : 'Adecuada para tu nivel';
    return { name, title: `Zona nivel ${range.min}–${range.max}`, hint, danger };
}

let hideTimer = null;

/** Muestra el cartel (si el mapa tiene niveles). Devuelve la info mostrada o null. */
export function showZoneBanner(mapInfo, playerLevel, doc = typeof document !== 'undefined' ? document : null) {
    const info = zoneBannerInfo(mapInfo, playerLevel, undefined);
    if (!info || !doc?.body) return info;
    let el = doc.getElementById('zone-banner');
    if (!el) {
        el = doc.createElement('div');
        el.id = 'zone-banner';
        el.setAttribute('role', 'status');
        doc.body.appendChild(el);
    }
    el.className = `zone-banner danger-${info.danger}`;
    el.innerHTML = '';
    for (const [cls, text] of [['zone-banner-name', info.name], ['zone-banner-title', info.title], ['zone-banner-hint', info.hint]]) {
        if (!text) continue;
        const d = doc.createElement('div');
        d.className = cls;
        d.textContent = text;
        el.appendChild(d);
    }
    // Reinicia la animación
    void el.offsetWidth;
    el.classList.add('visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => el.classList.remove('visible'), ZONE_BANNER_MS);
    return info;
}
