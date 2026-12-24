/**
 * Desplazamiento vertical de la cámara para que el jugador quede centrado en la parte
 * del mapa que NO tapa la interfaz (en el móvil vertical el canvas ocupa toda la pantalla
 * y el joystick, los botones y las barras flotan encima de la parte de abajo).
 * Sin desplazamiento, todo lo que está unas casillas por debajo del jugador queda oculto
 * bajo los controles; con él, se ve lo mismo por arriba que por abajo.
 */

/**
 * @param {Object} p
 * @param {{top:number,height:number}} p.canvasRect - rectángulo del canvas en pantalla (CSS px)
 * @param {number} p.canvasHeight - alto del canvas en píxeles internos
 * @param {number} p.canvasWidth - ancho del canvas en píxeles internos
 * @param {number} p.rectWidth - ancho del canvas en pantalla (CSS px)
 * @param {number} p.tileSize
 * @param {number} p.viewportRows
 * @param {number} p.freeTop - borde inferior de la interfaz de arriba (CSS px)
 * @param {number} p.freeBottom - borde superior de los controles de abajo (CSS px)
 * @returns {number} filas que baja la cámara (positivo = el jugador se ve más arriba)
 */
export function computeCameraOffsetRows({ canvasRect, canvasWidth, canvasHeight, rectWidth, tileSize, viewportRows, freeTop, freeBottom }) {
    if (!(canvasRect?.height > 0) || !(canvasHeight > 0) || !(freeBottom > freeTop)) return 0;
    // object-fit: cover -> misma escala en los dos ejes, recorte centrado
    const scale = Math.max(rectWidth / canvasWidth, canvasRect.height / canvasHeight);
    const tilePx = tileSize * scale;
    // Sin desplazamiento el jugador está en el centro de la pantalla: se mueve lo que
    // separa ese centro del centro de la zona libre
    const screenCenter = canvasRect.top + canvasRect.height / 2;
    const freeCenter = (freeTop + freeBottom) / 2;
    const rows = Math.round((screenCenter - freeCenter) / tilePx);
    const limit = Math.max(0, Math.floor(viewportRows / 2) - 1);
    return Math.max(-limit, Math.min(limit, rows)) || 0;
}

/**
 * Y de la cámara con desplazamiento. La cámara sigue siempre al jugador, también junto
 * a los bordes del mapa: lo que queda fuera del mapa se pinta en negro, así el jugador
 * nunca se queda pegado al borde de la pantalla ni bajo el HUD o los controles.
 */
export function cameraTopY(playerY, viewportRows, mapHeight, offsetRows = 0) {
    return playerY - Math.floor(viewportRows / 2) + offsetRows;
}

/** X de la cámara: centrada en el jugador, sin limitarla a los bordes del mapa. */
export function cameraLeftX(playerX, viewportCols) {
    return playerX - Math.floor(viewportCols / 2);
}
