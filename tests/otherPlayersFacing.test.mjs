// Otros jugadores y bots se dibujan mirando hacia donde se mueven (y su equipo en esa pose)
// Ejecutar: node tests/otherPlayersFacing.test.mjs
import assert from 'assert';
import { OnlinePlayer, facingFromDelta, facingFromHeading } from '../js/entities/OnlinePlayer.js';
import { flushPlayerMoves, queuePlayerMove } from '../js/core/OnlinePlayerSync.js';
import { spriteForFacing } from '../js/graphics/sprites/CustomCharacterSprites.js';

assert.strictEqual(facingFromDelta(1, 0), 'right');
assert.strictEqual(facingFromDelta(-1, 0), 'left');
assert.strictEqual(facingFromDelta(0, -1), 'up');
assert.strictEqual(facingFromDelta(0, 1), 'down');
assert.strictEqual(facingFromDelta(0, 0), null);
assert.strictEqual(facingFromHeading(1), 'up');
assert.strictEqual(facingFromHeading(4), 'left');

const mk = (pos = {}) => new OnlinePlayer({ socketId: 's', username: 'u', position: { x: 5, y: 5, map: 'm', ...pos } });
const p = mk();
assert.strictEqual(p.facing, 'down');
p.updatePosition(5, 4);
assert.strictEqual(p.facing, 'up');
p.updatePosition(4, 4);
assert.strictEqual(p.facing, 'left');
// Mismo sitio: conserva la pose
p.updatePosition(4, 4);
assert.strictEqual(p.facing, 'left');
// Si el servidor manda heading, manda él
p.updatePosition(4, 4, 2);
assert.strictEqual(p.facing, 'right');
assert.strictEqual(mk({ heading: 1 }).facing, 'up');

// Trabajando: mira hacia el recurso
const w = mk();
w.setWork({ tool: 'axe', dirX: 0, dirY: -1 });
assert.strictEqual(w.facing, 'up');

// La cola por fotograma aplica la dirección
const players = new Map([['s', mk()]]);
queuePlayerMove('s', { x: 6, y: 5 });
flushPlayerMoves(players);
assert.strictEqual(players.get('s').facing, 'right');

const set = { player: 'D', playerUp: 'U', playerLeft: 'L', playerRight: 'R' };
assert.strictEqual(spriteForFacing(set, 'up'), 'U');
assert.strictEqual(spriteForFacing(set, 'left'), 'L');
assert.strictEqual(spriteForFacing(set, 'right'), 'R');
assert.strictEqual(spriteForFacing(set, 'down'), 'D');
assert.strictEqual(spriteForFacing(set, undefined), 'D');
assert.strictEqual(spriteForFacing({ player: 'D' }, 'up'), 'D');

console.log('✅ otherPlayersFacing OK');
