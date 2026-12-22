/**
 * FairyRenderer.js
 * Hada acompañante (estilo Zelda): sigue al jugador con un poco de retraso, le da vueltas
 * alrededor, flota arriba y abajo y de vez en cuando hace un ocho. De noche ilumina.
 * También dibuja la antorcha en la mano y el brillo de las armas fluorescentes.
 *
 * La trayectoria (fairyOffset) y el seguimiento (followStep) son funciones puras para tests.
 */
import { addLight } from './NightLight.js';
import { ITEM_TYPES } from '../../systems/ItemTypes.js';
import { playerHalo, itemLight } from '../../systems/PlayerLight.js';

/** Escala del dibujo del hada (intermedia: visible pero sin tapar al personaje) */
export const FAIRY_SCALE = 0.75;

/** Vuelta completa alrededor del jugador (ms) */
export const ORBIT_MS = 4200;

/**
 * Posición del hada respecto al centro del jugador (en casillas) en el instante t (ms).
 * { x, y, lift, front }: x/y en el suelo (elipse en perspectiva), lift = altura de vuelo,
 * front = si va por delante del jugador (se dibuja encima) o por detrás.
 */
export function fairyOffset(t) {
    const a = (t / ORBIT_MS) * Math.PI * 2;
    // Radio que respira y un ocho suave que se superpone a la vuelta
    const r = 0.78 + 0.12 * Math.sin(t / 1700);
    const x = Math.cos(a) * r + 0.18 * Math.sin(a * 2 + t / 2300);
    const y = Math.sin(a) * r * 0.42 + 0.08 * Math.sin(a * 3);
    const lift = 0.88 + 0.14 * Math.sin(t / 260) + 0.06 * Math.sin(t / 97);
    return { x, y, lift, front: Math.sin(a) >= 0 };
}

/**
 * Acerca la posición del hada (pos, en casillas) a su objetivo con suavizado exponencial.
 * Si se ha quedado muy lejos (teletransporte, cambio de mapa) salta directamente.
 */
export function followStep(pos, target, dt, lagMs = 260) {
    if (!pos || Math.hypot(target.x - pos.x, target.y - pos.y) > 8) return { x: target.x, y: target.y };
    const k = 1 - Math.exp(-Math.max(0, dt) / lagMs);
    return { x: pos.x + (target.x - pos.x) * k, y: pos.y + (target.y - pos.y) * k };
}

// Estado del seguimiento por portador (jugador local, otros jugadores...)
const follow = new Map();

/** Posición actual (en casillas) del hada del portador id que sigue a (wx, wy) */
export function updateFairy(id, wx, wy, now = Date.now()) {
    const st = follow.get(id);
    const pos = followStep(st?.pos, { x: wx, y: wy }, st ? now - st.t : 0);
    follow.set(id, { pos, t: now });
    return pos;
}

/** Olvida el hada de un portador */
export function resetFairy(id) { follow.delete(id); }

/**
 * Colores del hada según su rol (ataque, defensa o curación); sin rol, blanco azulado.
 * glow: [r, g, b] del halo, body: color del cuerpo.
 */
export function fairyColors(role) {
    switch (role) {
        case 'attack': return { glow: [255, 140, 110], body: '#fff0e8' };
        case 'defense': return { glow: [130, 190, 255], body: '#eef6ff' };
        case 'heal': return { glow: [130, 240, 150], body: '#f0fff2' };
        default: return { glow: [190, 230, 255], body: '#ffffff' };
    }
}

/**
 * Dibuja el hada del portador id. toScreen(wx, wy) -> {x, y} en píxeles. layer: 'back' | 'front'
 * (se llama antes y después de dibujar al jugador para que pase por detrás y por delante).
 * role tiñe su halo (ataque rojo, defensa azul, curación verde).
 */
export function drawFairy(ctx, id, wx, wy, toScreen, tile, layer, now = Date.now(), night = 0, role = null) {
    // El seguimiento se hace en coordenadas de pantalla (en casillas): la cámara salta de
    // casilla en casilla con el jugador, así que seguir su posición en el mundo hacía que el
    // hada diera un tirón hacia atrás en cada paso. En pantalla el jugador apenas se mueve
    // (solo en los bordes del mapa) y el hada lo acompaña sin saltos.
    const anchor = toScreen(wx, wy);
    const st = follow.get(id);
    const pos = layer === 'back' || !st ? updateFairy(id, anchor.x / tile, anchor.y / tile, now) : st.pos;
    const o = fairyOffset(now);
    if ((layer === 'front') !== o.front) return;
    const base = { x: pos.x * tile, y: pos.y * tile };
    const cx = base.x + tile / 2 + o.x * tile, ground = base.y + tile * 0.85 + o.y * tile;
    const cy = ground - o.lift * tile, s = (tile / 32) * FAIRY_SCALE;
    ctx.save();
    // Sombra en el suelo
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, ground, 5 * s, 2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Halo (grande y con pulso para que se vea también de día)
    const { glow: g, body } = fairyColors(role);
    const rgb = g.join(',');
    const pulse = 1 + 0.12 * Math.sin(now / 180);
    const R = 15 * s * pulse;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    glow.addColorStop(0, 'rgba(255,255,240,1)');
    glow.addColorStop(0.3, `rgba(${rgb},0.75)`);
    glow.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    // Alas que aletean
    const flap = 0.45 + 0.55 * Math.abs(Math.sin(now / 45));
    ctx.fillStyle = 'rgba(230,250,255,0.85)';
    ctx.strokeStyle = `rgba(${rgb},0.9)`;
    ctx.lineWidth = Math.max(1, 0.6 * s);
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 4.8 * s, cy - 2.2 * s, 5 * s * flap, 3 * s, dir * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx + dir * 3.8 * s, cy + 2 * s, 3.2 * s * flap, 1.9 * s, -dir * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    // Cuerpo
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    // Chispitas que deja detrás
    ctx.fillStyle = 'rgba(255,250,200,0.8)';
    for (let i = 1; i <= 3; i++) {
        const p = fairyOffset(now - i * 120);
        const px = base.x + tile / 2 + p.x * tile, py = base.y + tile * 0.85 + p.y * tile - p.lift * tile;
        const r = (2.2 - i * 0.5) * s;
        ctx.fillRect(px - r / 2, py - r / 2, r, r);
    }
    ctx.restore();
    if (night > 0) addLight(cx, cy, tile * 1.4, 0.7, g); // su propio brillo
}

/** Antorcha en la mano del escudo (lado izquierdo de la casilla del personaje) */
export function drawHeldTorch(ctx, x, y, tile, facing = 'down', now = Date.now()) {
    const s = tile / 32, side = facing === 'left' ? 1 : -1;
    const hx = x + tile / 2 + side * 9 * s, hy = y + tile * 0.62;
    ctx.save();
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(hx - 1.2 * s, hy - 9 * s, 2.4 * s, 11 * s);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(hx - 1.8 * s, hy - 10 * s, 3.6 * s, 2 * s);
    const f = 1 + 0.18 * Math.sin(now / 70);
    [['#ff6a1f', 3, 7], ['#ffc23e', 2, 5], ['#fff3b0', 1, 3]].forEach(([col, w, h], i) => {
        const sway = Math.sin(now / (150 + i * 31)) * 0.6 * s;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(hx - w * s, hy - 10 * s);
        ctx.quadraticCurveTo(hx - w * s, hy - (10 + h * 0.6 * f) * s, hx + sway, hy - (10 + h * f) * s);
        ctx.quadraticCurveTo(hx + w * s, hy - (10 + h * 0.6 * f) * s, hx + w * s, hy - 10 * s);
        ctx.closePath();
        ctx.fill();
    });
    ctx.restore();
    return { x: hx, y: hy - 12 * s };
}

/** Brillo de un arma fluorescente en la mano del arma */
export function drawWeaponGlow(ctx, x, y, tile, color, facing = 'down', now = Date.now()) {
    const s = tile / 32, side = facing === 'left' ? -1 : 1;
    const gx = x + tile / 2 + side * 10 * s, gy = y + tile * 0.42;
    const pulse = 0.55 + 0.2 * Math.sin(now / 300);
    const [r, g, b] = color;
    const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, 10 * s);
    gr.addColorStop(0, `rgba(${r},${g},${b},${pulse})`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr;
    ctx.fillRect(gx - 10 * s, gy - 10 * s, 20 * s, 20 * s);
    ctx.restore();
    return { x: gx, y: gy };
}

/** ¿Lleva una antorcha (objeto de luz que no es arma) en la mano del escudo? */
export function holdsTorch(player) {
    const t = player?.equipped?.shield;
    return !!itemLight(t) && ITEM_TYPES[t]?.type === 'tool';
}

/** Antorcha en la mano (muñeco redondeado) y brillo del arma fluorescente (solo de noche) */
export function drawLightGear(ctx, player, pos, tile, now = Date.now(), daylight = 1, { round = true } = {}) {
    if (!player || player.isGhost) return;
    // Con los sprites antiguos la antorcha ya va en la capa de equipo (EquippedItemSprites)
    if (round && holdsTorch(player)) drawHeldTorch(ctx, pos.x, pos.y, tile, player.facing, now);
    const wl = itemLight(player.equipped?.weapon);
    if (wl && daylight < 1) drawWeaponGlow(ctx, pos.x, pos.y, tile, wl.color, player.facing, now);
}

/** Registra de noche el halo de luz de un personaje (centrado en su casilla) */
export function addPlayerHalo(player, pos, tile, daylight) {
    const halo = playerHalo(player, daylight);
    if (halo.radius > 0) addLight(pos.x + tile / 2, pos.y + tile / 2, halo.radius * tile, halo.intensity, halo.color);
    return halo;
}
