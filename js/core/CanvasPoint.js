/**
 * CanvasPoint.js
 * Convierte la posición de un clic/toque en coordenadas internas del canvas
 * teniendo en cuenta `object-fit: contain` (franjas negras al escalar)
 * o `object-fit: cover` (contenido recortado, móvil en vertical a pantalla completa).
 * Sin esto, en móvil el toque cae varias casillas por encima/debajo.
 */

/**
 * @param {number} clientX
 * @param {number} clientY
 * @param {{left:number, top:number, width:number, height:number}} rect  getBoundingClientRect() del canvas
 * @param {number} canvasW  canvas.width (resolución interna)
 * @param {number} canvasH  canvas.height
 * @param {string} [fit='contain']  valor de object-fit del canvas
 * @returns {{x:number, y:number, inside:boolean}}
 */
export function canvasPointFromClient(clientX, clientY, rect, canvasW, canvasH, fit = 'contain') {
    if (!rect.width || !rect.height || !canvasW || !canvasH) {
        return { x: 0, y: 0, inside: false };
    }
    // Escala real del contenido (contain = la menor de las dos, cover = la mayor)
    const pick = fit === 'cover' ? Math.max : Math.min;
    const scale = pick(rect.width / canvasW, rect.height / canvasH);
    const drawnW = canvasW * scale;
    const drawnH = canvasH * scale;
    const offsetX = (rect.width - drawnW) / 2;
    const offsetY = (rect.height - drawnH) / 2;

    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    const inside = x >= 0 && y >= 0 && x < canvasW && y < canvasH;
    return { x, y, inside };
}
