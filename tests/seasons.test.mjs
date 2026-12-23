/**
 * Tests de las temporadas (Navidad, Fin de Año, Reyes) y sus efectos.
 * Ejecutar con: node tests/seasons.test.mjs
 */
import assert from 'assert';

const { seasonForDate, getActiveSeason, greetingKey, showSeasonGreeting, SEASONS } = await import('../js/systems/Seasons.js');
const { treeBulbs, snowLayout, fireworksAt, starPosition, renderSeasonSky, hasTreeLights } = await import('../js/graphics/renderers/SeasonalFx.js');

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

await test('fuegos artificiales en la mitad alta de la pantalla', () => {
    let seen = 0;
    for (let t = 0; t < 20000; t += 250) {
        for (const f of fireworksAt(640, 480, t)) {
            seen++;
            assert.ok(f.t >= 0 && f.t < 1);
            assert.ok(f.y < 480 * 0.5 && f.x > 0 && f.x < 640);
        }
    }
    assert.ok(seen > 20);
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


// ── Reparto de adornos (no todos los árboles) y plazas ──
{
    const { isTreeDecorated, isTownMap, findPlazaCenters, plazaDecor, TREE_DECOR_CHANCE } = await import('../js/graphics/renderers/SeasonalFx.js');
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
        assert.equal(decor.filter(d => d.kind === 'tree').length, 2);
        assert(decor.some(d => d.kind === 'gifts') && decor.some(d => d.kind === 'snowman'));
        assert(decor.every(d => map[d.y][d.x] === 8));
    });
}

console.log(`\n${passed} tests OK`);
process.exit(0);
