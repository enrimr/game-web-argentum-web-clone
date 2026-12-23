/**
 * FairyVillage.js
 * Poblado de las hadas (mapa fairy_glade): casas, población, hada asignada e idioma hada.
 *
 * - Población: cada personaje que pasa de nivel 7 libera su hada, que se va a vivir al poblado.
 *   El servidor cuenta las liberadas (personajes con nivel ≥ 8) y manda
 *   population = min(FAIRY_VILLAGE_MAX, FAIRY_VILLAGE_BASE + liberadas).
 * - Hada asignada: hash(userId) % población la primera vez que se pide; el servidor la guarda en el
 *   personaje, así sigue siendo la misma aunque el poblado crezca (las hadas nunca se van).
 * - Brillo: la asignada brilla más cuanto más cerca está el jugador.
 * - Idioma hada: frases inventadas, deterministas a partir de una semilla (sin traducción).
 *
 * Sin DOM ni gameState: se prueba en Node (tests/fairyVillage.test.mjs). El mapa lo genera
 * tools/buildFairyGlade.mjs a partir de FAIRY_HOUSES (casas navegables como las de Ullathorpe).
 */

export const FAIRY_VILLAGE_MAP = 'fairy_glade';
/** Hadas ancianas que viven siempre allí (para que nunca esté vacío) */
export const FAIRY_VILLAGE_BASE = 3;
/** Tope de hadas dibujadas (rendimiento); a partir de aquí el poblado ya está lleno */
export const FAIRY_VILLAGE_MAX = 120;
/** Distancia (casillas) a partir de la cual el hada asignada empieza a brillar más */
export const FAIRY_GLOW_RANGE = 6;
/** Distancia máxima (casillas) para hablar con un hada */
export const FAIRY_TALK_RANGE = 3;

/**
 * Casas de las hadas, con la misma estructura que las de Ullathorpe (StaticMapLayouts.js):
 * x, y = esquina superior izquierda, w × h = tamaño. Muros (BUILDING) alrededor, suelo interior
 * pisable, tejado en la capa de techos (se oculta al entrar), fila de ventanas y fachada abajo con
 * UNA celda de puerta (abierta) en el centro. kind elige la paleta (CozyObjects.js, FAIRY_THEMES).
 * w impar para que la puerta quede centrada.
 */
export const FAIRY_HOUSES = [
    { kind: 'great_tree', x: 26, y: 2, w: 9, h: 6, name: 'Árbol de la Reina' },
    { kind: 'mushroom', x: 8, y: 4, w: 5, h: 5 },
    { kind: 'acorn', x: 16, y: 3, w: 5, h: 5 },
    { kind: 'acorn', x: 39, y: 3, w: 5, h: 5 },
    { kind: 'mushroom', x: 47, y: 4, w: 5, h: 5 },
    { kind: 'flower', x: 4, y: 11, w: 5, h: 5 },
    { kind: 'flower', x: 51, y: 11, w: 5, h: 5 },
    { kind: 'mushroom', x: 51, y: 19, w: 5, h: 5 },
    { kind: 'mushroom', x: 5, y: 23, w: 5, h: 5 },
    { kind: 'acorn', x: 49, y: 27, w: 5, h: 5 },
    { kind: 'acorn', x: 11, y: 30, w: 5, h: 5 },
    { kind: 'flower', x: 20, y: 29, w: 5, h: 5 },
    { kind: 'flower', x: 36, y: 29, w: 5, h: 5 }
];

/** Celda de la puerta (fila de fachada, centrada): se pisa para entrar en la casa */
export function fairyHouseDoor(h) {
    return { x: h.x + Math.floor(h.w / 2), y: h.y + h.h - 1 };
}

/** Casa de hada que contiene la casilla (x, y), o null */
export function fairyHouseAt(x, y) {
    return FAIRY_HOUSES.find(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) || null;
}

/** Si (x, y) cae en una casa (o en el borde del tejado justo encima), la casilla de su puerta */
export function fairyHouseDoorAt(x, y) {
    const h = FAIRY_HOUSES.find(h => x >= h.x && x < h.x + h.w && y >= h.y - 1 && y < h.y + h.h);
    return h ? fairyHouseDoor(h) : null;
}

/** Población del poblado a partir de las hadas liberadas (proporcional, con tope) */
export function villagePopulation(freed) {
    const n = Math.max(0, Math.floor(Number(freed) || 0));
    return Math.min(FAIRY_VILLAGE_MAX, FAIRY_VILLAGE_BASE + n);
}

/** FNV-1a de 32 bits (mismo resultado en cliente y servidor) */
export function hashId(id) {
    let h = 0x811c9dc5;
    const s = String(id ?? '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

/** Hada asignada a un usuario en un poblado de `population` hadas */
export function assignedFairy(userId, population) {
    const p = Math.max(1, Math.floor(Number(population) || 1));
    return hashId(userId) % p;
}

/** Generador pseudoaleatorio determinista (mulberry32) */
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const ROLES = ['attack', 'defense', 'heal'];

/**
 * Hada número i del poblado: casa a la que pertenece, punto donde revolotea (casillas, centro
 * de la casilla incluido), fase de su animación, color (rol) y nombre.
 */
export function villageFairy(i) {
    const house = FAIRY_HOUSES[i % FAIRY_HOUSES.length];
    const ring = Math.floor(i / FAIRY_HOUSES.length);
    const r = rng(hashId(`fairy-${i}`));
    const angle = i * 2.39996 + r() * 0.6;
    const radius = Math.max(house.w, house.h) / 2 + 0.9 + ring * 0.55 + r() * 0.4;
    const cx = house.x + house.w / 2, cy = house.y + house.h / 2;
    const x = Math.min(57.5, Math.max(2.5, cx + Math.cos(angle) * radius));
    const y = Math.min(37.5, Math.max(2.5, cy + Math.sin(angle) * radius * 0.8));
    return { index: i, x, y, phase: r() * Math.PI * 2, role: ROLES[i % 3], name: fairyName(i), house };
}

/** Todas las hadas del poblado */
export function villageFairies(population) {
    const n = Math.max(0, Math.min(FAIRY_VILLAGE_MAX, Math.floor(Number(population) || 0)));
    return Array.from({ length: n }, (_, i) => villageFairy(i));
}

const NAME_A = ['Li', 'Ny', 'Ae', 'Si', 'Fae', 'Ty', 'Me', 'Ilu', 'Zi', 'Ori', 'Wy', 'Ela'];
const NAME_B = ['ri', 'la', 'wen', 'nel', 'mi', 'thi', 'sa', 'lu', 'ra', 'vi'];
const NAME_C = ['elle', 'a', 'ië', 'is', 'wyn', 'ra', 'en', 'iel'];

/** Nombre de hada (determinista por índice) */
export function fairyName(i) {
    const r = rng(hashId(`name-${i}`));
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    return pick(NAME_A) + pick(NAME_B) + pick(NAME_C);
}

const SYLLABLES = ['li', 'ri', 'ae', 'fey', 'nu', 'syl', 'wë', 'thi', 'lo', 'mi', 'el', 'vai', 'qui',
    'ñi', 'tir', 'ya', 'sha', 'lë', 'ou', 'pip', 'tiw', 'ün', 'zi', 'raë'];
const PUNCT = ['!', '~', '...', '?', ' ✨', '!!'];

/** Frase en idioma hada (inventado, sin traducción): 2-5 palabras de 1-3 sílabas */
export function fairySpeech(seed) {
    const r = rng(hashId(`speech-${seed}`));
    const words = 2 + Math.floor(r() * 4);
    const out = [];
    for (let w = 0; w < words; w++) {
        let word = '';
        const syl = 1 + Math.floor(r() * 3);
        for (let s = 0; s < syl; s++) word += SYLLABLES[Math.floor(r() * SYLLABLES.length)];
        if (r() < 0.2 && word.length > 3) word = word.slice(0, 2) + "'" + word.slice(2);
        out.push(word);
    }
    const text = out.join(' ');
    return text.charAt(0).toUpperCase() + text.slice(1) + PUNCT[Math.floor(r() * PUNCT.length)];
}

/** Intensidad del brillo (1 = normal, hasta 2.5) del hada asignada según la distancia del jugador */
export function fairyGlow(distance, assigned = true) {
    if (!assigned) return 1;
    const d = Math.max(0, Number(distance));
    if (!Number.isFinite(d)) return 1;
    return 1 + 1.5 * Math.max(0, Math.min(1, 1 - d / FAIRY_GLOW_RANGE));
}

/** Posición animada (casillas) del hada en el instante t: revolotea en un ocho alrededor de su punto */
export function fairyFlight(f, t) {
    const a = t / 1400 + f.phase;
    return {
        x: f.x + Math.sin(a) * 0.45,
        y: f.y + Math.sin(a * 2) * 0.22,
        lift: 0.7 + 0.12 * Math.sin(t / 300 + f.phase)
    };
}

/** Hada a la que se habla al tocar la casilla (tx, ty): la más cercana a ≤ 1 casilla del toque */
export function fairyAtTile(fairies, tx, ty, t) {
    let best = null, bestD = 1.2;
    for (const f of fairies) {
        const p = fairyFlight(f, t);
        const d = Math.hypot(p.x - (tx + 0.5), p.y - p.lift - (ty + 0.5));
        const d2 = Math.hypot(p.x - (tx + 0.5), p.y - (ty + 0.5));
        const m = Math.min(d, d2);
        if (m < bestD) { bestD = m; best = f; }
    }
    return best;
}
