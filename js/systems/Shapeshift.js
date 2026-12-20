/**
 * Shapeshift.js
 * 🎭 Transformación de los Trampantojos (tecla T o botón «Forma» del móvil).
 * Cada pulsación pasa a la siguiente forma: normal → lobo → árbol → piedra → normal.
 * Solo cambia el aspecto: el servidor la reenvía al mapa ('shapeshift_state' → 'player_shapeshifted').
 * El árbol y la piedra no andan: al moverse se vuelve a la forma normal. El lobo sí anda.
 * Morir también devuelve la forma normal.
 */

export const SHAPESHIFT_FORMS = ['wolf', 'tree', 'rock'];
export const STILL_FORMS = ['tree', 'rock'];
export const FORM_INFO = {
    wolf: { name: 'lobo', kind: 'animal', emoji: '🐺' },
    tree: { name: 'árbol', kind: 'tree', emoji: '🌳' },
    rock: { name: 'piedra', kind: 'rock', emoji: '🪨' }
};

/** ¿Es Trampantojo? (local 'shapeshifter', servidor 'trampantojo') */
export function isShapeshifterClass(player) {
    return [player?.class, player?.characterClass].some(c => /^(shapeshifter|trampantojo)$/i.test(String(c || '')));
}

/** Forma válida o null */
export function normalizeForm(form) {
    return SHAPESHIFT_FORMS.includes(form) ? form : null;
}

/** Siguiente forma del ciclo (null = forma normal) */
export function nextForm(current) {
    const i = SHAPESHIFT_FORMS.indexOf(current);
    return i === SHAPESHIFT_FORMS.length - 1 ? null : SHAPESHIFT_FORMS[i + 1];
}

/**
 * Pasa a la siguiente forma.
 * @returns {string} mensaje para el chat
 */
export function toggleShapeshift(player) {
    if (!player) return '';
    if (!isShapeshifterClass(player)) return '🎭 Solo los Trampantojos pueden transformarse.';
    if (player.isGhost) return '👻 Como fantasma no puedes transformarte.';
    const form = nextForm(normalizeForm(player.shapeshift));
    player.shapeshift = form;
    if (!form) return '🎭 Vuelves a tu forma normal.';
    const info = FORM_INFO[form];
    const still = STILL_FORMS.includes(form) ? ' Si te mueves, vuelves a tu forma.' : '';
    return `${info.emoji} Te transformas en ${info.name}.${still}`;
}

/**
 * Al intentar moverse: el árbol y la piedra vuelven a la forma normal.
 * @returns {string|null} mensaje si ha cambiado
 */
export function breakStillForm(player) {
    if (!player || !STILL_FORMS.includes(player.shapeshift)) return null;
    const info = FORM_INFO[player.shapeshift];
    player.shapeshift = null;
    return `🎭 Al moverte dejas de ser ${info.name === 'árbol' ? 'un árbol' : 'una piedra'}.`;
}

/** Sprite de una forma (ya generados en sprites: lobo de los enemigos, árbol y roca del mapa) */
export function getShapeshiftSprite(sprites, form) {
    if (!sprites) return null;
    switch (form) {
        case 'wolf': return sprites.wolf || null;
        case 'tree': return sprites.cozyTree || sprites.tree || null;
        case 'rock': return sprites.cozyRocks?.[0] || sprites.rock || null;
        default: return null;
    }
}

// ── Sincronización con el servidor (como MeditationSync: solo al cambiar) ──

let lastKey = 'off';
let lastSocketId = null;

/** Lo que hay que mandar: { form } si está transformado, null si no */
export function shapeshiftPayload(player, alive = true) {
    const form = normalizeForm(player?.shapeshift);
    if (!form || !alive || player.isGhost || !isShapeshifterClass(player)) return null;
    return { form };
}

/**
 * Envía 'shapeshift_state' si ha cambiado (o si ha cambiado el socket tras reconectar).
 * Si el jugador ha muerto, vuelve a su forma normal.
 * @returns {boolean} true si ha enviado algo
 */
export function syncShapeshiftState(client, player, alive = true) {
    if (player && (!alive || player.isGhost)) player.shapeshift = null;
    if (!client?.socket?.connected || !client.sendShapeshiftState) return false;
    const payload = shapeshiftPayload(player, alive);
    const key = payload ? `on:${payload.form}` : 'off';
    const socketId = client.mySocketId || client.socket.id || null;
    if (socketId !== lastSocketId) {
        lastSocketId = socketId;
        lastKey = 'off';
    }
    if (key === lastKey) return false;
    lastKey = key;
    client.sendShapeshiftState(payload);
    return true;
}

/** Solo para tests */
export function resetShapeshiftSync() {
    lastKey = 'off';
    lastSocketId = null;
}

/** Botón «Forma» del móvil: solo lo ven los Trampantojos y se marca mientras están transformados */
export function updateShapeshiftButton(doc, player) {
    const btn = doc?.querySelector?.('.touch-btn[data-action="shapeshift"]');
    if (!btn) return;
    const show = isShapeshifterClass(player);
    if (btn.hidden === show) btn.hidden = !show;
    const form = normalizeForm(player?.shapeshift);
    btn.classList.toggle('active', !!form);
    btn.setAttribute('aria-pressed', form ? 'true' : 'false');
    const label = btn.querySelector('.action-label');
    const text = form ? FORM_INFO[form].name[0].toUpperCase() + FORM_INFO[form].name.slice(1) : 'Forma';
    if (label && label.textContent !== text) label.textContent = text;
}
