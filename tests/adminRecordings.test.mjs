// Admin: sección «Grabaciones» con los vídeos de partidas online simuladas (tools/onlineMatch.mjs)
// Ejecutar: node tests/adminRecordings.test.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync('admin/index.html', 'utf8');
assert.ok(html.includes('data-section="recordings"'), 'entrada «Grabaciones» en el menú del admin');
assert.ok(html.includes('id="recordingsSection"') && html.includes('id="recordingsBox"'));
const adminJs = fs.readFileSync('admin/js/admin.js', 'utf8');
assert.ok(/case 'recordings':\s*loadRecordings\(\)/.test(adminJs), 'la sección carga las grabaciones');

// El manifest apunta a vídeos e informes que existen
const manifest = JSON.parse(fs.readFileSync('admin/recordings/manifest.json', 'utf8'));
assert.ok(manifest.recordings.length >= 1, 'hay al menos una grabación');
for (const r of manifest.recordings) {
    assert.ok(fs.existsSync(`admin/recordings/${r.report}`), `existe el informe ${r.report}`);
    assert.ok(r.videos.length >= 1, 'al menos una pantalla grabada');
    for (const v of r.videos) assert.ok(fs.statSync(`admin/recordings/${v.file}`).size > 100000, `vídeo ${v.file}`);
    const rep = JSON.parse(fs.readFileSync(`admin/recordings/${r.report}`, 'utf8'));
    assert.strictEqual(rep.players, r.players, 'el informe coincide con el manifest');
    assert.strictEqual(rep.stats.joined, rep.players, 'todos los jugadores entran al juego');
    if (r.players === 10) assert.strictEqual(r.videos.length, 2, 'partida de 10: dos pantallas grabadas');
}

const { summarize } = await import('../admin/js/adminRecordings.js');
const rows = summarize({ players: 10, seconds: 60, roster: [{ kind: 'navegador (grabado)' }, { kind: 'socket' }],
    stats: { joined: 10, hits: 3, deaths: 1, attackRejections: { 'Demasiado rápido': 2 } } });
assert.deepStrictEqual(rows[0], ['Jugadores', '10 (1 grabados)']);
assert.deepStrictEqual(rows.at(-1), ['Ataques rechazados', 'Demasiado rápido: 2']);
console.log('✔ adminRecordings');
