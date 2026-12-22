// Hada acompañante, armas fluorescentes y antorchas: halo de luz del jugador de noche
import assert from 'node:assert/strict';
import { ITEM_TYPES } from '../js/systems/ItemTypes.js';
import {
    BASE_LIGHT, MAX_RADIUS, playerHalo, playerLightRadius, playerLightSources, hasFairy, toggleFairy, itemLight,
} from '../js/systems/PlayerLight.js';
import { drawFairy, fairyOffset, followStep, updateFairy, resetFairy, ORBIT_MS, holdsTorch, addPlayerHalo, fairyColors } from '../js/graphics/renderers/FairyRenderer.js';
import { beginLights, getLights, getDaylight } from '../js/graphics/renderers/NightLight.js';
import { resolveItemIcon } from '../js/graphics/sprites/CozyItems.js';
import { NPC_DEFINITIONS } from '../js/entities/NPCTypes.js';

// Nivel 10 por defecto: sin hada (solo acompaña a los novatos, nivel ≤ 7)
const player = (over = {}) => ({ level: 10, inventory: [], equipped: { weapon: null, shield: null }, ...over });
const NEWBIE = 3;
const NIGHT = 0, DAY = 1;

// Objetos: se equipan en su hueco (o el hada va en el inventario), tienen icono y se venden
assert.equal(ITEM_TYPES.SWORD_GLOW.slot, 'weapon');
assert.equal(ITEM_TYPES.SPEAR_GLOW.slot, 'weapon');
assert.equal(ITEM_TYPES.TORCH.slot, 'shield');
assert.equal(ITEM_TYPES.FAIRY.companion, 'fairy');
const sold = new Set(Object.values(NPC_DEFINITIONS).flatMap(n => (n.inventory || []).map(i => i.itemType)));
for (const id of ['SWORD_GLOW', 'SPEAR_GLOW', 'TORCH', 'FAIRY']) {
    assert.ok(itemLight(id), `${id} da luz`);
    assert.ok(resolveItemIcon(id), `${id} tiene icono`);
    if (id !== 'FAIRY') assert.ok(sold.has(id), `${id} se vende en alguna tienda`);
}
assert.ok(!sold.has('FAIRY'), 'el hada no se vende: es de los novatos');
assert.equal(itemLight('SWORD'), null, 'una espada normal no da luz');

// Sin fuentes: halo base pequeño de noche
const bare = player();
assert.equal(playerLightRadius(bare, NIGHT), BASE_LIGHT.radius);
assert.deepEqual(playerLightSources(bare), []);

// Cada fuente por separado agranda el halo
const withFairy = player({ level: NEWBIE });
const withGlow = player({ equipped: { weapon: 'SWORD_GLOW' } });
const withTorch = player({ equipped: { shield: 'TORCH' } });
for (const [name, p] of [['hada', withFairy], ['arma fluorescente', withGlow], ['antorcha', withTorch]]) {
    assert.ok(playerLightRadius(p, NIGHT) > playerLightRadius(bare, NIGHT), `de noche el ${name} agranda el halo`);
    assert.ok(playerHalo(p, NIGHT).intensity > BASE_LIGHT.intensity);
}
assert.ok(hasFairy(withFairy));
assert.equal(holdsTorch(withTorch), true);
assert.equal(holdsTorch(withGlow), false);

// Varias fuentes: manda la mayor y las demás suman un poco, con tope
const all = player({ level: NEWBIE, equipped: { weapon: 'SWORD_GLOW', shield: 'TORCH' } });
const rAll = playerLightRadius(all, NIGHT), rTorch = playerLightRadius(withTorch, NIGHT);
assert.ok(rAll > rTorch, 'antorcha + hada + arma > solo antorcha');
assert.ok(rAll <= MAX_RADIUS);
assert.ok(rAll < rTorch + playerLightRadius(withFairy, NIGHT), 'no se suman los radios enteros');
assert.equal(playerLightSources(all).length, 3);

// De día no hay halo (ni con fuentes); los fantasmas tampoco
for (const p of [bare, withFairy, withGlow, withTorch, all]) assert.equal(playerLightRadius(p, DAY), 0);
assert.equal(playerLightRadius({ ...all, isGhost: true }, NIGHT), 0);
beginLights();
addPlayerHalo(all, { x: 0, y: 0 }, 32, DAY);
assert.equal(getLights().length, 0, 'de día no se registra ninguna luz');
addPlayerHalo(all, { x: 64, y: 32 }, 32, NIGHT);
assert.equal(getLights().length, 1);
assert.equal(getLights()[0].r, rAll * 32);
assert.equal(getLights()[0].x, 64 + 16);
// Atardecer: también hay halo
assert.ok(playerLightRadius(withTorch, getDaylight(0, 0.5)) > 0);

// Despedir y volver a llamar al hada
const fp = player({ level: NEWBIE });
assert.equal(toggleFairy(fp), false);
assert.equal(hasFairy(fp), false);
assert.equal(playerLightRadius(fp, NIGHT), BASE_LIGHT.radius);
assert.equal(toggleFairy(fp), true);
assert.equal(hasFairy(fp), true);
assert.equal(toggleFairy(player()), false, 'pasado el nivel 7 no hay hada que llamar');

// Movimiento del hada: da vueltas alrededor del jugador, flota y pasa por delante y por detrás
const pts = Array.from({ length: 48 }, (_, i) => fairyOffset(i * ORBIT_MS / 48));
for (const p of pts) {
    assert.ok(Math.hypot(p.x, p.y) < 1.3, 'se queda cerca del jugador');
    assert.ok(p.lift > 0.4 && p.lift < 1.1, 'vuela por encima del suelo');
}
assert.ok(pts.some(p => p.x > 0.5) && pts.some(p => p.x < -0.5), 'rodea al jugador por los dos lados');
assert.ok(pts.some(p => p.front) && pts.some(p => !p.front), 'pasa por delante y por detrás');
assert.notEqual(fairyOffset(0).lift, fairyOffset(130).lift, 'flota arriba y abajo');

// Seguimiento: se acerca al jugador con retraso, sin pasarse, y salta si se teletransporta
let pos = { x: 10, y: 10 };
const target = { x: 12, y: 10 };
const step = followStep(pos, target, 16);
assert.ok(step.x > 10 && step.x < 12, 'va detrás del jugador');
for (let i = 0; i < 200; i++) pos = followStep(pos, target, 16);
assert.ok(Math.abs(pos.x - 12) < 0.01, 'acaba alcanzándolo');
assert.deepEqual(followStep({ x: 0, y: 0 }, { x: 50, y: 50 }, 16), { x: 50, y: 50 });
assert.deepEqual(followStep(null, target, 16), target);
resetFairy('t');
assert.deepEqual(updateFairy('t', 5, 5, 1000), { x: 5, y: 5 });
const moved = updateFairy('t', 6, 5, 1100);
assert.ok(moved.x > 5 && moved.x < 6, 'al moverse el jugador el hada le sigue');
resetFairy('t');

// Con la cámara centrada el jugador no se mueve en pantalla al andar: el hada tampoco debe dar tirones
{
    const calls = [];
    const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { if (k === 'arc') calls.push(a[0]); }), set: (o, k, v) => { o[k] = v; return true; } });
    const cam = px => (x, y) => ({ x: (x - (px - 5)) * 32, y: (y - 5) * 32 });
    resetFairy('cam');
    const t0 = 0;
    drawFairy(ctx, 'cam', 10, 10, cam(10), 32, 'back', t0);
    drawFairy(ctx, 'cam', 10, 10, cam(10), 32, 'front', t0);
    const before = calls.length ? calls[calls.length - 1] : null;
    calls.length = 0;
    drawFairy(ctx, 'cam', 11, 10, cam(11), 32, 'back', t0);
    drawFairy(ctx, 'cam', 11, 10, cam(11), 32, 'front', t0);
    const after = calls[calls.length - 1];
    assert.ok(before !== null && Math.abs(after - before) < 0.001, 'el hada no salta al moverse la cámara con el jugador');
    resetFairy('cam');
}

console.log('✅ playerLight: OK');

// El hada se tiñe según su rol (y sin rol, blanco azulado)
{
    const roles = ['attack', 'defense', 'heal'].map(r => fairyColors(r).glow.join(','));
    assert.equal(new Set(roles).size, 3, 'cada rol tiene su color');
    assert.deepEqual(fairyColors(undefined).glow, [190, 230, 255]);
    assert.ok(fairyOffset(0).lift >= 0.8, 'sobrevuela a la altura de la cabeza');
}
