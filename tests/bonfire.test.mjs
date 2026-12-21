// Hogueras: descansar / reavivar y su NPC en los mapas
// Ejecutar: node tests/bonfire.test.mjs
import assert from 'assert';
import fs from 'fs';
import { handleBonfireResult, bonfireGreeting, useBonfire } from '../js/systems/Bonfire.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';

assert.strictEqual(NPC_DEFINITIONS.bonfire.type, 'bonfire');

// Los mapas traen hogueras como NPC `bonfire` con id
const brook = JSON.parse(fs.readFileSync(new URL('../js/world/maps/fields_brook.json', import.meta.url)));
const b = brook.npcs.find(n => n.type === 'bonfire');
assert.ok(b && b.id && b.name, 'fields_brook tiene hoguera');

// Respuesta del servidor: descanso
const p = { hp: 3, maxHp: 50, mana: 0, maxMana: 40, isGhost: false };
assert.strictEqual(handleBonfireResult(p, { success: true, action: 'rest', hp: 50, maxHp: 50, mana: 40, maxMana: 40,
  bonfire: { id: b.id, name: b.name } }, { doc: null }), true);
assert.deepStrictEqual([p.hp, p.mana, p.bonfire.id], [50, 40, b.id]);
assert.strictEqual(p.pose, 'rest', 'al descansar se sienta junto al fuego');

// Rechazo: no cambia nada
const g = { hp: 0, maxHp: 50, isGhost: true };
assert.strictEqual(handleBonfireResult(g, { success: false, reason: 'no' }, { doc: null }), false);
assert.strictEqual(g.isGhost, true);

// Saludo según estado
const npc = { name: 'Hoguera X', bonfireId: 'b1', x: 5, y: 5 };
assert.match(bonfireGreeting(npc, { isGhost: true, bonfire: { id: 'b1' } }), /puedes reavivar aquí/);
assert.match(bonfireGreeting(npc, { isGhost: true, bonfire: { id: 'b2', name: 'Otra' } }), /no reconoce.*Otra/);
assert.match(bonfireGreeting(npc, { isGhost: false }), /Descansar aquí/);

// Sin conexión: reavivar solo en tu hoguera
const gs = { isOnline: false, currentMap: 'm', player: { hp: 0, maxHp: 30, maxMana: 10, isGhost: true, bonfire: { id: 'b2' } } };
useBonfire(npc, gs);
assert.strictEqual(gs.player.isGhost, true);
gs.player.bonfire = { id: 'b1' };
useBonfire(npc, gs);
assert.deepStrictEqual([gs.player.isGhost, gs.player.hp], [false, 30]);
console.log('✅ bonfire.test: OK');
