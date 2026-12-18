/**
 * Escenarios del simulador de jugador. Cada uno arranca una pestaña limpia y juega
 * con los controles visibles; `sim.expect` falla el escenario, `sim.note` lo apunta en el informe.
 */

const findNearest = (sim, list, extra = '') => sim.state(`s => {
    const p = s.player;
    const items = (s.${list} || []).filter(e => (!e.currentMap || e.currentMap === s.currentMap) ${extra});
    items.sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    return items[0] ? { ...items[0], idx: (s.${list}).indexOf(items[0]) } : null;
}`);

/** Persigue una entidad que se mueve hasta quedar a su lado y mirarla. */
// walkTo con objetivo móvil: recalcula el destino en cada paso
async function chase(sim, list, idx, maxSteps = 90) {
    for (let i = 0; i < maxSteps; i++) {
        const [p, e] = await Promise.all([sim.pos(), sim.state(`s => s.${list}[${idx}] && ({ x: s.${list}[${idx}].x, y: s.${list}[${idx}].y, hp: s.${list}[${idx}].hp })`)]);
        if (!e || e.hp <= 0) return null;
        if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) { await sim.face(e.x, e.y); return e; }
        // ir a la casilla vecina más cercana
        const goals = [[e.x - 1, e.y], [e.x + 1, e.y], [e.x, e.y - 1], [e.x, e.y + 1]]
            .sort((a, b) => (Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y)) - (Math.abs(b[0] - p.x) + Math.abs(b[1] - p.y)));
        await sim.walkTo(goals[i % 7 === 6 ? 1 : 0][0], goals[i % 7 === 6 ? 1 : 0][1], { maxSteps: 3 });
    }
    return null;
}

export const SCENARIOS = [
    {
        id: 'home',
        title: 'Pantalla de inicio',
        async run(sim) {
            await sim.open();
            await sim.wait(600);
            for (const sel of ['#playLocalButton', '#playOnlineButton', '.manual-button']) {
                sim.expect(await sim.visible(sel), `No se ve el botón ${sel} en la pantalla de inicio`);
            }
            await sim.shot('inicio');
        },
    },
    {
        id: 'enter',
        title: 'Entrar en modo local y ver el HUD',
        async run(sim) {
            await sim.startLocal();
            const hud = sim.mobile ? ['#minimalistHUD', '.touch-controls .joy-base', '[data-action="attack"]', '#mobileSpellsBar'] : ['#gameCanvas', '#hp', '#inventory', '#chatInput'];
            for (const sel of hud) sim.expect(await sim.visible(sel), `No se ve ${sel} al entrar en el juego`);
            const s = await sim.state('s => ({ hp: s.player.hp, map: s.currentMap, npcs: s.npcs.length })');
            sim.note(`Mapa ${s.map}, vida ${s.hp}, ${s.npcs} NPC`);
            await sim.shot('juego');
        },
    },
    {
        id: 'walk',
        title: 'Andar en las cuatro direcciones',
        async run(sim) {
            await sim.startLocal();
            const moved = [];
            for (const dir of ['right', 'down', 'left', 'up']) {
                const a = await sim.pos();
                await sim.hold(dir, 600);
                const b = await sim.pos();
                const ok = b.x !== a.x || b.y !== a.y;
                moved.push(`${dir}: ${ok ? `(${a.x},${a.y})→(${b.x},${b.y})` : `bloqueado en (${a.x},${a.y})`}, mira a ${b.facing}`);
                sim.expect(b.facing === dir, `Tras mover hacia ${dir} el personaje mira a ${b.facing}`);
            }
            sim.note(moved.join('; '));
            sim.expect(moved.filter(m => !m.includes('bloqueado')).length >= 2, `El personaje apenas se mueve: ${moved.join('; ')}`);
            await sim.shot('tras-andar');
        },
    },
    {
        id: 'chat',
        title: 'Escribir en el chat',
        async run(sim) {
            await sim.startLocal();
            if (sim.mobile) await sim.tap('#hudChatBtn');
            await sim.page.locator('#chatInput').waitFor({ state: 'visible', timeout: 4000 });
            const msg = `hola desde el simulador ${Date.now() % 10000}`;
            if (sim.mobile) await sim.page.locator('#chatInput').tap();
            else await sim.page.locator('#chatInput').click();
            await sim.page.keyboard.type(msg, { delay: 15 });
            await sim.shot('escribiendo');
            const send = sim.page.locator('#chatForm button[type=submit], #chatForm .chat-send, #chatForm button').last();
            if (await send.isVisible().catch(() => false)) await (sim.mobile ? send.tap() : send.click());
            else await sim.page.keyboard.press('Enter');
            await sim.wait(400);
            const log = await sim.page.locator('#chatLog').innerText();
            sim.expect(log.includes(msg), 'El mensaje enviado no aparece en el chat');
            const value = await sim.page.locator('#chatInput').inputValue();
            sim.expect(value === '', 'La caja de texto no se vacía tras enviar');
            await sim.shot('enviado');
            sim.expect(!sim.mobile || !/ESPACIO|Presiona E\b|ratón|WASD/i.test(log), 'En móvil, la ayuda del chat habla de teclado/ratón');
        },
    },
    {
        id: 'menu',
        title: 'Abrir el menú y el inventario',
        async run(sim) {
            await sim.startLocal();
            if (!sim.mobile) { sim.expect(await sim.visible('#inventory'), 'No se ve el inventario en escritorio'); await sim.shot('inventario'); return; }
            await sim.tap('#hudMenuBtn');
            await sim.wait(500);
            await sim.shot('menu-abierto');
            const exit = sim.page.getByText('Salir del juego');
            sim.expect(await exit.isVisible().catch(() => false), 'Al pulsar el menú no se ve el panel del menú');
            // Cerrar como lo haría el jugador (botón ✕ visible)
            const close = sim.page.locator('button[aria-label*="Cerrar"]:visible, .ui-popout-close:visible, button:visible:has-text("✕")').first();
            await close.tap();
            await sim.wait(400);
            sim.expect(!(await exit.isVisible().catch(() => false)), 'El botón ✕ no cierra el menú');
            await sim.shot('menu-cerrado');
        },
    },
    {
        id: 'npc',
        title: 'Hablar con el NPC más cercano',
        async run(sim) {
            await sim.startLocal();
            const npc = await findNearest(sim, 'npcs');
            sim.expect(npc, 'No hay NPCs en el mapa inicial');
            const near = await chase(sim, 'npcs', npc.idx);
            sim.expect(near, `No consigo llegar andando junto a ${npc.name} (${npc.x},${npc.y})`);
            await sim.action('action');
            await sim.wait(500);
            const dlg = await sim.visible('.dialogue-box');
            await sim.shot('dialogo');
            sim.expect(dlg, `Al pulsar ACCIÓN junto a ${npc.name} no se abre el diálogo`);
            sim.note(`Diálogo abierto con ${npc.name}`);
            if (sim.mobile) {
                const txt = await sim.page.locator('.dialogue-box').innerText();
                sim.expect(!/\bESC\b|ESPACIO|\(.*\bQ\)/.test(txt), 'En móvil, el diálogo habla de teclas (ESC/Q/ESPACIO)');
            }
        },
    },
    {
        id: 'potion',
        title: 'Beber una poción desde la barra rápida',
        async run(sim) {
            await sim.startLocal();
            const before = await sim.state('s => ({ hp: s.player.hp, q: (s.player.inventory.find(i => i.type === "POTION_RED") || {}).quantity || 0 })');
            sim.expect(before.q > 0, 'El personaje no empieza con pociones rojas');
            // Herir al personaje para que la poción tenga efecto visible (solo estado, no interfaz)
            await sim.state('s => { s.player.hp = Math.max(1, Math.floor(s.player.maxHp / 3)); return true; }');
            await sim.wait(300);
            const slot = sim.page.locator('.inventory .item-slot:visible').filter({ hasText: String(before.q) }).first();
            await slot.waitFor({ state: 'visible', timeout: 4000 });
            await (sim.mobile ? slot.tap() : slot.click());
            await sim.wait(500);
            const after = await sim.state('s => ({ hp: s.player.hp, q: (s.player.inventory.find(i => i.type === "POTION_RED") || {}).quantity || 0 })');
            await sim.shot('pocion');
            sim.expect(after.q === before.q - 1, `Pociones ${before.q} → ${after.q} (esperaba una menos)`);
            const hudHp = await sim.page.locator(sim.mobile ? '#miniHp' : '#hp').first().innerText().catch(() => '');
            sim.note(`Pociones ${before.q} → ${after.q}, vida en HUD: ${hudHp}`);
            sim.expect(String(after.hp) === hudHp.trim() || !hudHp, `El HUD muestra ${hudHp} de vida pero el personaje tiene ${after.hp}`);
        },
    },
    {
        id: 'combat',
        title: 'Cazar un enemigo (ATACAR y hechizo)',
        async run(sim) {
            await sim.startLocal();
            // Viaje rápido a la zona de caza (andar entre mapas está fuera del alcance de este escenario)
            await sim.page.evaluate(async () => { const g = await import('/js/core/Game.js'); g.changeMap('training_fields', 20, 20); });
            await sim.wait(1200);
            const start = await sim.state('s => ({ exp: s.player.exp, gold: s.player.gold, mana: s.player.mana, kills: (s.stats && s.stats.enemiesKilled) || 0 })');
            const enemy = await findNearest(sim, 'enemies', '&& e.hp > 0');
            sim.expect(enemy, 'No hay enemigos en training_fields');
            sim.note(`Objetivo: ${enemy.type} en (${enemy.x},${enemy.y}) con ${enemy.hp} PV`);
            let castTried = false, manaSpent = false, hits = 0;
            for (let round = 0; round < 40; round++) {
                const e = await chase(sim, 'enemies', enemy.idx, 40);
                if (!e) break;
                if (!castTried && sim.mobile) {
                    castTried = true;
                    const m0 = (await sim.state('s => s.player.mana'));
                    await sim.tap('#mobileSpellsBar .spell-slot');
                    await sim.wait(250);
                    const tapped = await sim.tapTile(e.x, e.y);
                    if (!tapped) sim.note('No encuentro al enemigo en pantalla para apuntar el hechizo');
                    await sim.wait(400);
                    manaSpent = (await sim.state('s => s.player.mana')) < m0;
                    await sim.shot('hechizo');
                }
                await sim.action('attack');
                hits++;
                if (hits === 2) await sim.shot('combate');
                await sim.wait(350);
                if (await sim.state('s => s.player.hp <= 0')) break;
            }
            const end = await sim.state(`s => ({ exp: s.player.exp, level: s.player.level, gold: s.player.gold, hp: s.player.hp, alive: s.player.isAlive,
                target: s.enemies[${enemy.idx}] ? s.enemies[${enemy.idx}].hp : 0, kills: (s.stats && s.stats.enemiesKilled) || 0 })`);
            await sim.shot('resultado');
            sim.note(`Golpes: ${hits}; enemigo ${end.target <= 0 ? 'derrotado' : `con ${end.target} PV`}; exp ${start.exp}→${end.exp} (nivel ${end.level}); oro ${start.gold}→${end.gold}; vida final ${end.hp}`);
            if (castTried) sim.note(manaSpent ? 'Hechizo lanzado desde la barra (gasta maná)' : 'Al tocar el primer hechizo no se gastó maná (¿sin objetivo?)');
            sim.expect(end.alive !== false, 'El personaje murió contra un enemigo de nivel inicial');
            sim.expect(end.target <= 0 || end.kills > start.kills, `Tras ${hits} golpes el enemigo sigue vivo`);
            sim.expect(end.exp !== start.exp || end.level > 1, 'Derrotar al enemigo no da experiencia');
        },
    },
    {
        id: 'online',
        title: 'Partida online con servidor simulado (crear personaje, andar, atacar, inventario, hechizo)',
        fakeServer: { position: { map: 'newbie_city', x: 18, y: 15 } },
        run: onlineJourney,
    },
];

/** Monstruo del servidor simulado (gameState.syncedNPCs) */
const syncedNpc = (sim, id) => sim.state(`s => { const n = s.syncedNPCs && s.syncedNPCs.get(${JSON.stringify(id)});
    return n ? { x: n.x, y: n.y, hp: n.hp, maxHp: n.maxHp, isAlive: n.isAlive } : null; }`);

/** Busca una casilla libre a `dist` pasos en línea recta del jugador (para poner al monstruo). */
const freeTileNear = (sim, dist) => sim.page.evaluate(async (dist) => {
    const { gameState: s } = await import('/js/state.js');
    const { isWalkable } = await import('/js/world/generators/BaseGenerator.js');
    const p = s.player;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let ok = true;
        for (let k = 1; k <= dist && ok; k++) ok = isWalkable(s.map, p.x + dx * k, p.y + dy * k);
        if (ok) return { x: p.x + dx * dist, y: p.y + dy * dist, dir: [dx, dy] };
    }
    return null;
}, dist);

/**
 * Recorrido completo de un jugador nuevo en modo online, con el servidor simulado:
 * login -> crear personaje -> entrar -> andar hasta un monstruo -> atacar -> inventario -> hechizo -> rematar.
 */
async function onlineJourney(sim) {
    const { page } = sim;
    const tapEl = async (loc) => { await loc.waitFor({ state: 'visible', timeout: 5000 }); await (sim.mobile ? loc.tap() : loc.click()); };

    // 1. Inicio y login
    await sim.open();
    await page.waitForFunction(() => /online/i.test(document.getElementById('serverStatusText')?.textContent || '') &&
        !/offline/i.test(document.getElementById('serverStatusText')?.textContent || ''), null, { timeout: 8000 })
        .catch(() => sim.note('El indicador no muestra "Servidor online" con el servidor simulado'));
    await sim.shot('inicio');
    await sim.tap('#playOnlineButton');
    await page.locator('#loginUsername').fill('tester');
    await page.locator('#loginPassword').fill('secreto123');
    await sim.shot('login');
    await sim.tap('#loginSubmit');

    // 2. Crear personaje
    await tapEl(page.locator('#createNewCharacter'));
    await page.locator('#characterName').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('#characterName').fill('Simulina');
    for (const [type, value] of [['class', 'mage'], ['race', null], ['tunicColor', null], ['skinColor', null], ['hairColor', null], ['hairStyle', null]]) {
        const sel = `[data-type="${type}"]${value ? `[data-value="${value}"]` : ''}`;
        const opt = page.locator(sel).first();
        await opt.scrollIntoViewIfNeeded();
        await tapEl(opt);
    }
    await sim.shot('crear-personaje');
    await sim.tap('#createCharacterSubmit');
    const play = page.locator('.play-button').first();
    await play.waitFor({ state: 'visible', timeout: 6000 }).catch(async () => {
        const err = await page.locator('#createCharacterError').innerText().catch(() => '');
        throw new Error(`No aparece el personaje creado en la lista${err ? `: ${err}` : ''}`);
    });
    const created = sim.server.http.find(r => r.method === 'POST' && r.path === '/characters');
    sim.expect(created && created.body.name === 'Simulina' && created.body.class === 'mago', `El servidor no recibe el personaje esperado: ${JSON.stringify(created?.body)}`);
    sim.note(`Personaje creado en el servidor: ${created.body.name} (${created.body.class})`);
    await sim.shot('personajes');

    // 3. Entrar al juego online
    await tapEl(play);
    await page.waitForFunction(async () => {
        const { gameState } = await import('/js/state.js');
        return gameState.isOnline && gameState.map && gameState.map.length > 0 && gameState.syncedNPCs &&
            document.querySelector('#gameCanvas')?.offsetParent !== null;
    }, null, { timeout: 20000 });
    await sim.wait(1000);
    const joined = await sim.server.received('join_game');
    sim.expect(joined.length === 1 && joined[0].data.characterId, 'El cliente no envía join_game al entrar');
    const me = await sim.state('s => ({ name: s.player.name, map: s.currentMap, x: s.player.x, y: s.player.y, mana: s.player.mana, inv: s.player.inventory.map(i => i.type + "x" + i.quantity) })');
    sim.note(`En juego como ${me.name} en ${me.map} (${me.x},${me.y}); inventario: ${me.inv.join(', ')}`);
    // El servidor simulado manda 5 pociones rojas y 3 azules; cualquier otra cosa la ha puesto el cliente
    if (me.inv.join(',') !== 'POTION_REDx5,POTION_BLUEx3') sim.warn(`El inventario no coincide con el del servidor (POTION_REDx5, POTION_BLUEx3): ${me.inv.join(', ')}`);
    // Equipo: el servidor simulado no manda nada equipado; el cliente no debe ponerle espada y escudo
    const equipped = await sim.state('s => Object.entries(s.player.equipped || {}).filter(([, v]) => v).map(([k, v]) => k + "=" + v)');
    sim.expect(equipped.length === 0, `El cliente equipa objetos que no ha mandado el servidor: ${equipped.join(', ')}`);
    const spells = await page.evaluate(async () => (await import('/js/systems/MagicSystem.js')).playerSpells.map(sp => sp.key));
    if (spells.join(',') !== 'MAGIC_ARROW') sim.warn(`Los hechizos no coinciden con los del servidor (MAGIC_ARROW): ${spells.join(', ')}`);
    await sim.shot('en-juego');

    // 4. Moverse: el servidor pone un monstruo a 4 casillas y el jugador anda hasta él
    const spot = await freeTileNear(sim, 4);
    sim.expect(spot, 'No hay casillas libres alrededor del punto de inicio para el monstruo');
    const npcId = await sim.server.spawnNpc({ map: me.map, x: spot.x, y: spot.y, hp: 30 });
    await sim.wait(400);
    sim.expect(await syncedNpc(sim, npcId), 'El monstruo enviado por el servidor (npc_spawned) no aparece en el juego');
    const goal = { x: spot.x - spot.dir[0], y: spot.y - spot.dir[1] };
    const moved = await sim.walkTo(goal.x, goal.y, { maxSteps: 20 });
    const pos = await sim.pos();
    sim.expect(moved, `No consigo llegar andando junto al monstruo (estoy en ${pos.x},${pos.y}; objetivo ${goal.x},${goal.y})`);
    const moves = await sim.server.received('player_move');
    sim.expect(moves.length > 0, 'Al andar no se envía player_move al servidor');
    sim.note(`Andado de (${me.x},${me.y}) a (${pos.x},${pos.y}); ${moves.length} player_move enviados`);
    await sim.shot('movimiento');

    // 5. Atacar cuerpo a cuerpo con ATACAR / espacio
    await sim.face(spot.x, spot.y);
    await sim.action('attack');
    await sim.wait(500);
    const melee = (await sim.server.received('attack_npc')).filter(m => m.data.weaponType === 'melee');
    sim.expect(melee.length > 0 && melee[0].data.instanceId === npcId, 'Al pulsar ATACAR junto al monstruo no se envía attack_npc');
    const afterHit = await syncedNpc(sim, npcId);
    sim.expect(afterHit && afterHit.hp < afterHit.maxHp, 'El monstruo no pierde vida tras el golpe (npc_hp_changed)');
    const chat = () => page.locator('#chatLog').innerText().catch(() => '');
    sim.expect(/Atacas a .* y causas \d+ de daño/.test(await chat()), 'El chat no muestra el resultado del ataque');
    sim.note(`Golpe: monstruo ${afterHit.hp}/${afterHit.maxHp} PV`);
    await sim.shot('ataque');

    // 6. Inventario (en móvil es la barra inferior; en escritorio, el panel lateral)
    if (sim.mobile) {
        const bar = page.locator('.inventory-bottom .inventory');
        sim.expect(await bar.isVisible(), 'No se ve la barra de inventario');
        const full = await bar.locator('.item-slot:not(.empty)').count();
        sim.expect(full >= 2, `La barra de inventario muestra ${full} objetos (el servidor envió 2)`);
        await sim.tap('#hudMenuBtn');
        await sim.wait(400);
        await sim.shot('menu');
        sim.note('En móvil no existe un panel de inventario completo: el inventario es la barra inferior de 4 huecos');
        await sim.tap('#mobileMenu .menu-close');
        await sim.wait(300);
    } else {
        sim.expect(await sim.visible('#inventory'), 'No se ve el inventario en escritorio');
        const full = await page.locator('#inventory .item-slot:not(.empty)').count();
        sim.expect(full >= 2, `El inventario muestra ${full} objetos (el servidor envió 2)`);
    }
    await sim.shot('inventario');

    // 7. Lanzar un hechizo sobre el monstruo (seleccionar en la barra y tocarlo)
    const mana0 = await sim.state('s => s.player.mana');
    const magicSent = async () => (await sim.server.received('attack_npc')).filter(m => m.data.weaponType === 'magic');
    let tries = 0;
    // Lanzar puede fallar por la tirada de habilidad ("Has fallado al lanzar..."): se reintenta como haría el jugador
    while ((await magicSent()).length === 0 && tries < 4) {
        tries++;
        if (sim.mobile) await sim.tap('#mobileSpellsBar .spell-slot:not(.empty)');
        else { // escritorio: panel lateral "Hechizos" -> elegir -> Lanzar
            if (!(await sim.visible('#sidebarSpellsList .spell-item'))) await sim.tap('#toggleSpellsList');
            await sim.tap('#sidebarSpellsList .spell-item');
            await sim.tap('#castSpellBtn');
        }
        await sim.wait(250);
        sim.expect(await sim.tapTile(spot.x, spot.y), 'No encuentro al monstruo en pantalla para apuntar el hechizo');
        await sim.wait(900);
    }
    const magic = await magicSent();
    await sim.shot('hechizo');
    sim.expect(magic.length > 0, `Tras ${tries} intento(s), lanzar el hechizo sobre el monstruo no envía attack_npc con spellId`);
    if (tries > 1) sim.note(`El hechizo falló ${tries - 1} vez/veces antes de salir (tirada de habilidad)`);
    sim.note(`Hechizo ${magic[0].data.spellId} enviado; maná ${mana0} → ${await sim.state('s => s.player.mana')}`);

    // 8. Rematar con ATACAR hasta que el servidor lo da por muerto
    for (let i = 0; i < 10 && (await syncedNpc(sim, npcId))?.isAlive; i++) { await sim.action('attack'); await sim.wait(300); }
    await sim.wait(400);
    const dead = await syncedNpc(sim, npcId);
    const stats = await sim.state('s => ({ exp: s.player.experience, gold: s.player.gold })');
    await sim.shot('enemigo-derrotado');
    sim.expect(!dead || !dead.isAlive, 'El monstruo sigue vivo tras varios golpes');
    sim.expect(/Has recibido .*EXP/.test(await chat()), 'El chat no muestra la recompensa (npc_reward)');
    sim.expect(stats.gold > 0, 'El oro no se actualiza tras stats_update');
    sim.note(`Monstruo derrotado: exp ${stats.exp}, oro ${stats.gold}`);
}

