// Teletransportes al pisar portal y minimapa visible en móvil vertical
// Ejecutar: node tests/portalStep.test.mjs
import assert from 'assert';
import fs from 'fs';
import { getPortalAt, createPortalStepDetector } from '../js/world/PortalStep.js';

const portal = { type: 'portal', x: 5, y: 5, targetMap: 'b', targetX: 1, targetY: 1 };
const objects = [{ type: 'chest', x: 5, y: 5 }, portal];
assert.strictEqual(getPortalAt(objects, 5, 5), portal);
assert.strictEqual(getPortalAt(objects, 4, 5), null);
assert.strictEqual(getPortalAt(null, 5, 5), null);

const detect = createPortalStepDetector();
const state = { currentMap: 'a', player: { x: 4, y: 5 }, objects };
assert.strictEqual(detect(state), null, 'la primera comprobación no es una pisada');
state.player.x = 5;
assert.strictEqual(detect(state), portal, 'pisar el portal teletransporta');
assert.strictEqual(detect(state), null, 'quedarse encima no vuelve a saltar');
// Aparecer sobre un portal al cambiar de mapa no cuenta como pisada (sin rebotes)
const s2 = { currentMap: 'b', player: { x: 5, y: 5 }, objects };
assert.strictEqual(detect(s2), null);

// Todos los portales y bordes de los mapas web llevan a mapas existentes y casillas caminables
const { isTileWalkable } = await import('../js/world/TileTypes.js');
const dir = 'js/world/maps/';
const maps = Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.json'))
    .map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(dir + f, 'utf8'))]));
const walk = (m, x, y) => isTileWalkable(maps[m].layers.base[y]?.[x]);
for (const [id, m] of Object.entries(maps)) {
    for (const p of m.portals || []) {
        assert(maps[p.targetMap], `${id}: portal a mapa inexistente ${p.targetMap}`);
        assert(walk(id, p.x, p.y), `${id}: portal ${p.name} no caminable`);
        assert(walk(p.targetMap, p.targetX, p.targetY), `${id}: destino de ${p.name} no caminable`);
    }
    for (const t of Object.values(m.adjacentMaps || {})) if (t) assert(maps[t], `${id}: borde a mapa inexistente ${t}`);
}

// changeMap valida el destino con el mismo criterio que el movimiento (arena, ceniza, suelo interior...)
const gameJs = fs.readFileSync('js/core/Game.js', 'utf8');
assert(/function isWalkableOnMap[\s\S]*?return isTileWalkable\(tile\)/.test(gameJs));
// El bucle teletransporta al pisar el portal
assert(/detectPortalStep\(gameState\)/.test(fs.readFileSync('js/core/GameLoop.js', 'utf8')));

// Minimapa en móvil vertical: fixed (como el canvas) para que .game-area (overflow: hidden) no lo recorte
const css = fs.readFileSync('styles.css', 'utf8');
assert(/body \.main-game > \.minimap-container \{[^}]*position: fixed/.test(css));

console.log('✅ portalStep tests OK');
