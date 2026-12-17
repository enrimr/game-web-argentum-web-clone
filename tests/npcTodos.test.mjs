// Sacerdote cura estados alterados, diálogo de NPCs del servidor, sprites de reclutadores y sonido de nivel
// Ejecutar: node tests/npcTodos.test.mjs
import assert from 'assert';
import fs from 'fs';
import { NPC, clearStatusEffects, hasStatusEffects } from '../js/entities/NPC.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';
import { getServerNPCDialogue } from '../js/ui/ServerNPCDialogue.js';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// --- Estados alterados ---
const p = { hp: 10, maxHp: 50, gold: 1000, poisoned: true, debuffs: { paralyzed: { duration: 5000 }, confused: {} } };
assert.ok(hasStatusEffects(p));
const cured = clearStatusEffects(p);
assert.deepStrictEqual(cured.sort(), ['confusión', 'parálisis', 'veneno']);
assert.strictEqual(p.poisoned, false);
assert.deepStrictEqual(p.debuffs, {});
assert.ok(!hasStatusEffects(p));
assert.deepStrictEqual(clearStatusEffects({ hp: 1 }), []);

const priest = new NPC('healer_city', 5, 5, 'newbie_city');
// Con la vida llena pero envenenado, el sacerdote cura igualmente
const full = { hp: 50, maxHp: 50, gold: 1000, poisoned: true };
const r1 = priest.healPlayer(full);
assert.strictEqual(r1.success, true, r1.message);
assert.strictEqual(full.poisoned, false);
assert.ok(/veneno/.test(r1.message));
// Sin heridas ni estados: no hace falta
assert.strictEqual(priest.healPlayer({ hp: 50, maxHp: 50, gold: 1000 }).success, false);

// Resucitar limpia los estados
if (priest.services && priest.services.canResurrect) {
    const ghost = { isGhost: true, hp: 0, maxHp: 50, gold: 1000, poisoned: true, debuffs: { paralyzed: {} } };
    assert.strictEqual(priest.resurrectPlayer(ghost).success, true);
    assert.strictEqual(ghost.poisoned, false);
    assert.deepStrictEqual(ghost.debuffs, {});
}
assert.ok(!/TODO/.test(src('js/entities/NPC.js')));

// --- Diálogo con NPCs no hostiles del servidor ---
const pet = getServerNPCDialogue({ name: 'Lobo', petOf: { name: 'Ana' } }, 'Ana');
assert.ok(/lealtad/.test(pet.text));
assert.ok(/mascota de Ana/.test(getServerNPCDialogue({ name: 'Lobo', petOf: { name: 'Ana' } }, 'Bob').text));
const animal = getServerNPCDialogue({ name: 'Ciervo', npcKind: 'animal', level: 2, behavior: { animal: true } });
assert.strictEqual(animal.options.length, 2);
assert.ok(animal.options.every(o => typeof o.text === 'string'));
const merchant = getServerNPCDialogue({ name: 'Mercader', npcKind: 'merchant', description: 'Vendo de todo' });
assert.ok(merchant.text.includes('Vendo de todo'));
assert.strictEqual(merchant.options.length, 2);
assert.ok(getServerNPCDialogue({ name: 'X' }).text.includes('X'));
assert.ok(getServerNPCDialogue(null).options.length >= 1);
const loop = src('js/core/GameLoop.js');
assert.ok(loop.includes('serverNPC: true') && !/TODO: Implementar diálogo/.test(loop));
assert.ok(src('js/ui/Dialogue.js').includes('getServerNPCDialogue('));

// --- Sprites propios de los reclutadores ---
const sprites = src('js/graphics/sprites/NPCSprites.js');
for (const id of ['recruiter_legion', 'recruiter_chaos']) {
    const sprite = NPC_DEFINITIONS[id].sprite;
    assert.ok(!['npc_guard', 'npc_mage'].includes(sprite), `${id} tiene sprite propio`);
    assert.ok(sprites.includes(`${sprite}: createSprite(`), `${sprite} existe`);
}

// --- Sonido de subida de nivel ---
assert.ok(src('js/systems/AudioManager.js').includes('playLevelUp()'));
assert.ok(src('js/core/Game.js').includes('audioManager.playLevelUp()'));
assert.ok(!/TODO: Reproducir sonido de level up/.test(src('js/core/Game.js')));

console.log('✅ npcTodos.test: OK');
