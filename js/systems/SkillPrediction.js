/**
 * SkillPrediction.js
 * Modo online: Navegación (cada casilla de agua) y Domar (cada golpe de tu mascota) las sube el
 * servidor, pero guarda la exp cada 3 s. Para que la subida se vea al momento, la web la estima con
 * la misma fórmula (predicción) y, cuando llega el valor del servidor, lo toma como bueno y vuelve a
 * sumar solo lo estimado que el servidor aún no ha contado (`times` de skill_training).
 * Lo estimado que el servidor no confirma en unos segundos se descarta.
 */
import { gameState } from '../state.js';
import { getSkillModifier } from './Classes.js';
import { calculateSkillExpRequired, SERVER_SKILL_KEYS } from './Skills.js';

export const PREDICTION_TTL_MS = 10000;

const pending = new Map();   // skill -> [{ baseExp, at }]
const base = new Map();      // skill -> { level, exp } último valor del servidor
let expiryTimer = null;

/** Un paso de exp (gainSkillExp del servidor / gainSkillExperience sin exp de personaje) */
function step(cls, state, skill, baseExp) {
    const mod = getSkillModifier(cls, skill);
    state.exp += Math.max(1, Math.floor(baseExp / mod));
    if (state.exp >= Math.floor(calculateSkillExpRequired(state.level) * mod)) {
        state.level = Math.min(100, state.level + 1);
        state.exp = 0;
    }
}

function write(p, skill, { level, exp }) {
    p.skills = p.skills || {};
    p.skillExp = p.skillExp || {};
    p.skills[skill] = level;
    if (SERVER_SKILL_KEYS[skill]) p.skills[SERVER_SKILL_KEYS[skill]] = level;
    p.skillExp[skill] = exp;
}

function readLocal(p, skill) {
    return {
        level: Math.max(1, Math.min(100, Math.floor(Number(p.skills?.[skill]) || 0))),
        exp: Math.max(0, Math.floor(Number(p.skillExp?.[skill]) || 0))
    };
}

/** Recalcula la skill: valor del servidor + lo estimado pendiente (sin lo caducado) */
function replay(p, skill, now) {
    const list = (pending.get(skill) || []).filter(e => now - e.at < PREDICTION_TTL_MS);
    if (list.length) pending.set(skill, list); else pending.delete(skill);
    const b = base.get(skill);
    if (!b) return null;
    const state = { ...b };
    for (const e of list) step(p.class, state, skill, e.baseExp);
    write(p, skill, state);
    return state;
}

function scheduleExpiry() {
    if (expiryTimer || !pending.size || typeof setTimeout !== 'function') return;
    expiryTimer = setTimeout(() => { expiryTimer = null; expirePredictions(); scheduleExpiry(); }, PREDICTION_TTL_MS);
    expiryTimer?.unref?.();
}

/**
 * Estima en local la exp que el servidor dará por una acción.
 * @returns {boolean} true si la estimación sube de nivel
 */
export function predictSkillExp(skill, baseExp, now = Date.now()) {
    const p = gameState.player;
    if (!p || !skill || !(baseExp > 0)) return false;
    const live = (pending.get(skill) || []).filter(e => now - e.at < PREDICTION_TTL_MS);
    // Sin nada pendiente, lo que hay en pantalla es lo último del servidor
    if (!live.length || !base.has(skill)) base.set(skill, readLocal(p, skill));
    const before = live.length ? replay(p, skill, now).level : base.get(skill).level;
    live.push({ baseExp, at: now });
    pending.set(skill, live);
    const after = replay(p, skill, now);
    scheduleExpiry();
    return after.level > before;
}

/**
 * Valor del servidor para una skill: lo guarda como base y quita las `times` estimaciones más
 * antiguas (ya incluidas en ese valor). Deja en el jugador base + lo que quede pendiente.
 * @returns {{ level, exp }}
 */
export function reconcileSkill(skill, level, exp, times = 0, now = Date.now()) {
    const p = gameState.player;
    const b = {
        level: Math.max(0, Math.min(100, Math.floor(Number(level) || 0))),
        exp: Math.max(0, Math.floor(Number(exp) || 0))
    };
    base.set(skill, b);
    const n = Math.max(0, Math.floor(Number(times) || 0));
    const list = pending.get(skill);
    if (list && n) list.splice(0, n);
    if (!p) return b;
    if (!pending.get(skill)?.length) { pending.delete(skill); write(p, skill, b); return b; }
    return replay(p, skill, now);
}

/** Descarta lo estimado que el servidor no ha confirmado a tiempo */
export function expirePredictions(now = Date.now()) {
    const p = gameState.player;
    if (!p) return;
    for (const skill of [...pending.keys()]) replay(p, skill, now);
}

/** skills_sync: todo lo del servidor manda, se olvida lo estimado */
export function resetPredictions() {
    pending.clear();
    base.clear();
    if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
}

/** Estimaciones pendientes de una skill (tests/depuración) */
export function pendingPredictions(skill) {
    return pending.get(skill)?.length || 0;
}
