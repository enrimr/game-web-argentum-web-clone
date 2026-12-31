/**
 * Efectos de sonido de los eventos del juego (online y offline).
 *
 * Un único punto de entrada, sfx(evento, opciones), traduce cada evento a un sonido:
 *  - Archivos de resources/audio/effects (ataques, recolección, muerte, puertas, inventario).
 *  - Sonidos sintetizados (AudioManager.playSynth) para los eventos sin archivo propio.
 *
 * Para que no se amontonen ni suenen en bucle:
 *  - Cada evento tiene su propio tiempo mínimo entre repeticiones (COOLDOWNS).
 *  - Un límite global de MAX_BURST sonidos por ventana de BURST_MS.
 *  - Los eventos de otros (jugadores, bots, monstruos) bajan de volumen con la distancia
 *    y no suenan más allá de HEAR_RANGE casillas.
 */

import { audioManager } from './AudioManager.js';
import { gameState } from '../state.js';

export const HEAR_RANGE = 14;
const BURST_MS = 120;
const MAX_BURST = 3;

/** Notas de los sonidos sintetizados ({f, t, d, type, to, g}) */
const SYNTH = {
    miss: [{ f: 900, to: 260, d: 0.16, type: 'triangle', g: 0.5 }],
    hurt: [{ f: 180, to: 70, d: 0.18, type: 'square', g: 0.45 }, { f: 120, to: 60, t: 0.02, d: 0.16, g: 0.6 }],
    spell: [{ f: 660, to: 1320, d: 0.28, type: 'sine', g: 0.6 }, { f: 990, to: 1980, t: 0.06, d: 0.3, type: 'triangle', g: 0.35 }],
    spellFail: [{ f: 520, to: 180, d: 0.35, type: 'sawtooth', g: 0.25 }],
    summon: [{ f: 110, to: 330, d: 0.5, type: 'sawtooth', g: 0.3 }, { f: 220, to: 660, t: 0.1, d: 0.5, type: 'sine', g: 0.5 },
             { f: 880, t: 0.45, d: 0.3, type: 'triangle', g: 0.4 }],
    heal: [{ f: 523.25, d: 0.18, type: 'sine', g: 0.5 }, { f: 783.99, t: 0.1, d: 0.25, type: 'sine', g: 0.5 }],
    meditateStart: [{ f: 392, d: 0.9, type: 'sine', g: 0.45 }, { f: 587.33, t: 0.15, d: 0.9, type: 'sine', g: 0.3 }],
    meditateStop: [{ f: 587.33, to: 392, d: 0.35, type: 'sine', g: 0.35 }],
    pickup: [{ f: 600, d: 0.07, type: 'square', g: 0.25 }, { f: 900, t: 0.06, d: 0.09, type: 'square', g: 0.25 }],
    drop: [{ f: 420, to: 180, d: 0.14, type: 'triangle', g: 0.5 }],
    coins: [{ f: 1318.5, d: 0.08, type: 'square', g: 0.2 }, { f: 1760, t: 0.07, d: 0.12, type: 'square', g: 0.2 },
            { f: 2093, t: 0.14, d: 0.16, type: 'square', g: 0.15 }],
    notify: [{ f: 880, d: 0.12, type: 'sine', g: 0.5 }, { f: 1174.66, t: 0.12, d: 0.18, type: 'sine', g: 0.5 }],
    tradeDone: [{ f: 659.25, d: 0.12, type: 'triangle' }, { f: 880, t: 0.1, d: 0.12, type: 'triangle' }, { f: 1318.5, t: 0.2, d: 0.25, type: 'triangle' }],
    error: [{ f: 220, d: 0.12, type: 'square', g: 0.25 }, { f: 165, t: 0.12, d: 0.18, type: 'square', g: 0.25 }],
    craft: [{ f: 1400, to: 900, d: 0.12, type: 'square', g: 0.2 }, { f: 1400, to: 900, t: 0.16, d: 0.12, type: 'square', g: 0.2 },
            { f: 1046.5, t: 0.32, d: 0.3, type: 'triangle', g: 0.4 }],
    poison: [{ f: 300, to: 200, d: 0.2, type: 'sine', g: 0.35 }],
    kill: [{ f: 330, to: 110, d: 0.35, type: 'triangle', g: 0.4 }]
};

/**
 * Evento → { file | synth, category, cooldown (ms), volume }
 * file puede ser función (opts) => clave de archivo.
 */
const EVENTS = {
    // Combate
    attack: { file: (o) => (o.weapon === false || o.attackType === 'punch' ? 'battle/attackPunch' : 'battle/attackSword'), category: 'battle', cooldown: 90 },
    enemy_attack: { file: (o) => audioManager.getEnemySound(o.enemyType || 'general'), category: 'enemies', cooldown: 150 },
    hurt: { synth: 'hurt', file: 'battle/attackPunch', category: 'battle', cooldown: 200 },
    miss: { synth: 'miss', category: 'battle', cooldown: 120 },
    kill: { synth: 'kill', category: 'battle', cooldown: 200 },
    death: { file: 'battle/death', category: 'battle', cooldown: 800 },
    poison: { synth: 'poison', category: 'battle', cooldown: 600 },
    // Magia
    spell: { synth: 'spell', category: 'battle', cooldown: 150 },
    spell_fail: { synth: 'spellFail', category: 'battle', cooldown: 300 },
    summon: { synth: 'summon', category: 'battle', cooldown: 800 },
    heal: { synth: 'heal', category: 'battle', cooldown: 300 },
    meditate_start: { synth: 'meditateStart', category: 'battle', cooldown: 1000 },
    meditate_stop: { synth: 'meditateStop', category: 'battle', cooldown: 600 },
    level_up: { levelUp: true, cooldown: 1000 },
    // Oficios
    gather_wood: { file: 'gathering/gatherWood', category: 'gathering', cooldown: 250 },
    gather_stone: { file: 'gathering/gatherStone', category: 'gathering', cooldown: 250 },
    gather_metal: { file: 'gathering/gatherMetal', category: 'gathering', cooldown: 250 },
    gather_fish: { file: 'gathering/gatherFish', category: 'gathering', cooldown: 250 },
    craft: { synth: 'craft', category: 'gathering', cooldown: 400 },
    tame: { synth: 'summon', category: 'battle', cooldown: 800 },
    // Objetos y comercio
    pickup: { synth: 'pickup', category: 'inventory', cooldown: 120 },
    drop: { synth: 'drop', category: 'inventory', cooldown: 120 },
    gold: { synth: 'coins', category: 'inventory', cooldown: 200 },
    trade_done: { synth: 'tradeDone', category: 'inventory', cooldown: 400 },
    notify: { synth: 'notify', category: 'world', cooldown: 600 },
    error: { synth: 'error', category: 'world', cooldown: 500 }
};

export const SFX_EVENTS = Object.keys(EVENTS);

let recent = [];

/** Volumen según la distancia al jugador (1 cerca, 0 fuera de HEAR_RANGE) */
export function distanceVolume(pos) {
    const p = gameState.player;
    const x = Number(pos?.x ?? pos?.position?.x), y = Number(pos?.y ?? pos?.position?.y);
    if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return 0.6; // sin posición: volumen medio
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > HEAR_RANGE) return 0;
    return Math.max(0.2, 1 - d / HEAR_RANGE);
}

/**
 * Reproduce el sonido de un evento del juego.
 * @param {string} event - Clave de EVENTS
 * @param {object} opts - { at: {x,y} (evento de otro: atenúa con la distancia), volume, weapon, attackType, enemyType }
 * @returns {boolean} si ha sonado
 */
export function sfx(event, opts = {}) {
    const def = EVENTS[event];
    if (!def) return false;
    let volume = Number.isFinite(opts.volume) ? opts.volume : 1;
    if (opts.at !== undefined) {
        volume *= 0.7 * distanceVolume(opts.at); // los demás suenan algo más bajo que lo propio
        if (volume <= 0) return false;
    }
    // Límite global para que una pelea multitudinaria no sature
    const now = Date.now();
    recent = recent.filter(t => now - t < BURST_MS);
    if (recent.length >= MAX_BURST) return false;

    const key = `sfx:${event}${opts.at !== undefined ? ':far' : ''}`;
    let played = false;
    if (def.levelUp) {
        played = audioManager.playLevelUp() !== false;
    } else if (def.synth && (!def.file || opts.preferSynth !== false)) {
        played = audioManager.playSynth(key, SYNTH[def.synth], { category: def.category, volume, cooldownMs: def.cooldown });
        // Recibir daño: además un golpe seco del archivo, más bajo
        if (played && def.file) audioManager.play(def.file, def.category, { volume: volume * 0.6, cooldownMs: def.cooldown });
    } else if (def.file) {
        const file = typeof def.file === 'function' ? def.file(opts) : def.file;
        played = audioManager.play(file, def.category, { volume, cooldownMs: def.cooldown }) !== false;
    }
    if (played) recent.push(now);
    return played;
}

/** Sonido de recolección según el recurso (también la minería) */
export function gatherEvent(resourceId = '') {
    const id = String(resourceId);
    if (/fish/.test(id)) return 'gather_fish';
    if (/vein|ore|metal|iron|gold|silver|copper|coal/.test(id)) return 'gather_metal';
    if (/rock|stone|quarry|clay|sand/.test(id)) return 'gather_stone';
    return 'gather_wood';
}

// ==================== ONLINE ====================

function posOfPlayer(socketId) {
    return gameState.onlinePlayers?.get?.(socketId) || null;
}
function posOfNpc(instanceId) {
    return gameState.syncedNPCs?.get?.(instanceId) || null;
}

const attached = new WeakSet();

/**
 * Escucha los eventos del servidor que hoy solo se cuentan por el chat.
 * Lo propio (mis ataques, hechizos, meditación, recolección) suena en el cliente al hacerlo,
 * igual que offline; aquí se añaden los resultados y lo que hacen los demás.
 * @param {object} client - socketClient (on/isMySocketId) ; client.socket se usa para eventos no reenviados
 */
export function attachOnlineSfx(client) {
    const raw = client?.socket;
    if (!client || (raw && attached.has(raw))) return;
    if (raw) attached.add(raw);
    const mine = (id) => !!id && client.isMySocketId?.(id);
    const on = (ev, fn) => {
        // Directo sobre el socket: sirve también para los eventos que SocketClient no reenvía
        if (raw?.on) raw.on(ev, (d) => { try { fn(d || {}); } catch { /* el sonido nunca rompe el juego */ } });
    };

    // Mi ataque a un NPC: el servidor marca el ritmo (un sonido por golpe aceptado, sin spam al pulsar)
    on('attack_npc_result', (d) => {
        if (!d.success) return;
        if (d.missed) { sfx('miss'); return; }
        if (client.lastAttackWeaponType !== 'magic') sfx('attack', { weapon: !!gameState.player?.equipped?.weapon });
        if (d.npcDied) setTimeout(() => sfx('kill'), 140);
    });
    on('player_attack_result', (d) => {
        if (d.success && d.targetDied) setTimeout(() => sfx('kill'), 140);
        else if (d.success && d.missed) sfx('miss');
    });
    // Recibir daño
    on('player_attacked', (d) => sfx(d.died ? 'death' : (Number(d.damage) > 0 ? 'hurt' : 'miss')));
    on('npc_attacked_player', (d) => sfx(Number(d.damage) > 0 ? 'hurt' : 'miss'));
    on('player_poison_tick', () => sfx('poison'));
    on('player_died', () => sfx('death'));
    // Ataques de otros jugadores y bots (si me atacan a mí ya suena 'hurt')
    on('combat_action', (d) => {
        if (mine(d.targetSocketId) || mine(d.attackerSocketId)) return;
        sfx('attack', { at: posOfPlayer(d.attackerSocketId) || posOfPlayer(d.targetSocketId), attackType: d.attackType });
    });
    // Ataques de monstruos, guardias y mascotas a otros
    on('npc_combat_action', (d) => {
        if (mine(d.targetSocketId)) return;
        const npc = posOfNpc(d.instanceId);
        sfx('enemy_attack', { at: npc, enemyType: npc?.type || npc?.npcTypeId });
    });
    on('npc_died', (d) => { if (!d.despawn) sfx('kill', { at: d.position || posOfNpc(d.instanceId) }); });
    // Hechizos y meditación de otros
    on('spell_words', (d) => { if (!mine(d.socketId)) sfx('spell', { at: posOfPlayer(d.socketId) }); });
    on('player_meditating', (d) => { if (d.active && !mine(d.socketId)) sfx('meditate_start', { at: posOfPlayer(d.socketId), volume: 0.6 }); });
    // Subir de nivel lo hace Game.js (playLevelUp); objetos, oro y comercio
    on('ground_picked', (d) => sfx(d.itemId === 'gold' || Number.isFinite(Number(d.gold)) ? 'gold' : 'pickup'));
    on('ground_dropped', (d) => sfx(Number.isFinite(Number(d.gold)) ? 'gold' : 'drop'));
    on('ground_pickup_failed', () => sfx('error'));
    on('ground_drop_failed', () => sfx('error'));
    on('npc_reward', () => sfx('gold'));
    on('trade_request', () => sfx('notify'));
    on('party_invite', () => sfx('notify'));
    on('trade_closed', (d) => sfx(d.completed ? 'trade_done' : 'error'));
    on('trade_error', () => sfx('error'));
    // Oficios: herrería, barcas, doma (invocar una mascota)
    on('smith_crafted', () => sfx('craft'));
    on('boat_built', () => sfx('craft'));
    on('smith_craft_failed', () => sfx('error'));
    on('boat_build_failed', () => sfx('error'));
    on('tame_result', (d) => sfx(d.success === false ? 'spell_fail' : 'tame'));
    on('pet_update', (d) => {
        if (d.event === 'tamed' || d.event === 'returned') sfx('summon');
        else if (d.event === 'fainted') sfx('kill');
    });
    // Curaciones del hada y resurrección
    on('fairy_action', (d) => sfx(d.type === 'heal' ? 'heal' : 'attack', { volume: 0.7 }));
    on('resurrect_result', (d) => sfx(d.success === false ? 'error' : 'heal'));
}
