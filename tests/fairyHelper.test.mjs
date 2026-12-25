// Hada de los novatos: solo hasta nivel 7 y ayuda recogiendo, curando y atacando (js/systems/FairyHelper.js)
import assert from 'node:assert/strict';

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), apply: () => el(), set: () => true });
globalThis.window = globalThis.window || { addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: () => el(), body: el(), documentElement: el() };
globalThis.Audio = globalThis.Audio || class { addEventListener() {} load() {} play() { return Promise.resolve(); } pause() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Image = globalThis.Image || class {};

const { gameState } = await import('../js/state.js');
const { hasFairy, isNewbie, FAIRY_MAX_LEVEL, playerLightSources } = await import('../js/systems/PlayerLight.js');
const {
    updateFairyAssist, createFairyState, findFairyPickup, findFairyTarget, fairyDamage, fairyHealAmount,
    FAIRY_PICKUP, FAIRY_HEAL, FAIRY_ATTACK, FAIRY_ACTION_GAP_MS,
} = await import('../js/systems/FairyHelper.js');
const { handleObjectInteraction } = await import('../js/core/ObjectInteraction.js');

// --- Desaparición por nivel ---
assert.equal(FAIRY_MAX_LEVEL, 7);
for (let l = 1; l <= 7; l++) assert.ok(hasFairy({ level: l }), `nivel ${l}: tiene hada`);
for (const l of [8, 9, 40]) assert.ok(!hasFairy({ level: l }), `nivel ${l}: sin hada`);
assert.ok(!isNewbie({ level: 8 }));
assert.ok(!playerLightSources({ level: 8, equipped: {} }).some(s => s.source === 'fairy'), 'sin hada no hay luz de hada');
assert.ok(playerLightSources({ level: 7, equipped: {} }).some(s => s.source === 'fairy'), 'la luz del hada sigue');

// Al subir de 7 a 8 se despide y deja de ayudar
const said = [];
let st = createFairyState();
const p7 = { level: 7, hp: 10, maxHp: 100, x: 5, y: 5, fairyRole: 'heal' };
updateFairyAssist({ player: p7, now: 1, state: st, actions: { say: t => said.push(t) } });
assert.equal(st.present, true);
assert.deepEqual(said.splice(0), ['🧚 Te acompaña un hada de curación'], 'al aparecer dice su rol');
p7.level = 8;
const bye = updateFairyAssist({ player: p7, now: 100000, state: st, actions: { say: t => said.push(t), heal: () => assert.fail('no cura') } });
assert.equal(bye.type, 'farewell');
assert.equal(said.length, 1);
assert.equal(updateFairyAssist({ player: p7, now: 200000, state: st, actions: { heal: () => assert.fail() } }), null, 'después ya no hace nada');
// Al entrar con nivel ≥ 8: nunca aparece y no hay despedida
st = createFairyState();
assert.equal(updateFairyAssist({ player: { level: 12, hp: 1, maxHp: 100, x: 0, y: 0 }, now: 1, state: st, actions: { say: () => assert.fail('no se despide') } }), null);

// --- Curar ---
assert.equal(fairyHealAmount({ hp: 90, maxHp: 100 }), 0);
assert.equal(fairyHealAmount({ hp: 20, maxHp: 100 }), 20);
st = createFairyState();
const hurt = { level: 2, hp: 20, maxHp: 100, x: 5, y: 5, fairyRole: 'heal' };
const heal = (a) => { hurt.hp = Math.min(hurt.maxHp, hurt.hp + a); };
let r = updateFairyAssist({ player: hurt, now: 50000, state: st, actions: { heal } });
assert.deepEqual(r, { type: 'heal', amount: 20 });
assert.equal(hurt.hp, 40);
hurt.hp = 10;
r = updateFairyAssist({ player: hurt, now: 50000 + FAIRY_ACTION_GAP_MS, state: st, actions: { heal } });
assert.equal(hurt.hp, 10, 'enfriamiento de la cura');
r = updateFairyAssist({ player: hurt, now: 50000 + FAIRY_HEAL.cooldownMs, state: st, actions: { heal } });
assert.equal(r.type, 'heal');
// Online la cura la hace el servidor
st = createFairyState();
assert.equal(updateFairyAssist({ player: { ...hurt, hp: 5 }, isOnline: true, now: 50000, state: st, actions: { heal: () => assert.fail() } }), null);

// --- Atacar ---
for (let l = 1; l <= 7; l++) assert.ok(fairyDamage(l) >= 3 && fairyDamage(l) <= 6, 'daño moderado');
const me = { level: 4, hp: 100, maxHp: 100, x: 10, y: 10, fairyRole: 'attack' };
const lobo = { type: 'lobo', x: 11, y: 10, hp: 20 };
const lejos = { type: 'orco', x: 20, y: 20, hp: 50 };
const conejo = { type: 'conejo', x: 10, y: 11, hp: 5, animal: true };
assert.equal(findFairyTarget(me, [lejos, conejo, lobo]), lobo, 'el enemigo que pelea a su lado');
assert.equal(findFairyTarget(me, [lejos, conejo]), null, 'ni lejanos ni animales tranquilos');
assert.equal(findFairyTarget(me, [conejo], { enemy: conejo, at: 1000 }, 2000), conejo, 'sí lo que ataca el jugador');
st = createFairyState();
r = updateFairyAssist({ player: me, enemies: [lobo], now: 60000, state: st, actions: { attack: (e, d) => { e.hp -= d; } } });
assert.equal(r.type, 'attack');
assert.equal(lobo.hp, 20 - fairyDamage(4));
r = updateFairyAssist({ player: me, enemies: [lobo], now: 60000 + FAIRY_ACTION_GAP_MS, state: st, actions: { attack: () => assert.fail('enfriamiento') } });
assert.equal(r, null);
assert.equal(updateFairyAssist({ player: me, enemies: [lobo], now: 60000 + FAIRY_ATTACK.cooldownMs, state: st, actions: { attack: () => {} } }).type, 'attack');

// --- Rol: cada hada solo hace lo suyo ---
const {
    FAIRY_ROLES, randomFairyRole, fairyShield, FAIRY_DEFENSE, FAIRY_ROLE_NAMES,
} = await import('../js/systems/FairyHelper.js');
assert.deepEqual([...FAIRY_ROLES].sort(), ['attack', 'defense', 'heal']);
assert.equal(randomFairyRole(() => 0), 'attack');
assert.equal(randomFairyRole(() => 0.5), 'defense');
assert.equal(randomFairyRole(() => 0.99), 'heal');
assert.equal(randomFairyRole(() => 1), 'heal');
for (const r of FAIRY_ROLES) assert.ok(FAIRY_ROLE_NAMES[r]);
const lobo2 = { type: 'lobo', x: 11, y: 10, hp: 20 };
for (const role of ['defense', 'heal']) {
    st = createFairyState();
    assert.equal(updateFairyAssist({ player: { ...me, fairyRole: role }, enemies: [lobo2], now: 70000, state: st, actions: { attack: () => assert.fail(`el hada ${role} no ataca`) } }), null);
}
for (const role of ['defense', 'attack']) {
    st = createFairyState();
    assert.equal(updateFairyAssist({ player: { ...hurt, hp: 5, fairyRole: role }, now: 70000, state: st, actions: { heal: () => assert.fail(`el hada ${role} no cura`) } }), null);
}
// Defensa: quita un 30% de cada golpe (mínimo 1), solo con hada de defensa
assert.equal(FAIRY_DEFENSE.ratio, 0.3);
assert.equal(fairyShield({ level: 3, fairyRole: 'defense' }, 10), 7);
assert.equal(fairyShield({ level: 3, fairyRole: 'defense' }, 1), 0);
assert.equal(fairyShield({ level: 3, fairyRole: 'attack' }, 10), 10);
assert.equal(fairyShield({ level: 8, fairyRole: 'defense' }, 10), 10, 'sin hada no protege');
// Sin conexión, un personaje sin rol recibe uno y no cambia en los siguientes pasos
const local = { level: 2, hp: 100, maxHp: 100, x: 0, y: 0 };
st = createFairyState();
updateFairyAssist({ player: local, now: 1, state: st });
assert.ok(FAIRY_ROLES.includes(local.fairyRole));
const fixed = local.fairyRole;
for (let i = 2; i < 30; i++) updateFairyAssist({ player: local, now: i * 10000, state: st });
assert.equal(local.fairyRole, fixed);
// Online no se inventa el rol: lo manda el servidor
const onl = { level: 2, hp: 100, maxHp: 100, x: 0, y: 0 };
updateFairyAssist({ player: onl, isOnline: true, now: 1, state: createFairyState() });
assert.equal(onl.fairyRole, undefined);
// Crear personaje (sin conexión) sortea y guarda el rol
const cmSrc = (await import('node:fs')).readFileSync(new URL('../js/systems/CharacterManager.js', import.meta.url), 'utf8');
assert.match(cmSrc, /fairyRole: randomFairyRole\(\)/);

// --- Recoger: los objetos cercanos llegan al inventario ---
const P = gameState.player;
Object.assign(P, { level: 3, x: 10, y: 10, hp: 100, maxHp: 100, isGhost: false, gold: 0, inventory: [] });
P.equipped = { weapon: null, shield: null, ammunition: null, body: null, head: null };
gameState.isOnline = false;
const potion = { type: 'item', x: 12, y: 11, itemType: 'POTION_RED', quantity: 2 };
const gold = { type: 'gold', x: 9, y: 10, amount: 15 };
const far = { type: 'item', x: 20, y: 10, itemType: 'SWORD', quantity: 1 };
const chest = { type: 'chest', x: 10, y: 10, contains: { gold: 99 } };
gameState.objects = [potion, gold, far, chest];
assert.equal(findFairyPickup(P, gameState.objects), gold, 'el más cercano');
assert.equal(findFairyPickup(P, [far, chest]), null, 'ni lejos ni cofres');

st = createFairyState();
const pickUp = (obj) => handleObjectInteraction(obj, { fairy: true });
const settle = () => new Promise(res => setTimeout(res, 50));
let t = 100000;
updateFairyAssist({ player: P, objects: gameState.objects, now: t, state: st, actions: { pickUp } });
await settle();
assert.equal(P.gold, 15, 'el oro llega al jugador');
assert.ok(!gameState.objects.includes(gold));
assert.equal(updateFairyAssist({ player: P, objects: gameState.objects, now: t + 1000, state: st, actions: { pickUp } }), null, 'enfriamiento');
updateFairyAssist({ player: P, objects: gameState.objects, now: t + FAIRY_PICKUP.cooldownMs, state: st, actions: { pickUp } });
await settle();
assert.deepEqual(P.inventory.map(i => [i.type, i.quantity]), [['POTION_RED', 2]], 'la poción llega al inventario');
assert.ok(!gameState.objects.includes(potion));
assert.ok(gameState.objects.includes(far), 'lo lejano se queda en el suelo');
assert.equal(updateFairyAssist({ player: P, objects: gameState.objects, now: t + 10 * FAIRY_PICKUP.cooldownMs, state: st, actions: { pickUp } }), null);

// Lo que ha tirado el propio jugador se queda en el suelo; a mano sí lo recoge
const myIngot = { type: 'item', x: 10, y: 10, itemType: 'IRON_INGOT', quantity: 1, thrownByMe: true };
const otherLoot = { type: 'item', x: 11, y: 10, itemType: 'WOOD', quantity: 1 };
assert.equal(findFairyPickup(P, [myIngot]), null, 'no trae lo que tiró su dueño');
assert.equal(findFairyPickup(P, [myIngot, otherLoot]), otherLoot, 'sí el botín / lo de otros');
gameState.objects.push(myIngot);
updateFairyAssist({ player: P, objects: gameState.objects, now: t + 15 * FAIRY_PICKUP.cooldownMs, state: st, actions: { pickUp } });
await settle();
assert.ok(gameState.objects.includes(myIngot), 'el hada lo deja');
handleObjectInteraction(myIngot);
await settle();
assert.ok(!gameState.objects.includes(myIngot), 'a mano sí');

// Nivel 8: ya no recoge
P.level = 8;
gameState.objects.push({ type: 'gold', x: 10, y: 11, amount: 5 });
updateFairyAssist({ player: P, objects: gameState.objects, now: t + 20 * FAIRY_PICKUP.cooldownMs, state: st, actions: { pickUp } });
await settle();
assert.equal(P.gold, 15);

console.log('✅ fairyHelper: OK');
