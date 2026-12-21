import { addLight } from '../graphics/renderers/NightLight.js';
/**
 * Bonfire.js — Hogueras (idea de Dark Souls).
 *
 * - Vivo: «Descansar» llena vida y maná, quita el veneno y la hace tu hoguera.
 * - Fantasma: «Reavivar» solo en TU hoguera (la última en la que descansaste): vuelves a la vida ahí.
 * Online lo decide el servidor (bonfire_use → bonfire_result); sin conexión se aplica aquí.
 */
// Sin imports del juego (UI, socket): se inyectan para poder probarlo en Node.

export const BONFIRE_BANNER_MS = 3200;

/** Texto al acercarse a la hoguera, según tu estado */
export function bonfireGreeting(npc, player) {
    const mine = player?.bonfire && player.bonfire.id === npc.bonfireId;
    if (player?.isGhost) {
        return mine
            ? `🔥 ${npc.name}. Tu alma reconoce este fuego: puedes reavivar aquí.`
            : `🔥 ${npc.name}. El fuego no reconoce tu alma: solo puedes reavivar en la última hoguera en la que descansaste${player.bonfire ? ` (${player.bonfire.name})` : ''}.`;
    }
    return `🔥 ${npc.name}. ${mine ? 'Es tu hoguera. ' : ''}Descansar aquí te cura por completo y, si mueres, podrás reavivar junto a este fuego.`;
}

/**
 * Usar la hoguera: online pide al servidor; sin conexión lo resuelve en local.
 * @param {{ socket?: object, say?: Function, doc?: Document }} [io]
 */
export function useBonfire(npc, gameState, io = {}) {
    if (gameState.isOnline && io.socket?.connected) {
        io.socket.emit('bonfire_use', {});
        return;
    }
    const player = gameState.player;
    const mine = player.bonfire && player.bonfire.id === npc.bonfireId;
    if (player.isGhost && !mine) {
        handleBonfireResult(player, { success: false, reason: 'Esta hoguera no reconoce tu alma: solo puedes reavivar en la última en la que descansaste' }, io);
        return;
    }
    handleBonfireResult(player, {
        success: true, action: player.isGhost ? 'rekindle' : 'rest',
        bonfire: { id: npc.bonfireId, map: gameState.currentMap, x: npc.x, y: npc.y, name: npc.name },
        hp: player.maxHp, maxHp: player.maxHp, mana: player.maxMana, maxMana: player.maxMana
    }, io);
}

/**
 * Aplica la respuesta (bonfire_result) al jugador y lo anuncia.
 * @param {{ say?: Function, doc?: Document|null }} [io]  say(tipo, texto) = addChatMessage
 */
export function handleBonfireResult(player, data, io = {}) {
    const addChatMessage = io.say || (() => {});
    const doc = 'doc' in io ? io.doc : (typeof document !== 'undefined' ? document : null);
    if (!player || !data) return false;
    if (!data.success) {
        addChatMessage('system', `🔥 ${data.reason || 'No puedes usar la hoguera'}`);
        return false;
    }
    if (data.maxHp) player.maxHp = data.maxHp;
    if (data.maxMana) player.maxMana = data.maxMana;
    if (Number.isFinite(data.hp)) player.hp = data.hp;
    if (Number.isFinite(data.mana)) player.mana = data.mana;
    player.isGhost = false;
    player.isAlive = true;
    player.isPoisoned = false;
    if (data.bonfire) player.bonfire = data.bonfire;
    const name = data.bonfire?.name || 'la hoguera';
    if (data.action === 'rekindle') {
        addChatMessage('system', `🔥 Has reavivado en ${name}. Vuelves a estar vivo.`);
        showBonfireBanner('HAS REAVIVADO', doc);
    } else {
        player.meditating = false;
        player.pose = 'rest'; // se sienta junto al fuego (sprite «rest») hasta que se mueva
        addChatMessage('system', `🔥 Descansas en ${name}: vida y maná al máximo. Si mueres, podrás reavivar aquí.`);
        showBonfireBanner('HOGUERA ENCENDIDA', doc);
    }
    return true;
}

let hideTimer = null;

/** Cartel dorado centrado, al estilo «BONFIRE LIT» */
export function showBonfireBanner(text, doc = typeof document !== 'undefined' ? document : null) {
    if (!doc?.body) return;
    let el = doc.getElementById('bonfire-banner');
    if (!el) {
        el = doc.createElement('div');
        el.id = 'bonfire-banner';
        el.className = 'bonfire-banner';
        el.setAttribute('role', 'status');
        doc.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.remove('visible');
    void el.offsetWidth;
    el.classList.add('visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => el.classList.remove('visible'), BONFIRE_BANNER_MS);
}

/** Dibuja una hoguera animada (troncos, brasas y llama que titila) en la casilla (sx, sy) */
export function drawBonfire(ctx, sx, sy, size, t = Date.now()) {
    const cx = sx + size / 2;
    const base = sy + size * 0.82;
    // Resplandor
    const glow = ctx.createRadialGradient(cx, base - size * 0.2, 1, cx, base - size * 0.2, size * 1.1);
    const a = 0.28 + 0.07 * Math.sin(t / 140);
    glow.addColorStop(0, `rgba(255, 170, 60, ${a})`);
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - size * 1.1, base - size * 1.3, size * 2.2, size * 2.2);
    addLight(cx, base - size * 0.25, size * 2.6, 1, [255, 150, 70]); // de noche ilumina alrededor
    // Piedras y troncos cruzados
    ctx.fillStyle = '#6b6b6b';
    for (let i = 0; i < 6; i++) {
        const ang = Math.PI * (i / 5);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * size * 0.36, base - Math.sin(ang) * size * 0.06, size * 0.07, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = size * 0.11;
    ctx.strokeStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.3, base); ctx.lineTo(cx + size * 0.22, base - size * 0.12);
    ctx.moveTo(cx + size * 0.3, base); ctx.lineTo(cx - size * 0.22, base - size * 0.12);
    ctx.stroke();
    // Espada clavada (guiño a Dark Souls)
    ctx.lineWidth = size * 0.05;
    ctx.strokeStyle = '#c9ccd3';
    ctx.beginPath(); ctx.moveTo(cx, base - size * 0.08); ctx.lineTo(cx, base - size * 0.72); ctx.stroke();
    ctx.strokeStyle = '#8a6a2a';
    ctx.beginPath(); ctx.moveTo(cx - size * 0.1, base - size * 0.6); ctx.lineTo(cx + size * 0.1, base - size * 0.6); ctx.stroke();
    // Llamas
    const flames = [['#ff5a1f', 0.26, 0.55], ['#ffb02e', 0.18, 0.42], ['#fff2a8', 0.09, 0.26]];
    flames.forEach(([color, w, h], i) => {
        const flick = 1 + 0.12 * Math.sin(t / (90 + i * 23) + i);
        const sway = Math.sin(t / (170 + i * 31)) * size * 0.03;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(cx - size * w, base - size * 0.08);
        ctx.quadraticCurveTo(cx - size * w * 0.9, base - size * h * flick * 0.6, cx + sway, base - size * h * flick);
        ctx.quadraticCurveTo(cx + size * w * 0.9, base - size * h * flick * 0.6, cx + size * w, base - size * 0.08);
        ctx.closePath();
        ctx.fill();
    });
    ctx.lineCap = 'butt';
}
