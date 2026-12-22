/**
 * FairyVillageRenderer.js
 * Poblado de las hadas (fairy_glade): sprites de las casas (setas, flores, bellotas y el Árbol de la
 * Reina), flores brillantes en la hierba, las hadas que viven allí y el bocadillo cuando hablan.
 *
 * Datos del servidor (evento fairy_village): población y hada asignada. Sin conexión se usa la
 * población base y la asignación por hash del nombre. Lógica pura en js/world/FairyVillage.js.
 */
import { addLight, getDaylight } from './NightLight.js';
import { fairyColors } from './FairyRenderer.js';
import { isFairyRole } from '../../systems/FairyHelper.js';
import {
    FAIRY_VILLAGE_MAP, FAIRY_VILLAGE_BASE, FAIRY_HOUSES, FAIRY_TALK_RANGE, villageFairies, assignedFairy,
    fairyFlight, fairyGlow, fairySpeech, fairyAtTile, hashId
} from '../../world/FairyVillage.js';

const village = { population: null, assigned: null, freed: 0, requestedAt: -Infinity, announced: false, fairies: [], speech: null, talks: 0 };
let requester = null;

/** Quién pide los datos al servidor (lo pone Game.js con el socket). Devuelve false si no hay conexión */
export function setFairyVillageRequester(fn) { requester = fn; }

/**
 * Datos del servidor: { population, assigned, freed, role }. Tu hada del poblado es la misma que te
 * acompañaba: toma su tipo/color (role del servidor o, si no viene, ownRole = player.fairyRole).
 */
export function setFairyVillageData(data, ownRole = null) {
    if (!data || !Number.isFinite(data.population)) return null;
    village.population = Math.max(1, data.population);
    village.assigned = Number.isFinite(data.assigned) ? data.assigned : null;
    village.freed = Number(data.freed) || 0;
    village.fairies = villageFairies(village.population);
    const role = isFairyRole(data.role) ? data.role : ownRole;
    const mine = village.fairies[village.assigned];
    if (mine && isFairyRole(role)) mine.role = role;
    return village;
}

export function getFairyVillage() { return village; }

function ensureData(gameState, now) {
    if (now - village.requestedAt > 60000) {
        village.requestedAt = now;
        if (!(requester && requester() !== false) && village.population == null) {
            // Sin servidor: las hadas ancianas y asignación por hash del nombre
            setFairyVillageData({ population: FAIRY_VILLAGE_BASE, assigned: assignedFairy(gameState.player?.name || 'jugador', FAIRY_VILLAGE_BASE) }, gameState.player?.fairyRole);
        }
    }
}

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// ---------- Sprites de las casas ----------
const OUT = '#2b211d';
/** Rellena el trazo actual y le pone el contorno oscuro del estilo cozy */
function paint(ctx, fill, lw) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
}
function archPath(ctx, cx, by, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, by);
    ctx.lineTo(cx - w / 2, by - h + w / 2);
    ctx.arc(cx, by - h + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(cx + w / 2, by);
    ctx.closePath();
}
/** Puerta en arco con marco, tablones, pomo y escalón de piedra delante (a ras del borde de la huella) */
function door(ctx, cx, by, w, h, color = '#6b3f22') {
    const lw = Math.max(1, w * 0.1);
    // Escalón de piedra que sale hacia el camino
    ctx.beginPath();
    ctx.ellipse(cx, by + w * 0.12, w * 0.85, w * 0.22, 0, 0, Math.PI * 2);
    paint(ctx, '#b9b2a6', lw * 0.8);
    // Marco
    archPath(ctx, cx, by, w * 1.3, h + w * 0.15);
    paint(ctx, '#c8a46a', lw);
    archPath(ctx, cx, by, w, h);
    paint(ctx, color, lw * 0.8);
    // Tablones
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(1, w * 0.06);
    for (const k of [-0.18, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(cx + k * w, by - lw);
        ctx.lineTo(cx + k * w, by - h + w * 0.35);
        ctx.stroke();
    }
    ctx.fillStyle = '#ffd86a';
    ctx.beginPath();
    ctx.arc(cx + w * 0.25, by - h * 0.45, Math.max(1, w * 0.08), 0, Math.PI * 2);
    ctx.fill();
}

function windowGlow(ctx, x, y, r, night) {
    ctx.beginPath();
    ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
    paint(ctx, '#c8a46a', Math.max(1, r * 0.25));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    paint(ctx, night > 0.3 ? '#fff2a0' : '#9fd3e8', Math.max(1, r * 0.2));
    // Cruceta de la ventana
    ctx.strokeStyle = '#7a4a2a';
    ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    if (night > 0) addLight(x, y, r * 6, 0.5 * night, [255, 220, 140]);
}

/** Casa seta: tronco crema y sombrero rojo con lunares */
function drawMushroom(ctx, x, y, w, h, t, night) {
    const cx = x + w / 2, by = y + h;
    const lw = Math.max(1, w * 0.025);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, by);
    ctx.quadraticCurveTo(cx - w * 0.36, by - h * 0.5, cx - w * 0.26, by - h * 0.7);
    ctx.lineTo(cx + w * 0.26, by - h * 0.7);
    ctx.quadraticCurveTo(cx + w * 0.36, by - h * 0.5, cx + w * 0.3, by);
    ctx.closePath();
    paint(ctx, '#f3e6c8', lw);
    // Zócalo de piedras al pie del tronco
    ctx.fillStyle = '#a89f92';
    for (const dx of [-0.24, -0.12, 0.12, 0.24]) { ctx.beginPath(); ctx.ellipse(cx + dx * w, by - h * 0.03, w * 0.06, h * 0.04, 0, 0, Math.PI * 2); ctx.fill(); }
    door(ctx, cx, by, w * 0.2, h * 0.38);
    windowGlow(ctx, cx - w * 0.17, by - h * 0.45, w * 0.05, night);
    windowGlow(ctx, cx + w * 0.17, by - h * 0.5, w * 0.06, night);
    // Sombrero
    const capY = by - h * 0.66;
    const cap = ctx.createLinearGradient(0, capY - h * 0.7, 0, capY);
    cap.addColorStop(0, '#ff5a6e');
    cap.addColorStop(1, '#b0213f');
    // Chimenea con humo
    ctx.beginPath();
    ctx.rect(cx + w * 0.22, capY - h * 0.62, w * 0.08, h * 0.22);
    paint(ctx, '#8a5a3a', lw);
    for (let i = 0; i < 3; i++) {
        const k = ((t / 1800 + i / 3) % 1);
        ctx.fillStyle = `rgba(235,230,240,${0.5 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(cx + w * (0.26 + k * 0.08), capY - h * (0.66 + k * 0.4), w * (0.03 + k * 0.04), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, capY, w * 0.56, h * 0.62, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx, capY + h * 0.1, cx - w * 0.56, capY);
    paint(ctx, cap, lw);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [dx, dy, r] of [[-0.3, -0.18, 0.08], [0.05, -0.42, 0.1], [0.32, -0.2, 0.07], [-0.08, -0.12, 0.05], [0.2, -0.48, 0.05]]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * w, capY + dy * h, r * w, r * w * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

/** Torre flor: tallo verde con hojas, cáliz de pétalos rosas y ventana en el centro */
function drawFlower(ctx, x, y, w, h, t, night) {
    const cx = x + w / 2, by = y + h;
    const lw = Math.max(1, w * 0.025);
    // Tallo-torre ancho (cabe la puerta) con base de raíces
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.24, by);
    ctx.quadraticCurveTo(cx - w * 0.14, by - h * 0.2, cx - w * 0.13, by - h * 1.0);
    ctx.lineTo(cx + w * 0.13, by - h * 1.0);
    ctx.quadraticCurveTo(cx + w * 0.14, by - h * 0.2, cx + w * 0.24, by);
    ctx.closePath();
    paint(ctx, '#4f9a48', lw);
    windowGlow(ctx, cx, by - h * 0.62, w * 0.05, night);
    ctx.fillStyle = '#6cc35e';
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * w * 0.3, by - h * (dir < 0 ? 0.45 : 0.75), w * 0.18, h * 0.07, dir * -0.5, 0, Math.PI * 2);
        paint(ctx, '#6cc35e', lw);
    }
    door(ctx, cx, by, w * 0.2, h * 0.36, '#3d6b2e');
    const fy = by - h * 1.15, sway = Math.sin(t / 900) * w * 0.02;
    const petals = 7;
    for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + t / 6000;
        ctx.fillStyle = i % 2 ? '#ff9ad5' : '#f57ac0';
        ctx.beginPath();
        ctx.ellipse(cx + sway + Math.cos(a) * w * 0.3, fy + Math.sin(a) * h * 0.26, w * 0.2, h * 0.12, a, 0, Math.PI * 2);
        paint(ctx, i % 2 ? '#ff9ad5' : '#f57ac0', lw);
    }
    ctx.beginPath();
    ctx.arc(cx + sway, fy, w * 0.17, 0, Math.PI * 2);
    paint(ctx, '#ffd34d', lw);
    windowGlow(ctx, cx + sway, fy, w * 0.08, night);
}

/** Cabaña bellota: cuerpo marrón y caperuza con escamas */
function drawAcorn(ctx, x, y, w, h, t, night) {
    const cx = x + w / 2, by = y + h;
    const body = ctx.createRadialGradient(cx - w * 0.15, by - h * 0.55, w * 0.05, cx, by - h * 0.45, w * 0.55);
    body.addColorStop(0, '#d79a5a');
    body.addColorStop(1, '#8a5428');
    const lw = Math.max(1, w * 0.025);
    ctx.beginPath();
    ctx.ellipse(cx, by - h * 0.47, w * 0.42, h * 0.47, 0, 0, Math.PI * 2);
    paint(ctx, body, lw);
    door(ctx, cx, by, w * 0.2, h * 0.36, '#5a3216');
    windowGlow(ctx, cx + w * 0.2, by - h * 0.42, w * 0.05, night);
    windowGlow(ctx, cx - w * 0.2, by - h * 0.55, w * 0.07, night);
    const capY = by - h * 0.78;
    ctx.beginPath();
    ctx.ellipse(cx, capY, w * 0.5, h * 0.3, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx, capY + h * 0.14, cx - w * 0.5, capY);
    paint(ctx, '#6a4a2a', lw);
    ctx.strokeStyle = '#4a3018';
    ctx.lineWidth = Math.max(1, w * 0.02);
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * w * 0.17, capY - h * 0.05, w * 0.09, Math.PI, 0);
        ctx.stroke();
    }
    ctx.fillStyle = '#4a3018';
    ctx.fillRect(cx - w * 0.04, capY - h * 0.42, w * 0.08, h * 0.14);
}

/** Árbol de la Reina: tronco con puerta grande, copa enorme y farolillos que brillan */
function drawGreatTree(ctx, x, y, w, h, t, night) {
    const cx = x + w / 2, by = y + h;
    const lw = Math.max(1, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.32, by);
    ctx.quadraticCurveTo(cx - w * 0.2, by - h * 0.5, cx - w * 0.16, by - h * 1.0);
    ctx.lineTo(cx + w * 0.16, by - h * 1.0);
    ctx.quadraticCurveTo(cx + w * 0.2, by - h * 0.5, cx + w * 0.32, by);
    ctx.closePath();
    paint(ctx, '#7a5130', lw);
    door(ctx, cx, by, w * 0.14, h * 0.42, '#4a2c14');
    windowGlow(ctx, cx - w * 0.1, by - h * 0.7, w * 0.035, night);
    windowGlow(ctx, cx + w * 0.11, by - h * 0.62, w * 0.035, night);
    const leaves = [[0, -1.35, 0.5, 0.55, '#3f8f5a'], [-0.32, -1.05, 0.3, 0.36, '#4aa368'], [0.32, -1.05, 0.3, 0.36, '#4aa368'], [0, -1.6, 0.34, 0.34, '#5cba78']];
    for (const [dx, dy, rx, ry, col] of leaves) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * w, by + dy * h, rx * w, ry * h, 0, 0, Math.PI * 2);
        paint(ctx, col, lw);
    }
    // Farolillos colgando que parpadean
    for (let i = 0; i < 6; i++) {
        const lx = cx + (i - 2.5) * w * 0.16, ly = by - h * (1.0 + (i % 2) * 0.25);
        const a = 0.65 + 0.35 * Math.sin(t / 400 + i);
        ctx.fillStyle = `rgba(255,${200 + i * 8},120,${a})`;
        ctx.beginPath();
        ctx.arc(lx, ly, w * 0.03, 0, Math.PI * 2);
        ctx.fill();
        if (night > 0) addLight(lx, ly, w * 0.35, 0.45 * night * a, [255, 210, 130]);
    }
}

const HOUSE_SPRITES = { mushroom: drawMushroom, flower: drawFlower, acorn: drawAcorn, great_tree: drawGreatTree };

/** Dibuja una casa de hada en el rectángulo de su huella (píxeles). Exportado para la vista previa */
export function drawFairyHouse(ctx, kind, x, y, w, h, t = Date.now(), night = 0) {
    const fn = HOUSE_SPRITES[kind];
    if (!fn) return false;
    ctx.save();
    // Parcela de musgo que tapa la huella (el suelo del mapa ahí es BUILDING, no transitable)
    // (sin losa cuadrada: solo un parche de musgo con flores al pie, la casa sobresale hacia arriba)
    ctx.fillStyle = '#5ea84f';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h * 0.8, w * 0.55, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, col] of [[0.08, '#ff9ad5'], [0.9, '#ffd34d'], [0.16, '#9fd3ff'], [0.82, '#ff9ad5']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + dx * w, y + h * (0.82 + (dx > 0.5 ? 0.04 : -0.03)), Math.max(1, w * 0.025), 0, Math.PI * 2);
        ctx.fill();
    }
    // Sombra al pie
    ctx.fillStyle = 'rgba(30,10,40,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h - h * 0.02, w * 0.5, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    fn(ctx, x, y, w, h, t, night);
    ctx.restore();
    return true;
}

function inView(x, y, w, h, camera, vw, vh) {
    return x + w >= camera.x - 1 && x <= camera.x + vw + 1 && y + h >= camera.y - 1 && y - 3 <= camera.y + vh + 1;
}

/**
 * Suelo y casas (antes de las entidades). Solo hace algo en el mapa de las hadas.
 */
export function renderFairyVillageGround(gameState, camera, ctx, tile, vw, vh, worldToScreen, now = Date.now()) {
    if (gameState.currentMap !== FAIRY_VILLAGE_MAP) return;
    ensureData(gameState, now);
    const night = 1 - getDaylight(now);
    ctx.save();
    // Tinte mágico y flores que brillan sobre la hierba
    ctx.fillStyle = 'rgba(150,90,210,0.10)';
    ctx.fillRect(0, 0, vw * tile, vh * tile);
    const base = gameState.map;
    for (let y = Math.max(0, camera.y); y < camera.y + vh; y++) {
        for (let x = Math.max(0, camera.x); x < camera.x + vw; x++) {
            if (base?.[y]?.[x] !== 0) continue;
            const h = hashId(`${x},${y}`);
            if (h % 9 !== 0) continue;
            const p = worldToScreen(x, y);
            const fx = p.x + ((h >>> 4) % 24 + 4) * tile / 32, fy = p.y + ((h >>> 9) % 24 + 4) * tile / 32;
            const col = [[255, 150, 220], [150, 220, 255], [255, 240, 150], [190, 160, 255]][(h >>> 14) % 4];
            const tw = 0.6 + 0.4 * Math.sin(now / 500 + (h % 100));
            ctx.fillStyle = rgba(col, 0.9);
            ctx.beginPath();
            ctx.arc(fx, fy, tile * 0.05, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgba(col, 0.35 * tw);
            ctx.beginPath();
            ctx.arc(fx, fy, tile * 0.12, 0, Math.PI * 2);
            ctx.fill();
            if (night > 0 && h % 27 === 0) addLight(fx, fy, tile * 0.9, 0.35 * night * tw, col);
        }
    }
    for (const house of FAIRY_HOUSES) {
        if (!inView(house.x, house.y, house.w, house.h, camera, vw, vh)) continue;
        const p = worldToScreen(house.x, house.y);
        drawFairyHouse(ctx, house.kind, p.x, p.y, house.w * tile, house.h * tile, now, night);
    }
    ctx.restore();
}

/** Distancia del jugador a su hada asignada (casillas), o Infinity */
export function distanceToAssigned(player, now = Date.now()) {
    const f = village.fairies[village.assigned];
    if (!f || !player) return Infinity;
    const p = fairyFlight(f, now);
    return Math.hypot(p.x - (player.x + 0.5), p.y - (player.y + 0.5));
}

function drawVillageFairy(ctx, f, tile, worldToScreen, now, night, glow, mine) {
    const p = fairyFlight(f, now);
    const s = worldToScreen(p.x - 0.5, p.y - 0.5);
    const cx = s.x + tile / 2, ground = s.y + tile / 2, cy = ground - p.lift * tile;
    const k = tile / 32 * 0.7;
    const { glow: g, body } = fairyColors(f.role);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(cx, ground, 4 * k, 1.6 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    const pulse = 1 + 0.12 * Math.sin(now / 180 + f.phase);
    const R = 13 * k * pulse * glow;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    halo.addColorStop(0, 'rgba(255,255,240,1)');
    halo.addColorStop(0.3, rgba(g, Math.min(1, 0.6 * glow)));
    halo.addColorStop(1, rgba(g, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    const flap = 0.45 + 0.55 * Math.abs(Math.sin(now / 45 + f.phase));
    ctx.fillStyle = 'rgba(230,250,255,0.85)';
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 4.5 * k, cy - 2 * k, 4.6 * k * flap, 2.8 * k, dir * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, 3 * k, 0, Math.PI * 2);
    ctx.fill();
    if (night > 0) addLight(cx, cy, tile * 1.1 * glow, Math.min(1, 0.55 * glow), g);
    else if (mine && glow > 1.05) addLight(cx, cy, tile * glow, 0.2 * (glow - 1), g);
    if (mine) {
        ctx.font = `bold ${Math.round(tile * 0.32)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(40,10,60,0.8)';
        ctx.fillStyle = '#ffe9ff';
        const label = `✨ ${f.name}`;
        ctx.strokeText(label, cx, cy - R * 0.8 - 2);
        ctx.fillText(label, cx, cy - R * 0.8 - 2);
    }
    return { cx, cy, R };
}

function drawSpeech(ctx, text, x, y, tile, maxW) {
    ctx.font = `${Math.round(tile * 0.36)}px serif`;
    ctx.textAlign = 'center';
    const w = Math.min(maxW - 8, ctx.measureText(text).width + 16), h = tile * 0.62;
    const bx = Math.max(4, Math.min(maxW - w - 4, x - w / 2)), by = Math.max(4, y - h - 8);
    ctx.fillStyle = 'rgba(255,245,255,0.95)';
    ctx.strokeStyle = '#b07ad8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, w, h, 8) : ctx.rect(bx, by, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6a2c91';
    ctx.fillText(text, bx + w / 2, by + h * 0.68, w - 12);
}

/** Hadas del poblado (después de las entidades: van volando) */
export function renderFairyVillageFairies(gameState, camera, ctx, tile, vw, vh, worldToScreen, now = Date.now()) {
    if (gameState.currentMap !== FAIRY_VILLAGE_MAP || !village.fairies.length) return;
    const night = 1 - getDaylight(now);
    const mineGlow = fairyGlow(distanceToAssigned(gameState.player, now));
    ctx.save();
    let speechAt = null;
    for (const f of village.fairies) {
        if (!inView(f.x - 1, f.y - 1, 2, 2, camera, vw, vh)) continue;
        const mine = f.index === village.assigned;
        const d = drawVillageFairy(ctx, f, tile, worldToScreen, now, night, mine ? mineGlow : 1, mine);
        if (village.speech && village.speech.index === f.index) speechAt = d;
    }
    if (village.speech && now < village.speech.until && speechAt) {
        drawSpeech(ctx, village.speech.text, speechAt.cx, speechAt.cy - speechAt.R, tile, vw * tile);
    }
    ctx.restore();
}

/**
 * Toque en la casilla (tx, ty) del poblado: si hay un hada, habla en idioma hada.
 * say(msg) escribe en el chat. Devuelve true si se ha hablado con un hada.
 */
export function talkToVillageFairy(gameState, tx, ty, say, now = Date.now()) {
    if (gameState.currentMap !== FAIRY_VILLAGE_MAP || !village.fairies.length) return false;
    const f = fairyAtTile(village.fairies, tx, ty, now);
    if (!f) return false;
    const p = fairyFlight(f, now);
    const dist = Math.hypot(p.x - (gameState.player.x + 0.5), p.y - (gameState.player.y + 0.5));
    if (dist > FAIRY_TALK_RANGE + 0.5) {
        say?.('system', `🧚 ${f.name} está demasiado lejos para oírte. Acércate.`);
        return true;
    }
    const mine = f.index === village.assigned;
    const text = fairySpeech(`${f.index}-${village.talks++}`);
    village.speech = { index: f.index, text, until: now + 4500 };
    say?.('npc', mine ? `🧚 ${f.name} (tu hada): «${text}»` : `🧚 ${f.name}: «${text}» (no es tu hada)`);
    return true;
}

/** Al llegar al poblado: avisa de cuál es su hada (una vez por sesión) */
export function announceAssigned(say) {
    if (village.announced || village.assigned == null) return;
    const f = village.fairies[village.assigned];
    if (!f) return;
    village.announced = true;
    say?.('system', `🧚 ${village.population} hadas viven en el claro (${village.freed} liberadas por los jugadores). Tu hada es ${f.name}: brillará más cuando te acerques. Tócala para hablar con ella.`);
}
