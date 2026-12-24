/**
 * StepDirection.js
 * El mundo es una rejilla de 4 direcciones: una diagonal (dos flechas a la vez,
 * o el joystick táctil inclinado) se anda en escalera, alternando un paso
 * vertical y uno horizontal. Si el paso que toca está bloqueado y el otro no,
 * se da el otro (así se resbala por las paredes en vez de quedarse parado).
 */

/**
 * @param {{up?:boolean,down?:boolean,left?:boolean,right?:boolean}} pressed
 * @param {'x'|'y'|null} lastAxis eje del último paso dado
 * @param {(step:{dx:number,dy:number})=>boolean} [canStep]
 * @returns {{dx:number,dy:number,dir:string,axis:'x'|'y'}|null}
 */
export function chooseStep(pressed, lastAxis = null, canStep = null) {
    const vy = pressed.up ? -1 : pressed.down ? 1 : 0;
    const hx = pressed.left ? -1 : pressed.right ? 1 : 0;
    const v = vy ? { dx: 0, dy: vy, dir: vy < 0 ? 'up' : 'down', axis: 'y' } : null;
    const h = hx ? { dx: hx, dy: 0, dir: hx < 0 ? 'left' : 'right', axis: 'x' } : null;
    if (!v || !h) return v || h;
    const [first, second] = lastAxis === 'y' ? [h, v] : [v, h];
    if (canStep && !canStep(first) && canStep(second)) return second;
    return first;
}
