/**
 * CozyItems.js
 * Iconos de objetos (inventario, tienda y objetos en el suelo) en el mismo
 * estilo "cozy pixel art" que el mapa: rejilla de 16×16 píxeles artísticos,
 * contorno oscuro, luz arriba-izquierda y sombra abajo-derecha.
 *
 * Cada icono se describe con una forma ASCII (un carácter por píxel) y una
 * paleta que traduce cada letra a un color. Las variantes (hacha de hierro,
 * libros de cada color...) reutilizan la forma con otra paleta.
 * Se generan bajo demanda y se cachean por tipo de objeto.
 */

import { createSprite } from './SpriteCore.js';
import { ITEM_TYPES } from '../../systems/ItemTypes.js';

const ART = 16;
const OUTLINE = '#2b211d';

// ── Formas (16×16, '.' = transparente) ─────────────────────────────────────

export const ITEM_SHAPES = {
    // Accesorios únicos (js/systems/Accessories.js)
    ring: [
        '................',
        '................',
        '................',
        '.......NN.......',
        '......NggN......',
        '.......NN.......',
        '.....llllll.....',
        '....ll....ll....',
        '...lm......md...',
        '...lm......md...',
        '...mm......dd...',
        '....md....dd....',
        '.....dddddd.....',
        '................',
        '................',
        '................',
    ],
    amulet: [
        '................',
        '...l........l...',
        '...l........l...',
        '....l......l....',
        '....m......m....',
        '.....m....m.....',
        '......m..m......',
        '.......mm.......',
        '......llll......',
        '.....lggggd.....',
        '.....lgNggd.....',
        '.....lggggd.....',
        '......dddd......',
        '................',
        '................',
        '................',
    ],
    belt: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        'llllllNNNNllllll',
        'mmmmmmNggNmmmmmm',
        'mmmmmmNggNmmmmmm',
        'ddddddNNNNdddddd',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    potion: [
        '................',
        '................',
        '......kkkk......',
        '......kKKk......',
        '.......gg.......',
        '.......gg.......',
        '.....gmmmmg.....',
        '....gwgggggd....',
        '...gwllmmmmmd...',
        '...mwlmmmmmmd...',
        '...mmlmmmmddd...',
        '...mmmmmmdddd...',
        '....mmmmmmdd....',
        '.....dddddd.....',
        '................',
        '................',
    ],
    sword: [
        '................',
        '.............ss.',
        '............sbs.',
        '...........sbs..',
        '..........sbs...',
        '.........sbs....',
        '........sbs.....',
        '.......sbs......',
        '..g...sbs.......',
        '..gg.sbs........',
        '...ggbs.........',
        '....hgg.........',
        '...hh.gg........',
        '..pp............',
        '..pp............',
        '................',
    ],
    bow: [
        '................',
        '....wW..........',
        '....SwW.........',
        '....S.wW........',
        '....S..wW.......',
        '....S...wW......',
        '....S...wW......',
        '....S....gg.....',
        '....S....gg.....',
        '....S...wW......',
        '....S...wW......',
        '....S..wW.......',
        '....S.wW........',
        '....SwW.........',
        '....wW..........',
        '................',
    ],
    arrow: [
        '................',
        '................',
        '..........ttt...',
        '..........Ttt...',
        '.........s.Tt...',
        '........s.......',
        '.......s........',
        '......s.........',
        '.....s..........',
        '....s...........',
        '.ffs............',
        '.fFF............',
        '..ff............',
        '................',
        '................',
        '................',
    ],
    shield: [
        '................',
        '..rrrrrrrrrrrr..',
        '..rllmmmmmmmmr..',
        '..rlmmmeemmmdr..',
        '..rlmmmeemmmdr..',
        '..rmmeeeeeemdr..',
        '..rmmeeeeeemdr..',
        '..rmmmmeemmmdr..',
        '...rmmmeemmdr...',
        '...rmmmeemmdr...',
        '....rmmmmmdr....',
        '.....rmmmdr.....',
        '......rmdr......',
        '.......rr.......',
        '................',
        '................',
    ],
    axe: [
        '................',
        '.........h......',
        '......bbbhh.....',
        '.....blllhh.....',
        '....blllmhh.....',
        '....bllmmhh.....',
        '....blmmmhh.....',
        '.....bmmbhh.....',
        '......bb.hh.....',
        '.........hh.....',
        '.........hh.....',
        '.........hh.....',
        '.........hh.....',
        '.........hh.....',
        '.........HH.....',
        '................',
    ],
    boat: [
        '................',
        '.......m........',
        '.......mss......',
        '.......msss.....',
        '.......mssss....',
        '.......msssss...',
        '.......msssss...',
        '.......mSSSSSS..',
        '.......m........',
        '.hhhhhhhhhhhhhh.',
        '.hllllllllllllh.',
        '..hlllllllllhh..',
        '..hddddddddddh..',
        '...hhhhhhhhhh...',
        '................',
        '................',
    ],
    horse: [
        '................',
        '..........kk....',
        '.........kmmk...',
        '........kmmmmm..',
        '.......kmmmmemm.',
        '......kkmmmmmmmn',
        '.....kkmmm..mmn.',
        '..mmmmmmmm......',
        '.mmmmmmmmm......',
        'kmssssssmm......',
        'k.mmmmmmmm......',
        '..mm.dd..mm.....',
        '..m..d...m......',
        '..d..d...d......',
        '..h..h...h......',
        '................',
    ],
    seahorse: [
        '................',
        '......dd........',
        '.....dmmm.......',
        '.....mmmmmssss..',
        '.....mmemm......',
        '......mmm.......',
        '.....fmmmm......',
        '....ffmmmmm.....',
        '....ffmdmmm.....',
        '.....fmmmmm.....',
        '......mdmmm.....',
        '.......mmmm.....',
        '........mmm.....',
        '......dd.mm.....',
        '.....d..mm......',
        '......ddd.......',
    ],
    lute: [
        '................',
        '...........kk...',
        '..........kNk...',
        '.........kNk....',
        '........knk.....',
        '.......knk......',
        '.....kkkk.......',
        '...kkmmmmk......',
        '..kmmmllmmk.....',
        '..kmmlddlmk.....',
        '.kmmmlddlmmk....',
        '.kmmmmllmmmk....',
        '.kdmmmmmmmdk....',
        '..kddmmmddk.....',
        '...kkkkkkk......',
        '................',
    ],
    saw: [
        '................',
        '................',
        '..........hhhh..',
        '.bbbbbbbbbhH.hh.',
        '.blllllllmh..hh.',
        '.blllllllmh..hh.',
        '.bmmmmmmmmh..hh.',
        '.bmmmmmmmmhhhhh.',
        '.bdddddddddHHH..',
        '.bd.d.d.d.dh....',
        '..d.d.d.d.d.....',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    pickaxe: [
        '................',
        '................',
        '.....bbbbbb.....',
        '...bllllllllb...',
        '..blmmmbbmmmmb..',
        '.blmb..jh..bmmb.',
        '.bb....jh....bb.',
        '.......jh.......',
        '.......jh.......',
        '.......jh.......',
        '.......jh.......',
        '.......hH.......',
        '.......hH.......',
        '.......HH.......',
        '................',
        '................',
    ],
    fishingRod: [
        '................',
        '.............r..',
        '............r.l.',
        '...........r..l.',
        '..........r...l.',
        '.........r....l.',
        '........r.....l.',
        '.......r......l.',
        '......r.......l.',
        '.....r.......kl.',
        '....g........kk.',
        '...gg...........',
        '..gg............',
        '..g.............',
        '................',
        '................',
    ],
    log: [
        '................',
        '................',
        '................',
        '................',
        '..bbbbbbbbbrrr..',
        '.bllllllllrcccr.',
        '.bmmmmmmmmrcRcr.',
        '.bmmmmmmmmrcccr.',
        '.bddddddddrcccr.',
        '..bbbbbbbbbrrr..',
        '....bbbbbbbbbrrr',
        '...bllllllllrcc.',
        '...bmmmmmmmmrcc.',
        '...bddddddddrcc.',
        '....bbbbbbbbbrr.',
        '................',
    ],
    ingot: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '....NNNNNNNN....',
        '...NllllllllN...',
        '..llllllllllld..',
        '.mmmmmmmmmmmmdd.',
        '.mmNmmmmmmmmmdd.',
        '.mmmmmmmmmmmmd..',
        '.dddddddddddd...',
        '................',
        '................',
        '................',
        '................',
    ],
    ore: [
        '................',
        '................',
        '................',
        '................',
        '......llmm......',
        '....llmnnmmm....',
        '...llmNnnmmdd...',
        '...lmmnnlmNnd...',
        '..lmmmllmmnndd..',
        '..mmNnmmmmnddd..',
        '..dnnmdddddddd..',
        '...dddddddddd...',
        '................',
        '................',
        '................',
        '................',
    ],
    fang: [
        '................',
        '................',
        '.....oooooo.....',
        '....owwwwwwo....',
        '....owWWwwgo....',
        '.....owWwwgo....',
        '.....owWwwgo....',
        '......owwwgo....',
        '......owwgo.....',
        '.......owgo.....',
        '.......owgo.....',
        '........ogo.....',
        '........oo......',
        '................',
        '................',
        '................',
    ],
    wool: [
        '................',
        '................',
        '................',
        '......wwww......',
        '....wwWWwwww....',
        '...wWWwwwwwwg...',
        '..wWwwwwwwwwgg..',
        '..wwwwwwwwwwgg..',
        '..gwwwwwwwwggg..',
        '...ggwwwwwggg...',
        '....gggggggg....',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    fish: [
        '................',
        '................',
        '................',
        '................',
        '.....mmmmm...tt.',
        '...mmllllmm.tt..',
        '..mlelllllmmtt..',
        '..mllllllllmt...',
        '..mddmmmmmmmtt..',
        '...mmddddmm.tt..',
        '.....mmmmm...tt.',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    spellBook: [
        '................',
        '................',
        '...pcccccccc....',
        '...pclllllllc...',
        '...pclleeeelcd..',
        '...pclelllelcd..',
        '...pclleeeelcd..',
        '...pcllllllccd..',
        '...pcccccccccd..',
        '...pwwwwwwwwwd..',
        '...pdddddddddd..',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    scroll: [
        '................',
        '................',
        '..rrrrrrrrrrrr..',
        '...pppppppppp...',
        '...pLLLLLLLLp...',
        '...pppppppppp...',
        '...pLLLLLLppp...',
        '...pppppppppp...',
        '...pLLLLLLLLp...',
        '...pppppppssp...',
        '...pLLLLppssp...',
        '...pppppppppp...',
        '..rrrrrrrrrrrr..',
        '................',
        '................',
        '................',
    ],
    armor: [
        '................',
        '................',
        '...mm......mm...',
        '..mllm....mlmd..',
        '..mllmmmmmmmmd..',
        '..mmllllllmmmd..',
        '...mlllllmmmd...',
        '...mllleemmmd...',
        '...mllleemmmd...',
        '...mlllllmmmd...',
        '...mmmmmmmmmd...',
        '...bbbbbbbbbb...',
        '...mmmmmmmmmd...',
        '...dddddddddd...',
        '................',
        '................',
    ],
    robe: [
        '................',
        '................',
        '....mm....mm....',
        '...mllm..mlmd...',
        '...mllmmmmmmd...',
        '...mlllemmmmd...',
        '...mllleemmmd...',
        '...bbbbbbbbbb...',
        '...mlllmmmmmd...',
        '..mllllmmmmmmd..',
        '..mlllmmmmmmmd..',
        '.mllllmmmmmmmmd.',
        '.mlllmmmmmmmmmd.',
        '.dddddddddddddd.',
        '................',
        '................',
    ],
    helmet: [
        '................',
        '................',
        '................',
        '.......e........',
        '.....mmmmmm.....',
        '....mllllmmd....',
        '...mllllmmmmd...',
        '...mlllmmmmmd...',
        '...mmmmmmmmmd...',
        '...mvvvvvvvvd...',
        '...mmmmmmmmmd...',
        '...mmm....mmd...',
        '...mmm....mmd...',
        '...ddd....ddd...',
        '................',
        '................',
    ],
    cap: [
        '................',
        '................',
        '................',
        '................',
        '.....mmmmmm.....',
        '....mllllmmd....',
        '...mllllmmmmd...',
        '...mlllmmmmmd...',
        '...mmmmmmmmmd...',
        '..bbbbbbbbbbbb..',
        '..mm........dd..',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
    hood: [
        '................',
        '................',
        '.......mm.......',
        '......mllm......',
        '.....mllmmd.....',
        '....mllmmmmd....',
        '...mllmmmmmmd...',
        '...mlmssssmmd...',
        '...mlsssssmmd...',
        '...mmssssssmd...',
        '..mmmssssssmmd..',
        '..mmmmmmmmmmmd..',
        '..dddddddddddd..',
        '................',
        '................',
        '................',
    ],
    // ── Civilizaciones de Calima ──
    // Antorcha: palo inclinado con llama arriba (f/F/y = llama, w/W = madera, b = atadura)
    torch: [
        '..........y.....',
        '.........yFy....',
        '........yFFFy...',
        '.......fFFyFf...',
        '.......fFyyFf...',
        '........ffff....',
        '........bbbb....',
        '.......wwbW.....',
        '......wwW.......',
        '.....wwW........',
        '....wwW.........',
        '...wwW..........',
        '..wwW...........',
        '.wwW............',
        '.ww.............',
        '................',
    ],
    // Hada: cuerpo luminoso con dos pares de alas (g/G = brillo, a/A = alas)
    fairy: [
        '................',
        '..aaa......aaa..',
        '.aAAAa....aAAAa.',
        '.aAAAAa..aAAAAa.',
        '..aAAAAggAAAAa..',
        '...aAAgGGgAAa...',
        '....aagGGgaa....',
        '......gGGg......',
        '....aagGGgaa....',
        '...aAAagggAAa...',
        '...aAAa..aAAa...',
        '....aa....aa....',
        '.......gg.......',
        '................',
        '................',
        '................',
    ],
    // 🪶 Alas de pardela: par de alas abiertas, lomo pardo (l/m/d) y plumas
    // remeras blancas (w/W, sombra g) unidas por una correa dorada (k/K)
    wings: [
        '................',
        '.ll..........ll.',
        '.lml........lmd.',
        '.lmml......lmmd.',
        '..lmml....lmmd..',
        '..lmmmlKKlmmmd..',
        '..wlmmmkkmmmdg..',
        '..wwmmmkkmmmgg..',
        '..wWwwmkkmwwwg..',
        '...wWw.kk.wwg...',
        '...w.w....w.g...',
        '...w.w....w.g...',
        '....w......g....',
        '................',
        '................',
        '................',
    ],
    club: [
        '................',
        '...........kkk..',
        '..........kllmk.',
        '.........kllmmk.',
        '.........klmmmd.',
        '........kmmmdd..',
        '.......mmmdd....',
        '......mmdd......',
        '.....mmd........',
        '....mmd.........',
        '...hhd..........',
        '..hhh...........',
        '.hhh............',
        '.pp.............',
        '................',
        '................',
    ],
    spear: [
        '.............tt.',
        '............tTt.',
        '...........tTt..',
        '..........tTt...',
        '.........bb.....',
        '........bb......',
        '.......ss.......',
        '......ss........',
        '.....ss.........',
        '....ss..........',
        '...ss...........',
        '..ss............',
        '.ss.............',
        'ss..............',
        '................',
        '................',
    ],
    trident: [
        '..t....t....t...',
        '..tT...tT...tT..',
        '..tT...tT...tT..',
        '..tT...tT...tT..',
        '..tTTTTTTTTTTT..',
        '.....TTTTTT.....',
        '.......ee.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '.......sS.......',
        '................',
    ],
    amphora: [
        '................',
        '......kkkk......',
        '.......nn.......',
        '....hhnnnnhh....',
        '...h..nnnn..h...',
        '...lllllmmmmmd..',
        '...lllllmmmmmd..',
        '...bbbbbbbbbbb..',
        '...llllmmmmmmd..',
        '....lllmmmmmd...',
        '.....llmmmmd....',
        '......lmmmd.....',
        '.......md.......',
        '.......dd.......',
        '................',
        '................',
    ],
    // Navidad: gorro de Papá Noel (w = piel blanca) y gorro de elfo (e = cascabel)
    santaHat: [
        '................',
        '................',
        '..........ww....',
        '.........wwww...',
        '.......mmdww....',
        '......mlmd......',
        '.....mllmmd.....',
        '....mllmmmmd....',
        '...mllmmmmmmd...',
        '...mlmmmmmmmd...',
        '..wwwwwwwwwwww..',
        '..wwwwwwwwwwww..',
        '................',
        '................',
        '................',
        '................',
    ],
    elfHat: [
        '................',
        '.............e..',
        '............ee..',
        '...........md...',
        '..........mmd...',
        '.........mlmd...',
        '........mllmd...',
        '.......mllmmd...',
        '......mllmmmd...',
        '.....mllmmmmd...',
        '....mllmmmmmmd..',
        '...bbbbbbbbbbbb.',
        '...bbbbbbbbbbbb.',
        '................',
        '................',
        '................',
    ],
    featherCap: [
        '....F...F...F...',
        '....fF..fF..fF..',
        '.....fF.fF.fF...',
        '......f.fF.f....',
        '.....mmmmmm.....',
        '....mllllmmd....',
        '...mllllmmmmd...',
        '...mlllmmmmmd...',
        '...mmmmmmmmmd...',
        '..bbbbbbbbbbbb..',
        '..mm........dd..',
        '................',
        '................',
        '................',
        '................',
        '................',
    ],
};

// ── Paletas ────────────────────────────────────────────────────────────────

const potion = (d, m, l) => ({ k: '#a0703c', K: '#6e4526', g: '#cfe3ea', d, m, l, w: '#ffffff' });
const book = (c, l, d) => ({ p: '#4a3428', c, l, d, e: '#f2d36b', w: '#f4ecd2' });
const metal = { l: '#e2e3dc', m: '#a3a6a0', d: '#6e716c', b: '#4a4d52' };
const iron = { l: '#c9d2dc', m: '#8794a3', d: '#58626e', b: '#3c444e' };
const gold = { l: '#fff1a0', m: '#e0a526', d: '#a8741a', b: '#7a5212' };
const leather = { l: '#c99a5e', m: '#a9763f', d: '#7a5129', b: '#5a3a1e' };
const stone = { l: '#c9cbc4', m: '#a3a6a0', d: '#7c7f7a' };
const handle = { h: '#a9763f', H: '#6e4526' };

/** Por tipo de objeto: [forma, paleta] */
export const ITEM_ICONS = {
    SPELLBOOK_MAGIC_ARROW: ['spellBook', book('#8a5a3a', '#b07a4e', '#3a2a20')],
    SPELLBOOK_FIREBALL: ['spellBook', book('#b8343a', '#e05a52', '#5a1a1e')],
    SPELLBOOK_HEAL_WOUNDS: ['spellBook', book('#3f8f4a', '#6fbf62', '#1e4a24')],
    SPELLBOOK_PARALYZE: ['spellBook', book('#3a6bb8', '#6a9be0', '#1c345a')],
    SPELLBOOK_STRENGTHEN: ['spellBook', book('#d0782a', '#f0a050', '#6a3a12')],
    SPELLBOOK_ANTIDOTE: ['spellBook', book('#6a4a9a', '#9a78c8', '#2e1e48')],
    SPELLBOOK_HEAL_ANIMAL: ['spellBook', book('#7a9a3a', '#a8c860', '#36481a')],
    SPELLBOOK_EMPOWER_ANIMAL: ['spellBook', book('#a8741e', '#d8a848', '#5a3a0e')],
    SCROLL_LIGHTNING: ['scroll', { r: '#8a5a32', p: '#f4e6b8', L: '#a08f7c', s: '#f2d36b' }],
    SCROLL_POISON: ['scroll', { r: '#8a5a32', p: '#f4e6b8', L: '#a08f7c', s: '#6fb04f' }],
    POTION_RED: ['potion', potion('#8a1c22', '#d8343a', '#f08a8f')],
    POTION_BLUE: ['potion', potion('#1c3f8a', '#3a78d8', '#8db8ec')],
    POTION_GREEN: ['potion', potion('#245a24', '#4f9a3e', '#a6d67e')],
    ARROW: ['arrow', { s: '#a9763f', t: '#c9cbc4', T: '#7c7f7a', f: '#e05a52', F: '#f4f1de' }],
    AXE: ['axe', { ...stone, b: '#4a4d52', ...handle }],
    AXE_IRON: ['axe', { ...iron, ...handle }],
    PICKAXE: ['pickaxe', { ...stone, b: '#4a4d52', ...handle, j: '#c69155' }],
    PICKAXE_IRON: ['pickaxe', { ...iron, ...handle, j: '#c69155' }],
    CARPENTER_SAW: ['saw', { ...iron, ...handle }],
    SEAHORSE: ['seahorse', { m: '#f0a040', d: '#b8702a', s: '#d88a34', f: '#f6d27a', e: '#1a1210' }],
    HORSE: ['horse', { m: '#8a5a33', d: '#6e4526', k: '#3a2416', s: '#c9a24a', n: '#d9b38c', e: '#1a1210', h: '#4a3428' }],
    LUTE: ['lute', { m: '#c99a5e', d: '#8a6038', k: '#3e2a18', l: '#6e4526', n: '#553820', N: '#f2d36b' }],
    BOAT: ['boat', { m: '#6e4526', s: '#f4f1de', S: '#c9c3a8', h: '#5a3c22', l: '#a9763f', d: '#8a6038' }],
    CARAVEL: ['boat', { m: '#8a6038', s: '#f4f1de', S: '#d8343a', h: '#6e4526', l: '#c99a5e', d: '#a9763f' }],
    NAO: ['boat', { m: '#553820', s: '#e8d8a8', S: '#3a78d8', h: '#3e2a18', l: '#8a6038', d: '#6e4a2a' }],
    PIRATE_SHIP: ['boat', { m: '#2c2830', s: '#17141a', S: '#f4f1de', h: '#17141a', l: '#5e5662', d: '#433d47' }],
    FISHING_ROD: ['fishingRod', { r: '#a9763f', g: '#6e4526', l: '#e2e3dc', k: '#a3a6a0' }],
    FISHING_ROD_GOOD: ['fishingRod', { r: '#c99a5e', g: '#b8343a', l: '#f4f1de', k: '#f2d36b' }],
    WOOD: ['log', { b: '#5a3c22', l: '#a9763f', m: '#8a6038', d: '#6e4526', r: '#c99a5e', c: '#e8c98f', R: '#a9763f' }],
    OAK_WOOD: ['log', { b: '#3e2a18', l: '#8a6038', m: '#6e4a2a', d: '#553820', r: '#a9763f', c: '#c99a5e', R: '#8a6038' }],
    ELVEN_WOOD: ['log', { b: '#4a6a5a', l: '#d8ecd0', m: '#b0d0b0', d: '#86a88a', r: '#e8f4e0', c: '#f8fff0', R: '#9fd8c9' }],
    IRON_ORE: ['ore', { ...stone, n: '#b0643e', N: '#f4c39a' }],
    COAL: ['ore', { l: '#5e5662', m: '#2c2830', d: '#17141a', n: '#433d47', N: '#7a7280' }],
    SILVER_ORE: ['ore', { ...stone, n: '#dbe4ee', N: '#ffffff' }],
    GOLD_ORE: ['ore', { ...stone, n: '#e0a526', N: '#fff6b0' }],
    IRON_INGOT: ['ingot', { l: '#b8bec6', m: '#878e98', d: '#565c66', N: '#e8ecf0' }],
    SILVER_INGOT: ['ingot', { l: '#eef3f8', m: '#c9d2dc', d: '#8794a3', N: '#ffffff' }],
    GOLD_INGOT: ['ingot', { l: '#f6d860', m: '#e0a526', d: '#a8701a', N: '#fff6b0' }],
    LEATHER: ['ingot', { l: '#c48a52', m: '#9a6234', d: '#6e4222', N: '#e0b07a' }],
    WOOL: ['wool', { w: '#f4f1de', W: '#ffffff', g: '#c8c2ae' }],
    SLIME_GEL: ['wool', { w: '#6fd06a', W: '#c8f4b0', g: '#3f9a4a' }],
    BAT_WING: ['wool', { w: '#5e4a6e', W: '#8a7a9a', g: '#2c2236' }],
    PELT: ['wool', { w: '#a9763f', W: '#c99a5e', g: '#6e4526' }],
    SPIDER_SILK: ['wool', { w: '#e8e8f0', W: '#ffffff', g: '#a8a8bc' }],
    GOBLIN_EAR: ['wool', { w: '#7fae4a', W: '#a8d070', g: '#4f7a2a' }],
    TROLL_HIDE: ['wool', { w: '#6e6a4a', W: '#9a9670', g: '#45422c' }],
    FANG: ['fang', { o: '#5a4a3a', w: '#f4f1de', W: '#ffffff', g: '#c8c2ae' }],
    STONE_CORE: ['ore', { ...stone, n: '#5ad0e0', N: '#d0fbff' }],
    DRAGON_SCALE: ['ore', { l: '#d86a4a', m: '#b8343a', d: '#6e1a1e', n: '#e0a526', N: '#fff6b0' }],
    FISH: ['fish', { m: '#5f8fb0', l: '#a9cfe0', d: '#3f6a8a', e: '#1b1828', t: '#4a7896' }],
    FISH_BIG: ['fish', { m: '#4f7f5a', l: '#9fc8a0', d: '#2f5a3a', e: '#1b1828', t: '#3f6a48' }],
    FISH_RARE: ['fish', { m: '#8a5ab8', l: '#c3a6d8', d: '#5a3a8a', e: '#1b1828', t: '#d9566b' }],
    GOFIO: ['wool', { w: '#c8a26a', W: '#e8cf9a', g: '#8a6a3e' }],
    PAPAS_MOJO: ['ore', { l: '#d8b070', m: '#a8804a', d: '#5a3e22', n: '#c8322a', N: '#f07050' }],
    QUESO_MAJORERO: ['ore', { l: '#fff4c8', m: '#f0d880', d: '#b89a48', n: '#e8c060', N: '#fffbe8' }],
    FISH_COOKED: ['fish', { m: '#b8743a', l: '#e0a96a', d: '#6e4526', e: '#1b1828', t: '#8a5129' }],
    FISH_BIG_COOKED: ['fish', { m: '#a8632e', l: '#d89a5a', d: '#5a3a1e', e: '#1b1828', t: '#7a4a22' }],
    FISH_RARE_COOKED: ['fish', { m: '#c0502e', l: '#f0a070', d: '#6e2a1a', e: '#1b1828', t: '#e0a526' }],
    FISH_GOLDEN: ['fish', { m: '#e0a526', l: '#fff1a0', d: '#a8741a', e: '#5a3a12', t: '#f8d34a' }],
    SWORD: ['sword', { s: '#e2e3dc', b: '#a3a6a0', g: '#a9763f', h: '#6e4526', p: '#a9763f' }],
    SWORD_IRON: ['sword', { s: '#dbe4ee', b: '#8794a3', g: '#e0a526', h: '#5a3a8a', p: '#e0a526' }],
    BOW: ['bow', { w: '#a9763f', W: '#6e4526', S: '#f4f1de', g: '#5a3c22' }],
    BOW_ELVEN: ['bow', { w: '#d8ecd0', W: '#6fb04f', S: '#fff6b0', g: '#e0a526' }],
    SHIELD: ['shield', { r: '#6e4526', l: '#c99a5e', m: '#a9763f', d: '#7a5129', e: '#e0a526' }],
    SHIELD_IRON: ['shield', { r: '#3c444e', l: '#c9d2dc', m: '#8794a3', d: '#58626e', e: '#3a6bb8' }],
    ARMOR_LEATHER: ['armor', { ...leather, e: '#c99a5e' }],
    ARMOR_PLATE: ['armor', { ...metal, e: '#c9cbc4' }],
    ARMOR_PLATE_GOLD: ['armor', { ...gold, e: '#b8343a' }],
    ROBE_MAGE: ['robe', { l: '#a9cff0', m: '#6a9be0', d: '#3a6bb8', b: '#e0a526', e: '#f2d36b' }],
    HELMET_LEATHER: ['cap', { ...leather }],
    HELMET_FULL: ['helmet', { ...metal, v: '#2e2d33', e: '#b8343a' }],
    HELMET_GOLD: ['helmet', { ...gold, v: '#2e2d33', e: '#3a6bb8' }],
    HOOD_MAGE: ['hood', { l: '#8a7ac8', m: '#5a4a9a', d: '#3a2e6a', s: '#1b1828' }],
    SCIMITAR: ['sword', { s: '#f4f1de', b: '#c9a86a', g: '#e0a526', h: '#b8343a', p: '#e0a526' }],
    SHIELD_BRONZE: ['shield', { r: '#6e4526', l: '#f0c27a', m: '#c98a3e', d: '#8a5a22', e: '#3a8a7a' }],
    TURBAN_DESERT: ['hood', { l: '#f8ecd0', m: '#e0c898', d: '#b89a62', s: '#5a3a22' }],
    ROBE_DESERT: ['robe', { l: '#f0dcb0', m: '#d8b878', d: '#a8844a', b: '#b8343a', e: '#e0a526' }],
    BOW_LONG_ELVEN: ['bow', { w: '#f4f1de', W: '#3a8a5a', S: '#d0fbff', g: '#c9d2dc' }],
    CLOAK_ELVEN: ['robe', { l: '#9fd8a0', m: '#4f9f5a', d: '#2f5a3a', b: '#c9d2dc', e: '#e0f0e0' }],
    CIRCLET_ELVEN: ['cap', { l: '#f4f6f8', m: '#c9d2dc', d: '#8794a3', b: '#5ad0e0' }],
    // Civilizaciones de Calima
    TEZEZE_MAHO: ['club', { l: '#c99a5e', m: '#8a6038', d: '#5a3c22', k: '#3e2a18', h: '#d8c8a0', p: '#6e4526' }],
    PELLICO_MAHO: ['robe', { l: '#e8dcc0', m: '#b89a6a', d: '#7a5f3a', b: '#5a3a1e', e: '#f4f1de' }],
    BONETE_MAHO: ['featherCap', { l: '#c99a5e', m: '#9a6a3a', d: '#6e4526', b: '#f4f1de', f: '#f4f1de', F: '#4a4a52' }],
    BANOT_GUANCHE: ['spear', { s: '#c99a5e', t: '#7a5129', T: '#4a3428', b: '#c8b890' }],
    TAMARCO_MENCEY: ['robe', { l: '#d8a870', m: '#a9763f', d: '#6e4526', b: '#b8343a', e: '#e0a526' }],
    TARJA_DRAGO: ['shield', { r: '#4a2e20', l: '#c9785a', m: '#9a4a32', d: '#6e2e22', e: '#d8343a' }],
    ESPADA_CASTELLANA: ['sword', { s: '#f0f4f8', b: '#9aa6b4', g: '#c9a24a', h: '#8a2a2a', p: '#c9a24a' }],
    COTA_CASTELLANA: ['armor', { l: '#d0d6dc', m: '#9aa3ad', d: '#5e6670', b: '#6e4526', e: '#c8343a' }],
    CELADA_CASTELLANA: ['helmet', { l: '#e6ebf0', m: '#a8b0b8', d: '#6a727c', v: '#1e1d22', e: '#e0a526' }],
    TRIDENTE_ATLANTE: ['trident', { t: '#f0a070', T: '#c0603a', e: '#5ad0e0', s: '#3a8a9a', S: '#1f5a66' }],
    CORAZA_ORICALCO: ['armor', { l: '#f8c890', m: '#d8904a', d: '#a0582a', b: '#2f6f9a', e: '#5ad0e0' }],
    ELIXIR_ATLANTE: ['amphora', { k: '#3a6f9a', n: '#5a9fc8', h: '#2f5a7a', l: '#a9e0f0', m: '#5ab0d0', d: '#2f6f9a', b: '#e0c26a' }],
    JOPESH_TIRO: ['sword', { s: '#f0c27a', b: '#b8803a', g: '#7a2a6a', h: '#5a1e4a', p: '#e0a526' }],
    TUNICA_PURPURA: ['robe', { l: '#c07ad0', m: '#8a3a9a', d: '#5a1e6a', b: '#e0a526', e: '#f2d36b' }],
    ANFORA_GARUM: ['amphora', { k: '#8a4a2a', n: '#c8784a', h: '#7a3e22', l: '#e8a070', m: '#c06a3a', d: '#8a3e22', b: '#3a2418' }],
    ARCO_TEJO_BRETON: ['bow', { w: '#b06a3a', W: '#6e3a1e', S: '#e8dcb0', g: '#2f5a3a' }],
    BRIGANTINA_BRETONA: ['armor', { l: '#7a6a5a', m: '#4a3e36', d: '#3a302a', b: '#c9cbc4', e: '#f4f1de' }],
    HIDROMIEL_BRETON: ['potion', potion('#a8641a', '#e0a526', '#ffe08a')],
    FRANCISCA_FRANCA: ['axe', { l: '#e6edf5', m: '#a8b4c0', d: '#6a7684', b: '#3c444e', h: '#8a5a33', H: '#4a2f1e' }],
    LORIGA_FRANCA: ['armor', { l: '#c3cad2', m: '#8a96a3', d: '#545e6a', b: '#7a5129', e: '#2f4fa8' }],
    ESCUDO_UMBO_FRANCO: ['shield', { r: '#3a2a1e', l: '#5a7ad0', m: '#2f4fa8', d: '#1f3478', e: '#c9d2dc' }],
    // Luces portátiles (de noche agrandan el halo del jugador, ver PlayerLight.js)
    // Navidad (objetos de temporada, ver tests/christmasItems.test.mjs)
    SANTA_SUIT: ['robe', { l: '#f0505a', m: '#c8262c', d: '#8a161c', b: '#f4f1de', e: '#ffd84a' }],
    SANTA_HAT: ['santaHat', { l: '#f0505a', m: '#c8262c', d: '#8a161c', w: '#f4f1de', b: '#f4f1de' }],
    ELF_TUNIC: ['armor', { l: '#6fd07a', m: '#2f9a45', d: '#1f6b30', b: '#c8262c', e: '#ffd84a' }],
    ELF_HAT: ['elfHat', { l: '#6fd07a', m: '#2f9a45', d: '#1f6b30', b: '#c8262c', e: '#ffd84a' }],
    CANDY_CANE: ['club', { l: '#ffffff', m: '#e8343c', d: '#a8161c', k: '#7a1016', h: '#f4f1de', p: '#2f9a45' }],
    TORCH: ['torch', { f: '#ff6a1f', F: '#ffc23e', y: '#fff3b0', w: '#8a5a33', W: '#5a3a1e', b: '#3a2a1a' }],
    SWORD_GLOW: ['sword', { s: '#b8ffe0', b: '#4ee0a0', g: '#2f8a6a', h: '#1f4a3e', p: '#7affc8' }],
    SPEAR_GLOW: ['spear', { s: '#e0b8ff', t: '#b06aff', T: '#6a2ab8', b: '#4a3a6a' }],
    ALAS: ['wings', { l: '#a88a6a', m: '#6e5440', d: '#4a3628', w: '#f4f1de', W: '#ffffff', g: '#b8b2a0', k: '#e0a526', K: '#fff6b0' }],
    FAIRY: ['fairy',{ g: '#fff6c0', G: '#ffffff', a: '#7ab8e0', A: '#d0f0ff' }],
};

// Forma y paleta por nombre de sprite antiguo (objetos sin entrada propia)
const ACCESSORY_ICONS = {
    ring: ['ring', { l: '#f6d860', m: '#e0a526', d: '#a8701a', N: '#fff6b0', g: '#e0453a' }],
    amulet: ['amulet', { l: '#d9d9e0', m: '#a9a9b8', d: '#3f6fb0', N: '#eaf6ff', g: '#5fa8f0' }],
    belt: ['belt', { l: '#a8714a', m: '#7a4b2e', d: '#4e2e1b', N: '#e0a526', g: '#5a3a20' }]
};

const BY_SPRITE = {
    potion: 'POTION_RED', potionBlue: 'POTION_BLUE', potionGreen: 'POTION_GREEN',
    arrow: 'ARROW', sword: 'SWORD', shield: 'SHIELD', bow: 'BOW', spellBook: 'SPELLBOOK_MAGIC_ARROW',
    scroll: 'SCROLL_LIGHTNING', axe: 'AXE', pickaxe: 'PICKAXE', wood: 'WOOD', oakWood: 'OAK_WOOD',
    elvenWood: 'ELVEN_WOOD', ironOre: 'IRON_ORE', coal: 'COAL', silverOre: 'SILVER_ORE', goldOre: 'GOLD_ORE',
    wool: 'WOOL', wings: 'ALAS', fishingRod: 'FISHING_ROD', fish: 'FISH', fishBig: 'FISH_BIG', fishRare: 'FISH_RARE',
    fishGolden: 'FISH_GOLDEN', armorLeather: 'ARMOR_LEATHER', armorPlate: 'ARMOR_PLATE',
    armorPlateGold: 'ARMOR_PLATE_GOLD', armorRobeLightBlue: 'ROBE_MAGE', helmetLight: 'HELMET_LEATHER',
    helmetFull: 'HELMET_FULL', helmetFullGold: 'HELMET_GOLD', helmetHood: 'HOOD_MAGE',
};

/** [forma, paleta] de un tipo de objeto, o null si no tiene icono cozy */
export function resolveItemIcon(itemType) {
    itemType = String(itemType ?? '').split('~')[0]; // objetos con rareza: icono del objeto base
    if (ITEM_ICONS[itemType]) return ITEM_ICONS[itemType];
    // Accesorios únicos (también los que añade la BD del servidor): icono según el hueco
    const acc = ITEM_TYPES[itemType];
    if (acc?.type === 'accessory' && ACCESSORY_ICONS[acc.slot]) return ACCESSORY_ICONS[acc.slot];
    const alias = BY_SPRITE[ITEM_TYPES[itemType]?.sprite];
    return alias ? ITEM_ICONS[alias] : null;
}

/**
 * Rejilla de colores (16×16) de un icono: forma + paleta + contorno oscuro
 * alrededor de todos los píxeles opacos.
 */
export function buildItemGrid(shapeName, palette) {
    return buildPixelGrid(ITEM_SHAPES[shapeName], palette);
}

/** Rejilla de colores a partir de una forma ASCII 16×16 y su paleta, con contorno */
export function buildPixelGrid(shape, palette) {
    const g = shape.map(row => [...row].map(ch => (ch === '.' ? null : palette[ch] || null)));
    const out = g.map(row => row.slice());
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (g[y][x]) continue;
        const near = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => g[y + dy]?.[x + dx]);
        if (near) out[y][x] = OUTLINE;
    }
    return out;
}

export function paintGrid(ctx, grid, x0, y0, size) {
    const px = size / ART;
    for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) {
        if (!grid[y][x]) continue;
        ctx.fillStyle = grid[y][x];
        ctx.fillRect(x0 + x * px, y0 + y * px, px, px);
    }
}

const iconCache = new Map();
const groundCache = new Map();
const urlCache = new Map();

/** Icono (canvas) de un tipo de objeto, o null si no tiene icono cozy */
export function getItemIcon(itemType, size = 32) {
    const key = `${itemType}@${size}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const def = resolveItemIcon(itemType);
    const sprite = def
        ? createSprite(size, size, ctx => paintGrid(ctx, buildItemGrid(def[0], def[1]), 0, 0, size))
        : null;
    iconCache.set(key, sprite);
    return sprite;
}

/**
 * Sprite para el suelo: el icono algo más pequeño, apoyado sobre una sombra
 * suave como la de las piedras y árboles del mapa.
 */
export function getItemGroundSprite(itemType, TILE_SIZE = 32) {
    const key = `${itemType}@${TILE_SIZE}`;
    if (groundCache.has(key)) return groundCache.get(key);
    const def = resolveItemIcon(itemType);
    let sprite = null;
    if (def) {
        const grid = buildItemGrid(def[0], def[1]);
        const px = Math.max(1, Math.round(TILE_SIZE * 0.75 / ART));
        const size = px * ART;
        const x0 = Math.round((TILE_SIZE - size) / 2);
        const y0 = TILE_SIZE - size - px;
        sprite = createSprite(TILE_SIZE, TILE_SIZE, ctx => {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath();
            if (ctx.ellipse) ctx.ellipse(TILE_SIZE / 2, TILE_SIZE - px * 3, size * 0.38, px * 2, 0, 0, Math.PI * 2);
            ctx.fill();
            paintGrid(ctx, grid, x0, y0, size);
        });
    }
    groundCache.set(key, sprite);
    return sprite;
}

/** data URL del icono (para <img> en la interfaz HTML), o null */
export function getItemIconURL(itemType) {
    if (urlCache.has(itemType)) return urlCache.get(itemType);
    let url = null;
    try {
        url = getItemIcon(itemType)?.toDataURL?.() || null;
    } catch {
        url = null;
    }
    urlCache.set(itemType, url);
    return url;
}

/** Elemento <img> pixel-art del icono, o null si no hay icono */
export function createItemIconImg(itemType, className = 'item-sprite') {
    const url = getItemIconURL(itemType);
    if (!url) return null;
    const img = document.createElement('img');
    img.className = className;
    img.src = url;
    img.alt = ITEM_TYPES[itemType]?.name || itemType;
    img.draggable = false;
    return img;
}
