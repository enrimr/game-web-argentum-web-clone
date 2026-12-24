/**
 * Shapeshift.js
 * 🎭 Transformación de los Trampantojos (tecla T o botón «Forma» del móvil).
 * Cada pulsación pasa a la siguiente forma: normal → animal → árbol → piedra → normal.
 * El animal sale al azar entre los animales del juego (SHAPESHIFT_ANIMALS). Online lo elige
 * el servidor ('shapeshift_state' → 'shapeshift_result' / 'player_shapeshifted'); sin conexión, el cliente.
 * Para no levantar sospechas, la forma imita lo que hay en el mapa actual: el animal sale de los
 * que viven en ese mapa y el árbol o la piedra copian el más cercano (findDisguiseSource).
 * Solo cambia el aspecto. El árbol y la piedra no andan: al moverse se vuelve a la forma normal.
 * El animal sí anda. Morir también devuelve la forma normal.
 */

export const SHAPESHIFT_FORMS = ['animal', 'tree', 'rock'];
export const STILL_FORMS = ['tree', 'rock'];
export const FORM_INFO = {
    animal: { name: 'animal', kind: 'animal', emoji: '🐾' },
    tree: { name: 'árbol', kind: 'tree', emoji: '🌳' },
    rock: { name: 'piedra', kind: 'rock', emoji: '🪨' }
};

/**
 * Animales en los que se puede convertir (mismo catálogo que el servidor, ShapeshiftState.js):
 * los animales de ambiente y las fieras animales. Se dibujan con sus sprites de enemigo (sprites[clave]).
 */
export const ANIMAL_INFO = {
    horse: { name: 'caballo', article: 'un', emoji: '🐴' },
    chicken: { name: 'gallina', article: 'una', emoji: '🐔' },
    bird: { name: 'pájaro', article: 'un', emoji: '🐦' },
    worm: { name: 'gusano', article: 'un', emoji: '🪱' },
    cow: { name: 'vaca', article: 'una', emoji: '🐄' },
    sheep: { name: 'oveja', article: 'una', emoji: '🐑' },
    wolf: { name: 'lobo', article: 'un', emoji: '🐺' },
    bear: { name: 'oso', article: 'un', emoji: '🐻' },
    mountain_goat: { name: 'cabra montés', article: 'una', emoji: '🐐' },
    lion: { name: 'león', article: 'un', emoji: '🦁' },
    crab: { name: 'cangrejo', article: 'un', emoji: '🦀' },
    scorpion: { name: 'escorpión', article: 'un', emoji: '🦂' },
    spider: { name: 'araña', article: 'una', emoji: '🕷️' },
    bat: { name: 'murciélago', article: 'un', emoji: '🦇' },
    giant_lizard: { name: 'lagarto gigante', article: 'un', emoji: '🦎' },
    majorera_goat: { name: 'cabra majorera', article: 'una', emoji: '🐐' },
    camel: { name: 'camello', article: 'un', emoji: '🐪' }
};
export const SHAPESHIFT_ANIMALS = Object.keys(ANIMAL_INFO);

/**
 * 🪶 Objetos que transforman a cualquiera (no solo a los Trampantojos) en un animal fijo:
 * las Alas (ALAS) en pardela, el ave marina canaria. No sale al azar en el ciclo del Trampantojo.
 */
export const ITEM_FORMS = { ALAS: 'pardela' };
export const ITEM_ANIMAL_INFO = {
    pardela: { name: 'pardela', article: 'una', emoji: '🪶' }
};
const animalInfo = (a) => ANIMAL_INFO[a] || ITEM_ANIMAL_INFO[a] || null;

/** ¿Es Trampantojo? (local 'shapeshifter', servidor 'trampantojo') */
export function isShapeshifterClass(player) {
    return [player?.class, player?.characterClass].some(c => /^(shapeshifter|trampantojo)$/i.test(String(c || '')));
}

/** Forma válida o null ('wolf' de servidores antiguos = forma animal) */
export function normalizeForm(form) {
    if (form === 'wolf') return 'animal';
    return SHAPESHIFT_FORMS.includes(form) ? form : null;
}

/** Animal válido o null */
export function normalizeAnimal(animal) {
    return SHAPESHIFT_ANIMALS.includes(animal) || ITEM_ANIMAL_INFO[animal] ? animal : null;
}

/**
 * Animal al azar entre `candidates` (los del mapa) o, si no hay, entre todos; no repite el anterior para que cada transformación sea distinta.
 * @param {() => number} rng - generador [0, 1) (Math.random por defecto; inyectable en tests)
 */
export function pickShapeshiftAnimal(rng = Math.random, previous = null, candidates = null) {
    // Solo los animales del mapa actual (si hay); si no, cualquiera del juego
    const base = (candidates || []).filter(a => SHAPESHIFT_ANIMALS.includes(a));
    const all = base.length ? base : SHAPESHIFT_ANIMALS;
    const pool = all.length > 1 ? all.filter(a => a !== previous) : all;
    const r = Number(rng());
    const i = Math.min(pool.length - 1, Math.max(0, Math.floor((Number.isFinite(r) ? r : 0) * pool.length)));
    return pool[i];
}

/**
 * Animales del mapa actual en los que se puede convertir (según los NPC presentes); vacío si no hay.
 * @param {Array} npcs - enemigos/animales del mapa (con `look` o `type`)
 */
export function mapShapeshiftAnimals(npcs) {
    const found = new Set();
    for (const n of npcs || []) {
        const look = normalizeAnimal(n?.look) || normalizeAnimal(n?.type) || normalizeAnimal(n?.sprite);
        if (look && !n.isDead && n.hp !== 0) found.add(look);
    }
    return SHAPESHIFT_ANIMALS.filter(a => found.has(a));
}

/** Casillas que imitan cada forma quieta (mismos tiles que dibuja el mapa) */
export const DISGUISE_TILES = {
    tree: [3, 34, 26, 27, 39, 40, 41, 42], // TREE, DEAD_TREE, PALM_TREE, CACTUS, DRAGO, CANARY_PINE, CARDON, TABAIBA
    rock: [23, 2, 24]           // ROCK, STONE, VOLCANIC_ROCK
};

/**
 * Árbol o piedra del mapa más cercano a (x, y), para copiar su dibujo exacto.
 * Mira la capa de props, el mapa base y los árboles talables (objetos 'resource' TREE).
 * Determinista: todos los clientes ven la misma copia para el mismo sitio.
 * @param {{layers?: number[][][], objects?: Array}} world
 * @returns {{tile:number, x:number, y:number}|null}
 */
export function findDisguiseSource(world, x, y, form) {
    const wanted = DISGUISE_TILES[form];
    if (!wanted || !world) return null;
    let best = null, bestD = Infinity;
    const consider = (tile, tx, ty) => {
        if (!wanted.includes(tile) || (tx === x && ty === y)) return;
        const d = (tx - x) ** 2 + (ty - y) ** 2;
        if (d < bestD) { bestD = d; best = { tile, x: tx, y: ty }; }
    };
    for (const layer of world.layers || []) {
        if (!Array.isArray(layer)) continue;
        for (let ty = 0; ty < layer.length; ty++) {
            const row = layer[ty];
            if (!row) continue;
            for (let tx = 0; tx < row.length; tx++) consider(row[tx], tx, ty);
        }
    }
    if (form === 'tree') {
        for (const o of world.objects || []) {
            if (o?.type === 'resource' && (o.resourceType === 'TREE' || o.sprite === 'tree') && !o.depleted) consider(3, o.x, o.y);
        }
    }
    return best;
}

/** Siguiente forma del ciclo (null = forma normal) */
export function nextForm(current) {
    const i = SHAPESHIFT_FORMS.indexOf(normalizeForm(current));
    return i === SHAPESHIFT_FORMS.length - 1 ? null : SHAPESHIFT_FORMS[i + 1];
}

function animalMessage(animal) {
    const a = animalInfo(animal);
    return `${a.emoji} Te transformas en ${a.article} ${a.name}.`;
}

/**
 * Pasa a la siguiente forma.
 * @param {Object} [opts] - { online: el servidor elige el animal; rng: generador para el modo local }
 * @returns {string} mensaje para el chat
 */
export function toggleShapeshift(player, { online = false, rng = Math.random, mapAnimals = null } = {}) {
    if (!player) return '';
    if (!isShapeshifterClass(player)) return '🎭 Solo los Trampantojos pueden transformarse.';
    if (player.isGhost) return '👻 Como fantasma no puedes transformarte.';
    const form = nextForm(player.shapeshiftItem ? null : player.shapeshift);
    player.shapeshift = form;
    player.shapeshiftItem = null;
    if (form !== 'animal') player.shapeshiftAnimal = null;
    if (!form) return '🎭 Vuelves a tu forma normal.';
    if (form === 'animal') {
        // Online, el animal llega en 'shapeshift_result' (applyShapeshiftResult); mientras, sigue con su aspecto
        if (online) { player.shapeshiftAnimal = null; return ''; }
        player.shapeshiftAnimal = pickShapeshiftAnimal(rng, player.lastShapeshiftAnimal, mapAnimals);
        player.lastShapeshiftAnimal = player.shapeshiftAnimal;
        return animalMessage(player.shapeshiftAnimal);
    }
    const info = FORM_INFO[form];
    return `${info.emoji} Te transformas en ${info.name}. Si te mueves, vuelves a tu forma.`;
}

/**
 * 🪶 Usar las Alas (objeto ALAS): te conviertes en pardela; usarlas otra vez te devuelve tu forma.
 * Cualquier clase puede. Online lo valida el servidor (que lleve las alas) y lo ve todo el mapa.
 * @returns {string} mensaje para el chat
 */
export function useTransformItem(player, itemId = 'ALAS') {
    if (!player) return '';
    const item = String(itemId || '').toUpperCase(), animal = ITEM_FORMS[item];
    if (!animal) return '';
    if (player.isGhost) return '👻 Como fantasma no puedes transformarte.';
    if (player.shapeshiftItem === item && normalizeForm(player.shapeshift) === 'animal') {
        player.shapeshift = null; player.shapeshiftAnimal = null; player.shapeshiftItem = null;
        return '🪶 Te quitas las alas y vuelves a tu forma normal.';
    }
    player.shapeshift = 'animal';
    player.shapeshiftAnimal = animal;
    player.shapeshiftItem = item;
    return `🪶 Te pones las alas y te transformas en ${animalInfo(animal).article} ${animalInfo(animal).name}.`;
}

/**
 * Respuesta del servidor a 'shapeshift_state' (el animal que ha elegido al azar).
 * @returns {string|null} mensaje para el chat si ahora es un animal nuevo
 */
export function applyShapeshiftResult(player, data) {
    if (!player || !data) return null;
    // El servidor no ve las alas en el inventario: vuelve a su forma
    if (data.active === false && data.item && player.shapeshiftItem) {
        player.shapeshift = null; player.shapeshiftAnimal = null; player.shapeshiftItem = null;
        return '🪶 No llevas las alas: vuelves a tu forma normal.';
    }
    const form = data.active === false ? null : normalizeForm(data.form);
    if (form !== 'animal' || normalizeForm(player.shapeshift) !== 'animal') return null;
    const animal = normalizeAnimal(data.animal) || (data.form === 'wolf' ? 'wolf' : null);
    if (!animal || animal === player.shapeshiftAnimal) return null;
    player.shapeshiftAnimal = animal;
    player.lastShapeshiftAnimal = animal;
    return animalMessage(animal);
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

/**
 * Sprite de una forma (ya generados en sprites: los animales con sus sprites de enemigo,
 * árbol y roca del mapa). Animal aún sin elegir (esperando al servidor): null.
 */
export function getShapeshiftSprite(sprites, form, animal = null) {
    if (!sprites) return null;
    switch (form === 'wolf' ? 'animal' : form) {
        case 'animal': {
            const a = normalizeAnimal(animal) || (form === 'wolf' ? 'wolf' : null);
            return a ? (sprites[a] || null) : null;
        }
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
    if (!form || !alive || player.isGhost) return null;
    if (player.shapeshiftItem && ITEM_FORMS[player.shapeshiftItem] && form === 'animal') return { form, item: player.shapeshiftItem };
    if (!isShapeshifterClass(player)) return null;
    return { form };
}

/**
 * Envía 'shapeshift_state' si ha cambiado (o si ha cambiado el socket tras reconectar).
 * Si el jugador ha muerto, vuelve a su forma normal.
 * @returns {boolean} true si ha enviado algo
 */
export function syncShapeshiftState(client, player, alive = true) {
    if (player && (!alive || player.isGhost)) { player.shapeshift = null; player.shapeshiftAnimal = null; player.shapeshiftItem = null; }
    if (!client?.socket?.connected || !client.sendShapeshiftState) return false;
    const payload = shapeshiftPayload(player, alive);
    const key = payload ? `on:${payload.form}:${payload.item || ''}` : 'off';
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
    const animal = form === 'animal' ? normalizeAnimal(player?.shapeshiftAnimal) : null;
    btn.classList.toggle('active', !!form);
    btn.setAttribute('aria-pressed', form ? 'true' : 'false');
    const label = btn.querySelector('.action-label');
    const name = animal ? animalInfo(animal).name : form ? FORM_INFO[form].name : null;
    const text = name ? name[0].toUpperCase() + name.slice(1) : 'Forma';
    if (label && label.textContent !== text) label.textContent = text;
}
