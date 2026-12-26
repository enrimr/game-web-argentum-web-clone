import test from 'node:test';
import assert from 'node:assert/strict';
import { plazaPhase, PLAZA_PHASES, PLAZA_PERIOD_MS } from '../js/graphics/renderers/SeasonalFx.js';
import { refreshUIIfChanged, uiSignature, UI_REFRESH_MS } from '../js/core/UIRefresh.js';

test('plazaPhase: el instante cuantizado da el mismo parpadeo (misma fase del ciclo)', () => {
    for (const model of Object.keys(PLAZA_PERIOD_MS)) {
        const P = PLAZA_PERIOD_MS[model];
        for (const now of [0, 1234.5, 98765432.1, 1.7e12]) {
            const { idx, t } = plazaPhase(model, now);
            assert.ok(idx >= 0 && idx < PLAZA_PHASES);
            // Diferencia de fase menor que un paso
            const d = (((now - t) % P) + P) % P;
            assert.ok(d < P / PLAZA_PHASES + 1e-6, `${model} ${now}: ${d}`);
        }
    }
});

test('refreshUIIfChanged: refresca al cambiar algo visible y, si no, cada UI_REFRESH_MS', () => {
    let calls = 0;
    const update = () => { calls++; };
    const state = { currentMap: 'm', player: { x: 1, y: 1, hp: 10, maxHp: 10, inventory: [{ type: 'A', quantity: 1 }], equipped: {} } };
    refreshUIIfChanged(1000, state, update);
    assert.equal(calls, 1);
    refreshUIIfChanged(1016, state, update);
    assert.equal(calls, 1, 'sin cambios no se reconstruye en cada fotograma');
    state.player.x = 2;
    refreshUIIfChanged(1032, state, update);
    assert.equal(calls, 2, 'moverse refresca al momento');
    state.player.inventory[0].quantity = 2;
    refreshUIIfChanged(1048, state, update);
    assert.equal(calls, 3, 'cambiar el inventario refresca al momento');
    state.player.hp = 5;
    refreshUIIfChanged(1064, state, update);
    assert.equal(calls, 4);
    refreshUIIfChanged(1064 + UI_REFRESH_MS, state, update);
    assert.equal(calls, 5, 'red de seguridad periódica');
    assert.notEqual(uiSignature(state), uiSignature({ ...state, currentMap: 'n' }));
});
