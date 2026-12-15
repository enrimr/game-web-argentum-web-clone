// Contenido del servidor y marca configurable (web). Ejecutar: node tests/content.test.mjs
import assert from 'node:assert/strict';
const root = new URL('..', import.meta.url).href.replace(/\/$/, '');
const { applyContent, mergeInto } = await import(root + '/js/core/ContentClient.js');
const { resolveBranding } = await import(root + '/js/core/Branding.js');
const items = { A: { name: 'a', use() {}, effect: { hp: 1, mp: 2 } } };
assert.equal(applyContent({ items: { A: { effect: { hp: 5 } }, B: { name: 'b' } } }, { items }), 2);
assert.equal(items.A.effect.hp, 5); assert.equal(items.A.effect.mp, 2); assert.equal(typeof items.A.use, 'function'); assert.equal(items.B.name, 'b');
assert.equal(resolveBranding({}, {}).name, 'Calima Online');
assert.equal(resolveBranding({ GAME_NAME: '' }, { name: 'Srv' }).name, 'Srv');
assert.equal(resolveBranding({ GAME_NAME: 'Env' }, { name: 'Srv', logoUrl: '/l.png' }).logoUrl, '/l.png');
console.log('ok');
