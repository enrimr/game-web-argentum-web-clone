// Propuesta 5: animaciones (andar, atacar, meditar) y poses (dormir, tocar, cabalgar, navegar)
// Ejecutar: node tests/roundAnims.test.mjs
import assert from 'assert';

const ctx = new Proxy({ fillStyle: '', globalAlpha: 1 }, {
    get(t, k) {
        if (k in t) return t[k];
        if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
        return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const R = await import('../js/graphics/sprites/RoundSprites.js');
const { isEntityMoving, localPlayerAnim, onlinePlayerAnim } = await import('../js/graphics/renderers/RoundAnim.js');
const P = await import('../js/systems/PoseSync.js');

// Qué animación toca según lo que hace el personaje
const st = (s, now = 0) => R.roundAnimState(s, now).anim;
assert.strictEqual(st({}), 'idle');
assert.strictEqual(st({ moving: true }), 'walk');
assert.strictEqual(st({ meditating: true }), 'med');
assert.strictEqual(st({ attackAge: 100, moving: true }), 'act', 'el golpe manda sobre el paso');
assert.strictEqual(st({ attackAge: R.ROUND_ACT_MS + 1 }), 'idle', 'el golpe se reproduce una vez');
assert.strictEqual(st({ pose: 'sleep' }), 'sleep');
assert.strictEqual(st({ pose: 'play' }), 'play');
assert.strictEqual(st({ pose: 'ride' }), 'ride');
assert.strictEqual(st({ pose: 'ride', moving: true }), 'ride:walk', 'el caballo trota al andar');
assert.strictEqual(st({ sailing: true, moving: true }), 'boat');
assert.strictEqual(st({ pose: 'sleep', moving: true }), 'walk');
// Los fotogramas avanzan con el reloj y el golpe va desde su inicio
assert.deepStrictEqual([0, 95, 190, 570].map(t => R.roundAnimState({ moving: true }, t).f), [0, 1, 2, 0]);
assert.deepStrictEqual([0, 70, 350].map(a => R.roundAnimState({ attackAge: a }, 12345).f), [0, 1, 5]);

// Cada animación y pose da sprites distintos, en las 4 direcciones, anclados en la casilla
const look = [{ race: 'human', class: 'warrior' }, { weapon: { type: 'SWORD' } }];
for (const dir of ['down', 'up', 'left', 'right']) {
    const idle = R.roundPlayerAnimSprite(...look, dir, 32, {}, 0);
    const seen = new Set([idle]);
    for (const s of [{ moving: true }, { attackAge: 150 }, { meditating: true }, { pose: 'sleep' }, { pose: 'play' },
        { pose: 'ride' }, { pose: 'ride', moving: true }, { sailing: true }]) {
        const cv = R.roundPlayerAnimSprite(...look, dir, 32, s, 0);
        assert.ok(cv && cv.round, `${dir} ${JSON.stringify(s)}`);
        assert.ok(Number.isFinite(cv.ax) && Number.isFinite(cv.ay));
        assert.ok(!seen.has(cv), `${dir} ${JSON.stringify(s)} no es la pose quieta`);
        seen.add(cv);
    }
}
// Cabalgar y navegar son más grandes que el muñeco (caballo, barco con vela)
assert.ok(R.roundPlayerAnimSprite(...look, 'right', 32, { pose: 'ride' }).height > 46);
assert.ok(R.roundPlayerAnimSprite(...look, 'down', 32, { sailing: true }).height > 46);

// Movimiento detectado por cambio de casilla
const e = { x: 1, y: 1 };
assert.strictEqual(isEntityMoving(e, 1000), false);
e.x = 2;
assert.strictEqual(isEntityMoving(e, 1010), true);
assert.strictEqual(isEntityMoving(e, 2000), false);
assert.strictEqual(onlinePlayerAnim({ x: 0, y: 0, isMoving: () => true, swingAt: 990 }, false, 1000).attackAge, 10);
// Al andar el jugador se levanta (dormir/tocar), pero sigue a caballo
const me = { x: 0, y: 0, pose: 'sleep', animation: { state: 'walking' } };
localPlayerAnim(me, false, 0); assert.strictEqual(me.pose, null);
me.pose = 'ride'; localPlayerAnim(me, false, 0); assert.strictEqual(me.pose, 'ride');

// Comandos de pose y sincronización con el servidor
const pl = { meditating: true, facing: 'left', animation: {} };
assert.strictEqual(P.POSE_COMMANDS['/dormir'], 'sleep');
assert.ok(P.togglePose(pl, 'sleep')); assert.strictEqual(pl.pose, 'sleep'); assert.strictEqual(pl.meditating, false);
P.togglePose(pl, 'sleep'); assert.strictEqual(pl.pose, null, 'otra vez la quita');
assert.strictEqual(P.togglePose({ isGhost: true }, 'play').includes('fantasma'), true);
assert.strictEqual(P.poseAfterMove('play'), null);
const sent = [], client = { socket: { connected: true, id: 's1' }, send: (ev, d) => sent.push([ev, d]) };
P.resetPoseSync();
assert.strictEqual(P.syncPoseState(client, pl), false, 'sin pose no se envía nada');
pl.pose = 'ride'; P.syncPoseState(client, pl); P.syncPoseState(client, pl);
pl.animation.attackAt = 5; P.syncPoseState(client, pl);
pl.pose = 'ride'; P.syncPoseState(client, pl, false);
assert.deepStrictEqual(sent, [['pose_state', { pose: 'ride' }], ['attack_swing', { facing: 'left' }], ['pose_state', { pose: null }]]);

// Caballo de verdad: hace falta llevarlo y se anda más rápido
const rider = { inventory: [] };
assert.ok(P.togglePose(rider, 'ride').includes('No tienes caballo')); assert.strictEqual(rider.pose, undefined);
rider.inventory.push({ type: 'HORSE', quantity: 1 });
assert.ok(P.togglePose(rider, 'ride', { sailing: true }).includes('barca')); assert.ok(rider.pose !== 'ride');
P.togglePose(rider, 'ride'); assert.strictEqual(rider.pose, 'ride');
assert.ok(P.moveDelayFor(rider, 150) < 150, 'a caballo se anda más rápido');
assert.strictEqual(P.moveDelayFor(rider, 150, true), 150, 'en el agua no cuenta el caballo');
assert.strictEqual(P.moveDelayFor({ pose: 'sleep' }, 150), 150);
assert.strictEqual(P.dismountIfNoHorse(rider), false);
rider.inventory = []; assert.strictEqual(P.dismountIfNoHorse(rider), true); assert.strictEqual(rider.pose, null);
// Descansar junto a la hoguera: pose «rest», se sincroniza y se quita al andar
assert.ok(P.POSES.includes('rest'));
assert.strictEqual(P.poseAfterMove('rest'), null);
const camper = { x: 0, y: 0, pose: 'rest', animation: { state: 'walking' } };
localPlayerAnim(camper, false, 0); assert.strictEqual(camper.pose, null);
console.log('✅ roundAnims OK');

// 🎵 Laúd para tocar y botones de pose en móvil (dormir siempre; tocar/cabalgar con su objeto)
{
    const bard = { inventory: [] };
    assert.ok(P.togglePose(bard, 'play').includes('No tienes laúd')); assert.ok(bard.pose !== 'play');
    assert.deepStrictEqual(P.availablePoseButtons(bard), ['sleep']);
    bard.inventory.push({ type: 'LUTE', quantity: 1 });
    assert.deepStrictEqual(P.availablePoseButtons(bard), ['sleep', 'play']);
    P.togglePose(bard, 'play'); assert.strictEqual(bard.pose, 'play');
    bard.inventory.push({ type: 'HORSE', quantity: 1 });
    assert.deepStrictEqual(P.availablePoseButtons(bard), ['sleep', 'play', 'ride']);
    assert.deepStrictEqual(P.availablePoseButtons({ ...bard, isGhost: true }), []);
    assert.ok(P.POSE_MISSING_MSG.no_lute.includes('laúd'));
    const { BASE_ITEM_TYPES } = await import('../js/systems/ItemTypes.js');
    assert.strictEqual(BASE_ITEM_TYPES.LUTE.sprite, 'lute');
    console.log('✅ roundAnims (laúd y botones de pose) OK');
}

// 🛑 Al pararse no queda animación remanente
{
    const { restAge } = await import('../js/graphics/renderers/RoundAnim.js');
    const { OnlinePlayer } = await import('../js/entities/OnlinePlayer.js');
    // Pasos seguidos a pie (150 ms): sigue andando entre paso y paso, pero se para nada más acabar
    const w = { x: 0, y: 0 };
    isEntityMoving(w, 0);
    for (let t = 150; t <= 600; t += 150) { w.x++; assert.strictEqual(isEntityMoving(w, t), true); assert.strictEqual(isEntityMoving(w, t + 140), true, 'sin cortes entre pasos'); }
    assert.strictEqual(isEntityMoving(w, 600 + 200), false, 'en reposo justo después del último paso');
    // El reposo empieza en su primer fotograma (no en uno a medio respirar) y se queda quieto un rato
    const ra = restAge(w, 800);
    assert.ok(ra >= 0 && ra < 30);
    for (const age of [0, 300, 900, 1400]) assert.deepStrictEqual(R.roundAnimState({ restAge: age }, 777777), { anim: 'idle', f: 0 });
    // Empujar contra una pared (tecla pulsada sin cambiar de casilla) no anda en el sitio
    const wall = { x: 5, y: 5, animation: { state: 'walking' } };
    assert.strictEqual(localPlayerAnim(wall, false, 10000).moving, false);
    assert.strictEqual(localPlayerAnim(wall, false, 12000).moving, false);
    // Otro jugador: llega exacto a la casilla (sin pasarse ni cola lenta) y pasa al reposo enseguida
    const op = new OnlinePlayer({ socketId: 'o', username: 'o', position: { x: 3, y: 3, map: 'm' } });
    op.updatePosition(4, 3);
    let t = 1000, maxX = 3;
    for (let i = 0; i < 12; i++, t += 16) { op.update(t); isEntityMoving(op, t); maxX = Math.max(maxX, op.x); assert.ok(op.x > 3 && op.x <= 4); }
    assert.strictEqual(op.x, 4, 'llega en ~150 ms');
    assert.strictEqual(maxX, 4, 'no se pasa del destino');
    assert.strictEqual(op.isMoving(), false);
    isEntityMoving(op, t);
    assert.strictEqual(onlinePlayerAnim(op, false, t + 200).moving, false);
    assert.strictEqual(R.roundAnimState(onlinePlayerAnim(op, false, t + 200), 999999).f, 0);
}
console.log('✅ residual movement tests OK');
