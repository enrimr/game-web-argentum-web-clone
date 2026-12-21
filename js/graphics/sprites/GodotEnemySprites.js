/**
 * GodotEnemySprites.js
 * Enemigos con el mismo aspecto que el cliente Godot
 * (port de calima-online-godot/scripts/entities/NPCEntity.gd: _draw_person / _draw_creature).
 * Los humanoides se ven de frente y las criaturas de perfil mirando al este.
 * Todo se dibuja en un espacio de 32×32 y se escala a TILE_SIZE.
 */

import { createSprite } from './SpriteCore.js';

// ── Utilidades de color (equivalentes a Color.darkened / lightened de Godot) ──
function rgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function css([r, g, b], a = 1) {
    return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}
export function darken(hex, f) { return css(rgb(hex).map(c => c * (1 - f))); }
export function lighten(hex, f, a = 1) { return css(rgb(hex).map(c => c + (255 - c) * f), a); }

/** Túnica y piel de cada enemigo humanoide (PERSON_COLORS de Godot) */
export const PERSON_COLORS = {
    goblin: ['#6b5030', '#4f8a3a'], orc: ['#4a3a2a', '#3f6b2a'], bandit: ['#3a3028', '#e0ac69'],
    troll: ['#5a4630', '#5d7052'], cave_troll: ['#3a3a30', '#4c5a48'], mountain_troll: ['#e8eef2', '#52625a'],
    mountain_giant: ['#6a5038', '#c9a27a'], demon: ['#2a1018', '#8a1c2b'], ancient_guardian: ['#c8a640', '#b8962e'],
};
/** Escala de la silueta (los grandes son más altos) */
const PERSON_SCALE = {
    goblin: 0.72, orc: 1.05, troll: 1.18, cave_troll: 1.12, mountain_troll: 1.2,
    mountain_giant: 1.3, ancient_guardian: 1.12, demon: 1.05,
};
/**
 * Pelajes de caballo [cuerpo, crin y cola, manchas|null] y colores de pájaro [cuerpo, pecho, pico].
 * El servidor manda `variant` (índice) por ejemplar; mismas tablas en Godot (NPCEntity.gd).
 */
export const HORSE_COATS = [
    ['#8a5a32', '#3a2618', null],      // castaño
    ['#2a2420', '#141010', null],      // negro
    ['#e4e0d8', '#a8a098', null],      // blanco tordo
    ['#b0602a', '#7a3a18', null],      // alazán
    ['#d8b060', '#f2ead0', null],      // palomino
    ['#f0ece4', '#3a2618', '#7a4a28'], // pío
];
export const BIRD_COLORS = [
    ['#8a6a4a', '#e8d8c0', '#e0a020'], // gorrión
    ['#c02828', '#e86a5a', '#f0b020'], // cardenal
    ['#3a6ac8', '#e8eef8', '#e0a020'], // azul
    ['#e8c020', '#f8ec90', '#e08020'], // canario
    ['#2a2a2a', '#3e3a36', '#f0a020'], // mirlo
    ['#4a9a3a', '#c8e8a0', '#e0a020'], // verde
    ['#7a6a5a', '#e06a30', '#d09030'], // petirrojo
];
/** Dibujos con variantes de color: look -> nº de variantes */
export const VARIANT_LOOKS = { horse: HORSE_COATS.length, bird: BIRD_COLORS.length };

export const ANIMAL_LOOKS = ['horse', 'chicken', 'bird', 'worm', 'cow', 'sheep', 'majorera_goat', 'camel', 'seahorse', 'jellyfish', 'sea_turtle'];
export const CREATURE_LOOKS = [...ANIMAL_LOOKS, 'wolf', 'bear', 'mountain_goat', 'spider', 'bat', 'slime', 'dragon', 'great_dragon', 'lion', 'monoloco', 'elemental', 'cave_golem', 'skeleton', 'scorpion', 'crab', 'wyrmling', 'magma_dragon', 'giant_lizard', 'tibicena', 'guayota'];
/** Monstruos grandes: su sprite ocupa varias casillas (anclado a los pies) */
export const BIG_LOOKS = { great_dragon: 2.4, magma_dragon: 1.9, dragon: 1.5, lion: 1.4, horse: 1.15, cow: 1.1, camel: 1.3, guayota: 1.8, tibicena: 1.2 };

// En Godot las armas, colas y alas desbordan la casilla; aquí se mide el dibujo
// y se encaje (anclado a los pies) para que quepa entero en el sprite.
const FIT = 0.9;

/** Caja (en el espacio 32×32) de todo lo que pinta `draw` */
function measure(draw) {
    const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const add = (x, y) => {
        b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x);
        b.minY = Math.min(b.minY, y); b.maxY = Math.max(b.maxY, y);
    };
    draw({
        fillRect(x, y, w, h) { add(x, y); add(x + w, y + h); },
        moveTo: add, lineTo: add, arc(x, y, r) { add(x - r, y - r); add(x + r, y + r); },
        beginPath() {}, closePath() {}, fill() {}, stroke() {},
    });
    return b;
}

function painter(ctx) {
    const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const poly = (pts, c) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
    };
    const circle = (x, y, rad, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); };
    const line = (x1, y1, x2, y2, c, w) => {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };
    return { r, poly, circle, line };
}

/** Humanoide de frente con la ropa/accesorios del tipo de enemigo */
export function drawPerson(ctx, lk) {
    const { r, poly, circle } = painter(ctx);
    const [tunic, skin] = PERSON_COLORS[lk] || ['#4f8a3a', '#ffdeba'];
    const steel = '#9aa3ad', wood = '#6b4a2a';
    const hx = 4.1, hy = 3.4, hw = 23.8, hh = 12.6;
    if (lk === 'demon') { // alas
        poly([[6, 10], [-6, 2], [-4, 18], [6, 20]], '#4a0f18');
        poly([[26, 10], [38, 2], [36, 18], [26, 20]], '#4a0f18');
    }
    // Túnica con sombra lateral, inferior y brillo
    r(2, 2, 28, 28, tunic);
    r(26, 13.2, 4, 16.8, darken(tunic, 0.4));
    r(2, 26, 28, 4, darken(tunic, 0.5));
    r(4, 13.2, 6, 8.4, lighten(tunic, 0.3, 0.4));
    // Cabeza
    r(hx, hy, hw, hh, skin);
    switch (lk) {
        case 'goblin': // orejas puntiagudas y daga
            poly([[hx, hy + 3], [hx - 9, hy - 3], [hx, hy + 8]], skin);
            poly([[hx + hw, hy + 3], [hx + hw + 9, hy - 3], [hx + hw, hy + 8]], skin);
            r(30, 16, 2, 7, steel); r(29, 23, 4, 3, wood);
            break;
        case 'orc': // cresta, hombrera y hacha
            r(hx + hw / 2 - 3, hy - 4, 6, 5, '#181410');
            r(0, 13, 8, 4, '#6a6058');
            r(30, 6, 2, 22, wood); poly([[31, 6], [38, 4], [38, 14], [31, 12]], steel);
            break;
        case 'bandit': // capucha, cinturón y cuchillo
            r(hx - 1, hy - 3, hw + 2, 4, '#201a16');
            r(hx - 1, hy, 2, hh, '#201a16'); r(hx + hw - 1, hy, 2, hh, '#201a16');
            r(2, 22, 28, 2, '#6b4a32');
            r(30, 15, 2, 8, steel); r(29, 23, 4, 2, wood);
            break;
        case 'troll': case 'cave_troll': case 'mountain_troll': // taparrabos y garrote
            r(6, 22, 20, 8, tunic);
            if (lk === 'cave_troll') { r(hx + 2, hy, 6, 2, '#4a7a3a'); r(4, 14, 5, 3, '#4a7a3a'); }
            if (lk === 'mountain_troll') r(0, 12, 32, 5, '#e8eef2');
            r(28, 4, 4, 24, '#5a3a1a'); circle(30, 6, 5, '#5a3a1a');
            break;
        case 'mountain_giant': // barba gris y roca
            r(hx + 2, hy + hh - 4, hw - 4, 9, '#b0b0b0');
            r(2, 22, 28, 3, '#3a2a18');
            circle(31, 18, 6, '#7a7a7a'); circle(29, 16, 2, '#9a9a9a');
            break;
        case 'demon': // cuernos y cola
            poly([[hx + 2, hy], [hx - 2, hy - 9], [hx + 7, hy]], '#181010');
            poly([[hx + hw - 2, hy], [hx + hw + 2, hy - 9], [hx + hw - 7, hy]], '#181010');
            r(29, 24, 6, 2, skin); poly([[34, 21], [38, 25], [34, 29]], skin);
            break;
        case 'ancient_guardian': // yelmo con visera, runa y espadón
            r(hx - 1, hy - 3, hw + 2, 4, '#e6c050');
            r(hx + hw / 2 - 1, hy - 8, 2, 5, '#e6c050');
            r(hx + 2, hy + 5, hw - 4, 3, '#101820');
            r(12, 18, 8, 8, '#8a7020'); r(15, 19, 2, 6, '#60d0ff');
            r(31, -2, 3, 26, '#c8d0d8'); r(28, 22, 9, 3, '#8a7020');
            break;
    }
    // Ojos (mirando al sur)
    let eye = '#d02020';
    if (lk === 'demon' || lk === 'cave_troll') eye = '#ffd030';
    if (lk === 'ancient_guardian') eye = '#60d0ff';
    r(hx + 4, hy + 6, 2, 2, eye); r(hx + 10, hy + 6, 2, 2, eye);
    // Detalles de la cara por encima de los ojos
    if (lk === 'bandit') r(hx, hy + hh - 5, hw, 5, '#181818');
    if (lk === 'orc') { r(hx + 5, hy + hh - 4, 2, 4, '#fff'); r(hx + hw - 7, hy + hh - 4, 2, 4, '#fff'); }
    if (lk.endsWith('troll')) r(hx + hw / 2 - 2, hy + 6, 4, 5, 'rgba(0,0,0,0.25)');
}

/** Criaturas no humanoides, de perfil mirando al este */
export function drawCreature(ctx, lk, variant = 0) {
    const { r, poly, circle, line } = painter(ctx);
    const red = '#ff3030';
    let c;
    switch (lk) {
        case 'wolf':
            c = '#7a7a80';
            poly([[4, 14], [-2, 8], [0, 16]], darken(c, 0.2));
            r(4, 12, 18, 10, c); r(4, 18, 18, 4, darken(c, 0.25));
            for (const lx of [5, 9, 16, 20]) r(lx, 22, 3, 7, darken(c, 0.3));
            r(19, 6, 10, 9, c); r(27, 10, 5, 4, lighten(c, 0.15));
            poly([[20, 6], [21, 1], [24, 6]], darken(c, 0.3));
            poly([[24, 6], [26, 1], [28, 6]], darken(c, 0.3));
            r(31, 10, 2, 2, '#000'); r(25, 8, 2, 2, '#ffd030');
            break;
        case 'bear':
            c = '#6a4326';
            r(2, 9, 22, 15, c); r(2, 20, 22, 4, darken(c, 0.25));
            for (const lx of [3, 9, 15, 19]) r(lx, 24, 5, 5, darken(c, 0.3));
            r(18, 5, 12, 11, c); r(27, 10, 5, 5, '#b08a60');
            circle(20, 5, 3, c); circle(27, 5, 3, c);
            r(31, 11, 2, 2, '#000'); r(24, 8, 2, 2, '#000');
            break;
        case 'mountain_goat':
            c = '#d9d0b8';
            r(4, 12, 18, 9, c); r(4, 18, 18, 3, darken(c, 0.2));
            for (const lx of [5, 9, 16, 20]) r(lx, 21, 2, 8, '#4a3a2a');
            r(20, 6, 8, 8, c); r(26, 9, 4, 4, darken(c, 0.1));
            r(24, 14, 3, 4, '#b0a890');
            poly([[20, 7], [16, -1], [12, 4], [15, 3], [18, 8]], '#6a5a40');
            r(24, 8, 2, 2, '#000');
            break;
        case 'giant_lizard':
            // Lagarto gigante canario: cuerpo largo y bajo, cola gruesa, manchas azuladas en la mejilla
            c = '#4a4a3a';
            poly([[2, 20], [-6, 24], [-6, 26], [4, 24]], darken(c, 0.15));
            r(2, 16, 20, 8, c); r(2, 22, 20, 2, darken(c, 0.3));
            for (const lx of [3, 8, 15, 19]) r(lx, 24, 3, 4, darken(c, 0.3));
            for (const sx of [5, 10, 15]) r(sx, 17, 2, 2, '#7a7a5a');
            r(20, 14, 11, 7, c); r(29, 17, 3, 3, darken(c, 0.1));
            r(22, 18, 4, 2, '#5a8ac8'); r(27, 15, 2, 2, '#000');
            break;
        case 'tibicena':
            // Tibicena: perro demoníaco guanche, negro como la noche, melena erizada y ojos rojos
            c = '#1c1a1e';
            poly([[4, 13], [-3, 6], [-1, 9], [1, 15]], darken(c, 0.2));
            r(4, 12, 18, 10, c); r(4, 19, 18, 3, '#0c0b0e');
            poly([[12, 12], [14, 6], [16, 12]], '#2c2830'); poly([[16, 12], [18, 5], [20, 11]], '#2c2830');
            for (const lx of [5, 9, 16, 20]) r(lx, 22, 3, 7, '#0c0b0e');
            r(19, 6, 11, 9, c); r(27, 10, 6, 4, '#26232a');
            poly([[20, 6], [21, 0], [24, 6]], '#0c0b0e'); poly([[24, 6], [26, 0], [28, 6]], '#0c0b0e');
            r(24, 7, 4, 4, 'rgba(255,40,40,0.35)'); r(25, 8, 2, 2, '#ff2020');
            r(29, 14, 1, 2, '#fff'); r(31, 14, 1, 2, '#fff');
            break;
        case 'guayota':
            // Guayota: demonio del volcán, piel de basalto con grietas de lava, cuernos y corona de fuego
            c = '#3a1a14';
            r(9, 22, 5, 8, darken(c, 0.3)); r(18, 22, 5, 8, darken(c, 0.3));
            r(7, 10, 18, 13, c);
            r(10, 13, 1, 6, '#ff7a18'); r(15, 12, 1, 8, '#ff9a30'); r(21, 14, 1, 5, '#ff7a18'); r(11, 18, 5, 1, '#ff7a18');
            r(2, 11, 5, 11, c); r(25, 11, 5, 11, c);
            r(2, 21, 5, 3, '#ff5a10'); r(25, 21, 5, 3, '#ff5a10');
            r(10, 1, 12, 10, c);
            poly([[11, 1], [13, -4], [16, 0], [19, -4], [21, 1]], '#ff8a20');
            poly([[10, 3], [5, -6], [12, 1]], '#e8dcc0'); poly([[22, 3], [27, -6], [20, 1]], '#e8dcc0');
            r(12, 5, 3, 2, '#ffd030'); r(17, 5, 3, 2, '#ffd030');
            r(13, 8, 6, 2, '#ff6a10');
            break;
        case 'majorera_goat':
            // Cabra majorera: pelaje pinto marrón y blanco, cuernos hacia atrás, barbita
            c = '#8a5a32';
            r(4, 12, 18, 9, c); r(10, 12, 7, 6, '#f0ece4'); r(4, 18, 18, 3, darken(c, 0.2));
            for (const lx of [5, 9, 16, 20]) r(lx, 21, 2, 8, '#3a2618');
            r(20, 6, 8, 8, '#f0ece4'); r(26, 9, 4, 4, '#e0d8cc'); r(24, 8, 4, 2, c);
            r(24, 14, 2, 4, '#c8c0b0');
            poly([[21, 7], [17, 1], [15, 3], [19, 8]], '#5a4a30');
            r(25, 9, 2, 2, '#000');
            break;
        case 'camel':
            // Dromedario: patas largas, una joroba y cuello curvo
            c = '#c8a064';
            r(4, 12, 20, 8, c); circle(13, 11, 5, c); r(4, 18, 20, 2, darken(c, 0.2));
            for (const lx of [5, 9, 18, 22]) r(lx, 20, 2, 10, darken(c, 0.15));
            poly([[22, 13], [26, 6], [28, 6], [25, 14]], c);
            r(25, 3, 8, 5, c); r(31, 5, 2, 3, darken(c, 0.15));
            r(28, 4, 2, 2, '#000'); r(1, 13, 3, 2, darken(c, 0.3));
            break;
        case 'spider': {
            c = '#2b2233';
            const leg = lighten(c, 0.15);
            for (let i = 0; i < 4; i++) {
                const y = 14 + i * 3;
                line(14, y, 2 - i, y - 6 + i * 4, leg, 2);
                line(2 - i, y - 6 + i * 4, -i, y + 4 + i * 2, leg, 2);
                line(18, y, 30 + i, y - 6 + i * 4, leg, 2);
                line(30 + i, y - 6 + i * 4, 32 + i, y + 4 + i * 2, leg, 2);
            }
            circle(12, 18, 8, c);
            r(9, 15, 6, 2, '#c02020'); r(11, 13, 2, 6, '#c02020');
            circle(22, 19, 5, lighten(c, 0.1));
            for (const [ex, ey] of [[23, 17], [25, 18], [23, 20], [25, 21]]) r(ex, ey, 1.5, 1.5, red);
            break;
        }
        case 'bat':
            c = '#3a2f3f';
            poly([[14, 14], [0, 6], [3, 12], [0, 18], [6, 16], [10, 20]], lighten(c, 0.1));
            poly([[18, 14], [32, 6], [29, 12], [32, 18], [26, 16], [22, 20]], lighten(c, 0.1));
            circle(16, 15, 5, c);
            poly([[12, 11], [13, 6], [15, 11]], c); poly([[17, 11], [19, 6], [20, 11]], c);
            r(13, 13, 2, 2, red); r(17, 13, 2, 2, red);
            r(14, 17, 1, 2, '#fff'); r(17, 17, 1, 2, '#fff');
            break;
        case 'slime':
            poly([[3, 28], [4, 18], [9, 11], [16, 9], [23, 11], [28, 18], [29, 28]], 'rgba(112,209,107,0.85)');
            r(3, 26, 26, 2, 'rgba(78,146,75,0.85)');
            r(9, 14, 4, 3, 'rgba(255,255,255,0.55)'); r(8, 17, 2, 3, 'rgba(255,255,255,0.55)');
            r(18, 17, 3, 4, '#000'); r(23, 17, 3, 4, '#000');
            r(18, 17, 1, 1, '#fff'); r(23, 17, 1, 1, '#fff');
            break;
        case 'monoloco': {
            // Mono verde menta de brazos en aro (agarra sus propios pies) y cara blanca sonriente
            c = '#7fb3a3';
            const dk = darken(c, 0.2), face = '#efe9d6';
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            line(12, 13, 6, 15, c, 3.5); line(6, 15, 5, 23, c, 3.5); line(5, 23, 11, 27, c, 3.5);
            line(20, 13, 26, 15, c, 3.5); line(26, 15, 27, 23, c, 3.5); line(27, 23, 21, 27, c, 3.5);
            poly([[12, 12], [20, 12], [19, 24], [13, 24]], c);
            r(13, 23, 2.5, 6, dk); r(16.5, 23, 2.5, 6, dk);
            r(11.5, 28, 4, 2.5, dk); r(16.5, 28, 4, 2.5, dk);
            r(9.5, 26, 4, 2, darken(c, 0.1)); r(18.5, 26, 4, 2, darken(c, 0.1));
            circle(10.8, 7.5, 1.8, dk); circle(21.2, 7.5, 1.8, dk);
            circle(16, 6.5, 5.2, c);
            circle(16, 7.6, 4.3, face); r(12, 6.5, 8, 2, face);
            r(13.2, 5, 2, 2.4, '#000'); r(17.2, 4.6, 2.4, 2.8, '#000');
            r(13.5, 5.3, 0.8, 0.8, '#fff'); r(17.6, 4.9, 0.9, 0.9, '#fff');
            line(15.2, 8.4, 16, 9, '#000', 0.7); line(16, 9, 16.8, 8.4, '#000', 0.7);
            ctx.strokeStyle = '#000'; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.arc(16, 9.4, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
            ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
            break;
        }
        case 'lion':
            c = '#c8902e';
            poly([[4, 16], [-4, 10], [-3, 13], [3, 18]], darken(c, 0.2));
            r(4, 14, 20, 10, c);
            for (const lx of [5, 10, 17, 21]) r(lx, 24, 3, 6, darken(c, 0.2));
            r(18, 4, 14, 14, '#7a3f12');
            r(22, 8, 8, 8, c);
            r(24, 10, 2, 2, '#000'); r(28, 10, 2, 2, '#000');
            r(25, 14, 4, 2, '#3a2010'); r(25, 16, 1, 2, '#fff'); r(28, 16, 1, 2, '#fff');
            break;
        case 'dragon':
        case 'great_dragon':
        case 'magma_dragon':
        case 'wyrmling': {
            // [cuerpo, alas, vientre]
            const pal = {
                dragon: ['#b0302a', '#7a1a18', '#e0a040'], great_dragon: ['#6a1414', '#7a1a18', '#e0a040'],
                magma_dragon: ['#2e2628', '#4a1c12', '#ff7a18'], wyrmling: ['#d0682a', '#a03a1a', '#f0c060'],
            }[lk];
            c = pal[0];
            poly([[8, 14], [-6, 18], [-8, 12], [-4, 16]], darken(c, 0.2));
            if (lk === 'wyrmling') poly([[11, 13], [8, 3], [14, 6], [19, 1], [19, 13]], pal[1]);
            else poly([[10, 12], [4, -8], [14, -2], [22, -10], [20, 12]], pal[1]);
            r(4, 12, 22, 12, c); r(6, 20, 18, 4, pal[2]);
            for (const lx of [6, 11, 18, 22]) r(lx, 24, 4, 6, darken(c, 0.3));
            r(22, 4, 8, 10, c); r(28, 8, 8, 6, c);
            poly([[23, 4], [20, -3], [26, 4]], '#e8e0c8');
            if (lk === 'magma_dragon') {
                // Grietas de lava por el lomo y pinchos
                line(6, 15, 12, 18, '#ff8a20', 1.2); line(12, 18, 17, 15, '#ff8a20', 1.2); line(17, 15, 24, 18, '#ffb040', 1);
                for (const sx of [7, 12, 17]) poly([[sx, 12], [sx + 2, 8], [sx + 4, 12]], '#1a1416');
            }
            r(27, 6, 2, 2, lk === 'magma_dragon' ? '#ff5010' : '#ffd030'); r(35, 10, 1, 1, '#000');
            poly([[36, 11], [42, 9], [41, 13]], '#ff9020');
            break;
        }
        case 'scorpion':
            c = '#a8742e';
            for (let i = 0; i < 3; i++) {
                line(10 + i * 4, 24, 7 + i * 4, 29, darken(c, 0.3), 1.5);
                line(12 + i * 4, 24, 15 + i * 4, 29, darken(c, 0.3), 1.5);
            }
            r(6, 19, 18, 6, c); r(6, 23, 18, 2, darken(c, 0.25));
            // Cola curvada sobre el lomo con el aguijón
            line(7, 20, 3, 14, c, 3); line(3, 14, 5, 7, c, 3); line(5, 7, 11, 5, c, 2.5);
            poly([[11, 3], [15, 6], [11, 7]], '#3a2010');
            // Pinzas
            line(23, 21, 27, 17, c, 2); line(23, 23, 28, 25, c, 2);
            poly([[26, 14], [31, 15], [28, 18]], darken(c, 0.15)); poly([[27, 23], [32, 25], [28, 27]], darken(c, 0.15));
            r(22, 19, 2, 2, '#000'); r(22, 22, 1.5, 1.5, '#000');
            break;
        case 'seahorse':
            c = '#f0a040';
            poly([[14, 4], [22, 6], [26, 10], [20, 11], [18, 14]], c);
            r(23, 8, 6, 3, darken(c, 0.15));
            poly([[13, 10], [20, 12], [21, 20], [17, 26], [12, 28], [10, 22], [12, 16]], c);
            for (let y = 13; y < 26; y += 3) r(13, y, 7, 1, darken(c, 0.2));
            poly([[12, 16], [6, 18], [11, 22]], '#f6d27a');
            line(12, 28, 16, 30, darken(c, 0.2), 2); line(16, 30, 18, 27, darken(c, 0.2), 2);
            r(19, 7, 2, 2, '#000');
            break;
        case 'jellyfish':
            c = 'rgba(220,150,240,0.9)';
            poly([[5, 16], [7, 8], [16, 4], [25, 8], [27, 16]], c);
            r(5, 15, 22, 3, darken('#dc96f0', 0.2));
            for (const tx of [8, 12, 16, 20, 24]) line(tx, 18, tx + (tx % 8 ? 1 : -1), 29, '#e8b8f8', 1.4);
            circle(12, 10, 1.5, '#fff'); circle(20, 10, 1.5, '#fff');
            break;
        case 'sea_turtle':
            c = '#6f9a4a';
            poly([[2, 14], [8, 10], [6, 16]], c); poly([[2, 26], [8, 22], [7, 27]], c);
            poly([[28, 14], [22, 10], [24, 16]], c); poly([[28, 26], [22, 22], [23, 27]], c);
            circle(15, 19, 9, '#7a5a32');
            poly([[11, 14], [19, 14], [21, 20], [15, 25], [9, 20]], lighten('#7a5a32', 0.15));
            circle(26, 19, 4, c); r(27, 17, 1.5, 1.5, '#000');
            break;
        case 'crab':
            c = '#d8482a';
            for (let i = 0; i < 3; i++) {
                line(9 - i, 22 + i, 3 - i, 27 + i, darken(c, 0.25), 1.6);
                line(23 + i, 22 + i, 29 + i, 27 + i, darken(c, 0.25), 1.6);
            }
            poly([[6, 22], [8, 15], [16, 13], [24, 15], [26, 22], [16, 25]], c);
            r(8, 21, 16, 2, darken(c, 0.2));
            line(9, 16, 5, 10, c, 2); line(23, 16, 27, 10, c, 2);
            circle(4, 8, 4, lighten(c, 0.1)); circle(28, 8, 4, lighten(c, 0.1));
            r(2, 6, 4, 1.5, darken(c, 0.4)); r(26, 6, 4, 1.5, darken(c, 0.4));
            line(13, 14, 13, 10, darken(c, 0.3), 1); line(19, 14, 19, 10, darken(c, 0.3), 1);
            circle(13, 9.5, 1.6, '#fff'); circle(19, 9.5, 1.6, '#fff');
            r(12.5, 9, 1, 1, '#000'); r(18.5, 9, 1, 1, '#000');
            break;
        case 'elemental':
            circle(16, 16, 14, 'rgba(128,217,255,0.35)');
            poly([[6, 28], [4, 16], [9, 18], [10, 4], [15, 12], [18, 0], [22, 12], [26, 6], [28, 28]], '#3fa7d6');
            poly([[10, 28], [11, 20], [16, 14], [21, 20], [22, 28]], '#bfe8ff');
            r(12, 18, 3, 3, '#fff'); r(18, 18, 3, 3, '#fff');
            break;
        case 'cave_golem':
            c = '#75716a';
            r(4, 10, 24, 14, c); r(4, 22, 24, 2, darken(c, 0.3));
            r(0, 12, 6, 12, darken(c, 0.15)); r(26, 12, 6, 12, darken(c, 0.15));
            r(7, 24, 7, 6, darken(c, 0.25)); r(18, 24, 7, 6, darken(c, 0.25));
            r(9, 1, 14, 10, lighten(c, 0.1));
            line(10, 14, 16, 19, darken(c, 0.45), 1); line(16, 19, 14, 23, darken(c, 0.45), 1);
            r(19, 14, 4, 3, '#6fb04a');
            r(11, 5, 3, 2, '#ff9020'); r(18, 5, 3, 2, '#ff9020');
            break;
        case 'skeleton': {
            const bone = '#e8e4d4';
            r(13, 4, 8, 4, bone);
            r(11, 2, 10, 9, bone); r(13, 9, 6, 3, bone);
            r(13, 5, 2, 3, '#000'); r(17, 5, 2, 3, '#000');
            r(15, 12, 2, 10, bone);
            for (let i = 0; i < 3; i++) r(11, 13 + i * 3, 10, 1.5, bone);
            r(8, 13, 2, 9, bone); r(22, 13, 2, 9, bone);
            r(12, 21, 8, 2, bone);
            r(12, 23, 2, 7, bone); r(18, 23, 2, 7, bone);
            r(24, 8, 2, 14, '#8a8070'); r(22, 20, 6, 2, '#5a4a3a');
            break;
        }
        // ── Animales no hostiles (mismo dibujo que NPCEntity.gd) ──
        case 'horse': {
            const [body, mane, patch] = HORSE_COATS[(variant | 0) % HORSE_COATS.length] || HORSE_COATS[0];
            c = body;
            poly([[5, 11], [0, 13], [1, 22], [4, 15]], mane);                // cola
            for (const lx of [5, 9, 18, 21]) r(lx, 19, 2.5, 10, darken(c, 0.25));
            for (const lx of [5, 9, 18, 21]) r(lx, 28, 2.5, 1.5, '#2a1a10');  // cascos
            r(4, 10, 20, 10, c); r(4, 17, 20, 3, darken(c, 0.2));
            if (patch) { r(6, 11, 6, 5, patch); r(15, 13, 5, 5, patch); r(22, 3, 4, 3, patch); } // manchas
            poly([[18, 11], [21, 3], [26, 3], [24, 13]], c);                // cuello
            r(22, 2, 6, 6, c); r(26, 5, 5, 4, lighten(body, 0.15));          // cabeza y hocico
            poly([[19, 4], [21, 1], [23, 2], [21, 12], [18, 12]], mane);     // crin
            r(23, 0, 2, 3, darken(c, 0.2));                                 // oreja
            r(25, 4, 1.5, 1.5, '#000');
            break;
        }
        case 'cow':
            c = '#f0ece4';
            r(2, 11, 3, 8, darken(c, 0.2));                                 // cola
            for (const lx of [4, 8, 17, 21]) r(lx, 21, 3, 8, darken(c, 0.15));
            r(3, 11, 22, 11, c); r(3, 19, 22, 3, darken(c, 0.12));
            r(7, 12, 6, 5, '#2a2a2a'); r(16, 15, 5, 4, '#2a2a2a'); r(4, 17, 3, 3, '#2a2a2a');
            r(13, 22, 5, 2, '#e8a0a8');                                     // ubre
            r(22, 8, 8, 9, c); r(26, 13, 6, 5, '#e8a0a8');                   // cabeza y morro
            r(22, 6, 2, 3, '#e0d8b0'); r(28, 6, 2, 3, '#e0d8b0');            // cuernos
            r(20, 9, 3, 2, '#2a2a2a');                                      // oreja
            r(26, 10, 2, 2, '#000'); r(29, 15, 1, 1, '#000');
            break;
        case 'sheep':
            c = '#f2efe6';
            for (const lx of [6, 10, 17, 21]) r(lx, 20, 2, 9, '#3a3030');
            for (const [cx, cy, cr] of [[7, 14, 5], [12, 11, 5], [18, 11, 5], [22, 15, 5], [10, 18, 5], [17, 18, 5]]) circle(cx, cy, cr, darken(c, 0.08));
            for (const [cx, cy, cr] of [[8, 13, 4], [13, 10, 4], [18, 10, 4], [21, 14, 4], [11, 17, 4], [17, 17, 4]]) circle(cx, cy, cr, c);
            r(23, 9, 7, 7, '#3a3030'); r(22, 10, 3, 2, '#3a3030');           // cabeza y oreja
            circle(25, 9, 3, c);                                            // tupé de lana
            r(26, 12, 2, 1.5, '#fff');
            break;
        case 'chicken':
            c = '#f5f2ea';
            line(13, 24, 12, 29, '#e0a020', 1.2); line(17, 24, 18, 29, '#e0a020', 1.2);
            r(10, 29, 4, 1, '#e0a020'); r(16, 29, 4, 1, '#e0a020');
            poly([[9, 19], [5, 12], [8, 13], [7, 9], [11, 15]], darken(c, 0.1));  // cola
            circle(15, 20, 6, c);
            poly([[12, 19], [18, 19], [15, 23]], darken(c, 0.12));            // ala
            circle(20, 13, 3.5, c);
            r(18.5, 8, 3, 3, '#d02020');                                    // cresta
            poly([[23, 12], [26, 13.5], [23, 15]], '#f0b020');                // pico
            r(20, 15.5, 2, 2.5, '#d02020');                                 // barbilla
            r(21, 12, 1.5, 1.5, '#000');
            break;
        case 'bird': {
            const [body, breast, beak] = BIRD_COLORS[(variant | 0) % BIRD_COLORS.length] || BIRD_COLORS[0];
            c = body;
            line(14, 26, 13, 29, '#c08040', 1); line(17, 26, 17, 29, '#c08040', 1);
            poly([[10, 21], [4, 19], [5, 23]], darken(c, 0.3));                // cola
            circle(14, 23, 4.5, c);
            r(11, 24, 7, 2.5, breast);                                      // pecho
            poly([[10, 20], [17, 19], [14, 25]], darken(c, 0.25));             // ala
            circle(19, 19, 3, c);
            poly([[21.5, 18], [24.5, 19.5], [21.5, 20.5]], beak);             // pico
            r(19.5, 18, 1.2, 1.2, '#000');
            break;
        }
        case 'worm':
            c = '#e08a8a';
            for (const [cx, cy] of [[7, 27], [10, 25.5], [13, 26.5], [16, 27.5], [19, 26.5], [22, 25]]) circle(cx, cy, 2.6, c);
            for (const sx of [9.5, 13, 16.5, 20]) r(sx, 24.5, 0.8, 4, darken(c, 0.2));
            circle(24.5, 23.5, 2.8, lighten('#e08a8a', 0.1));
            r(25, 22.5, 1.2, 1.2, '#000');
            break;
        default: // criatura genérica
            c = '#8a3030';
            r(4, 8, 24, 20, c); r(4, 24, 24, 4, darken(c, 0.4));
            r(4, 5, 4, 3, darken(c, 0.3)); r(24, 5, 4, 3, darken(c, 0.3));
            r(10, 13, 3, 3, red); r(19, 13, 3, 3, red);
    }
}

/** Dibuja el enemigo `lk` en un sprite de w×h (espacio lógico 32×32, anclado a los pies) */
export function paintEnemy(ctx, w, h, lk, variant = 0) {
    const creature = CREATURE_LOOKS.includes(lk) || !PERSON_COLORS[lk];
    const draw = c => (creature ? drawCreature(c, lk, variant) : drawPerson(c, lk));
    const b = measure(draw);
    const pad = 1; // margen para el contorno
    const want = FIT * (creature ? 1 : (PERSON_SCALE[lk] || 1));
    const s = (w / 32) * Math.min(want, 30 / (b.maxX - b.minX), 30 / (b.maxY - b.minY));
    ctx.save();
    ctx.translate(w / 2 - ((b.minX + b.maxX) / 2) * s, h - pad - b.maxY * s);
    ctx.scale(s, s);
    draw(ctx);
    ctx.restore();
}

export const GODOT_ENEMY_TYPES = [
    'goblin', 'skeleton', 'bandit', 'orc', 'troll', 'dragon', 'elemental', 'slime', 'wolf', 'spider',
    'bear', 'mountain_goat', 'cave_golem', 'ancient_guardian', 'mountain_troll', 'bat', 'cave_troll',
    'mountain_giant', 'demon', 'lion', 'great_dragon', 'monoloco',
    'scorpion', 'crab', 'wyrmling', 'magma_dragon',
    'horse', 'chicken', 'bird', 'worm', 'cow', 'sheep',
    'giant_lizard', 'majorera_goat', 'camel', 'tibicena', 'guayota',
    'seahorse', 'jellyfish', 'sea_turtle',
];

/** Sprites de todos los enemigos con aspecto Godot: { goblin: canvas, ... , enemy: genérico } */
export function generateGodotEnemySprites(TILE_SIZE) {
    const out = {};
    for (const t of GODOT_ENEMY_TYPES) {
        const size = Math.round(TILE_SIZE * (BIG_LOOKS[t] || 1));
        out[t] = createSprite(size, size, (ctx, w, h) => paintEnemy(ctx, w, h, t));
    }
    out.enemy = createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => paintEnemy(ctx, w, h, 'monster'));
    return out;
}

const variantCache = new Map();
/**
 * Sprite de una variante (pelaje de caballo, color de pájaro). Variante 0 o dibujo sin variantes:
 * null (usar el sprite normal). Se cachea por look, variante y tamaño.
 */
export function getVariantEnemySprite(lk, variant, TILE_SIZE) {
    const n = VARIANT_LOOKS[lk];
    if (!n || !Number.isInteger(variant)) return null;
    const v = ((variant % n) + n) % n;
    if (v === 0) return null;
    const key = `${lk}#${v}@${TILE_SIZE}`;
    if (!variantCache.has(key)) {
        const size = Math.round(TILE_SIZE * (BIG_LOOKS[lk] || 1));
        variantCache.set(key, createSprite(size, size, (ctx, w, h) => paintEnemy(ctx, w, h, lk, v)));
    }
    return variantCache.get(key);
}
