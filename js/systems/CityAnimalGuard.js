/**
 * CityAnimalGuard.js
 * Aviso antes de pegar a un animal dentro de una ciudad (zona segura).
 *
 * En el servidor (combat.js + ANIMAL_CRIME de data/onlineSpawns.js) cada golpe a un animal
 * en una ciudad suma criminalidad, y matarlo suma más. Un novato no lo sabe y en la ciudad
 * casi solo hay gallinas y pájaros, que apenas dan experiencia: antes del primer golpe en
 * cada ciudad pedimos confirmación, mostramos la penalización y dónde ir a entrenar.
 */
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { parseLevelRange } from '../world/PortalStep.js';
import { isAnimalNPC } from '../entities/MonsterLook.js';

/** Igual que ANIMAL_CRIME del servidor y los umbrales de GuardSystem / FactionRules */
export const CITY_ANIMAL_CRIME = { perHit: 2, perKill: 5, factionLimit: 20, criminalLimit: 50 };

const DIRECTIONS = { north: 'norte', south: 'sur', east: 'este', west: 'oeste' };

/** Mapas en los que el jugador ya ha aceptado pegar a animales (solo esta sesión) */
const confirmedMaps = new Set();

/** ¿Pegar a este NPC aquí es maltrato animal en una ciudad? */
export function isCityAnimalAttack(npc, mapId, getMap = getStaticMap) {
    return isAnimalNPC(npc) && !!getMap(mapId)?.safeZone;
}

/** ¿Hay que pedir confirmación antes de atacar? (solo la primera vez en cada ciudad) */
export function needsCityAnimalConfirm(npc, mapId, getMap = getStaticMap, confirmed = confirmedMaps) {
    return isCityAnimalAttack(npc, mapId, getMap) && !confirmed.has(mapId);
}

/**
 * Zona de entrenamiento más cercana: el mapa vecino con el rango de niveles más bajo.
 * @returns {{mapId: string, name: string, direction: string, min: number, max: number}|null}
 */
export function trainingZoneHint(mapInfo, getMap = getStaticMap) {
    let best = null;
    for (const [dir, mapId] of Object.entries(mapInfo?.adjacentMaps || {})) {
        const info = mapId ? getMap(mapId) : null;
        const range = info && !info.safeZone ? parseLevelRange(info.description) : null;
        if (!range || (best && range.min >= best.min)) continue;
        best = {
            mapId,
            name: String(info.name || mapId).replace(/^[^\p{L}\p{N}]+/u, ''),
            direction: DIRECTIONS[dir] || dir,
            min: range.min,
            max: range.max
        };
    }
    return best;
}

/** Línea «Para entrenar ve a … (niveles 1–4): sal de la ciudad por el este.» o null */
export function trainingZoneLine(mapInfo, getMap = getStaticMap) {
    const z = trainingZoneHint(mapInfo, getMap);
    return z ? `Para entrenar ve a ${z.name} (niveles ${z.min}-${z.max}): sal de la ciudad por el ${z.direction}.` : null;
}

/** Textos del aviso (en español; i18n los traduce) */
export function cityAnimalWarning(npc, mapId, criminalStatus = 0, getMap = getStaticMap) {
    const c = CITY_ANIMAL_CRIME;
    const lines = [
        `Estás en una ciudad: maltratar animales es un delito. Cada golpe suma ${c.perHit} puntos criminales y matarlo ${c.perKill} más.`,
        `Con ${c.factionLimit} puntos ya no puedes ser Ciudadano ni Armada, y con ${c.criminalLimit} eres criminal: los guardias irán a por ti.`,
        `Tienes ${Math.max(0, Number(criminalStatus) || 0)} puntos criminales.`,
        'Los animales de la ciudad no dan experiencia.'
    ];
    const training = trainingZoneLine(getMap(mapId), getMap);
    if (training) lines.push(training);
    return { title: `⚠️ ¿Atacar a ${npc?.name || 'este animal'}?`, lines, training };
}

/** Recordar que el jugador aceptó (o limpiar en tests) */
export function confirmCityAnimals(mapId) { confirmedMaps.add(mapId); }
export function resetCityAnimalConfirm() { confirmedMaps.clear(); }

let open = false;

/**
 * Llamar antes de atacar a un NPC del servidor. Devuelve true si se puede atacar ya.
 * Si hace falta confirmación abre el aviso (una sola vez aunque el ataque automático
 * insista) y devuelve false; al aceptar se recuerda la ciudad y se ejecuta onConfirm.
 */
export function guardCityAnimalAttack(npc, mapId, criminalStatus, onConfirm, onCancel,
    doc = typeof document !== 'undefined' ? document : null) {
    if (!needsCityAnimalConfirm(npc, mapId)) return true;
    if (open || !doc?.body) return false;
    open = true;
    const w = cityAnimalWarning(npc, mapId, criminalStatus);

    const backdrop = doc.createElement('div');
    backdrop.className = 'city-animal-backdrop';
    const box = doc.createElement('div');
    box.className = 'city-animal-modal';
    box.id = 'city-animal-confirm';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    const title = doc.createElement('h3');
    title.textContent = w.title;
    box.appendChild(title);
    for (const line of w.lines) {
        const p = doc.createElement('p');
        if (line === w.training) p.className = 'city-animal-training';
        p.textContent = line;
        box.appendChild(p);
    }
    const buttons = doc.createElement('div');
    buttons.className = 'city-animal-buttons';
    const cancel = doc.createElement('button');
    cancel.type = 'button';
    cancel.className = 'city-animal-cancel';
    cancel.textContent = 'No atacar';
    const accept = doc.createElement('button');
    accept.type = 'button';
    accept.className = 'city-animal-accept';
    accept.textContent = 'Atacar igualmente';
    buttons.append(cancel, accept);
    box.appendChild(buttons);

    const close = () => {
        open = false;
        backdrop.remove();
        box.remove();
        doc.removeEventListener('keydown', onKey, true);
    };
    const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); onCancel?.(); }
        else e.stopPropagation(); // que las teclas no muevan ni ataquen con el aviso abierto
    };
    cancel.onclick = () => { close(); onCancel?.(); };
    backdrop.onclick = cancel.onclick;
    accept.onclick = () => { close(); confirmCityAnimals(mapId); onConfirm?.(); };
    doc.addEventListener('keydown', onKey, true);
    doc.body.append(backdrop, box);
    cancel.focus();
    return false;
}
