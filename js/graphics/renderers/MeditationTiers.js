/**
 * MeditationTiers.js
 * Parámetros del efecto visual de meditación según el nivel de la skill MEDITATE (0-100).
 * Cuanto mayor el nivel, más grande y espectacular es el efecto.
 */

const lerp = (a, b, t) => a + (b - a) * t;

/** Colores [r,g,b] por rango: violeta → azul celeste → dorado */
const LOW = [[138, 43, 226], [75, 0, 130], [106, 90, 205]];
const MID = [[90, 140, 255], [140, 90, 255], [80, 200, 255]];
const HIGH = [[255, 210, 90], [255, 160, 60], [255, 245, 180]];

function mixColor(a, b, t) {
    return a.map((v, i) => Math.round(lerp(v, b[i], t)));
}

/**
 * @param {number} level - Nivel de la skill meditar (se recorta a 0-100)
 * @returns {Object} Parámetros del efecto
 */
export function getMeditationTier(level) {
    const lv = Math.max(0, Math.min(100, Number(level) || 0));
    const t = lv / 100;
    const palette = t < 0.5
        ? LOW.map((c, i) => mixColor(c, MID[i], t / 0.5))
        : MID.map((c, i) => mixColor(c, HIGH[i], (t - 0.5) / 0.5));
    return {
        level: lv,
        t,
        spirals: 2 + Math.floor(t * 5),        // 2 → 7 espirales
        spiralHeight: Math.round(lerp(40, 120, t)),
        spiralRadius: lerp(10, 26, t),
        particleSize: lerp(1.5, 3, t),
        auraRadius: lerp(18, 48, t),
        auraAlpha: lerp(0.4, 0.5, t),
        groundRing: lv >= 20,                  // círculo de energía a los pies
        sparkles: lv >= 40 ? Math.round(lerp(6, 24, (lv - 40) / 60)) : 0,
        lightning: lv >= 70,                   // rayos alrededor del aura
        shockwave: lv >= 90,                   // ondas expansivas
        additive: lv >= 50,                    // mezcla aditiva (brillo)
        palette,
    };
}
