import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../js/core/quietConsole.js', import.meta.url), 'utf8');

function run(url, stored = {}) {
    const store = { ...stored };
    const log = () => 'orig';
    const ctx = {
        URLSearchParams,
        location: new URL(url),
        localStorage: {
            getItem: k => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); },
            removeItem: k => { delete store[k]; },
        },
        console: { log, debug: log, warn: log, error: log, info: log },
    };
    vm.runInNewContext(src, ctx);
    return { console: ctx.console, log, store };
}

test('quietConsole silencia console.log en producción y mantiene warn/error', () => {
    const r = run('https://calima.enri.me/');
    assert.notEqual(r.console.log, r.log);
    assert.notEqual(r.console.debug, r.log);
    assert.equal(r.console.warn, r.log);
    assert.equal(r.console.error, r.log);
});

test('quietConsole no toca nada en localhost ni con ?debug=1', () => {
    const l = run('http://localhost:8080/');
    assert.equal(l.console.log, l.log);
    const d = run('https://calima.enri.me/?debug=1');
    assert.equal(d.console.log, d.log);
    assert.equal(d.store.calima_debug, '1');
    const off = run('https://calima.enri.me/?debug=0', { calima_debug: '1' });
    assert.notEqual(off.console.log, off.log);
});

test('.dockerignore excluye archivos internos', () => {
    const lines = readFileSync(new URL('../.dockerignore', import.meta.url), 'utf8').split('\n');
    for (const p of ['.git', 'tests', 'tools', 'docs', '*.md', 'docker-compose*.yml', 'Dockerfile']) {
        assert.ok(lines.includes(p), `falta ${p}`);
    }
});
