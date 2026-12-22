// Poblado de las hadas: población proporcional, hada asignada estable, brillo al acercarse e idioma hada.
// Run: node tests/fairyVillage.test.mjs
import assert from 'assert';
import fs from 'fs';
import {
    villagePopulation, hashId, assignedFairy, villageFairies, villageFairy, fairySpeech, fairyGlow,
    fairyAtTile, fairyFlight, FAIRY_HOUSES, FAIRY_VILLAGE_BASE, FAIRY_VILLAGE_MAX, FAIRY_GLOW_RANGE
} from '../js/world/FairyVillage.js';

// Mismo hash que el servidor (src/systems/FairyVillage.js)
assert.strictEqual(hashId(''), 0x811c9dc5);
assert.strictEqual(hashId('a'), 0xe40c292c);

// La población crece con las hadas liberadas (con tope)
assert.strictEqual(villagePopulation(0), FAIRY_VILLAGE_BASE);
assert.strictEqual(villageFairies(villagePopulation(20)).length, FAIRY_VILLAGE_BASE + 20);
assert.strictEqual(villageFairies(villagePopulation(9999)).length, FAIRY_VILLAGE_MAX);

// Asignación determinista y dentro del poblado
for (const id of ['u1', 'abc', '65f0c0ffee']) {
    const a = assignedFairy(id, 30);
    assert.strictEqual(a, assignedFairy(id, 30));
    assert.ok(a >= 0 && a < 30);
}
// Cada hada tiene siempre el mismo sitio y nombre, y no depende de cuántas haya
assert.deepStrictEqual(villageFairy(7), villageFairies(50)[7]);
for (const f of villageFairies(FAIRY_VILLAGE_MAX)) assert.ok(f.x >= 2 && f.x <= 58 && f.y >= 2 && f.y <= 38, `hada ${f.index} dentro del mapa`);

// Brilla más cuanto más cerca (solo la asignada)
assert.strictEqual(fairyGlow(0), 2.5);
assert.ok(fairyGlow(2) > fairyGlow(4));
assert.strictEqual(fairyGlow(FAIRY_GLOW_RANGE + 1), 1);
assert.strictEqual(fairyGlow(0, false), 1);
assert.strictEqual(fairyGlow(Infinity), 1);

// Idioma hada: inventado, determinista y variado
assert.strictEqual(fairySpeech('3-0'), fairySpeech('3-0'));
assert.notStrictEqual(fairySpeech('3-0'), fairySpeech('3-1'));
assert.match(fairySpeech('x'), /^[A-ZÑÜË][\p{L}' ]+/u);

// Tocar donde vuela el hada la selecciona
const fairies = villageFairies(10), t = 12345, p = fairyFlight(fairies[4], t);
assert.strictEqual(fairyAtTile(fairies, Math.floor(p.x), Math.floor(p.y), t)?.index, 4);
assert.strictEqual(fairyAtTile(fairies, 0, 0, t), null);

// El mapa generado tiene la huella de cada casa (no transitable) y el portal a la Aldea Élfica
const map = JSON.parse(fs.readFileSync('js/world/maps/fairy_glade.json', 'utf8'));
for (const h of FAIRY_HOUSES) assert.strictEqual(map.layers.base[h.y][h.x], 5, `casa ${h.kind} en ${h.x},${h.y}`);
assert.ok(map.portals.some(p => p.targetMap === 'elf_village'));
const sp = map.playerSpawn;
assert.ok([0, 8].includes(map.layers.base[sp.y][sp.x]), 'aparece en suelo transitable');
console.log('✅ fairyVillage tests passed');

// Cada casa tiene su puerta en un camino conectado con la entrada (se llega andando a todas)
{
    const { fairyHouseDoor, fairyHouseDoorAt } = await import('../js/world/FairyVillage.js');
    const map = JSON.parse(fs.readFileSync(new URL('../js/world/maps/fairy_glade.json', import.meta.url)));
    const base = map.layers.base, walk = v => v === 0 || v === 8;
    const seen = new Set(), st = [[map.playerSpawn.x, map.playerSpawn.y]];
    while (st.length) {
        const [x, y] = st.pop(), k = `${x},${y}`;
        if (seen.has(k) || !walk(base[y]?.[x])) continue;
        seen.add(k); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    for (const h of FAIRY_HOUSES) {
        const d = fairyHouseDoor(h);
        assert.strictEqual(base[d.y][d.x], 8, `puerta de ${h.kind} (${h.x},${h.y}) sin camino`);
        assert(seen.has(`${d.x},${d.y}`), `puerta de ${h.kind} (${h.x},${h.y}) inalcanzable`);
        assert.deepStrictEqual(fairyHouseDoorAt(h.x, h.y), d);
    }
    assert.strictEqual(fairyHouseDoorAt(30, 30), null);
    console.log('✅ todas las puertas de las casas de hadas son alcanzables');
}
