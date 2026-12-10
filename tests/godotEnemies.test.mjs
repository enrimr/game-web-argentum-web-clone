// Enemigos con el aspecto del cliente Godot
// Ejecutar: node tests/godotEnemies.test.mjs
import assert from 'assert';
import { paintEnemy, GODOT_ENEMY_TYPES, CREATURE_LOOKS, PERSON_COLORS, darken, lighten } from '../js/graphics/sprites/GodotEnemySprites.js';

// Contexto falso que registra la caja de todo lo que se pinta (con translate/scale)
function fakeCtx() {
    let tx = 0, ty = 0, s = 1;
    const st = [];
    const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, ops: 0, colors: new Set() };
    const add = (x, y) => {
        const X = tx + x * s, Y = ty + y * s;
        box.minX = Math.min(box.minX, X); box.maxX = Math.max(box.maxX, X);
        box.minY = Math.min(box.minY, Y); box.maxY = Math.max(box.maxY, Y);
    };
    const ctx = {
        box, fillStyle: '', strokeStyle: '', lineWidth: 1,
        save() { st.push([tx, ty, s]); }, restore() { [tx, ty, s] = st.pop(); },
        translate(x, y) { tx += x * s; ty += y * s; }, scale(k) { s *= k; },
        fillRect(x, y, w, h) { add(x, y); add(x + w, y + h); box.ops++; box.colors.add(this.fillStyle); },
        beginPath() {}, closePath() {}, stroke() { box.ops++; }, fill() { box.ops++; box.colors.add(this.fillStyle); },
        moveTo(x, y) { add(x, y); }, lineTo(x, y) { add(x, y); },
        arc(x, y, r) { add(x - r, y - r); add(x + r, y + r); },
    };
    return ctx;
}

assert.strictEqual(darken('#ffffff', 0.5), 'rgba(128,128,128,1)');
assert.strictEqual(lighten('#000000', 0.5), 'rgba(128,128,128,1)');

for (const t of [...GODOT_ENEMY_TYPES, 'monster']) {
    const ctx = fakeCtx();
    paintEnemy(ctx, 32, 32, t);
    const b = ctx.box;
    assert(b.ops >= 5, `${t}: se dibuja con detalle (${b.ops} trazos)`);
    // Cabe en la casilla (1 px de margen por los bordes de los trazos)
    assert(b.minX >= -1 && b.maxX <= 33 && b.minY >= -1 && b.maxY <= 33,
        `${t}: cabe en el sprite (${b.minX.toFixed(1)},${b.minY.toFixed(1)})-(${b.maxX.toFixed(1)},${b.maxY.toFixed(1)})`);
    // Los pies tocan el fondo del sprite
    assert(b.maxY >= 26, `${t}: anclado a los pies (${b.maxY.toFixed(1)})`);
}

// Colores de Godot: goblin con piel verde, lobo gris, dragón rojo
const colorsOf = t => { const c = fakeCtx(); paintEnemy(c, 32, 32, t); return c.box.colors; };
assert(colorsOf('goblin').has('#4f8a3a'));
assert(colorsOf('wolf').has('#7a7a80'));
assert(colorsOf('dragon').has('#b0302a'));
assert(CREATURE_LOOKS.includes('spider') && PERSON_COLORS.orc);

console.log('✅ godotEnemies: OK');
assert(GODOT_ENEMY_TYPES.includes('monoloco') && CREATURE_LOOKS.includes('monoloco'), 'Monoloco tiene dibujo');
