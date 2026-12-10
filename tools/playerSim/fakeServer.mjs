/**
 * Servidor simulado para el simulador de jugador: permite jugar "online" sin el servidor real.
 *
 *  - API REST (login, personajes, mapas, /health) interceptada con page.route sobre SERVER_CONFIG.API_URL.
 *  - Socket.IO: se sustituye el script del CDN por un `io()` falso que vive en la página y responde
 *    como el servidor (join_game, attack_npc, cast_status_spell, player_move...).
 *
 * Todo lo que el cliente envía queda en window.__FAKE_SERVER__.received para poder comprobarlo.
 */

export const FAKE_API = 'http://localhost:3000';

/** Código del io() falso + lógica del servidor (se ejecuta en el navegador). */
function fakeSocketIoScript() {
    const S = window.__FAKE_SERVER__ = {
        received: [],      // [{ev, data}] enviados por el cliente
        sent: [],          // eventos que el servidor ha emitido
        npcs: new Map(),   // instanceId -> npc del servidor
        socket: null,
        character: null,
        player: { exp: 0, gold: 0, level: 1 },
        nextId: 1,
    };
    const NPC_TEMPLATE = {
        npcTypeId: 'goblin', look: 'goblin', name: 'Goblin de prueba',
        behavior: { hostile: true, attackable: true, aggressive: false },
        appearance: {}, reward: { experience: 25, gold: 12 },
    };
    const SPELL_DAMAGE = { MAGIC_ARROW: 12, FIREBALL: 25, LIGHTNING: 30 };

    const push = (ev, data, delay = 30) => setTimeout(() => {
        S.sent.push({ ev, data });
        (S.socket?._handlers[ev] || []).forEach(cb => cb(data));
    }, delay);
    const npcPayload = (n) => ({ instanceId: n.instanceId, npcTypeId: n.npcTypeId, look: n.look, name: n.name,
        position: { map: n.map, x: n.x, y: n.y, heading: 'down' }, appearance: n.appearance,
        stats: { hp: n.hp, maxHp: n.maxHp, level: 1 }, behavior: n.behavior });

    /** Crea un monstruo (lo usa el escenario para ponerlo en una casilla libre cerca del jugador). */
    S.spawnNpc = ({ map, x, y, hp = 30, ...rest }) => {
        const n = { ...NPC_TEMPLATE, ...rest, instanceId: `npc_${S.nextId++}`, map, x, y, hp, maxHp: hp };
        S.npcs.set(n.instanceId, n);
        push('npc_spawned', npcPayload(n), 0);
        return n.instanceId;
    };

    function hitNpc(data, damage) {
        const n = S.npcs.get(data.instanceId);
        if (!n || n.hp <= 0) return push('attack_npc_result', { success: false, instanceId: data.instanceId, npcGone: true, reason: 'El objetivo ya no existe' });
        const p = data.position || {};
        const dist = Math.abs((p.x ?? 999) - n.x) + Math.abs((p.y ?? 999) - n.y);
        const maxDist = data.weaponType === 'melee' ? 1 : 8;
        if (dist > maxDist) return push('attack_npc_result', { success: false, instanceId: n.instanceId, reason: 'Estás demasiado lejos' });
        n.hp = Math.max(0, n.hp - damage);
        const died = n.hp === 0;
        push('npc_hp_changed', { instanceId: n.instanceId, hp: n.hp, maxHp: n.maxHp, damage });
        push('attack_npc_result', { success: true, instanceId: n.instanceId, damage, npcDied: died, spellId: data.spellId || null });
        if (died) {
            S.player.exp += n.reward.experience; S.player.gold += n.reward.gold;
            push('npc_died', { instanceId: n.instanceId, npcName: n.name }, 60);
            push('npc_reward', { npcName: n.name, experience: n.reward.experience, gold: n.reward.gold, wasKiller: true }, 80);
            push('stats_update', { experience: S.player.exp, expForNext: 100, level: S.player.level, gold: S.player.gold }, 90);
            S.npcs.delete(n.instanceId);
        } else {
            // El monstruo devuelve el golpe (flojo) para que se vea la embestida
            push('npc_combat_action', { instanceId: n.instanceId, targetSocketId: S.socket.id, action: 'attack' }, 200);
        }
    }

    const HANDLERS = {
        join_game() {
            const c = S.character;
            push('game_joined', {
                characterData: c, startPosition: c.position, onlinePlayers: [],
                npcs: [...S.npcs.values()].map(npcPayload), mapsVersion: null,
            });
        },
        attack_npc(data) {
            const dmg = data.spellId ? (SPELL_DAMAGE[data.spellId] || 10) : 8;
            hitNpc(data, dmg);
        },
        cast_status_spell(data) {
            push('npc_status_changed', { instanceId: data.instanceId, status: data.spellId === 'PARALYZE' ? 'paralyzed' : 'poisoned', durationMs: 3000 });
        },
        chat_message(data) {
            push('chat_message', { ...data, username: S.character?.name || 'yo', socketId: S.socket.id, timestamp: Date.now() });
        },
    };

    window.io = function fakeIo(url, opts) {
        const sock = {
            id: 'fake-socket-1', connected: false, auth: opts?.auth, _handlers: {},
            on(ev, cb) { (this._handlers[ev] = this._handlers[ev] || []).push(cb); return this; },
            off(ev, cb) { if (this._handlers[ev]) this._handlers[ev] = cb ? this._handlers[ev].filter(f => f !== cb) : []; return this; },
            once(ev, cb) { const w = (d) => { this.off(ev, w); cb(d); }; return this.on(ev, w); },
            emit(ev, data) {
                S.received.push({ ev, data: JSON.parse(JSON.stringify(data ?? null)) });
                HANDLERS[ev]?.(data);
                return this;
            },
            disconnect() { this.connected = false; (this._handlers.disconnect || []).forEach(cb => cb('io client disconnect')); return this; },
            close() { return this.disconnect(); },
        };
        S.socket = sock;
        setTimeout(() => { sock.connected = true; (sock._handlers.connect || []).forEach(cb => cb()); }, 50);
        return sock;
    };
}

/**
 * Instala el servidor simulado en un contexto de Playwright.
 * @param {import('playwright').BrowserContext} context
 * @param {object} [opts]
 * @param {object} [opts.position]  posición inicial del personaje {map,x,y}
 * @param {Array}  [opts.spells]     hechizos con los que nace
 * @param {Array}  [opts.inventory]  inventario inicial ({slot,itemId,quantity})
 * @returns {{ http: Array }} registro de peticiones REST recibidas
 */
export async function installFakeServer(context, opts = {}) {
    const http = [];
    const characters = [];
    const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    await context.route(/cdn\.socket\.io\//, route => route.fulfill({
        status: 200, contentType: 'text/javascript', body: `(${fakeSocketIoScript.toString()})();`,
    }));

    await context.route(`${FAKE_API}/**`, async route => {
        const req = route.request();
        const url = new URL(req.url());
        const p = url.pathname.replace(/^\/api/, '');
        const method = req.method();
        let body = null;
        try { body = req.postDataJSON(); } catch (_) { /* sin cuerpo */ }
        http.push({ method, path: p, body });

        if (p === '/health') return json(route, { success: true, onlinePlayers: 1 });
        if (p === '/auth/login' && method === 'POST') {
            if (!body?.username || !body?.password) return json(route, { success: false, message: 'Faltan datos' }, 400);
            return json(route, { success: true, data: { token: 'fake-token', userId: 'u1', username: body.username, role: 'player' } });
        }
        if (p === '/auth/verify-token' || p === '/auth/me') return json(route, { success: true, data: { userId: 'u1', username: 'tester', role: 'player' } });
        if (p.startsWith('/characters/check-name/')) {
            const name = decodeURIComponent(p.split('/').pop());
            return json(route, { success: true, available: !characters.some(c => c.name === name) });
        }
        if (p === '/characters' && method === 'GET') return json(route, { success: true, data: characters });
        if (p === '/characters' && method === 'POST') {
            const c = {
                _id: `char_${characters.length + 1}`, name: body.name, class: body.class, appearance: body.appearance || {},
                faction: 'ciudadano', lastPlayed: new Date().toISOString(),
                position: opts.position || { map: 'newbie_city', x: 50, y: 50 },
                state: { isOnline: false, isAlive: true },
                stats: { level: 1, experience: 0, gold: 0, hp: 100, maxHp: 100, mana: 80, maxMana: 80, stamina: 100, maxStamina: 100 },
                skills: {}, equipment: {},
                inventory: opts.inventory || [{ slot: 1, itemId: 'POTION_RED', quantity: 5 }, { slot: 2, itemId: 'POTION_BLUE', quantity: 3 }],
                spells: opts.spells || [{ spellId: 'MAGIC_ARROW', slot: 1 }],
            };
            characters.push(c);
            return json(route, { success: true, data: c });
        }
        const sel = p.match(/^\/characters\/([^/]+)\/select$/);
        if (sel) {
            const c = characters.find(x => x._id === sel[1]);
            if (!c) return json(route, { success: false, message: 'Personaje no encontrado' }, 404);
            // El io() falso lee el personaje de aquí al recibir join_game
            await route.request().frame().page().evaluate(ch => { window.__FAKE_SERVER__.character = ch; }, c);
            return json(route, { success: true, data: c });
        }
        if (p.match(/^\/characters\/[^/]+\/disconnect$/)) return json(route, { success: true });
        if (p.match(/^\/characters\/[^/]+$/) && method === 'PUT') return json(route, { success: true });
        // Mapas: sin manifiesto -> el cliente usa los mapas que trae el front
        if (p === '/maps/manifest') return json(route, { maps: [] });
        return json(route, { success: false, message: `Ruta no simulada: ${method} ${p}` }, 404);
    });
    return { http, characters };
}
