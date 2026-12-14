// Admin: sección «Balanceo» con el informe de simulación de combates (GET /api/admin/balance)
// Ejecutar: node tests/adminBalance.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="balance"') && html.includes('id="balanceSection"') && html.includes('id="balanceBox"'));
const adminJs = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(/case 'balance':\s*loadBalance\(\)/.test(adminJs), 'la sección carga el informe');

const { render, heatmapHtml, insights, cellClass } = await import('../admin/js/adminBalance.js');
const cell = (level, hits) => ({ level, hits, seconds: hits * 1.5, loss: 20, win: 100 });
const report = {
    generatedAt: '2026-12-14T10:00:00Z', ms: 12, fightsPerCell: 10, levels: [1, 10],
    targets: { minHits: 4, maxHits: 12, minLossPct: 15, maxLossPct: 50 },
    rules: { playerMelee: { min: 7, max: 13, perLevel: 2.4 }, playerAttackEverySeconds: 1.5, npcAttackEverySeconds: 1, notes: 'x' },
    loadouts: [{ id: 'SWORD', name: 'Espada', kind: 'melee' }, { id: 'FIREBALL', name: 'Bola de fuego', kind: 'spell' }],
    monsters: [{ id: 1, name: 'Goblin <b>', designLevel: 1, hp: 75 }],
    matrix: { 1: { SWORD: [cell(1, 3), cell(10, 1.5)], FIREBALL: [cell(1, 4), cell(10, 2)] } },
    atDesign: [{ id: 1, name: 'Goblin <b>', designLevel: 1, hp: 75, sword: { hits: 3, seconds: 3, loss: 12, win: 100, verdict: 'easy' },
        magicArrow: { hits: 5, seconds: 6, loss: 25, win: 100, verdict: 'ok' } }],
    classes: [{ cls: 'guerrero', style: 'melee', hp1: 120, minutesTo5: 8, minutesTo10: 28, hoursToTarget: 3.2, deaths: 0, killsPerLevel: [4, 5] },
        { cls: 'mago', style: 'caster', hp1: 80, minutesTo5: 12, minutesTo10: 42, hoursToTarget: 4.2, deaths: 0, killsPerLevel: [5, 6] }],
    summary: { verdicts: { easy: 1 }, earlyAvgHits: 3, earlyAvgLoss: 12 }
};
const out = render(report);
assert.ok(out.includes('Goblin &lt;b&gt;') && !out.includes('Goblin <b>'), 'escapa nombres');
assert.ok(out.includes('Demasiado fácil') && out.includes('Bola de fuego (hechizo)'));
const ins = insights(report);
assert.ok(ins[0].includes('Goblin <b> (3 golpes)'));
assert.ok(ins.some(t => t.includes('3.2 h (guerrero)') && t.includes('4.2 h (mago)')));
const heat = heatmapHtml(report, 'FIREBALL', 'hits');
assert.ok(heat.includes('Niv 10') && heat.includes('bal-here'));
assert.strictEqual(cellClass('hits', 1.5), 'bal-h0');
assert.strictEqual(cellClass('hits', 3), 'bal-easy');
assert.strictEqual(cellClass('hits', 6), 'bal-ok');
assert.strictEqual(cellClass('loss', 70), 'bal-hard');
assert.strictEqual(cellClass('win', 80), 'bal-slow');
console.log('✔ adminBalance');
