/**
 * Utilidades de colocación de texto en el canvas (sin dependencias, testeables en Node)
 */

/**
 * X centrada de un texto ajustada para que quepa entero dentro del canvas
 * (tiene en cuenta la transformación actual: escala del DPR y desplazamientos).
 */
export function clampTextX(ctx, text, centerX, margin = 2) {
    const canvas = ctx.canvas;
    if (!canvas || typeof ctx.measureText !== 'function') return centerX;
    const t = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const scale = (t && t.a) || 1, offset = (t && t.e) || 0;
    const left = -offset / scale, right = (canvas.width - offset) / scale;
    const half = ctx.measureText(text).width / 2;
    if (half * 2 + margin * 2 >= right - left) return (left + right) / 2;
    return Math.min(Math.max(centerX, left + half + margin), right - half - margin);
}
