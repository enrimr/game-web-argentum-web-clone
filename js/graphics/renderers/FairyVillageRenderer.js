/**
 * FairyVillageRenderer.js
 * Poblado de las hadas (fairy_glade): flores brillantes en la hierba, luz de las ventanas de noche, las hadas que viven allí y el bocadillo cuando hablan.
 *
 * Datos del servidor (evento fairy_village): población y hada asignada. Sin conexión se usa la
 * población base y la asignación por hash del nombre. Lógica pura en js/world/FairyVillage.js.
 * Las casas son casillas del mapa (muros, tejado, ventanas, puerta) como en Ullathorpe; sus sprites
 * con paleta de hada están en sprites/CozyObjects.js (FAIRY_THEMES).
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
    // De noche las ventanas y el farolillo de la puerta de cada casa dan luz cálida
    if (night > 0) for (const house of FAIRY_HOUSES) {
        if (!inView(house.x, house.y, house.w, house.h, camera, vw, vh)) continue;
        const wy = house.y + house.h - 2;
        for (let x = house.x + 1; x < house.x + house.w - 1; x++) {
            const p = worldToScreen(x, wy);
            addLight(p.x + tile / 2, p.y + tile / 2, tile * 1.3, 0.45 * night, [255, 214, 120]);
        }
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
