/**
 * MeditationTiers.js
 * Parámetros del efecto de meditación según el nivel de la skill MEDITATE (0-100),
 * tal como se diseñó en la propuesta 5 (propuesta-sprites-5.html, medTier):
 * anillo a los pies, espirales y partículas que crecen con el nivel, y efectos que se
 * desbloquean: runas (20), destellos (40), halo (50), rayos (70) y ondas expansivas (90).
 * El color pasa de violeta a azul y a dorado.
 */

const lerp = (a, b, t) => a + (b - a) * t;

/** Paletas [r,g,b] ×3 por rango: violeta → azul → dorado */
export const MED_PAL = [
    [[138, 43, 226], [75, 0, 130], [106, 90, 205]],
    [[90, 140, 255], [140, 90, 255], [80, 200, 255]],
    [[255, 210, 90], [255, 160, 60], [255, 245, 180]],
];

/** Umbrales de nivel en los que aparece cada efecto extra */
export const MED_STEPS = { runes: 20, sparks: 40, halo: 50, bolts: 70, shock: 90 };

/** Nivel a partir del cual el aura ya no necesita refuerzo de visibilidad */
export const MED_VIS_UNTIL = 40;

/**
 * @param {number} level - Nivel de la skill meditar (se recorta a 0-100)
 * @returns {Object} Parámetros del efecto (mismos nombres que la propuesta 5)
 */
export function getMeditationTier(level) {
    const lv = Math.max(0, Math.min(100, Number(level) || 0));
    const t = lv / 100, L = (a, b) => lerp(a, b, t);
    const lo = t < 0.5 ? 0 : 1, u = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
    const pal = MED_PAL[lo].map((c, i) => c.map((v, j) => Math.round(v + (MED_PAL[lo + 1][i][j] - v) * u)));
    return {
        level: lv,
        t,
        pal,
        ring: L(9, 20),                         // radio del anillo a los pies
        h: L(26, 62),                           // altura de espirales y partículas
        sr: L(8, 18),                           // radio de las espirales
        parts: Math.round(L(6, 18)),            // partículas que suben
        spirals: 1 + Math.floor(t * 4),         // 1 → 5 espirales
        sp: Math.round(L(10, 22)),              // puntos por espiral
        runes: lv >= MED_STEPS.runes ? 4 + Math.floor(t * 5) : 0,
        sparks: lv >= MED_STEPS.sparks ? Math.round(6 + (lv - 40) / 60 * 12) : 0,
        halo: lv >= MED_STEPS.halo,
        bolts: lv >= MED_STEPS.bolts,
        shock: lv >= MED_STEPS.shock,
        // Refuerzo de visibilidad para niveles bajos (1 a nivel 0 → 0 desde MED_VIS_UNTIL): el violeta
        // oscuro de 1 px de la propuesta se confundía con la hierba; no cambia nada a partir de ese nivel
        vis: Math.max(0, 1 - lv / MED_VIS_UNTIL),
        // Luz que da de noche (setMedLv de la propuesta 5): más grande, intensa y del color del nivel.
        // y: altura del centro respecto a los pies
        light: { y: -12, r: Math.round(28 + t * 40), i: +(0.6 + t * 0.3).toFixed(2), c: pal[2] },
    };
}
