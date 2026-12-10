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
            if (sim.mobile && /ESPACIO|tecla E|ratón/i.test(log)) sim.note('Aviso UX: los mensajes de ayuda del chat hablan de teclado/ratón también en móvil');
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
];
