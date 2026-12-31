/**
 * Tests de las temporadas (Navidad, Fin de Año, Reyes) y sus efectos.
 * Ejecutar con: node tests/seasons.test.mjs
 */
import assert from 'assert';

const { seasonForDate, getActiveSeason, greetingKey, showSeasonGreeting, SEASONS } = await import('../js/systems/Seasons.js');
const { treeBulbs, snowLayout, fireworksAt, starPosition, renderSeasonSky, hasTreeLights, wreathDoorAt } = await import('../js/graphics/renderers/SeasonalFx.js');
const { TILES } = await import('../js/world/TileTypes.js');

let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log('✓', name); }
const D = (m, d) => new Date(2026, m - 1, d, 12);

await test('fechas de cada temporada', () => {
    assert.equal(seasonForDate(D(11, 30)), null);
    assert.equal(seasonForDate(D(12, 1)), 'christmas');
    assert.equal(seasonForDate(D(12, 24)), 'christmas');
    assert.equal(seasonForDate(D(12, 30)), 'christmas');
    assert.equal(seasonForDate(D(12, 31)), 'newyear');
    assert.equal(seasonForDate(D(1, 1)), 'newyear');
    assert.equal(seasonForDate(D(1, 2)), 'reyes');
    assert.equal(seasonForDate(D(1, 6)), 'reyes');
    assert.equal(seasonForDate(D(1, 7)), null);
    assert.equal(seasonForDate(D(7, 15)), null);
});

await test('forzar temporada o desactivarla', () => {
    assert.equal(getActiveSeason(D(7, 1), 'reyes'), 'reyes');
    assert.equal(getActiveSeason(D(12, 24), 'off'), null);
    assert.equal(getActiveSeason(D(12, 24), 'nope'), 'christmas');
    assert.equal(getActiveSeason(D(12, 24), null), 'christmas');
});

await test('la felicitación cuenta para el año en que empieza la temporada', () => {
    assert.equal(greetingKey('newyear', D(12, 31)), greetingKey('newyear', new Date(2027, 0, 1)));
    assert.equal(greetingKey('reyes', new Date(2027, 0, 5)), 'calima_season_greeted_reyes_2026');
});

await test('felicitación una sola vez por temporada', () => {
    const store = new Map();
    const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const doc = { body: {} };
    assert.equal(showSeasonGreeting({ date: D(12, 24), doc, storage, delay: 1e9 }), 'christmas');
    assert.equal(showSeasonGreeting({ date: D(12, 24), doc, storage, delay: 1e9 }), null);
    assert.equal(showSeasonGreeting({ date: D(3, 3), doc, storage, delay: 1e9 }), null);
    for (const s of Object.values(SEASONS)) assert.ok(s.greeting && s.sub);
});

await test('luces del árbol estables y dentro del sprite', () => {
    const a = treeBulbs(100, 50, 48, 64, 7, 9, 1000);
    const b = treeBulbs(100, 50, 48, 64, 7, 9, 1000);
    assert.deepEqual(a, b);
    assert.equal(a.length, 9);
    for (const p of a) {
        assert.ok(p.x > 100 && p.x < 148 && p.y > 50 && p.y < 114, 'bombilla fuera del árbol');
        assert.ok(p.on >= 0.1 && p.on <= 1);
    }
    assert.ok(hasTreeLights('christmas') && hasTreeLights('reyes') && !hasTreeLights(null));
});

await test('la nieve cae y se mantiene en pantalla', () => {
    const f0 = snowLayout(640, 480, 0), f1 = snowLayout(640, 480, 500);
    assert.equal(f0.length, 110);
    for (const f of [...f0, ...f1]) assert.ok(f.x >= -20 && f.x <= 660 && f.y >= -20 && f.y <= 500);
    assert.notDeepEqual(f0[0], f1[0]);
});

await test('fuegos artificiales visibles y anclados al mundo (no siguen al jugador)', () => {
    let seen = 0;
    for (let t = 0; t < 20000; t += 250) {
        for (const f of fireworksAt(640, 480, t)) {
            seen++;
            assert.ok(f.t >= 0 && f.t < 1);
            assert.ok(f.x > -140 && f.x < 780 && f.y > -140 && f.y < 620 && f.y0 > f.y);
        }
    }
    assert.ok(seen > 20);
    // Al mover la cámara, los mismos fuegos se desplazan en pantalla lo contrario que la cámara
    const t = 5000;
    const key = (f) => `${f.k}:${f.phase}:${f.t}`;
    const a = new Map(fireworksAt(640, 480, t, { x: 1000, y: 800 }).map(f => [key(f), f]));
    const b = fireworksAt(640, 480, t, { x: 1096, y: 832 });
    let common = 0;
    for (const f of b) {
        const g = a.get(key(f));
        if (!g) continue;
        common++;
        assert.ok(Math.abs(g.x - 96 - f.x) < 1e-6 && Math.abs(g.y - 32 - f.y) < 1e-6);
    }
    assert.ok(common > 0);
});

await test('la estrella de Reyes va por lo alto', () => {
    for (let t = 0; t < 240000; t += 20000) {
        const p = starPosition(800, 600, t);
        assert.ok(p.y < 600 * 0.2 && p.x > 0 && p.x < 800);
    }
});

await test('capa del cielo: nada sin temporada o dentro de edificios', () => {
    const calls = [];
    const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls.push(k); return { addColorStop() {} }; }, set: (o, k, v) => (o[k] = v, true) });
    assert.equal(renderSeasonSky(ctx, 640, 480, { season: null }), false);
    assert.equal(renderSeasonSky(ctx, 640, 480, { season: 'christmas', indoors: true }), false);
    for (const season of ['christmas', 'newyear', 'reyes']) {
        assert.equal(renderSeasonSky(ctx, 640, 480, { season, now: 1234 }), true);
    }
    assert.ok(calls.includes('arc'));
});


await test('abetos de plaza: de noche se iluminan, de día no', async () => {
    const { drawXmasTree, drawLightConeTree, drawPineTree, treeGlow } = await import('../js/graphics/renderers/SeasonalFx.js');
    const { beginLights, getLights } = await import('../js/graphics/renderers/NightLight.js');
    assert.equal(treeGlow(0, 1), 0);
    assert.equal(treeGlow(0, 0), 1);
    const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => ({ addColorStop() {} }), set: (o, k, v) => (o[k] = v, true) });
    for (const draw of [drawXmasTree, drawLightConeTree, drawPineTree]) {
        beginLights(); draw(ctx, 100, 200, 83, 5, 1000, 0);
        assert.equal(getLights().length, 0, `${draw.name} de día no da luz`);
        beginLights(); draw(ctx, 100, 200, 83, 5, 1000, 1);
        assert.ok(getLights().length >= 3, `${draw.name} de noche ilumina`);
        for (const l of getLights()) assert.ok(l.x > 40 && l.x < 160 && l.y > 100 && l.y <= 200);
    }
});

// ── Reparto de adornos (no todos los árboles) y plazas ──
{
    const { isTreeDecorated, isTownMap, findPlazaCenters, plazaDecor, TREE_DECOR_CHANCE, plazaTreeHeight, plazaTreeCanopy, drawPlazaItem } = await import('../js/graphics/renderers/SeasonalFx.js');
    const { canopyHidesEntity } = await import('../js/graphics/renderers/CanopyReveal.js');
    await test('solo algunos árboles llevan luces: más en ciudad, muy pocos en el bosque', () => {
        let town = 0, wild = 0;
        for (let x = 0; x < 100; x++) for (let y = 0; y < 100; y++) { town += isTreeDecorated(x, y, true); wild += isTreeDecorated(x, y, false); }
        assert(Math.abs(town / 10000 - TREE_DECOR_CHANCE.town) < 0.03, `ciudad ${town}`);
        assert(Math.abs(wild / 10000 - TREE_DECOR_CHANCE.wild) < 0.01, `bosque ${wild}`);
        assert(wild < town / 5);
        assert.equal(isTreeDecorated(7, 9, true), isTreeDecorated(7, 9, true)); // estable
    });
    await test('ciudad o campo', () => {
        assert.equal(isTownMap('newbie_city', { safeZone: true }), true);
        assert.equal(isTownMap('dark_forest_center', { safeZone: false }), false);
        assert.equal(isTownMap('desert_city', null), true);
        assert.equal(isTownMap('forest_outskirts_1', null), false);
    });
    await test('plaza: monumento rodeado de empedrado, con abetos y regalos', () => {
        const map = Array.from({ length: 30 }, () => Array(40).fill(0));
        for (let y = 10; y <= 20; y++) for (let x = 15; x <= 25; x++) map[y][x] = 8;
        map[15][20] = 2;  // monumento de la plaza
        map[3][3] = 2;    // piedra suelta en la hierba: no es plaza
        const centers = findPlazaCenters(map);
        assert.deepEqual(centers, [{ x: 20, y: 15 }]);
        const decor = plazaDecor(map, centers[0]);
        const trees = decor.filter(d => d.kind === 'tree');
        assert.equal(trees.length, 3);
        assert.deepEqual(trees.map(t => t.model).sort(), ['classic', 'lightcone', 'pine']);
        assert(decor.some(d => d.kind === 'gifts') && decor.some(d => d.kind === 'snowman'));
        assert(decor.every(d => map[d.y][d.x] === 8 || (d.x === 20 && d.y === 15)));
        // El cono de luces (rojo) va en el centro y es más grande que los otros dos
        const cone = trees.find(t => t.model === 'lightcone');
        assert.deepEqual([cone.x, cone.y], [20, 15]);
        for (const t of trees) if (t !== cone) assert(plazaTreeHeight(cone, 32) >= plazaTreeHeight(t, 32) * 1.5);
        assert.equal(plazaTreeHeight(trees.find(t => t.model === 'pine'), 32), 32 * 2.6); // el otro, igual
    });
    await test('copa de abeto de plaza: se aclara si el jugador pasa por detrás', () => {
        const cone = plazaDecor(Array.from({ length: 30 }, () => Array(40).fill(8)), { x: 20, y: 15 })[0];
        const c = plazaTreeCanopy(cone, 32);
        const hides = (x, y) => canopyHidesEntity(new Set([`${x},${y}`]), cone.x, cone.y, c.offX, c.width, c.h);
        assert(hides(20, 14) && hides(20, 12) && hides(19, 14) && hides(21, 14), 'detrás de la copa');
        assert(!hides(20, 15) && !hides(20, 16) && !hides(24, 14), 'delante o lejos, no');
        assert.equal(plazaTreeCanopy({ kind: 'gifts' }, 32), null);
    });
    await test('abeto de plaza en dos pasadas: el pie emite las luces de noche y la copa no las repite', async () => {
        const { beginLights, getLights } = await import('../js/graphics/renderers/NightLight.js');
        const clips = [];
        const ctx = new Proxy({ clip: () => clips.push(1), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => k in t ? t[k] : () => {}, set: () => true });
        const cone = { kind: 'tree', model: 'lightcone', x: 0, y: 0, seed: 3 };
        const night = Date.UTC(2026, 11, 24, 23);
        beginLights(); drawPlazaItem(ctx, cone, 100, 100, 32, night, 'base');
        const n = getLights().length;
        drawPlazaItem(ctx, cone, 100, 100, 32, night, 'canopy');
        assert.equal(getLights().length, n);
        assert.equal(clips.length, 2);
        beginLights(); drawPlazaItem(ctx, { kind: 'gifts', x: 0, y: 0 }, 0, 0, 32, night, 'canopy');
        assert.equal(getLights().length, 0);
    });

    // Colisiones de los abetos de plaza: bloquean su casilla (la del tronco) y nada más
    const store = { calima_season: 'christmas' };
    globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
    const { gameState } = await import('../js/state.js');
    const { CONFIG } = await import('../js/config.js');
    const { isWalkable } = await import('../js/world/generators/BaseGenerator.js');
    const { isSeasonalObstacle, currentPlazaDecor } = await import('../js/world/SeasonalObstacles.js');
    const { chooseStep } = await import('../js/core/StepDirection.js');
    const plazaMap = () => {
        const m = Array.from({ length: CONFIG.MAP_HEIGHT }, () => Array(CONFIG.MAP_WIDTH).fill(0));
        for (let y = 10; y <= 20; y++) for (let x = 15; x <= 25; x++) m[y][x] = 8;
        m[15][20] = 2;
        return m;
    };
    const saved = { map: gameState.map, id: gameState.currentMap, tl: gameState.treeLayer, ob: gameState.objects, dl: gameState.doorLayer };
    gameState.map = plazaMap(); gameState.currentMap = 'newbie_city';
    gameState.treeLayer = null; gameState.objects = []; gameState.doorLayer = null;
    const trees = currentPlazaDecor().filter(d => d.kind === 'tree');
    await test('abeto de plaza: no se atraviesa su casilla', () => {
        assert.deepEqual(trees.map(t => [t.x, t.y]), [[20, 15], [17, 13], [23, 13]]);
        assert.deepEqual(trees.map(t => t.model).sort(), ['classic', 'lightcone', 'pine']);
        for (const t of trees) {
            assert.equal(isSeasonalObstacle(t.x, t.y), true);
            assert.equal(isWalkable(gameState.map, t.x, t.y), false);
        }
    });
    const decor = currentPlazaDecor();
    const occupied = new Set(decor.map(d => `${d.x},${d.y}`));
    await test('regalos y muñeco de nieve de plaza: no se atraviesa su casilla', () => {
        const others = decor.filter(d => d.kind !== 'tree');
        assert(others.some(d => d.kind === 'gifts') && others.some(d => d.kind === 'snowman'));
        for (const d of others) {
            assert.equal(isSeasonalObstacle(d.x, d.y), true, `${d.kind} ${d.x},${d.y}`);
            assert.equal(isWalkable(gameState.map, d.x, d.y), false, `${d.kind} ${d.x},${d.y}`);
        }
    });
    await test('adornos de plaza: las casillas de alrededor siguen libres (también en diagonal)', () => {
        for (const d of decor) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const x = d.x + dx, y = d.y + dy;
            if (occupied.has(`${x},${y}`)) continue;
            assert.equal(isWalkable(gameState.map, x, y), true, `${d.kind} ${x},${y}`);
        }
    });
    await test('abeto de plaza: en diagonal se rodea sin atravesarlo', () => {
        // Desde la esquina superior izquierda del abeto hacia abajo-derecha: el paso
        // que entraría en el abeto se descarta y se toma el otro eje
        const t = trees[0];
        const canStep = (from) => s => isWalkable(gameState.map, from.x + s.dx, from.y + s.dy);
        for (const lastAxis of ['x', 'y', null]) {
            const from = { x: t.x - 1, y: t.y - 1 };
            const step = chooseStep({ down: true, right: true }, lastAxis, canStep(from));
            assert(step, 'hay paso');
            assert.notDeepEqual([from.x + step.dx, from.y + step.dy], [t.x, t.y]);
        }
        // Junto al abeto, empujando contra él en diagonal, se sigue andando por el eje libre
        const step = chooseStep({ down: true, right: true }, 'y', canStep({ x: t.x - 1, y: t.y }));
        assert.deepEqual([step.dx, step.dy], [0, 1]);
    });
    await test('abeto de plaza: fuera de ciudad no hay abeto ni bloqueo; al volver se recalcula', () => {
        gameState.currentMap = 'forest_outskirts_1';
        assert.equal(currentPlazaDecor().length, 0);
        assert.equal(isWalkable(gameState.map, trees[1].x, trees[1].y), true);
        gameState.currentMap = 'newbie_city';
        gameState.map = plazaMap(); // otro mapa: se recalcula
        assert.equal(isWalkable(gameState.map, trees[1].x, trees[1].y), false);
    });
    Object.assign(gameState, { map: saved.map, currentMap: saved.id, treeLayer: saved.tl, objects: saved.ob, doorLayer: saved.dl });
}

await test('corona de la puerta: se oculta al abrirla y vuelve al cerrarla', () => {
    const C = TILES.DOOR_CLOSED_LEFT, O = TILES.DOOR_OPEN_LEFT;
    const doors = [[0, C, 0, C, TILES.DOOR_CLOSED_RIGHT, 0]];
    assert.deepEqual(wreathDoorAt(doors, 1, 0), { double: false });
    assert.deepEqual(wreathDoorAt(doors, 3, 0), { double: true });
    assert.equal(wreathDoorAt(doors, 4, 0), null); // la doble solo lleva una
    assert.equal(wreathDoorAt(doors, 0, 0), null);
    doors[0][1] = O;
    assert.equal(wreathDoorAt(doors, 1, 0), null);
    doors[0][4] = TILES.DOOR_OPEN_RIGHT; // una hoja de la doble abierta
    assert.equal(wreathDoorAt(doors, 3, 0), null);
    doors[0][1] = C; doors[0][4] = TILES.DOOR_CLOSED_RIGHT;
    assert.deepEqual(wreathDoorAt(doors, 1, 0), { double: false });
    assert.deepEqual(wreathDoorAt(doors, 3, 0), { double: true });
});

await test('la nieve se pinta en pocas pasadas (agrupada por opacidad) con todos los copos', () => {
    const calls = { fill: 0, arc: 0 }, alphas = new Set();
    const ctx = new Proxy({}, { get: (t, k) => k in calls ? () => { calls[k]++; } : (k in t ? t[k] : () => {}),
        set: (t, k, v) => { if (k === 'globalAlpha') alphas.add(v); t[k] = v; return true; } });
    assert.equal(renderSeasonSky(ctx, 640, 480, { season: 'christmas', now: 12345 }), true);
    assert.equal(calls.arc, snowLayout(640, 480, 12345).length);
    assert.ok(calls.fill <= 8, `fills: ${calls.fill}`);
    for (const a of alphas) assert.ok(a >= 0.5 && a <= 1, `alpha ${a}`);
});

await test('luz de noche de las bombillas: un grupo por árbol, tramo de alero y abeto, con las mismas luces que una a una', async () => {
    const N = await import('../js/graphics/renderers/NightLight.js');
    const F = await import('../js/graphics/renderers/SeasonalFx.js');
    const ctx = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
    // Un árbol grande con luces y estrella en una ciudad
    let wx = 0; while (!(F.isTreeDecorated(wx, 7, true) && F.rand((wx * 73856093 ^ 7 * 19349663) + 3) < 0.25)) wx++;
    const now = 123456.7, glow = 0.8;
    N.beginLights();
    F.decorateTree(ctx, 'christmas', 50.5, 20, 64, 80, wx, 7, { town: true, now, glow });
    assert.strictEqual(N.getLights().length, 0, 'ninguna luz suelta');
    const [cl] = N.getLightClusters();
    assert.strictEqual(N.getLightClusters().length, 1);
    assert.ok(Math.abs(cl.period - 2 * Math.PI * 380) < 1e-9);
    // Como antes: cada bombilla en su sitio con 0.35·on·glow y la estrella con 0.6·glow
    const old = F.treeBulbs(50.5, 20, 64, 80, wx, 7, now).map(b => ({ x: b.x, y: b.y, r: 9, i: 0.35 * b.on * glow }));
    old.push({ x: 50.5 + 32, y: 20 + 80 * 0.13, r: 16, i: 0.6 * glow });
    const got = N.expandCluster(cl, now);
    assert.strictEqual(got.length, old.length);
    got.forEach((l, i) => { for (const k of ['x', 'y', 'r', 'i']) assert.ok(Math.abs(l[k] - old[i][k]) < 1e-9, `${k} ${l[k]} ${old[i][k]}`); });
    // El parpadeo se repite cada periodo
    N.expandCluster(cl, now + cl.period).forEach((l, i) => assert.ok(Math.abs(l.i - got[i].i) < 1e-9));
    // De día no se registra
    N.beginLights(); F.decorateTree(ctx, 'christmas', 0, 0, 64, 80, wx, 7, { town: true, now, glow: 0 });
    assert.strictEqual(N.getLightClusters().length, 0);
    // Tramo de alero: las luces de cada casilla, desplazadas una casilla cada una
    const run = F.eaveLights(3, 32, 10, 4, now), one = (j) => F.eaveBulbs(j * 32, 0, 32, 10 + j, 4, now);
    assert.strictEqual(run.length, 9);
    run.forEach((l, i) => { const b = one(Math.floor(i / 3))[i % 3]; assert.ok(l.x === b.x && l.y === b.y + 1.5 && l.r === 8 && Math.abs(l.i - 0.3 * b.on) < 1e-12); });
    const runLater = F.eaveLights(3, 32, 10, 4, now + F.EAVE_BULB_PERIOD_MS);
    runLater.forEach((l, i) => assert.ok(Math.abs(l.i - run[i].i) < 1e-9));
    // Abetos de plaza: mismas luces que su dibujo, relativas a la base
    for (const model of ['xmas', 'pine', 'lightcone']) {
        const a = F.plazaTreeLights(model, 120, 3, now);
        assert.ok(a.length > 0, model);
        if (model !== 'lightcone') {
            const b = F.plazaTreeLights(model, 120, 3, now + F.PLAZA_PERIOD_MS[model]);
            a.forEach((l, i) => assert.ok(Math.abs(l.i - b[i].i) < 1e-9, model));
        }
    }
    assert.strictEqual(N.getLights().length, 0, 'recoger las luces del abeto no registra luces sueltas');
});

console.log(`\n${passed} tests OK`);
process.exit(0);
