/**
 * Adventure.js — añadidos de jugabilidad del modo local:
 * persecución por rango de detección, botín visible, avisos de zona y color por nivel,
 * muerte suave para novatos con flechas guía, aviso de puntos de habilidad, misiones de PNJ,
 * reaparición rápida en mapas de novato, montar a caballo y números de daño flotantes.
 * Las funciones de lógica son puras (sin DOM) para poder probarlas con node.
 */
import { gameState } from '../state.js';
import { getStaticMap } from '../world/StaticWorldMaps.js';
import { ENEMY_STATS } from '../entities/EnemyTypes.js';

const hasDom = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ───────────── 1. Monstruos que persiguen: rango de detección por tipo ─────────────
export const AGGRO_RANGE = {
    slime: 3, bat: 5, spider: 5, mountain_goat: 4, goblin: 6, skeleton: 6, bear: 6,
    bandit: 7, orc: 7, troll: 6, mountain_troll: 6, cave_troll: 6, cave_golem: 5,
    wolf: 9, lion: 8, monoloco: 7, elemental: 7, ancient_guardian: 6, mountain_giant: 7,
    demon: 9, dragon: 10, great_dragon: 10
};
export const DEFAULT_AGGRO = 6;

export function getAggroRange(type) {
    return AGGRO_RANGE[type] ?? DEFAULT_AGGRO;
}

/**
 * Actualiza si el enemigo persigue al jugador: empieza al entrar en su rango de detección
 * y lo deja al alejarse el doble. Marca `alertUntil` al detectarlo (se dibuja un «!»).
 * @returns {boolean} true si persigue
 */
export function updateAggro(enemy, player, now = Date.now()) {
    if (!player || player.isGhost || enemy.animal) { enemy.chasing = false; return false; }
    const d = dist(enemy, player);
    const range = getAggroRange(enemy.type);
    if (!enemy.chasing && d <= range) {
        enemy.chasing = true;
        enemy.alertUntil = now + 1200;
    } else if (enemy.chasing && d > range * 2) {
        enemy.chasing = false;
    }
    return !!enemy.chasing;
}

// ───────────── 2. Botín visible ─────────────
const HUMANOID_LOOT = [
    { item: 'POTION_RED', chance: 0.2 },
    { item: 'SWORD', chance: 0.06 },
    { item: 'SHIELD', chance: 0.05 },
    { item: 'HELMET_LEATHER', chance: 0.05 },
    { item: 'ARMOR_LEATHER', chance: 0.04 }
];
export const LOOT_TABLES = {
    wolf: [{ item: 'HIDE', chance: 0.7 }, { item: 'WOLF_FANG', chance: 0.5 }],
    lion: [{ item: 'HIDE', chance: 0.8 }, { item: 'WOLF_FANG', chance: 0.4 }],
    bear: [{ item: 'HIDE', chance: 0.9, min: 1, max: 2 }, { item: 'MEAT', chance: 0.8, min: 1, max: 2 }],
    spider: [{ item: 'SPIDER_SILK', chance: 0.6 }],
    slime: [{ item: 'POTION_BLUE', chance: 0.08 }],
    mountain_goat: [{ item: 'MEAT', chance: 0.8 }, { item: 'HIDE', chance: 0.5 }],
    // Animales cazables
    cow: [{ item: 'MEAT', chance: 1, min: 1, max: 2 }, { item: 'HIDE', chance: 1 }],
    horse: [{ item: 'MEAT', chance: 1, min: 2, max: 3 }, { item: 'HIDE', chance: 1 }],
    sheep: [{ item: 'MEAT', chance: 0.9 }, { item: 'WOOL', chance: 0.8, min: 1, max: 2 }],
    chicken: [{ item: 'MEAT', chance: 0.9 }],
    goblin: HUMANOID_LOOT, bandit: HUMANOID_LOOT, skeleton: HUMANOID_LOOT, orc: HUMANOID_LOOT
};
const DEFAULT_LOOT = [{ item: 'POTION_RED', chance: 0.1 }];

/** Tira el botín de un tipo de enemigo → [{ type, quantity }] */
export function rollLoot(type, rand = Math.random) {
    const table = LOOT_TABLES[type] || (ENEMY_STATS[type]?.animal ? [] : DEFAULT_LOOT);
    const out = [];
    for (const e of table) {
        if (rand() >= e.chance) continue;
        const min = e.min || 1, max = e.max || min;
        out.push({ type: e.item, quantity: min + Math.floor(rand() * (max - min + 1)) });
    }
    return out;
}

/** Deja el botín en el suelo, donde murió el enemigo (se ve y se recoge como cualquier objeto) */
export function dropLoot(enemy, rand = Math.random) {
    const loot = rollLoot(enemy.type, rand);
    for (const l of loot) {
        const droppedItem = {
            type: l.type, quantity: l.quantity, x: enemy.x, y: enemy.y,
            map: gameState.currentMap, dropTime: Date.now(), equippedSlot: null
        };
        gameState.droppedItems.push(droppedItem);
        gameState.objects.push({ type: 'dropped_item', x: enemy.x, y: enemy.y, droppedItem });
    }
    return loot;
}

// ───────────── 3. Avisos de zona y color por nivel ─────────────
/** Rango de niveles de los monstruos de un mapa: { min, max } | { safe: true } | null */
export function getZoneLevelRange(mapId) {
    const map = getStaticMap(mapId);
    if (!map) return null;
    if (map.safeZone) return { safe: true };
    const types = map.enemies?.enabled !== false ? (map.enemies?.types || []) : [];
    const withLevels = types.filter(t => t.minLevel || t.maxLevel);
    if (!withLevels.length) return null;
    return {
        min: Math.min(...withLevels.map(t => t.minLevel || t.maxLevel)),
        max: Math.max(...withLevels.map(t => t.maxLevel || t.minLevel))
    };
}

export function zoneBannerText(mapId) {
    const r = getZoneLevelRange(mapId);
    if (!r) return null;
    return r.safe ? 'Zona segura' : `Zona nivel ${r.min}–${r.max}`;
}

/** Nivel de un monstruo (se fija la primera vez según el mapa en que vive) */
export function getEnemyLevel(enemy, mapId = gameState.currentMap, rand = Math.random) {
    if (enemy.level) return enemy.level;
    const entry = getStaticMap(mapId)?.enemies?.types?.find(t => t.type === enemy.type && t.minLevel);
    if (entry) {
        const max = entry.maxLevel || entry.minLevel;
        enemy.level = entry.minLevel + Math.floor(rand() * (max - entry.minLevel + 1));
    } else {
        enemy.level = Math.max(1, Math.round((ENEMY_STATS[enemy.type]?.expReward || 15) / 15));
    }
    return enemy.level;
}

/** Color del nombre según el nivel del monstruo respecto al tuyo */
export function levelColor(enemyLevel, playerLevel) {
    const diff = enemyLevel - playerLevel;
    if (diff >= 5) return '#ef4444';   // rojo: muy peligroso
    if (diff >= 3) return '#f97316';   // naranja: difícil
    if (diff >= -2) return '#fde047';  // amarillo: igualado
    if (diff >= -5) return '#4ade80';  // verde: fácil
    return '#9ca3af';                  // gris: no merece la pena
}

export function zoneBannerColor(mapId, playerLevel) {
    const r = getZoneLevelRange(mapId);
    if (!r || r.safe) return '#4ade80';
    return levelColor(r.max, playerLevel);
}

/** Cartel grande al cruzar un portal */
export function showZoneBanner(mapId, displayName, playerLevel = gameState.player?.level || 1) {
    const text = zoneBannerText(mapId);
    if (!hasDom() || !document.body) return text;
    let el = document.getElementById('zoneBanner');
    if (!el) {
        el = document.createElement('div');
        el.id = 'zoneBanner';
        el.className = 'zone-banner';
        document.body.appendChild(el);
    }
    el.innerHTML = '';
    const name = document.createElement('div');
    name.className = 'zone-banner-name';
    name.textContent = displayName || mapId;
    el.appendChild(name);
    if (text) {
        const lvl = document.createElement('div');
        lvl.className = 'zone-banner-level';
        lvl.textContent = text;
        lvl.style.color = zoneBannerColor(mapId, playerLevel);
        el.appendChild(lvl);
    }
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(showZoneBanner._t);
    showZoneBanner._t = setTimeout(() => el.classList.remove('show'), 3500);
    return text;
}

// ───────────── 4. Morir menos duro para novatos ─────────────
export const NOVICE_LEVEL = 10;
export const STARTER_TOOLS = ['SWORD', 'SHIELD', 'AXE', 'PICKAXE', 'FISHING_ROD', 'CARPENTER_SAW', 'BOW'];

/** ¿Conserva el jugador este objeto al morir? (novatos: lo equipado y las herramientas iniciales) */
export function keepsOnDeath(itemType, level, equippedSlot = null) {
    if (level > NOVICE_LEVEL) return false;
    return !!equippedSlot || STARTER_TOOLS.includes(itemType);
}

export function recordCorpse(player = gameState.player, mapId = gameState.currentMap) {
    player.corpse = { x: player.x, y: player.y, map: mapId };
    return player.corpse;
}

/** Destinos de las flechas guía: cadáver (hasta llegar a él) y sacerdote (mientras eres fantasma) */
export function getGuideTargets(player = gameState.player, npcs = gameState.npcs, mapId = gameState.currentMap) {
    const targets = [];
    if (player.corpse) {
        if (player.corpse.map === mapId && dist(player, player.corpse) <= 1) player.corpse = null;
        else if (player.corpse.map === mapId) targets.push({ kind: 'corpse', icon: '⚰️', x: player.corpse.x, y: player.corpse.y, color: '#e5e7eb' });
    }
    if (player.isGhost) {
        const priests = (npcs || []).filter(n => n.type === 'healer' || /healer|priest/.test(n.npcType || ''));
        priests.sort((a, b) => dist(player, a) - dist(player, b));
        if (priests[0]) targets.push({ kind: 'priest', icon: '⛪', x: priests[0].x, y: priests[0].y, color: '#fde047' });
    }
    return targets.filter(t => dist(player, t) > 2);
}

/** Dibuja flechas alrededor del jugador apuntando a cada destino */
export function renderGuideArrows(ctx, playerScreen, tileSize) {
    const player = gameState.player;
    if (!player) return;
    const cx = playerScreen.x + tileSize / 2, cy = playerScreen.y + tileSize / 2;
    for (const t of getGuideTargets()) {
        const ang = Math.atan2(t.y - player.y, t.x - player.x);
        const r = tileSize * 1.6;
        const ax = cx + Math.cos(ang) * r, ay = cy + Math.sin(ang) * r;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = t.color;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-3, 0); ctx.lineTo(-6, 7); ctx.closePath();
        ctx.stroke(); ctx.fill();
        ctx.restore();
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t.icon, ax - Math.cos(ang) * 16, ay - Math.sin(ang) * 16 + 4);
    }
}

// ───────────── 5. Aviso de puntos de habilidad ─────────────
export function skillPointsLabel(points) {
    return points > 0 ? `✨ ${points} punto${points === 1 ? '' : 's'} de habilidad por repartir` : '';
}

export function updateSkillPointsReminder(points = gameState.player?.skillPoints || 0) {
    if (!hasDom() || !document.body) return;
    let el = document.getElementById('skillPointsReminder');
    if (!el && points > 0) {
        el = document.createElement('button');
        el.id = 'skillPointsReminder';
        el.className = 'skill-points-reminder';
        el.addEventListener('click', () => window.toggleSkillsPanel?.());
        document.body.appendChild(el);
    }
    if (el) {
        el.hidden = points <= 0;
        el.textContent = skillPointsLabel(points);
    }
    document.getElementById('toggleSkillsBtn')?.classList.toggle('has-points', points > 0);
}

// ───────────── 6. Misiones básicas de PNJ ─────────────
export const LOCAL_QUESTS = [
    { id: 'slimes', name: 'Limpieza de babosas', kind: 'kill', target: 'slime', count: 5, title: 'Mata 5 slimes', description: 'Los slimes de los Campos de Entrenamiento se comen la cosecha.', reward: { gold: 40, experience: 60 } },
    { id: 'wolves', name: 'Plaga de lobos', kind: 'kill', target: 'wolf', count: 5, title: 'Mata 5 lobos', description: 'Los lobos de las afueras del bosque atacan a los viajeros.', reward: { gold: 80, experience: 150 } },
    { id: 'hides', name: 'Pieles para el invierno', kind: 'collect', item: 'HIDE', count: 10, title: 'Trae 10 pieles', description: 'Caza lobos, vacas o caballos y trae sus pieles.', reward: { gold: 150, experience: 200 } },
    { id: 'spiders', name: 'Nido de arañas', kind: 'kill', target: 'spider', count: 8, title: 'Mata 8 arañas', description: 'Las arañas del bosque se acercan demasiado al camino.', reward: { gold: 120, experience: 250 } }
];

const questDef = id => LOCAL_QUESTS.find(q => q.id === id);
const countItem = (type, inv = gameState.player.inventory) => (inv || []).filter(i => i?.type === type).reduce((s, i) => s + (i.quantity || 1), 0);

export function nextAvailableQuest(completed = gameState.player.completedQuests || []) {
    return LOCAL_QUESTS.find(q => !completed.includes(q.id)) || null;
}

export function acceptQuest(id, player = gameState.player) {
    if (player.localQuest || !questDef(id)) return false;
    player.localQuest = { id, progress: 0 };
    return true;
}

export function questProgress(player = gameState.player) {
    const q = player.localQuest && questDef(player.localQuest.id);
    if (!q) return 0;
    return Math.min(q.count, q.kind === 'collect' ? countItem(q.item, player.inventory) : player.localQuest.progress);
}

export function isQuestReady(player = gameState.player) {
    const q = player.localQuest && questDef(player.localQuest.id);
    return !!q && questProgress(player) >= q.count;
}

/** Suma una muerte a la misión activa; devuelve true si acaba de completarse */
export function onEnemyKilledForQuest(type, player = gameState.player) {
    const q = player.localQuest && questDef(player.localQuest.id);
    if (!q || q.kind !== 'kill' || q.target !== type || player.localQuest.progress >= q.count) return false;
    player.localQuest.progress++;
    return player.localQuest.progress >= q.count;
}

/** Entrega la misión: quita los objetos, da el oro y devuelve la recompensa (la EXP la suma quien llama) */
export function turnInQuest(player = gameState.player) {
    if (!isQuestReady(player)) return null;
    const q = questDef(player.localQuest.id);
    if (q.kind === 'collect') {
        let left = q.count;
        for (const it of player.inventory) {
            if (!it || it.type !== q.item || left <= 0) continue;
            const take = Math.min(left, it.quantity || 1);
            it.quantity = (it.quantity || 1) - take;
            left -= take;
        }
        player.inventory = player.inventory.filter(it => !(it && it.type === q.item && it.quantity <= 0));
    }
    player.gold = (player.gold || 0) + q.reward.gold;
    player.completedQuests = [...(player.completedQuests || []), q.id];
    player.localQuest = null;
    return q;
}

/** Misión activa con el formato del seguimiento de misiones (js/ui/QuestTracker.js) */
export function questSnapshot(player = gameState.player) {
    const q = player.localQuest && questDef(player.localQuest.id);
    if (!q) return null;
    const ready = isQuestReady(player);
    return {
        id: q.id, name: q.name, done: false, stepIndex: 0, totalSteps: 1, progress: questProgress(player),
        current: {
            title: q.title, description: q.description, count: q.count, reward: q.reward,
            hint: ready ? 'Habla con cualquier PNJ para cobrar la recompensa.' : q.description
        }
    };
}

/** Opciones de diálogo de misiones para un PNJ (modo local) */
export function questDialogueOptions({ addChatMessage, addExp, refresh } = {}, player = gameState.player) {
    if (gameState.isOnline) return [];
    const say = (m) => addChatMessage?.('system', m);
    if (player.localQuest) {
        if (!isQuestReady(player)) return [];
        const q = questDef(player.localQuest.id);
        return [{
            text: `📜 Entregar «${q.name}»`,
            response: `¡Buen trabajo! Aquí tienes ${q.reward.gold} oro y ${q.reward.experience} EXP.`,
            action: () => {
                const done = turnInQuest(player);
                if (!done) return;
                say(`🏆 Misión «${done.name}» completada: +${done.reward.gold} oro, +${done.reward.experience} EXP`);
                addExp?.(done.reward.experience);
                refresh?.();
            }
        }];
    }
    const q = nextAvailableQuest(player.completedQuests);
    if (!q) return [];
    return [{
        text: '📜 ¿Tienes algún encargo?',
        response: `${q.description} ${q.title} y te pagaré ${q.reward.gold} oro.`,
        followUpOptions: [
            {
                text: 'Acepto', response: '¡Gracias! Vuelve cuando lo tengas.',
                action: () => {
                    if (!acceptQuest(q.id, player)) return;
                    say(`📜 Nueva misión «${q.name}»: ${q.title}.`);
                    refresh?.();
                }
            },
            { text: 'Ahora no', response: 'Como quieras. Aquí estaré.' }
        ]
    }];
}

// ───────────── 8. Reaparición rápida en mapas de novato ─────────────
export const NOVICE_MAX_ZONE_LEVEL = 5;
export const NOVICE_RESPAWN_MS = 60000;

export function adjustRespawnTime(mapId, baseMs) {
    const r = getZoneLevelRange(mapId);
    if (r && !r.safe && r.max <= NOVICE_MAX_ZONE_LEVEL) return Math.min(baseMs, NOVICE_RESPAWN_MS);
    return baseMs;
}

// ───────────── 9. Montar a caballo ─────────────
export const MOUNT_SPEED = 0.55; // multiplicador del retardo de movimiento al ir montado

export function findAdjacentHorse(player = gameState.player, enemies = gameState.enemies) {
    return (enemies || []).find(e => e.type === 'horse' && dist(e, player) <= 1) || null;
}

/** Monta el caballo de al lado o desmonta. Devuelve 'mounted' | 'dismounted' | null */
export function toggleMount(player = gameState.player, isFree = () => true) {
    if (player.mount) {
        const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: player.x + dx, y: player.y + dy }));
        const spot = spots.find(s => isFree(s.x, s.y));
        if (!spot) return null;
        gameState.enemies.push({ ...player.mount, x: spot.x, y: spot.y, lastMoveTime: 0 });
        player.mount = null;
        return 'dismounted';
    }
    if (player.isGhost) return null;
    const horse = findAdjacentHorse(player);
    if (!horse) return null;
    gameState.enemies = gameState.enemies.filter(e => e !== horse);
    player.mount = horse;
    return 'mounted';
}

export function mountMoveDelay(baseDelay, player = gameState.player) {
    return player?.mount ? baseDelay * MOUNT_SPEED : baseDelay;
}

// ───────────── 10. Números de daño flotantes ─────────────
export const FLOAT_MS = 1100;

export function addDamageNumber(x, y, amount, color = '#fde047', now = Date.now()) {
    if (!gameState.floatingTexts) gameState.floatingTexts = [];
    gameState.floatingTexts.push({ x, y, text: String(amount), color, born: now });
    if (gameState.floatingTexts.length > 40) gameState.floatingTexts.shift();
}

export function pruneFloatingTexts(now = Date.now()) {
    gameState.floatingTexts = (gameState.floatingTexts || []).filter(t => now - t.born < FLOAT_MS);
    return gameState.floatingTexts;
}

export function renderFloatingTexts(ctx, worldToScreen, tileSize, now = Date.now()) {
    for (const t of pruneFloatingTexts(now)) {
        const k = (now - t.born) / FLOAT_MS;
        const p = worldToScreen(t.x, t.y);
        ctx.save();
        ctx.globalAlpha = 1 - k * k;
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#000';
        const y = p.y - 6 - k * 22;
        ctx.strokeText(t.text, p.x + tileSize / 2, y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, p.x + tileSize / 2, y);
        ctx.restore();
    }
}

// ───────────── 7. Equipo visible en el muñeco (si no hay sprite de la capa) ─────────────
const ARMOR_COLORS = { ARMOR_LEATHER: '#92400e', ARMOR_PLATE: '#9ca3af', ARMOR_PLATE_GOLD: '#eab308', ROBE_MAGE: '#4338ca' };
const HELMET_COLORS = { HELMET_LEATHER: '#a16207', HELMET_FULL: '#9ca3af', HELMET_GOLD: '#eab308', HOOD_MAGE: '#4338ca' };

/** Qué capas dibujar para el equipo puesto (pura, para tests) */
export function equipmentOverlay(equipped = {}) {
    const w = equipped.weapon;
    return {
        armor: equipped.body ? (ARMOR_COLORS[equipped.body] || '#78716c') : null,
        helmet: equipped.head ? (HELMET_COLORS[equipped.head] || '#78716c') : null,
        weapon: w ? (/BOW/.test(w) ? 'bow' : 'sword') : null,
        weaponColor: w === 'SWORD_IRON' ? '#e5e7eb' : '#cbd5e1',
        shield: equipped.shield ? (equipped.shield === 'SHIELD_IRON' ? '#9ca3af' : '#a16207') : null
    };
}

/** Dibuja el equipo sobre el personaje cuando no hay sprites de capa cargados */
export function drawEquipmentOverlay(ctx, pos, size, equipped, visual = {}, sprites = {}) {
    const o = equipmentOverlay(equipped);
    const s = size / 32, x = pos.x, y = pos.y;
    ctx.save();
    if (o.armor && !sprites[visual.armor]) {
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = o.armor;
        ctx.fillRect(x + 10 * s, y + 15 * s, 12 * s, 9 * s);
        ctx.globalAlpha = 1;
    }
    if (o.helmet && !sprites[visual.helmet]) {
        ctx.fillStyle = o.helmet;
        ctx.beginPath();
        ctx.arc(x + 16 * s, y + 8 * s, 6 * s, Math.PI, 0);
        ctx.fill();
    }
    if (o.weapon && !sprites[visual.weapon]) {
        ctx.strokeStyle = o.weapon === 'bow' ? '#92400e' : o.weaponColor;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        if (o.weapon === 'bow') ctx.arc(x + 25 * s, y + 18 * s, 7 * s, -Math.PI / 2, Math.PI / 2);
        else { ctx.moveTo(x + 25 * s, y + 22 * s); ctx.lineTo(x + 29 * s, y + 8 * s); }
        ctx.stroke();
        if (o.weapon === 'sword') { ctx.strokeStyle = '#78350f'; ctx.beginPath(); ctx.moveTo(x + 22 * s, y + 20 * s); ctx.lineTo(x + 28 * s, y + 22 * s); ctx.stroke(); }
    }
    if (o.shield && !sprites[visual.shield]) {
        ctx.fillStyle = o.shield;
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1;
        ctx.fillRect(x + 3 * s, y + 15 * s, 7 * s, 9 * s);
        ctx.strokeRect(x + 3 * s, y + 15 * s, 7 * s, 9 * s);
    }
    ctx.restore();
}

/** Botón «Montar/Desmontar» (y tecla H) visible junto a un caballo o yendo montado */
export function updateMountButton({ isFree, addChatMessage } = {}) {
    if (!hasDom() || !document.body || gameState.isOnline) return;
    const player = gameState.player;
    const act = () => {
        const r = toggleMount(player, isFree);
        if (r === 'mounted') addChatMessage?.('system', '🐎 Montas a caballo: te mueves más rápido. Pulsa H o el botón para bajar.');
        else if (r === 'dismounted') addChatMessage?.('system', '🐎 Bajas del caballo.');
        updateMountButton({ isFree, addChatMessage });
    };
    let el = document.getElementById('mountBtn');
    if (!el) {
        el = document.createElement('button');
        el.id = 'mountBtn';
        el.className = 'mount-btn';
        el.addEventListener('click', act);
        document.addEventListener('keydown', (e) => {
            if ((e.key === 'h' || e.key === 'H') && !/INPUT|TEXTAREA/.test(e.target?.tagName || '')) act();
        });
        document.body.appendChild(el);
    }
    const show = !!player.mount || (!player.isGhost && !!findAdjacentHorse(player));
    el.hidden = !show;
    el.textContent = player.mount ? '🐎 Desmontar (H)' : '🐎 Montar (H)';
}
