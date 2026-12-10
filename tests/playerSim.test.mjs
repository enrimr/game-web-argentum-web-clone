// Simulador de jugador: comprobaciones visuales puras y estructura de escenarios
// Ejecutar: node tests/playerSim.test.mjs  (el simulador completo: node tools/playerSim.mjs --both)
import assert from 'assert';
import http from 'http';
import { npcLabelIssues } from '../tools/playerSim/audits.mjs';
import { SCENARIOS } from '../tools/playerSim/scenarios.mjs';
import { startStaticServer } from '../tools/playerSim.mjs';

// NPC en la misma casilla
let issues = npcLabelIssues([{ name: 'Mercader Andrés', x: 29, y: 9 }, { name: 'Almirante Silva', x: 29, y: 9 }]);
assert.ok(issues.some(i => i.includes('misma casilla')), 'detecta NPC en la misma casilla');

// Nombres solapados en la misma fila (como Alquimista Morgana junto a Mercader Andrés)
issues = npcLabelIssues([{ name: 'Alquimista Morgana', x: 19, y: 19 }, { name: 'Mercader Andrés', x: 20, y: 19 }]);
assert.ok(issues.some(i => i.includes('solapados')), 'detecta nombres que se pisan');

// Separados lo suficiente o en filas distintas: sin avisos
assert.deepStrictEqual(npcLabelIssues([{ name: 'Ana', x: 1, y: 1 }, { name: 'Luis', x: 5, y: 1 }, { name: 'Eva', x: 1, y: 2 }]), []);

// Nombres repetidos
issues = npcLabelIssues([{ name: 'Guardia', x: 1, y: 1 }, { name: 'Guardia', x: 10, y: 10 }]);
assert.ok(issues.some(i => i.includes('repetido')), 'detecta NPC repetidos');

// Escenarios: ids únicos y ejecutables
const ids = SCENARIOS.map(s => s.id);
assert.strictEqual(new Set(ids).size, ids.length, 'ids de escenario únicos');
for (const s of SCENARIOS) assert.ok(s.title && typeof s.run === 'function', `escenario ${s.id} válido`);
for (const id of ['home', 'enter', 'walk', 'chat', 'npc', 'potion', 'combat']) assert.ok(ids.includes(id), `existe el escenario ${id}`);

// Servidor estático: sirve index.html, env.js vacío y no sale del repo
const { server, url } = await startStaticServer();
const get = (p) => new Promise((res, rej) => http.get(url + p, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, body: b })); }).on('error', rej));
assert.strictEqual((await get('')).status, 200);
assert.ok((await get('')).body.includes('gameCanvas'));
assert.strictEqual((await get('env.js')).status, 200);
assert.strictEqual((await get('no-existe.js')).status, 404);
server.close();

console.log('✅ playerSim: todos los tests pasan');
