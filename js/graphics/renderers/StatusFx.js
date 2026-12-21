/**
 * StatusFx.js
 * Efectos de estado que se dibujan ENCIMA del sprite actual de cualquier personaje
 * (jugador, otros jugadores, PNJ, guardias, monstruos), portados de propuesta-sprites-5.html:
 *  - hitP   Daño físico:  destello blanco→rojo, retroceso, onda de impacto, tajos y gotas de sangre (una vez)
 *  - hitM   Daño mágico:  tinte violeta, anillo de chispas, onda en el suelo y estrellas que suben (una vez)
 *  - para   Paralizado:   tinte amarillo, chispas eléctricas, anillo en los pies y temblor (en bucle)
 *  - poison Envenenado:   tinte verde que late, burbujas que suben, calavera encima y vaivén (en bucle)
 *
 * No necesita sprites nuevos: trabaja con la silueta (píxeles opacos) del sprite que se le pase.
 *
 * Estado en la propia entidad:
 *  - entity.poisoned        (bool)
 *  - entity.paralyzedUntil  (ms, Date.now()) o entity.paralyzed (bool)
 *  - entity.hitFx           {kind: 'hitP'|'hitM', t0, dir}  (lo pone triggerHit)
 */

export const STATUS_FX = {
    hitP: { name: 'Daño físico', frames: 6, ms: 70, once: true },
    hitM: { name: 'Daño mágico', frames: 6, ms: 80, once: true },
    para: { name: 'Paralizado', frames: 6, ms: 90 },
    poison: { name: 'Envenenado', frames: 8, ms: 140 },
};

// ---------- Estado ----------

/** Marca un golpe recibido para dibujar su efecto. kind: 'physical' | 'magic' (o 'hitP'/'hitM') */
export function triggerHit(entity, kind = 'physical', dir = null, now = Date.now()) {
    if (!entity) return;
    const k = kind === 'magic' || kind === 'hitM' ? 'hitM' : 'hitP';
    entity.hitFx = { kind: k, t0: now, dir: dir || entity.facing || 'down' };
}

/** ¿Está paralizado? (por tiempo del servidor o por flag) */
export function isParalyzed(entity, now = Date.now()) {
    if (!entity) return false;
    if (entity.paralyzed === true) return true;
    if (entity.debuffs && entity.debuffs.paralyzed) {
        const p = entity.debuffs.paralyzed;
        if (!p.duration || now - (p.startTime || 0) < p.duration) return true;
    }
    return !!entity.paralyzedUntil && entity.paralyzedUntil > now;
}

/** Aplica un aviso de estado del servidor (npc_status_changed / player_status_broadcast) a la entidad */
export function applyStatusChange(entity, data, now = Date.now()) {
    if (!entity || !data) return false;
    if (data.effect === 'paralyzed') {
        // Sin duración (versiones antiguas del servidor): 5 s, como el hechizo
        entity.paralyzedUntil = data.active ? now + (Number(data.duration) || 5000) : 0;
        return true;
    }
    if (data.effect === 'poisoned') {
        entity.poisoned = !!data.active;
        return true;
    }
    return false;
}

/**
 * Efectos activos de la entidad, del de abajo al de encima, con su fotograma.
 * @returns {{id: string, f: number, dir: string}[]}
 */
export function getActiveStatusFx(entity, now = Date.now(), extra = {}) {
    const out = [];
    if (!entity) return out;
    if (entity.poisoned || extra.poisoned) out.push({ id: 'poison', f: loopFrame('poison', now), dir: entity.facing || 'down' });
    if (isParalyzed(entity, now) || extra.paralyzed) out.push({ id: 'para', f: loopFrame('para', now), dir: entity.facing || 'down' });
    const h = entity.hitFx;
    if (h) {
        const S = STATUS_FX[h.kind];
        const f = Math.floor((now - h.t0) / S.ms);
        if (f >= 0 && f < S.frames) out.push({ id: h.kind, f, dir: h.dir || 'down' });
        else if (f >= S.frames) entity.hitFx = null;
    }
    return out;
}

function loopFrame(id, now) {
    const S = STATUS_FX[id];
    return Math.floor(now / S.ms) % S.frames;
}

const sideOf = dir => (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);

/** Desplazamiento del sprite (retroceso del golpe, temblor de la parálisis, vaivén del veneno) */
export function statusOffset(fx) {
    let dx = 0, dy = 0;
    for (const { id, f, dir } of fx) {
        const sd = sideOf(dir);
        if (id === 'hitP') { dx += sd ? [-3, -2, -1, -1, 0, 0][f] * sd : [2, -2, 1, -1, 0, 0][f]; dy += [-1, -1, 0, 0, 0, 0][f]; }
        else if (id === 'hitM') dx += [1, -1, 1, -1, 0, 0][f];
        else if (id === 'para') dx += [0, 1, 0, 0, -1, 0][f];
        else if (id === 'poison') dx += [0, 0, 1, 1, 0, 0, -1, -1][f];
    }
    return { dx, dy };
}

/** Tinte de la silueta para el fotograma: [color, alfa] */
export function statusTint(id, f) {
    if (id === 'hitP') return [f ? '#ff4a3a' : '#ffffff', [0.85, 0.45, 0.22, 0, 0, 0][f]];
    if (id === 'hitM') return ['#b98cff', [0.75, 0.55, 0.4, 0.28, 0.15, 0][f]];
    if (id === 'para') return ['#fff4a8', 0.2];
    if (id === 'poison') return ['#46d65a', 0.22 + 0.12 * Math.sin(f / 8 * 6.283)];
    return [null, 0];
}

// ---------- Silueta del sprite (caja y tinte), cacheadas por sprite ----------

const bboxCache = new WeakMap();
const tintCache = new WeakMap();

function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    return null;
}

/** Caja de los píxeles opacos del sprite (coordenadas locales) */
export function spriteBBox(sprite) {
    const W = Math.max(1, sprite.width || 32), H = Math.max(1, sprite.height || 32);
    const full = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
    if (typeof sprite !== 'object') return full;
    let bb = bboxCache.get(sprite);
    if (bb) return bb;
    bb = full;
    try {
        const c = makeCanvas(W, H);
        if (c) {
            const g = c.getContext('2d');
            g.drawImage(sprite, 0, 0);
            const d = g.getImageData(0, 0, W, H).data;
            let x0 = W, y0 = H, x1 = -1, y1 = -1;
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) {
                if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
            if (x1 >= 0) bb = { x0, y0, x1, y1 };
        }
    } catch { /* sin canvas (tests) o sprite sin cargar: caja completa */ }
    bboxCache.set(sprite, bb);
    return bb;
}

function tinted(sprite, col) {
    let m = tintCache.get(sprite);
    if (!m) { m = new Map(); tintCache.set(sprite, m); }
    let t = m.get(col);
    if (t !== undefined) return t;
    t = null;
    try {
        const c = makeCanvas(sprite.width, sprite.height);
        if (c) {
            const g = c.getContext('2d');
            g.drawImage(sprite, 0, 0);
            g.globalCompositeOperation = 'source-in';
            g.fillStyle = col;
            g.fillRect(0, 0, c.width, c.height);
            t = c;
        }
    } catch { t = null; }
    m.set(col, t);
    return t;
}

// ---------- Dibujo ----------

/**
 * Dibuja el personaje con sus efectos de estado: aplica el desplazamiento al dibujo normal (drawFn)
 * y después pinta el tinte de la silueta y las partículas encima.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} entity     entidad con poisoned / paralyzedUntil / hitFx
 * @param {CanvasImageSource} sprite  sprite actual (para la silueta); puede ser null (solo partículas)
 * @param {number} x,y        esquina del sprite en pantalla
 * @param {Function} drawFn   dibuja el personaje normal (sprite, equipo...) en x,y
 * @param {Object} [opts]     {tint: true, now, paralyzed, poisoned}
 */
export function drawWithStatusFx(ctx, entity, sprite, x, y, drawFn, opts = {}) {
    const now = opts.now ?? Date.now();
    const fx = getActiveStatusFx(entity, now, opts);
    if (!fx.length) { if (drawFn) drawFn(); return fx; }
    const { dx, dy } = statusOffset(fx);
    ctx.save();
    ctx.translate(dx, dy);
    if (drawFn) drawFn();
    drawStatusOverlay(ctx, sprite, x, y, fx, opts);
    ctx.restore();
    return fx;
}

/** Solo la capa de encima (tinte + partículas), sin desplazar nada */
export function drawStatusOverlay(ctx, sprite, x, y, fx, opts = {}) {
    const size = opts.size || 32;
    // Sprites redondeados (propuesta 5): se dibujan desplazados por su anclaje
    if (sprite && sprite.round) { x -= sprite.ax; y -= sprite.ay; }
    const bb = sprite ? spriteBBox(sprite) : { x0: 4, y0: 2, x1: size - 5, y1: size - 2 };
    const o = {
        x0: x + bb.x0, x1: x + bb.x1, y0: y + bb.y0, y1: y + bb.y1,
    };
    o.cx = (o.x0 + o.x1) / 2; o.cy = o.y0 + (o.y1 - o.y0) * 0.5;
    o.ox = o.cx; o.oy = o.y1 - 1;
    for (const e of fx) {
        if (opts.tint !== false && sprite) {
            const [col, a] = statusTint(e.id, e.f);
            const t = a > 0 && col ? tinted(sprite, col) : null;
            if (t) { ctx.save(); ctx.globalAlpha *= a; ctx.drawImage(t, x, y); ctx.restore(); }
        }
        ctx.save();
        DRAW[e.id](ctx, o, e.f, sideOf(e.dir));
        ctx.restore();
    }
}

const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function line(c, x0, y0, x1, y1, col) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy; c.fillStyle = col;
    for (let n = 0; n < 200; n++) {
        c.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
}
function ellipse(g, cx, cy, rx, ry, col) {
    g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
    if (typeof g.ellipse === 'function') g.ellipse(cx, cy, rx, ry, 0, 0, 6.283);
    g.stroke();
}

const DRAW = {
    hitP(g, o, f, sd) {
        const ix = sd > 0 ? o.x1 - 3 : sd < 0 ? o.x0 + 3 : o.cx, iy = o.y0 + (o.y1 - o.y0) * 0.45;
        if (f < 3) {
            const R = 2 + f * 2.5, a = 1 - f * 0.3;
            for (let k = 0; k < 8; k++) {
                const an = k / 8 * 6.283 + 0.3;
                for (let rr = R - 2; rr <= R; rr++) px(g, ix + Math.cos(an) * rr, iy + Math.sin(an) * rr, 1, 1, `rgba(255,240,200,${a})`);
            }
            if (f < 2) px(g, ix - 1, iy - 1, 3, 3, '#fff');
            for (let k = 0; k < 3; k++) line(g, o.cx - 5 + k * 3, iy - 5, o.cx - 1 + k * 3, iy + 4, `rgba(255,120,110,${a})`);
        }
        if (f >= 1 && f < 5) for (let k = 0; k < 5; k++) {
            const dirx = sd ? -sd : (k % 2 ? 1 : -1);
            px(g, ix + dirx * (1.5 + k * 0.7) * f, iy - 2.2 * f + 0.55 * f * f + k * 0.7, 1, 1, k % 2 ? '#c22a30' : '#8a1a22');
        }
    },
    hitM(g, o, f) {
        const col = [190, 140, 255];
        if (f < 4) {
            const R = 3 + f * 3.2;
            for (let k = 0; k < 12; k++) {
                const an = k / 12 * 6.283 + f * 0.4;
                px(g, o.cx + Math.cos(an) * R, o.cy + Math.sin(an) * R * 0.9, 1, 1, rgba(col, 1 - f * 0.22));
            }
            ellipse(g, o.cx, o.oy, 4 + f * 3, (4 + f * 3) * 0.36, rgba(col, 0.8 - f * 0.18));
        }
        for (let k = 0; k < 3; k++) {
            const an = f * 1.1 + k * 2.094, x = o.cx + Math.cos(an) * (9 - f * 0.8), y = o.y1 - (o.y1 - o.y0) * (f / 6) - k * 3, c = rgba(col, f < 5 ? 0.95 : 0.5);
            px(g, x - 1, y, 3, 1, c); px(g, x, y - 1, 1, 3, c); px(g, x, y, 1, 1, '#fff');
        }
    },
    para(g, o, f) {
        let s = (f + 1) * 9301 + 4929;
        const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
        for (let a = 0; a < 3; a++) {
            let x = o.x0 + R() * (o.x1 - o.x0), y = o.y0 + 4 + R() * Math.max(1, o.y1 - o.y0 - 4);
            for (let k = 0; k < 4; k++) {
                const nx = x + (R() - 0.5) * 8, ny = y + (R() - 0.5) * 8;
                line(g, x, y, nx, ny, k % 2 ? 'rgba(255,245,160,.95)' : '#ffffff'); x = nx; y = ny;
            }
        }
        const rx = Math.max(7, (o.x1 - o.x0) * 0.55);
        ellipse(g, o.ox, o.oy, rx, rx * 0.36, 'rgba(255,226,110,.75)');
        for (let k = 0; k < 4; k++) {
            const an = k / 4 * 6.283 + f * 0.25;
            px(g, o.ox + Math.cos(an) * rx - 0.5, o.oy + Math.sin(an) * rx * 0.36 - 0.5, 2, 2, 'rgba(255,250,200,.95)');
        }
    },
    poison(g, o, f) {
        for (let k = 0; k < 5; k++) {
            const ph = ((f + k * 1.7) % 8) / 8, x = o.x0 + 2 + (k * 7.3) % Math.max(4, o.x1 - o.x0 - 3), y = o.y1 - 3 - ph * (o.y1 - o.y0 + 2);
            const n = ph < 0.6 ? 2 : 1;
            px(g, x, y, n, n, `rgba(150,255,130,${1 - ph * 0.8})`);
        }
        const sx = Math.round(o.cx) - 2, sy = o.y0 - 7 + (f % 4 < 2 ? 0 : 1), c = 'rgba(150,255,130,.95)';
        ['.###.', '#.#.#', '#####', '.#.#.'].forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && px(g, sx + i, sy + j, 1, 1, c)));
    },
};
