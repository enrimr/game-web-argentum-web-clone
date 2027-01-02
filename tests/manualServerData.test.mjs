// Manual: las cifras de manual/js/server-data.js coinciden con las del servidor (si su repo está al lado)
// Ejecutar: node tests/manualServerData.test.mjs
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import * as manual from '../manual/js/server-data.js';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';
import { ROUND_NPCS } from '../js/graphics/sprites/RoundSprites.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// El catálogo de generación combina sprites heredados y sprites redondeados.
const legacyNpcSprites = [...fs.readFileSync(path.join(root, 'js/graphics/sprites/NPCSprites.js'), 'utf8').matchAll(/^\s+(npc\w*):/gm)].map(m => m[1]);
const npcSpriteKeys = new Set([...legacyNpcSprites, ...Object.keys(ROUND_NPCS)]);

// Todo objeto del kit inicial y de las tablas existe en el juego web
for (const kit of Object.values(manual.CLASS_STARTING_KITS)) {
    for (const id of [...Object.values(kit.equipment), ...Object.keys(kit.items)]) assert.ok(ITEM_TYPES[id], `${id} existe`);
}
for (const id of [...Object.keys(manual.WEAPON_BONUS), ...Object.keys(manual.ARMOR_REDUCTION)]) assert.ok(ITEM_TYPES[id], `${id} existe`);
assert.deepStrictEqual(Object.keys(manual.CLASS_STARTING_KITS).sort(), Object.keys(manual.CLASS_START_STATS).sort(), 'kit para cada clase');
for (const npc of Object.values(NPC_DEFINITIONS)) assert.ok(npcSpriteKeys.has(npc.sprite), `${npc.name}: sprite ${npc.sprite}`);

const serverDir = [process.env.SERVER_REPO, path.join(root, '../related/calima-online-server'), path.join(root, '../calima-online-server')]
    .find(d => d && fs.existsSync(path.join(d, 'src/config/balance.js')));
if (!serverDir) {
    console.log('manualServerData: OK (repo del servidor no encontrado, se omite la comparación)');
} else {
    const load = f => import(pathToFileURL(path.join(serverDir, 'src/config', f)).href);
    const [balance, classes, kits] = await Promise.all([load('balance.js'), load('classes.js'), load('startingKits.js')]);
    for (const key of ['PLAYER_MELEE', 'WEAPON_BONUS', 'DEFAULT_WEAPON_BONUS', 'ARMOR_REDUCTION', 'MAX_ARMOR_REDUCTION', 'SPELL_BALANCE']) {
        assert.deepStrictEqual(manual[key], balance[key], `${key} igual que el servidor`);
    }
    assert.deepStrictEqual(manual.CLASS_START_STATS, classes.CLASS_START_STATS, 'CLASS_START_STATS igual que el servidor');
    assert.deepStrictEqual(manual.CLASS_LEVEL_MODS, classes.CLASS_LEVEL_MODS, 'CLASS_LEVEL_MODS igual que el servidor');
    assert.deepStrictEqual(manual.CLASS_STARTING_KITS, kits.CLASS_STARTING_KITS, 'CLASS_STARTING_KITS igual que el servidor');
    for (const cls of Object.keys(manual.CLASS_START_STATS)) {
        for (const lv of [1, 10, 30]) {
            const { maxHp, maxMana } = classes.classMaxStats(cls, lv);
            assert.deepStrictEqual(manual.classMaxStats(cls, lv), { maxHp, maxMana }, `${cls} nv ${lv}`);
        }
    }
    // Cada monstruo del servidor sale en el manual con sus mismas cifras
    const { enemiesData } = await import('../manual/js/enemies-data.js');
    for (const [id, b] of Object.entries(balance.MONSTER_BALANCE)) {
        const e = enemiesData.find(x => x.id === Number(id));
        assert.ok(e, `monstruo ${id} está en el manual`);
        const got = { level: e.level, hp: e.hp, minHit: e.minHit, maxHit: e.maxHit, defense: e.defense, evasion: e.evasion, experience: e.experience, gold: e.gold, respawn: e.respawn, boss: e.boss };
        const want = { level: b.level, hp: b.hp, minHit: b.minHit, maxHit: b.maxHit, defense: b.defense, evasion: b.evasion, experience: b.experience, gold: b.gold, respawn: b.respawnTime / 1000, boss: !!b.boss };
        assert.deepStrictEqual(got, want, `${e.name}: cifras iguales que el servidor`);
    }
    // Cada animal del servidor sale en el manual con sus mismas cifras y zonas
    const { animalsData, ANIMAL_CRIME } = await import('../manual/js/animals-data.js');
    const spawns = await import(pathToFileURL(path.join(serverDir, 'src/data/onlineSpawns.js')).href);
    assert.deepStrictEqual(ANIMAL_CRIME, spawns.ANIMAL_CRIME, 'ANIMAL_CRIME igual que el servidor');
    assert.strictEqual(animalsData.length, spawns.ANIMAL_TYPES.length, 'todos los animales en el manual');
    for (const t of spawns.ANIMAL_TYPES) {
        const a = animalsData.find(x => x.id === t.npcTypeId);
        assert.ok(a, `animal ${t.npcTypeId} está en el manual`);
        const s = t.stats;
        assert.deepStrictEqual(
            { name: a.name, look: a.look, level: a.level, hp: a.hp, minHit: a.minHit, maxHit: a.maxHit, defense: a.defense, evasion: a.evasion, experience: a.experience, respawn: a.respawn, flies: a.flies },
            { name: t.name, look: spawns.MONSTER_LOOKS[t.npcTypeId], level: s.level, hp: s.hp, minHit: s.minHit, maxHit: s.maxHit, defense: s.defense, evasion: s.evasion, experience: t.rewards.experience, respawn: t.spawnConfig.respawnTime / 1000, flies: !!t.behavior.flies },
            `${a.name}: cifras iguales que el servidor`);
        const table = spawns.isAquaticType(t) ? spawns.SEA_SPAWN_TABLE : spawns.ANIMAL_SPAWN_TABLE;
        const maps = Object.entries(table).filter(([, l]) => l.some(([id]) => id === t.npcTypeId));
        assert.strictEqual(a.zones.length, maps.length, `${a.name}: mismas zonas que el servidor`);
    }
    console.log('manualServerData: OK (comparado con el servidor)');
}
