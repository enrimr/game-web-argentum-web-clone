/**
 * Posición visual del jugador para que la cámara lo siga de forma continua.
 *
 * El jugador se mueve de casilla en casilla: su x/y cambia de golpe cada MOVE_DELAY ms y la
 * cámara, calculada directamente con esa x/y, saltaba una casilla entera (32 px) en cada paso.
 * Aquí se interpola linealmente desde donde se veía hasta la casilla nueva durante lo que dura
 * el paso, así el jugador avanza deslizándose y la cámara lo acompaña sin tirones.
 *
 * - Pasos de más de una casilla (teletransporte, puerta, cambio de mapa) se aplican al instante.
 * - Si llega un paso antes de terminar el anterior, se parte de la posición visible: nunca hay
 *   saltos hacia atrás y el desfase queda acotado (siempre acaba en la casilla real).
 * - La duración se adapta al ritmo real de pasos (caballo, super velocidad) sin depender de
 *   quién mueve al jugador (teclado, clic, servidor).
 */

/**
 * @param {Object} [opts]
 * @param {number} [opts.quantum] - redondeo de la salida (1/TILE_SIZE = píxeles enteros)
 */
export function createStepTween({ quantum = 0 } = {}) {
    let from = null, to = null, key = null, t0 = 0, dur = 0, lastStepAt = -Infinity;
    const q = v => (quantum > 0 ? Math.round(v / quantum) * quantum : v);

    function current(now) {
        if (!to) return null;
        const p = dur > 0 ? Math.min(1, Math.max(0, (now - t0) / dur)) : 1;
        return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p };
    }

    /**
     * @param {number} x - casilla real del jugador
     * @param {number} y
     * @param {*} mapKey - si cambia, se recoloca sin animar
     * @param {number} now - ms
     * @param {number} stepMs - duración esperada de un paso
     * @returns {{x:number,y:number}} posición a dibujar
     */
    function update(x, y, mapKey, now, stepMs) {
        if (!to || mapKey !== key || Math.max(Math.abs(x - to.x), Math.abs(y - to.y)) > 1) {
            from = { x, y }; to = { x, y }; key = mapKey; dur = 0; lastStepAt = -Infinity;
        } else if (x !== to.x || y !== to.y) {
            const pos = current(now);
            // Si el jugador ya iba lejos de la casilla de destino (p. ej. dos pasos seguidos muy
            // rápidos), mejor colocarlo que dejarle arrastrar más de una casilla de retraso
            const far = Math.max(Math.abs(x - pos.x), Math.abs(y - pos.y)) > 1.5;
            const interval = now - lastStepAt;
            from = far ? { x, y } : pos;
            to = { x, y };
            t0 = now;
            dur = Math.max(0, Math.min(stepMs, interval));
            lastStepAt = now;
        }
        const pos = current(now);
        return { x: q(pos.x), y: q(pos.y) };
    }

    /** ¿Sigue deslizándose? */
    function moving(now) { return !!to && dur > 0 && now - t0 < dur; }

    return { update, moving };
}

/**
 * Cámara de un fotograma: casilla entera (la que usan todas las capas para recorrer casillas
 * y cachés) más un desplazamiento en píxeles enteros que se aplica a todo el dibujo del mundo.
 * @param {number} camX - cámara visual (puede tener decimales)
 * @param {number} camY
 * @param {number} tileSize
 * @returns {{x:number,y:number,shiftX:number,shiftY:number}}
 */
export function splitCamera(camX, camY, tileSize) {
    const axis = v => {
        let i = Math.floor(v);
        let s = Math.round((v - i) * tileSize);
        if (s >= tileSize) { i += 1; s = 0; }
        return [i, s];
    };
    const [x, shiftX] = axis(camX);
    const [y, shiftY] = axis(camY);
    return { x, y, shiftX, shiftY };
}
