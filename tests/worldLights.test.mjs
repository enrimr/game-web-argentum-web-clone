// Luces fijas del mundo (antorchas, farolas, faros...) y su luz de noche
// Ejecutar: node tests/worldLights.test.mjs
import assert from 'assert';
import fs from 'fs';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const W = await import('../js/world/WorldLights.js');
const N = await import('../js/graphics/renderers/NightLight.js');
const R = await import('../js/graphics/renderers/WorldLightRenderer.js');

const load = id => JSON.parse(fs.readFileSync(new URL(`../js/world/maps/${id}.json`, import.meta.url)));
const lightsOf = id => {
    const m = load(id);
    return W.computeWorldLights({ map: m.layers.base, propLayer: m.layers.props, doorLayer: m.layers.doors, mapId: id });
};
const kinds = list => new Set(list.map(l => l.kind));

// Ciudad: antorchas en las puertas y farolas en las calles, en suelo libre
const city = lightsOf('newbie_city');
assert.ok(kinds(city).has('wall_torch') && kinds(city).has('lamp'), 'la ciudad tiene antorchas y farolas');
const cm = load('newbie_city');
for (const l of city.filter(l => l.kind === 'lamp')) assert.notStrictEqual(cm.layers.base[l.y][l.x], 8, 'la farola no tapa el camino');
// Determinista: dos cálculos dan lo mismo
assert.deepStrictEqual(lightsOf('newbie_city'), city);

// Costa: faro; cuevas: antorchas; campos: faroles; desierto: braseros; bosque: setas; aldea atlante: cristales
assert.ok(kinds(lightsOf('sunny_coast')).has('lighthouse'), 'la costa tiene faro');
assert.ok(!kinds(lightsOf('elf_village')).has('lighthouse'), 'sin mar no hay faro');
assert.ok(kinds(lightsOf('bandit_cave')).has('torch'));
assert.ok(kinds(lightsOf('fields_farms')).has('lantern'));
assert.ok(kinds(lightsOf('desert_city')).has('brazier'));
assert.ok(kinds(lightsOf('dark_forest_center')).has('mushroom'));
assert.ok(kinds(lightsOf('elf_village')).has('crystal'));
assert.ok(kinds(lightsOf('volcano_crater')).has('lava'));

// Todos los mapas salvo la arena de pruebas tienen alguna luz, y todas son de un tipo conocido
for (const f of fs.readdirSync(new URL('../js/world/maps/', import.meta.url)).filter(f => f.endsWith('.json'))) {
    const id = f.slice(0, -5);
    if (id === 'guard_test_arena') continue;
    const list = lightsOf(id);
    assert.ok(list.length > 0, `${id} tiene luces`);
    for (const l of list) assert.ok(W.LIGHT_KINDS[l.kind], `${id}: tipo ${l.kind}`);
}

// Render: de noche registra luces (el faro, además, su haz); de día no
const state = { map: cm.layers.base, propLayer: [], doorLayer: cm.layers.doors, currentMap: 'newbie_city', objects: [] };
const toScreen = (x, y) => ({ x: x * 32, y: y * 32 });
const night = N.DAY_MS * 0.75, day = 0;
// getDaylight lee ?time=: sin location usa el reloj
N.beginLights();
const drawn = R.renderWorldLights(state, { x: 0, y: 0 }, ctx, 32, 60, 40, toScreen, night);
assert.strictEqual(drawn, city.length);
// Las fuentes van en un grupo fijo (se suman una vez por mapa), en píxeles del mundo
const groups = N.getStaticLightGroups();
assert.strictEqual(groups.length, 1, 'un grupo de luces fijas');
const fixed = groups[0].build();
assert.strictEqual(fixed.length, city.length, 'cada fuente ilumina de noche');
assert.deepStrictEqual([groups[0].ox, groups[0].oy], [0, 0]);
for (const [j, l] of city.entries()) {
    const k = W.LIGHT_KINDS[l.kind];
    assert.ok(Math.abs(fixed[j].y - (l.y + k.fy) * 32) < 1e-9 && fixed[j].r === k.r * 32 && fixed[j].i === k.i, `${l.kind} en su sitio`);
}
assert.strictEqual(N.getLights().length, 0, 'sin luces sueltas (sin faro en la ciudad)');
// El mismo mapa usa la misma clave de grupo (no se vuelve a sumar cada fotograma)
N.beginLights();
R.renderWorldLights(state, { x: 3, y: 2 }, ctx, 32, 60, 40, toScreen, night);
assert.strictEqual(N.getStaticLightGroups()[0].key, groups[0].key);
N.beginLights();
R.renderWorldLights(state, { x: 0, y: 0 }, ctx, 32, 60, 40, toScreen, day);
assert.strictEqual(N.getLights().length + N.getStaticLightGroups().length, 0, 'de día no hay luces');
// Fuera de pantalla no se dibuja
assert.strictEqual(R.renderWorldLights(state, { x: 500, y: 500 }, ctx, 32, 20, 15, toScreen, night), 0);

// La noche sigue siendo oscura (menos de ~60 % de luz), pero menos que antes
assert.ok(N.NIGHT_AMBIENT.every(c => c < 160) && N.NIGHT_AMBIENT[0] > 64);

console.log('✅ worldLights OK');
