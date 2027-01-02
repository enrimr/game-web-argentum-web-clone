/**
 * RoundSprites.js — Estilo de la propuesta 5 (propuesta-sprites-5.html) en el juego:
 * personajes redondeados con volumen, contorno de color y caras con personalidad.
 *
 * El núcleo de dibujo (primitivas, catálogo SP, humanoides, criaturas, contorno) es
 * el mismo código de la propuesta; aquí se añade el puente con el juego:
 *   - roundSprite(def|id, dir): canvas con el dibujo y su anclaje (ax/ay) a la casilla
 *   - roundPlayerDef(appearance, equipmentIds): muñeco a partir de la apariencia y el equipo
 *   - generateRoundCharacterSprites / generateRoundWorldSprites: sprites del juego
 * Los canvas tienen `round = true` y `ax`/`ay`: se dibujan en (x - ax, y - ay) para que
 * los pies queden en la casilla aunque el dibujo la desborde (armas, sombreros, colas).
 */
/* eslint-disable */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function line(c, x0, y0, x1, y1, col) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy; c.fillStyle = col;
  for (;;) { c.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function disc(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
}

// ---------- Formas redondas ----------
function poly(c, pts, col) { c.fillStyle = col; const ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) { const yc = y + .5, xs = [];
    for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 <= yc) !== (y1 <= yc)) xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0)); }
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) c.fillRect(a, y, b - a, 1); } } }
function ell(c, cx, cy, rx, ry, col, y0, y1) {
  c.fillStyle = col; if (rx < .6 || ry < .6) { c.fillRect(Math.round(cx - .5), Math.round(cy - .5), 1, 1); return; }
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) { if (y < y0 || y > y1) continue;
    const t = (y + .5 - cy) / ry; if (Math.abs(t) > 1) continue; const w = rx * Math.sqrt(1 - t * t), l = cx - w, r = cx + w, a = Math.ceil(l), b = Math.floor(r);
    if (b > a) c.fillRect(a, y, b - a, 1);
    // bordes suavizados: el píxel del extremo se pinta con la parte que cubre, para que la curva se lea como curva
    const ga = c.globalAlpha, ca = a - l, cb = r - b;
    if (b >= a) { if (ca > .08) { c.globalAlpha = ga * ca; c.fillRect(a - 1, y, 1, 1); } if (cb > .08) { c.globalAlpha = ga * cb; c.fillRect(b, y, 1, 1); } }
    else if (r - l > .08) { c.globalAlpha = ga * Math.min(1, r - l); c.fillRect(Math.floor(l), y, 1, 1); }
    c.globalAlpha = ga; }
}
const TRI = new Map();
function tri(h) { let r = TRI.get(h); if (r) return r;
  const n = parseInt(h.slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255, x = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  r = ['#' + x(R * .56 + 6) + x(G * .54 + 8) + x(B * .64 + 26), h, '#' + x(R + (255 - R) * .4) + x(G + (246 - G) * .4) + x(B + (220 - B) * .4)]; TRI.set(h, r); return r; }
const dk = h => tri(h)[0], lt = h => tri(h)[2];
function ball(c, cx, cy, rx, ry, col) { const T = tri(col);
  ell(c, cx, cy, rx, ry, T[0]); ell(c, cx - rx * .12, cy - ry * .16, rx * .84, ry * .8, T[1]);
  if (rx >= 1.8) ell(c, cx - rx * .38, cy - ry * .46, Math.max(.6, rx * .3), Math.max(.6, ry * .22), T[2]); }
function pen(c, ox, oy, k) { const X = x => ox + x * k, Y = y => oy + y * k;
  return { k, c, ox, oy, at: (x, y) => [Math.round(X(x)), Math.round(Y(y))],
    b: (x, y, rx, ry, col) => ball(c, X(x), Y(y), rx * k, ry * k, col),
    e: (x, y, rx, ry, col, y0, y1) => ell(c, X(x), Y(y), rx * k, ry * k, col, y0 === undefined ? undefined : Y(y0), y1 === undefined ? undefined : Y(y1)),
    g: (pts, col) => poly(c, pts.map(([x, y]) => [X(x), Y(y)]), col),
    p: (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(X(x)), Math.round(Y(y)), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); },
    l: (x0, y0, x1, y1, col, t) => { line(c, X(x0), Y(y0), X(x1), Y(y1), col); if (t || k > 1.25) line(c, X(x0) + 1, Y(y0), X(x1) + 1, Y(y1), col); } }; }
function anims(anim, f) { let bob = 0, s = 0, af = -1;
  if (anim === 'idle') bob = f >= 2 ? 1 : 0; else if (anim === 'walk') { s = Math.sin((f + .35) / 6 * Math.PI * 2); bob = -.85 * (1 - Math.abs(s)); } else af = f;
  return { bob, s, af }; }

// ---------- Catálogo ----------
const H = o => Object.assign({ kind: 'hum', k: 1, skin: '#f0bf96', hair: '#5a3a2a', boot: '#5a3d2e', act: 'wave' }, o);
const Q4 = o => Object.assign({ kind: 'quad', g: 'ani', k: 1, brx: 7, bry: 4.6, L: 5, hr: 3.6, sn: 2.2, ear: 'point', hoof: '#3b2a22', lw: 1, neck: 1, hup: 0, tail: 'thin' }, o);
const SP = {
  warrior: H({ name: 'Guerrero', g: 'cls', act: 'slash', body: '#a63d40', belt: '#4a2f27', hat: 'helm', item: 'sword', shield: 1, plate: 1 }),
  mage: H({ name: 'Mago', g: 'cls', act: 'cast', fx: [111, 232, 255], body: '#3e4fb5', robe: 1, belt: '#d9a441', hat: 'wizard', hair: '#c9c3d6', beard: 1, item: 'staff', orb: '#9ff3ff', light: { x: 7, y: -24, r: 24, i: .6, c: [111, 232, 255] } }),
  archer: H({ name: 'Arquera', g: 'cls', act: 'shoot', body: '#3f8a52', belt: '#6b4a2b', hat: 'hood', hair: '#d98b3a', item: 'bow', fem: 1 }),
  cleric: H({ name: 'Clériga', g: 'cls', act: 'cast', fx: [255, 226, 138], body: '#ece6d4', robe: 1, belt: '#d9a441', hat: 'halo', hair: '#e8d08a', long: 1, item: 'mace', fem: 1 }),
  merchant: H({ name: 'Comerciante', g: 'npc', eyes: 'round', blush: 1, smile: 1, body: '#c9852e', belt: '#5a3a22', hat: 'cap', hatCol: '#9e3b2a', hair: '#3b2a22', bag: 1, item: 'coin' }),
  blacksmith: H({ name: 'Herrero', g: 'npc', act: 'slash', eyes: 'brow', k: 1.08, skin: '#d9a07a', body: '#7a6a5e', apron: '#8a4a2e', bald: 1, beard: 1, hair: '#8a3b22', item: 'hammer' }),
  carpenter: H({ name: 'Carpintero', g: 'npc', act: 'slash', eyes: 'sleepy', blush: 1, body: '#2f6f9a', belt: '#6b4a2b', hat: 'cap', hatCol: '#c9a24a', hair: '#6b4426', item: 'axe' }),
  banker: H({ name: 'Banquero', g: 'npc', eyes: 'narrow', brow: 1, body: '#34405e', belt: '#d9a441', hat: 'tophat', hatCol: '#3a3550', hair: '#9a9aa8', stache: 1, item: 'coin' }),
  guard: H({ name: 'Guardia', g: 'npc', act: 'slash', eyes: 'brow', body: '#3a5fa8', belt: '#c9a24a', hat: 'helm', crest: '#4a7ad8', plate: 1, item: 'spear' }),
  trainer: H({ name: 'Entrenador', g: 'npc', act: 'slash', eyes: 'brow', smile: 1, k: 1.05, skin: '#c98a62', body: '#a8402a', belt: '#2b2b33', hat: 'band', hatCol: '#e8e0c8', hair: '#2a1c18', item: 'sword' }),
  quest_giver: H({ name: 'Dador de misiones', g: 'npc', eyes: 'sleepy', body: '#6a4a8a', robe: 1, belt: '#c9a24a', hair: '#e8e4ec', beard: 1, item: 'stick', quest: 1 }),
  innkeeper: H({ name: 'Posadero', g: 'npc', eyes: 'round', blush: 1, k: 1.05, body: '#a8452e', apron: '#efe6cf', hair: '#a0522d', stache: 1, item: 'mug' }),
  alchemist: H({ name: 'Alquimista', g: 'npc', act: 'cast', eyes: 'round', fx: [120, 255, 160], body: '#6a8a3a', robe: 1, belt: '#6b4a2b', hair: '#5a3a6a', hat: 'goggles', item: 'potion', light: { x: 7, y: -10, r: 22, i: .55, c: [120, 255, 160] } }),
  healer: H({ name: 'Sanadora', g: 'npc', blush: 1, act: 'cast', fx: [150, 255, 170], body: '#f2efe6', robe: 1, belt: '#5fae6a', hat: 'hood', hair: '#7a4a2a', cross: 1, fem: 1 }),
  spellseller: H({ name: 'Vendedor de hechizos', g: 'npc', eyes: 'narrow', brow: 1, act: 'cast', fx: [200, 140, 255], body: '#6a3aa8', robe: 1, belt: '#d9a441', hat: 'wizard', hair: '#2a1c30', item: 'book' }),
  bonfire: { kind: 'fire', g: 'npc', name: 'Hoguera', k: 1, light: { x: 0, y: -8, r: 84, i: 1, c: [255, 150, 70] } },
  goblin: H({ name: 'Goblin', g: 'mob', act: 'slash', k: .82, skin: '#7cb342', body: '#6b4a2b', belt: '#3b2a1e', bald: 1, ears: 1, item: 'dagger' }),
  bandit: H({ name: 'Bandido', g: 'mob', act: 'slash', body: '#3b3f4f', belt: '#6b4a2b', hat: 'hood', hoodCol: '#2a2d3a', mask: 1, item: 'dagger' }),
  orc: H({ name: 'Orco', g: 'mob', act: 'slash', k: 1.18, skin: '#6f8f3a', body: '#5a4a3a', belt: '#2a1e18', hair: '#1e1a16', ears: 1, tusks: 1, plate: 1, item: 'axe' }),
  skeleton: H({ name: 'Esqueleto', g: 'mob', act: 'slash', skin: '#e8e2cf', body: '#e8e2cf', boot: '#cfc8b4', ribs: 1, bald: 1, glow: '#7fe8ff', item: 'sword', light: { x: 0, y: -20, r: 18, i: .45, c: [127, 232, 255] } }),
  priest: H({ name: 'Sacerdote oscuro', g: 'mob', act: 'cast', fx: [190, 110, 255], body: '#2a2238', robe: 1, belt: '#8a2a3a', hat: 'hood', glow: '#c08aff', item: 'staff', orb: '#c08aff', light: { x: 7, y: -24, r: 22, i: .6, c: [190, 110, 255] } }),
  troll: H({ name: 'Trol', g: 'mob', act: 'slash', k: 1.35, skin: '#7a9a8a', body: '#5a6a4a', belt: '#3a2a1e', boot: '#6a8a7a', bald: 1, ears: 1, tusks: 1, item: 'club' }),
  cave_troll: H({ name: 'Trol de las cuevas', g: 'mob', act: 'slash', k: 1.35, skin: '#7a7f9a', body: '#4a4a5a', belt: '#2a2a33', boot: '#6a6f8a', bald: 1, ears: 1, tusks: 1, glow: '#ffcf5a', item: 'club' }),
  mountain_troll: H({ name: 'Trol de montaña', g: 'mob', act: 'slash', k: 1.45, skin: '#9a8a7a', body: '#e8e4ec', belt: '#6a5a4a', boot: '#8a7a6a', hair: '#e8e4ec', ears: 1, tusks: 1, item: 'club' }),
  mountain_giant: H({ name: 'Gigante de montaña', g: 'mob', act: 'slash', k: 1.75, skin: '#c8a080', body: '#7a6a5a', belt: '#4a3a2a', hair: '#8a8a9a', beard: 1, item: 'club' }),
  demon: H({ name: 'Demonio', g: 'mob', act: 'cast', fx: [255, 90, 60], k: 1.2, skin: '#b8342c', body: '#3a1a2a', belt: '#8a2a2a', boot: '#2a1a1a', bald: 1, ears: 1, horns: '#3a2a2a', glow: '#ffcf3a', light: { x: 0, y: -20, r: 26, i: .6, c: [255, 120, 60] } }),
  cave_golem: { kind: 'golem', g: 'mob', name: 'Gólem de las cuevas', k: 1.3, stone: '#7a7468', rune: [255, 170, 70], light: { x: 0, y: -14, r: 30, i: .6, c: [255, 170, 70] } },
  ancient_guardian: { kind: 'golem', g: 'mob', name: 'Guardián ancestral', k: 1.6, stone: '#8a9aa8', rune: [110, 230, 255], moss: 1, light: { x: 0, y: -14, r: 36, i: .7, c: [110, 230, 255] } },
  wolf: Q4({ name: 'Lobo', g: 'mob', fur: '#7d8696', belly: '#c9ced8', snout: '#c9ced8', tail: 'bushy' }),
  lion: Q4({ name: 'León', g: 'mob', k: 1.35, fur: '#d9a24a', belly: '#f0d08a', snout: '#f0d08a', mane: '#8a4a22', ear: 'round', tail: 'tuft' }),
  bear: Q4({ name: 'Oso', g: 'mob', k: 1.55, fur: '#6b4a33', belly: '#8a6a4a', snout: '#c9a27a', brx: 8, bry: 5.6, L: 4, hr: 4, ear: 'round', tail: 'none' }),
  mountain_goat: Q4({ name: 'Cabra montés', g: 'mob', fur: '#d8cfc0', belly: '#efe8dc', snout: '#efe8dc', L: 6, horn: '#7a6a5a', bigHorn: 1, goatee: 1 }),
  monoloco: { kind: 'mono', g: 'mob', name: 'Monoloco', k: 1, col: '#7fb3a3', face: '#efe9d6' },
  spider: { kind: 'spider', g: 'mob', name: 'Araña', k: 1, col: '#4a3a5a', light: { x: 6, y: -8.5, r: 12, i: .35, c: [255, 80, 100] } },
  scorpion: { kind: 'scorpion', g: 'mob', name: 'Escorpión', k: 1, col: '#c98a3a' },
  crab: { kind: 'crab', g: 'mob', name: 'Cangrejo', k: 1, col: '#d9533a' },
  slime: { kind: 'slime', g: 'mob', name: 'Slime', k: 1, col: '#5fcf6a' },
  bat: { kind: 'bat', g: 'mob', name: 'Murciélago', k: 1, col: '#5a4a6a' },
  elemental: { kind: 'elemental', g: 'mob', name: 'Elemental', k: 1, light: { x: 0, y: -14, r: 60, i: 1, c: [255, 150, 60] } },
  wyrmling: { kind: 'dragon', g: 'mob', name: 'Dragoncito', k: .75, col: '#4aa86a', wing: '#2f7a5a' },
  dragon: { kind: 'dragon', g: 'mob', name: 'Dragón', k: 1.15, col: '#b8402f', wing: '#7a2a2a' },
  magma_dragon: { kind: 'dragon', g: 'mob', name: 'Dragón de magma', k: 1.3, col: '#3a2a2a', wing: '#2a1a1a', magma: 1, light: { x: 0, y: -12, r: 40, i: .7, c: [255, 120, 40] } },
  great_dragon: { kind: 'dragon', g: 'mob', name: 'Gran dragón', k: 1.6, col: '#3a5aa8', wing: '#2a3a7a', belly: '#d9c08a' },
  horse: Q4({ name: 'Caballo', k: 1.25, fur: '#9a5a33', belly: '#b8764a', snout: '#b8764a', L: 8, brx: 7.5, bry: 4.2, hr: 3, sn: 2.4, hup: 5, neck: 2, hmane: '#3a2418', tail: 'long' }),
  cow: Q4({ name: 'Vaca', k: 1.2, fur: '#f2efe6', snout: '#f0b8b0', spots: '#3a3236', brx: 8, bry: 5, hr: 3.4, ear: 'floppy', horn: '#e8dcc0' }),
  // 🏝️ Animales de las islas: cabra majorera (pinta, orejas caídas), dromedario (joroba, cuello largo) y lagarto gigante
  majorera_goat: Q4({ name: 'Cabra majorera', fur: '#8a5a32', belly: '#c08a5a', head: '#f0ece4', snout: '#e0d8cc', spots: '#f0ece4', L: 6, brx: 6.6, bry: 4.2, hr: 3.2, sn: 2, ear: 'floppy', horn: '#5a4a30', bigHorn: 1, goatee: 1, hoof: '#3a2618', tail: 'thin' }),
  camel: Q4({ name: 'Camello', k: 1.3, fur: '#c8a064', belly: '#d8b47a', snout: '#d8b47a', L: 10, brx: 7.4, bry: 3.8, hr: 2.7, sn: 2.6, hup: 7, neck: 2.4, hmane: '#bc935a', hump: 1, ear: 'round', tail: 'tuft', tuft: '#6a4a2a', hoof: '#6a4a2a', lw: .9 }),
  giant_lizard: { kind: 'lizard', g: 'ani', name: 'Lagarto gigante', k: 1.15, col: '#5a5644', scale: '#7e7a5a', belly: '#8a8466', cheek: '#4f9fe0' },
  sheep: Q4({ name: 'Oveja', fur: '#f4f0e6', snout: '#3a3236', head: '#3a3236', wool: 1, L: 4, ear: 'floppy', tail: 'none', hoof: '#2a2226' }),
  chicken: { kind: 'chicken', g: 'ani', name: 'Gallina', k: 1 },
  bird: { kind: 'bird', g: 'ani', name: 'Pájaro', k: 1, col: '#5a8ad8' },
  // 🪶 Pardela (ave marina canaria): forma que dan las Alas (objeto ALAS); lomo pardo, vientre blanco y pico amarillo
  pardela: { kind: 'bird', g: 'tram', name: 'Pardela', k: 1.45, col: '#7a7266', breast: '#f6f3ea', beak: '#e6c040' },
  worm: { kind: 'worm', g: 'ani', name: 'Gusano', k: 1, col: '#e89aa0' },
  // 🌊 Criaturas marinas (solo van por el agua): flotan con el agua dibujada hasta media altura
  seahorse: { kind: 'seahorse', g: 'ani', name: 'Caballito de mar', k: 1.2, col: '#f0a040', fin: '#f6d27a' },
  jellyfish: { kind: 'jelly', g: 'ani', name: 'Medusa', k: 1, col: 'rgba(220,150,240,.85)', light: { x: 0, y: -12, r: 26, i: .55, c: [220, 150, 255] } },
  sea_turtle: { kind: 'turtle', g: 'ani', name: 'Tortuga marina', k: 1.1, col: '#6f9a4a', shell: '#7a5a32' },
};
// 🎭 Trampantojo (clase 'shapeshifter' del juego) y sus formas: lobo, árbol y piedra (js/systems/Shapeshift.js)
SP.shapeshifter = H({ name: 'Trampantojo', g: 'cls', act: 'cast', fx: [170, 240, 110], body: '#65a30d', belt: '#7a4a8a', hat: 'band', hatCol: '#9b5fc0', hair: '#4f7a2a', eyes: 'round', smile: 1, skin: '#e8b48e' });
SP.sh_cycle = Object.assign({}, SP.shapeshifter, { name: 'Transformación', g: 'tram' });
SP.sh_wolf = Object.assign({}, SP.wolf, { name: 'Forma de lobo', g: 'tram' });
SP.sh_tree = { kind: 'tree', g: 'tram', name: 'Forma de árbol', k: 1, bark: '#6b4430', leaf: '#3d7046', leaf2: '#56935a' };
SP.sh_rock = { kind: 'rock', g: 'tram', name: 'Forma de piedra', k: 1, stone: '#8a8478', moss: '#5a8a4a' };
const SH_CYCLE = [['shapeshifter', 'Trampantojo'], ['sh_wolf', 'Lobo'], ['sh_tree', 'Árbol'], ['sh_rock', 'Piedra']], SH_MS = 1800;
SP.bard = H({ name: 'Bardo', g: 'none', body: '#b0457a', belt: '#d9a441', hat: 'cap', hatCol: '#3a6a9a', hair: '#c97a3a' });
// ---------- Razas (las del juego: humano, enano, criatura; y nuevas propuestas: tritón y gallotia) ----------
const RACE = {
  human: { n: 'Humano', ov: () => ({}) },
  dwarf: { n: 'Enano', ov: (c, D) => ({ race: 'dwarf', k: .95, skin: '#e8ad86', hair: c === 'mage' ? D.hair : c === 'cleric' ? '#d9b25a' : '#b5562a', beard: c === 'archer' || c === 'cleric' ? null : 'big', braids: c === 'archer' || c === 'cleric' ? 1 : null, long: null }) },
  creature: { n: 'Criatura', ov: (c, D) => ({ race: 'creature', k: .92, skin: '#9eaaf0', hair: c === 'mage' ? '#eef0ff' : '#c9c0ff', beard: null, light: D.light || { x: 0, y: -22, r: 20, i: .45, c: [159, 243, 255] } }) },
  triton: { n: 'Tritón', ov: (c, D) => ({ race: 'triton', k: 1.02, skin: '#76c7b4', fin: '#2f8f9a', hair: c === 'mage' ? '#bfe8e0' : c === 'cleric' ? '#3aa7a0' : '#1f6f7a', beard: null, stache: null, light: D.light || { x: 0, y: -20, r: 16, i: .35, c: [120, 255, 220] } }) },
  lizard: { n: 'Gallotia', ov: (c, D) => ({ race: 'lizard', k: 1, skin: '#8a7a52', scale: '#5f5236', bald: 1, beard: null, stache: null, braids: null, long: null, ears: null }) },
  // Elfo: esbelto, orejas largas en punta y pelo claro, sin barba
  elf: { n: 'Elfo', ov: (c, D) => ({ race: 'elf', k: .98, skin: '#f3dcc0', hair: c === 'mage' ? '#eef0ff' : c === 'cleric' ? '#e8d08a' : '#d9c27a', beard: null, stache: null, ears: null }) },
  // Orco: piel verde, colmillos y cejas marcadas; algo más grande
  orc: { n: 'Orco', ov: (c, D) => ({ race: 'orc', k: 1.06, skin: '#7a9a4a', hair: '#1e1a16', tusks: 1, brow: 1, beard: null, stache: null, ears: 1 }) },
  // Drago: gente-árbol del drago canario; corteza por piel, copa de hojas en lugar de pelo y savia roja
  drago: { n: 'Drago', ov: (c, D) => ({ race: 'drago', k: 1.04, skin: '#9a7a56', leaf: '#4f8a3a', sap: '#b02a2a', bald: 1, long: null, braids: null, beard: null, stache: null, ears: null }) },
};
for (const r in RACE) for (const c of ['warrior', 'mage', 'archer', 'cleric']) SP[c + '_' + r] = Object.assign({}, SP[c], RACE[r].ov(c, SP[c]), { g: 'r-' + r });
// Dador de misiones según su estado: «!» tiene encargo, «?» vuelve a cobrar, sin nada si no hay pendiente
SP.quest_giver_ready = Object.assign({}, SP.quest_giver, { quest: '?' });
SP.quest_giver_idle = Object.assign({}, SP.quest_giver, { quest: 0 });
const POSES = ['med', 'rest', 'play', 'ride', 'boat'];
const SIZE = { tree: [36, 48], rock: [30, 20], hum: [42, 46], mono: [40, 44], quad: [48, 38], golem: [48, 46], dragon: [70, 56], spider: [36, 26], scorpion: [42, 30], crab: [40, 28], slime: [30, 24], elemental: [34, 40], bat: [36, 36], bird: [24, 24], chicken: [26, 26], worm: [30, 18], fire: [34, 40], seahorse: [28, 34], jelly: [28, 30], turtle: [36, 22], lizard: [46, 22] };
const SHR = { tree: 8, rock: 10, hum: 7, mono: 6.5, quad: 8, golem: 10, dragon: 12, spider: 9, scorpion: 7, crab: 8, slime: 7, elemental: 5, bat: 4, bird: 3.5, chicken: 4.5, worm: 6, fire: 0, seahorse: 0, jelly: 0, turtle: 0, lizard: 8 };
const SLASH = { down: [-1.2, -1.7, -0.3, 0.9, 2.0, 1.6], right: [-1.6, -2.2, -0.8, 0.3, 1.0, 0.8], up: [1.2, 1.7, 0.3, -0.9, -2.0, -1.6] };
const MET = '#c7d2de', WOOD = '#8b5a2b';
// ---------- Humanoides ----------
function bowD(P, Q, dir, pull, rel, bob, WD = WOOD, H = null) {
  WD = WD || WOOD; const S = '#efe6cf', q = i => 3 * (1 - (i / 6) ** 2);
  // De frente sin disparar: arco en vertical en la mano, al costado (cruzado delante del pecho no se distinguía)
  if (dir === 'down' && H) { const x = H[0] + .5, y = H[1] - 3; for (let i = -6; i <= 6; i++) { P.p(x + q(i), y + i, 1, 1, WD); P.p(x + q(i) - 1, y + i, 1, 1, dk(WD)); }
    P.l(x - 1, y - 6, x - 1, y + 6, S); }
  else if (dir === 'down') { const y = -12 + bob; for (let i = -6; i <= 6; i++) P.p(i, y + q(i), 1, 1, WD);
    P.l(-6, y, 0, y - pull, S); P.l(6, y, 0, y - pull, S); if (pull) P.l(0, y - pull, 0, y + 5, '#d8d2c0'); if (rel) for (let k = 0; k < 9; k++) Q.p(0, y + 4 + k, 1, 1, `rgba(255,240,190,${1 - k / 9})`); }
  else if (dir === 'right') { const y = -13 + bob; for (let i = -6; i <= 6; i++) P.p(7 + q(i), y + i, 1, 1, WD);
    P.l(7, y - 6, 7 - pull, y, S); P.l(7, y + 6, 7 - pull, y, S); if (pull) P.l(7 - pull, y, 12, y, '#d8d2c0'); if (rel) for (let k = 0; k < 9; k++) Q.p(11 + k, y, 1, 1, `rgba(255,240,190,${k / 9})`); }
  else { const y = -22 + bob; for (let i = -6; i <= 6; i++) P.p(i, y - q(i), 1, 1, WD); P.l(-6, y, 0, y + pull, S); P.l(6, y, 0, y + pull, S);
    if (rel) for (let k = 0; k < 10; k++) Q.p(0, y - 3 - k, 1, 1, `rgba(255,240,190,${k / 10})`); }
}
function item(P, Q, D, dir, W, ang, af, act, bob) {
  const [x, y] = W, side = dir === 'right', up = dir === 'up', it = D.item;
  if (!it || it === 'bow') return;
  const Lh = { sword: 10, scimitar: 10, pickaxe: 9, dagger: 6, spear: 16, club: 9, axe: 9, hammer: 9, mace: 8 }[it];
  if (Lh) {
    const a = ang ?? (it === 'spear' ? -Math.PI / 2 : side ? -1 : up ? -1.95 : -1.2), ca = Math.cos(a), sa = Math.sin(a), ex = x + ca * Lh, ey = y + sa * Lh;
    const blade = it === 'sword' || it === 'dagger' || it === 'scimitar', b0 = it === 'spear' ? 5 : 0;
    P.l(x - ca * b0, y - sa * b0, ex, ey, blade ? D.blade || MET : WOOD, it === 'club');
    if (it === 'scimitar') P.b(ex - sa * 1.2, ey + ca * 1.2, 1.6, 1.6, D.blade || MET);
    if (blade) P.b(x + ca * 2.4, y + sa * 2.4, 1.4, 1.4, '#d9a441'); // guarda: sobre la hoja, no encima de la mano
    if (it === 'spear') { P.b(ex, ey, 1.4, 1.8, D.blade || MET); // punta (de tea, bronce u oricalco)
      if (D.prongs) for (const k of [-2, 2]) P.b(ex - sa * k - ca * 1.2, ey + ca * k - sa * 1.2, .9, 1.5, D.blade || MET); } // tridente
    if (it === 'club') P.b(ex, ey, 2.6, 2.6, '#7a5230');
    if (it === 'mace') P.b(ex, ey, 1.9, 1.9, '#d9a441');
    if (it === 'hammer') P.b(ex, ey, 2.8, 2, '#7b8aa3');
    if (it === 'axe') P.b(ex - sa * 1.8, ey + ca * 1.8, 2.4, 2.4, D.blade || MET);
    if (it === 'pickaxe') P.l(ex - sa * 4, ey + ca * 4 - 1, ex + sa * 4, ey - ca * 4 - 1, D.blade || MET);
    if (ang != null && af >= 2 && af <= 4) {
      const start = SLASH[dir][af - 1];
      const fade = af === 4 ? .45 : .85;
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, a = start + (ang - start) * t;
        const u = Math.cos(a), v = Math.sin(a), width = Math.sin(t * Math.PI) * 3;
        Q.p(x + u * (Lh - width), y + v * (Lh - width), 1.5, 1.5, rgba([119, 187, 211], t * fade));
        Q.p(x + u * Lh, y + v * Lh, 1, 1, rgba([255, 240, 205], t * fade));
      }
    }
    return;
  }
  if (it === 'staff' || it === 'stick') { const lf = act === 'cast' && af >= 1 && af <= 4 ? 3 : 0, top = y - 15 - lf; P.l(x, y + 5 - lf, x, top + 1, '#7a5230');
    if (it === 'stick') { P.b(x, top, 1.8, 1.4, '#7a5230'); return; }
    P.b(x, top - 1, 1.9, 1.9, D.orb); Q.e(x, top - 1, 3, 3, rgba(D.fx, .4)); Q.p(x - .5, top - 1.5, 1, 1, '#ffffff'); return; }
  if (it === 'rod') { const top = y - 19; P.l(x, y + 4, x + 3, top, '#7a5230'); for (let k = 1; k < 12; k++) Q.p(x + 3 + k * .35, top + k * 1.6, 1, 1, 'rgba(230,230,240,.7)'); P.b(x + 7, top + 19, 1, 1, '#d24a43'); return; }
  if (it === 'coin') { P.b(x, y - 2.5, 1.4, 1.4, '#d9a441'); Q.p(x - .5, y - 3, 1, 1, '#ffe27a'); }
  if (it === 'mug') { P.p(x - 1.6, y - 4.5, 3.2, 3.6, '#c58b4a'); P.p(x - 1.6, y - 5, 3.2, 1, '#fff6e0'); P.p(x + 1.6, y - 3.6, 1, 2, '#8a5a33'); }
  if (it === 'potion') { P.p(x - .5, y - 6.5, 1, 1.6, '#cfc8b4'); P.b(x, y - 3.4, 2, 2.1, '#3fbf6a'); Q.e(x, y - 3.4, 1.6, 1.6, 'rgba(140,255,170,.85)'); }
  if (it === 'book') { P.p(x - 2.2, y - 4, 4.4, 3.2, '#7a2a4a'); P.p(x - 2.2, y - 4, 4.4, 1, '#efe6cf'); Q.p(x - .5, y - 3, 1, 1, 'rgba(200,140,255,.9)'); }
}
let HLAG = 0; // retraso del pelo y las trenzas respecto a la cabeza (se mueven un instante después)
function headH(P, Q, D, dir, hy) {
  const hl = HLAG, side = dir === 'right', up = dir === 'up', sk = D.skin, hr = D.hair, hd = D.hoodCol || D.body, mob = D.g === 'mob';
  if (D.hat === 'hood') P.b(side ? -.6 : 0, hy - .6, 8.6, 8.1, hd);
  if (D.race === 'creature') { const ec = D.skin; if (side) for (let i = 0; i < 5; i++) P.b(-3 - i * 1.1, hy - 2 - i * 1.5, 1.9 - i * .28, 1.5, ec);
    else for (const m of [-1, 1]) for (let i = 0; i < 5; i++) P.b(m * (7.2 + i * .9), hy - 1.5 - i * 1.5, 1.9 - i * .28, 1.5, ec); }
  if (D.race === 'elf') { const ec = sk, ed = dk(sk); // orejas largas en punta, hacia atrás y arriba
    if (side) for (let i = 0; i < 5; i++) P.b(-2.4 - i * 1.2, hy - .2 - i * 1.1, 1.7 - i * .3, 1.3 - i * .15, i ? ec : ed);
    else for (const m of [-1, 1]) for (let i = 0; i < 5; i++) P.b(m * (7.6 + i * 1.1), hy - .2 - i * 1.2, 1.7 - i * .3, 1.3 - i * .15, i ? ec : ed); }
  if (D.ears) { if (side) P.b(-2.6, hy - .5, 3.4, 1.5, sk); else { P.b(-8.4, hy - .5, 3, 1.5, sk); P.b(8.4, hy - .5, 3, 1.5, sk); } }
  if (D.hat === 'hood') { if (!up) { const fx = side ? 2.4 : 0, fc = D.glow ? '#1a1424' : sk; P.e(fx, hy + 1, side ? 4.6 : 6, 5.4, fc); P.e(fx, hy + 1, side ? 4.6 : 6, 5.4, dk(fc), hy - 5, hy - 3); } }
  else P.b(0, hy, 7.6, 7, up && !D.bald && !D.mohawk ? hr : sk);
  if (D.fem && D.hat === 'hood' && !D.bald) { // mujer con capucha: flequillo, mechones y trenza larga que sale de la capucha
    if (!up) { if (side) { P.e(3.6, hy - 3.4, 3.2, 1.3, hr); P.b(.2, hy + .6, 1.2, 3.2, hr); }
      else { P.e(0, hy - 3.6, 5.4, 1.4, hr); P.e(-1.6, hy - 4, 1.8, .6, lt(hr)); P.b(-5.3, hy + .8, 1.2, 3.6, hr); P.b(5.3, hy + .8, 1.2, 3.6, hr); } }
    const bx = side ? -6.2 : up ? 0 : 6.6, dx = side ? -.5 : up ? 0 : .3;
    for (let i = 0; i < 3; i++) { P.b(bx + dx * i - (side ? Math.abs(hl) * i * .3 : 0), hy + 6 + i * 2.9 + hl * i * .4, 1.8 - i * .2, 1.7, i % 2 ? dk(hr) : hr); P.p(bx + dx * i - .5, hy + 5.6 + i * 2.9, 1, 1, lt(hr)); }
    P.p(bx + dx * 3 - .5, hy + 13.6, 1, 1, '#d9a441'); P.b(bx + dx * 3, hy + 15, 1.2, 1.2, hr); }
  if (!D.bald && D.hat !== 'hood' && D.buzz) { // rapado: capa fina pegada al cráneo, sin flequillo ni patillas
    if (up) P.p(-6.5, hy + 4.4, 13, 1, dk(hr));
    else { P.e(0, hy, 7.8, 7.2, hr, hy - 8.5, hy - 4.8); P.e(-2.4, hy - 6, 2.4, .7, lt(hr));
      if (side) { P.p(-7.8, hy - 5.4, 2.2, 6.4, hr); P.p(-6.4, hy - 6.4, 1.6, 1.4, hr); } else { P.p(-7.4, hy - 4.6, 1.2, 2.4, hr); P.p(6.2, hy - 4.6, 1.2, 2.4, hr); } } }
  else if (!D.bald && D.mohawk && (!D.hat || D.hat === 'halo' || D.hat === 'band')) { // con casco o sombrero no asoma // cresta: laterales rapados y una franja de pelo en punta de la frente a la nuca
    if (up) { P.p(-1.4, hy - 8.6, 2.8, 14.6, hr); for (let i = 0; i < 4; i++) P.p(-1.4, hy - 6.6 + i * 3.2, 2.8, 1, dk(hr)); P.p(-.4, hy - 8.6, .9, 13, lt(hr)); }
    else if (side) { P.e(0, hy, 7.8, 7.2, dk(sk), hy - 8, hy - 6.2);
      for (let i = 0; i < 5; i++) { const a = -1.25 - i * .4, r = 7.2, h = 2.4 - Math.abs(i - 1.5) * .25, x = Math.cos(a) * r - (i * Math.abs(hl) * .15), y = hy + Math.sin(a) * r;
        P.b(x, y - .2, 1.5, 1.6, hr); P.p(x - .5, y - 1.2 - h, 1.2, h + .4, hr); } P.p(.3, hy - 9.4, .8, 2, lt(hr)); }
    else { P.p(-1.6, hy - 8.4, 3.2, 3.4, hr); P.p(-1.4, hy - 11, 2.8, 2.8, hr); P.p(-.8, hy - 12.4, 1.6, 1.6, hr); P.p(-1, hy - 5.2, 2, 1, hr); P.p(-.5, hy - 4.4, 1, 1, hr); P.p(-.6, hy - 11, .8, 4.6, lt(hr));
      P.e(0, hy, 7.8, 7.2, dk(sk), hy - 7.6, hy - 6.6); } }
  else if (!D.bald && D.hat !== 'hood' && !D.mohawk) { // corto / largo / coleta / trenzas: mismo volumen (8.3×7.9) en todas las direcciones
    const hd = dk(hr), hh = lt(hr), RX = 8.3, RY = 7.9, cy = hy - .4;
    const tuft = (x, y, w, d, col) => P.g([[x - w, y], [x + w, y], [x + w * .2, y + d]], col); // mechón en punta
    if (up) { // de espaldas: el pelo cubre toda la cabeza
      if (D.long) { P.e(0, hy + 6 + hl * .4, 7.9, 6.2, hd); for (const x of [-5, -1.6, 1.8, 5.2]) tuft(x, hy + 11 + hl * .4, 1.7, 1.6, hr); }
      if (D.ponytail) { P.b(0, hy + 2.6, 1.6, 1.2, '#c0504a'); for (let i = 0; i < 4; i++) P.b(hl * i * .25, hy + 5 + i * 2.2, 2.3 - i * .3, 1.8, i % 2 ? hd : hr); }
      P.e(0, cy, RX, RY, hd); P.e(-.3, cy - .4, RX - .6, RY - .6, hr);
      if (!D.long) for (const x of [-5.2, -1.8, 1.6, 5]) tuft(x, cy + 5.6, 1.8, 2.4, hr); // nuca
      if (D.ponytail) P.b(0, hy + 3.6, 1.7, 1.2, '#c0504a');
      if (D.long) { P.e(-.3, hy + 5.6 + hl * .4, 7.3, 5.8, hr); P.l(-2.6, hy + 4, -3, hy + 10, hd); P.l(2.2, hy + 4, 2.6, hy + 10, hd); }
      P.e(-2.4, cy - 4.4, 3, 1.3, hh); P.p(1.6, cy - 5.2, 2, 1, hh); P.l(-.6, cy - 6.6, .6, cy - 2.6, hd); }
    else if (side) { // de perfil (izquierda = espejo): casquete + parte trasera del cráneo, sin la bola "auricular"
      if (D.long) { P.b(-3.8 - Math.abs(hl) * .6, hy + 4.6 + hl * .6, 4.4, 6.2, hr); tuft(-4.2 - Math.abs(hl) * .6, hy + 10.4 + hl * .6, 2.6, 1.8, hr); }
      if (D.ponytail) for (let i = 0; i < 4; i++) P.b(-8 - i * .5 - Math.abs(hl) * i * .3, hy - 1 + i * 2.4 + hl * i * .3, 2.2 - i * .3, 1.9, i % 2 ? hd : hr);
      P.e(-.4, cy, RX, RY, hd, hy - 9, hy - 1.8); P.e(-.6, cy - .4, RX - .6, RY - .6, hr, hy - 9, hy - 2.6);
      P.e(-3.6, hy + .2, 5, 7.4, hd); P.e(-3.6, hy - .2, 4.4, 6.8, hr);
      if (!D.long) for (const x of [-6, -3]) tuft(x, hy + 5.4, 1.6, 2.2, hr);
      tuft(4.8, hy - 2.8, 1.6, 1.4, hr); tuft(1.8, hy - 2.8, 1.6, 1.8, hr); // flequillo
      if (D.ponytail) P.b(-7.4, hy - 1.4, 1.2, 1.2, '#c0504a');
      P.e(-1.6, cy - 4.6, 3.2, 1.2, hh); P.p(3, cy - 5.4, 1.6, 1, hh); }
    else { // de frente: casquete con flequillo en puntas y mechones laterales
      if (D.ponytail) for (const m of [-1, 1]) P.b(m * 7.4, hy - 3.6, 1.5, 1.6, hd); // asoma la coleta por detrás
      P.e(0, cy, RX, RY, hd, hy - 9, hy - 1.8); P.e(-.3, cy - .4, RX - .6, RY - .6, hr, hy - 9, hy - 2.6);
      for (const [x, d] of [[-5.4, 1.6], [-2.6, 2.2], [.4, 1.6], [3.2, 2.2], [5.8, 1.4]]) tuft(x, hy - 2.8, 1.7, d, hr);
      const ly = (D.long ? 3 : .6) + hl, lr = D.long ? 5.4 : 3;
      for (const m of [-1, 1]) { P.b(m * 7, hy + ly, 1.9, lr, hr); P.p(m * 7 - .5 + m * .6, hy + ly - lr + 1, 1, lr * 1.4, hd); }
      P.e(-2.6, cy - 4.6, 3, 1.2, hh); P.p(1.8, cy - 5.4, 2, 1, hh); }
    if (D.braids) for (const x of side ? [-3.2] : [-6.4, 6.4]) { P.b(x, hy + 4.6 + hl * .5, 1.7, 2, hr); P.b(x - (side ? Math.abs(hl) * .5 : 0), hy + 8 + hl, 1.5, 1.8, hr); P.p(x - .5, hy + 9.8 + hl, 1, 1, '#d9a441'); }
  }
  if (D.race === 'triton') { const fn = D.fin, glow = 'rgba(140,255,225,.9)'; // aletas en abanico en lugar de orejas, con radios y punta luminosa
    for (const m of side ? [-1] : [-1, 1]) { const fx = side ? -1.2 : m * 8.6, z = side ? .75 : 1;
      P.e(fx + m * .6 * z, hy - .4, 2.2 * z, 3.4 * z, dk(fn)); P.e(fx + m * .3 * z, hy - .6, 1.7 * z, 2.8 * z, fn);
      for (const dy of [-2.6, 0, 2.4]) P.l(fx - m * z, hy, fx + m * 2.2 * z, hy + (dy - .4) * z, dk(fn));
      P.p(fx + m * 2 * z, hy - 3.2 * z, 1, 1, '#c8fff0'); Q.p(fx + m * 2 * z, hy - 3.2 * z, 1, 1, glow); }
    if (!D.hat || D.hat === 'halo') { // cresta dorsal de la frente a la nuca
      if (side) for (let i = 0; i < 4; i++) P.b(1 - i * 2.4, hy - 7.6 + i * .9, 1.3, 1.6 - i * .15, i % 2 ? dk(fn) : fn);
      else { P.e(0, hy - 8.4, 1.4, 2.6, dk(fn)); P.e(-.3, hy - 8.6, .9, 2.1, fn); } } }
  if (D.race === 'drago') { const lf = D.leaf || '#4f8a3a', ld = dk(lf), sp = D.sap || '#b02a2a'; // copa de hojas en espada del drago y vetas de corteza
    if (!D.hat || D.hat === 'halo') for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * .32 + (side ? -.25 : 0), L = 6.5 - Math.abs(i) * .5, x0 = i * 1.3 + (side ? -1 : 0), y0 = hy - 6.2 + Math.abs(i) * .6;
      P.l(x0, y0, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L, i % 2 ? ld : lf, 1); }
    for (const [x, y] of side ? [[-2, hy - 1], [1, hy + 2.5]] : up ? [[-3, hy - 1], [2, hy + 1.5], [-1, hy + 4]] : [[-5.4, hy - 3.6], [4.6, hy - 3.2]]) P.p(x, y, 1, 2, dk(sk));
    if (!up) for (const x of side ? [5.6] : [-6.2, 5.2]) P.p(x, hy + 4.2, 1, 1, sp); }
  if (D.race === 'lizard') { const sc = D.scale; // escamas y cresta de púas, como los lagartos gigantes de las islas
    if (!D.hat || D.hat === 'halo') { if (side) for (let i = 0; i < 4; i++) P.p(1 - i * 2.4, hy - 8.4 + i * .9, 1, 1.8, sc);
      else if (up) for (let i = 0; i < 4; i++) P.p(-.5, hy - 7 + i * 2.6, 1, 1.6, sc);
      else for (const x of [-3, 0, 3]) P.p(x - .5, hy - 8.6 + (x ? .8 : 0), 1, 1.8, sc); }
    for (const [x, y] of side ? [[-1, hy - 3], [1.6, hy - 5]] : up ? [[-3, hy - 2], [2.4, hy + 1], [-1, hy + 3.5]] : [[-4.4, hy - 4.4], [3.4, hy - 4.8]]) P.p(x, y, 1, 1, sc); }
  if (!up) {
    const ey = hy - .6;
    if (D.mask) P.p(side ? 1 : -5.5, ey - .6, side ? 6 : 11, 2.8, '#1e1e28');
    for (const x of side ? [3.4] : [-3.6, 1.6]) {
      if (D.closed) { P.p(x, ey + 1.4, 2, 1, '#2b2035'); continue; }
      if (D.glow) { P.p(x, ey + .5, 2, 1.6, D.glow); Q.p(x, ey + .5, 2, 1.6, D.glow); }
      else { const et = D.eyes; // tipos de ojos para que cada PNJ se reconozca: redondos, entornados, cansados, con cejas
        if (et === 'narrow') P.p(x, ey + 1, 2, 1, '#2b2035');
        else if (et === 'sleepy') { P.p(x, ey + 1, 2, 2, '#2b2035'); P.p(x, ey + 1, 1, 1, '#ffffff'); P.p(x, ey, 2, 1, dk(sk)); }
        else { if (!D.mask) P.p(x, ey, 2, 3, '#2b2035'); P.p(x, ey, 1, 1, '#ffffff'); }
        if (et === 'brow' || D.brow) { const bc = D.bald || !hr ? dk(dk(sk)) : dk(hr); if (side) P.p(x, ey - 2, 3, 1, bc); else { P.p(x < 0 ? x - 1 : x, ey - 2 + (x < 0 ? 0 : 0), 3, 1, bc); P.p(x < 0 ? x + 1 : x, ey - 1.5, 1, 1, bc); } }
        if (D.fem) { if (side) P.p(x + 1, ey - 1, 2, 1, '#2b2035'); else P.p(x < 0 ? x - 1 : x + 2, ey - 1, 1, 1, '#2b2035'); } /* pestañas */ if (mob && !D.mask) P.p(x - (x < 0 ? 0 : 0), ey - 1.4, 2, 1, dk(sk)); }
    }
    if (!D.glow && !mob && D.race !== 'triton' && D.race !== 'lizard') { const bl = D.blush ? 'rgba(240,110,120,.85)' : 'rgba(240,140,140,.75)', bw = D.blush ? 2.6 : 2; // rubor en las mejillas
      if (side) P.e(5.2, hy + 3, bw * .6, .9, bl); else { P.e(-4.6, hy + 3, bw * .6, .9, bl); P.e(4.6, hy + 3, bw * .6, .9, bl); } }
    if (D.smile && !D.fem && !D.beard && !D.stache) { if (side) { P.p(5, hy + 4, 1.6, 1, '#8a3a3a'); } else { P.p(-1.5, hy + 4.2, 3, 1, '#8a3a3a'); P.p(-2.5, hy + 3.4, 1, 1, '#8a3a3a'); P.p(1.5, hy + 3.4, 1, 1, '#8a3a3a'); } }
    if (D.race === 'dwarf') P.b(side ? 4.6 : 0, hy + 2, 1.6, 1.4, '#e0957a');
    if (D.fem && !D.closed) P.p(side ? 5 : -1, hy + (D.race === 'dwarf' ? 4.2 : 3.8), side ? 1 : 2, 1, D.race === 'lizard' ? '#b5582e' : '#d0506e'); // labios
    if (D.race === 'lizard') { if (side) P.p(4.4, hy + 2.6, 2, 1, '#4f9fe0'); else { P.p(-5.6, hy + 2.6, 2, 1, '#4f9fe0'); P.p(3.6, hy + 2.6, 2, 1, '#4f9fe0'); } } // manchas azules en las mejillas
    if (D.race === 'triton') { const gc = dk(sk); // branquias y pecas bioluminiscentes
      for (const x of side ? [.4] : [-6.6, 5]) { P.p(x, hy + 1.4, 1.6, 1, gc); P.p(x, hy + 3, 1.6, 1, gc); }
      for (const [x, y] of side ? [[5.2, hy - 2.4]] : [[-5.4, hy - 2.6], [4.4, hy - 2.6]]) { P.p(x, y, 1, 1, '#c8fff0'); Q.p(x, y, 1, 1, 'rgba(140,255,225,.7)'); } }
    if (D.beard === 'big') { if (side) { P.b(2.6, hy + 5, 4.2, 4.4, hr); P.b(3.4, hy + 9.4, 1.5, 1.8, hr); P.p(3, hy + 11, 1, 1, '#d9a441'); }
      else { P.b(0, hy + 5.4, 6.2, 4.8, hr); P.e(-1.5, hy + 4.6, 2, 1, lt(hr)); P.b(0, hy + 10, 1.6, 2, hr); P.p(-.5, hy + 11.6, 1, 1, '#d9a441'); }
      if (D.stache !== 0) P.e(side ? 4 : 0, hy + 3.2, side ? 2.6 : 4.4, 1.2, dk(hr)); }
    else if (D.beard) { if (side) P.b(2.8, hy + 4.6, 3.6, 3.2, hr); else P.b(0, hy + 4.8, 5.3, 3.4, hr); }
    if (D.stache) P.p(side ? 3 : -2, hy + 3, side ? 3 : 4, 1, hr);
    if (D.race === 'creature' && !D.closed) { P.b(0, hy - 4.6, 1, 1, '#9ff3ff'); Q.p(-.5, hy - 5.1, 1, 1, '#9ff3ff'); }
    if (D.tusks) { if (side) P.p(5, hy + 3.4, 1, 2, '#f3ead2'); else { P.p(-3, hy + 3.4, 1, 2, '#f3ead2'); P.p(2, hy + 3.4, 1, 2, '#f3ead2'); } }
  }
  const hat = D.hat, hc = D.hatCol;
  if (hat === 'helm') { const HM = D.helmCol || MET; if (up) P.b(0, hy - .4, 8.2, 7.4, HM);
    else { P.e(0, hy, 8.3, 7.7, dk(HM), hy - 9, hy - 1.6); P.e(-.6, hy - .6, 7.5, 7, HM, hy - 9, hy - 2.4); P.e(-3, hy - 5.2, 2.6, 1.2, lt(HM)); if (!side && !D.openHelm) P.p(-.5, hy - 2.5, 1, 3, dk(HM)); }
    if (D.crest !== 'none') P.b(side ? -1 : 0, hy - 8.4, side ? 3 : 2, 2.2, D.crest || '#d24a43'); }
  if (hat === 'turban') { P.e(0, hy - 2.4, 8.6, 6.6, dk(hc), hy - 10, hy - 2.8); P.e(-.4, hy - 2.8, 8, 6, hc, hy - 10, hy - 3.4);
    for (let i = 0; i < 3; i++) P.e(-.4, hy - 4.4 - i * 1.8, 7.4 - i * .8, .5, dk(hc)); if (!up) P.b(side ? 3 : 0, hy - 4.6, 1.2, 1.2, '#c03a5a'); }
  if (hat === 'circlet') { P.e(0, hy, 7.9, 7.3, '#e8c25a', hy - 5.4, hy - 4.4); if (!up) { P.b(side ? 4 : 0, hy - 4.9, 1.2, 1.2, '#7de0b0'); Q.p(side ? 3.5 : -.5, hy - 5.4, 1, 1, 'rgba(220,255,240,.9)'); } }
  if (hat === 'wizard') { const b = D.body; P.e(0, hy - 4.6, 10.4, 2.6, dk(b)); P.e(-.5, hy - 5, 9.6, 2.1, b); let lean = 0;
    for (let i = 0; i < 10; i++) { const w = 6 * (1 - i / 10) + .8; lean = (side ? -1 : 1) * Math.max(0, i - 5) * .7;
      P.e(lean, hy - 7 - i * 1.15, w, 1.2, dk(b)); P.e(lean - w * .18, hy - 7 - i * 1.15, w * .8, 1.2, i === 1 ? D.belt : b); }
    P.b(lean, hy - 18.6, 1.4, 1.4, b); Q.p(side ? -2 : 2.5, hy - 11, 1, 1, '#fff6b0'); }
  if (hat === 'cap') { P.e(0, hy - 1.6, 8, 7.2, hc, hy - 9, hy - 3.4); P.e(-2, hy - 6, 2.6, 1, lt(hc));
    if (side) P.e(5, hy - 3.2, 4.4, 1.3, dk(hc)); else if (!up) P.e(0, hy - 3.2, 7, 1.4, dk(hc));
    if (D.plume) for (const x of side ? [-1, 1] : [-2.5, 0, 2.5]) { P.p(x - .5, hy - 11.2, 1, 3, D.plume); P.p(x - .5, hy - 12, 1, 1, dk(D.plume)); } } // plumas del bonete maho
  if (hat === 'stocking') { // gorro navideño: Papá Noel (punta caída y borla) o elfo (alto, con cascabel)
    P.e(0, hy - 1.6, 8, 7.2, hc, hy - 9, hy - 3.4); let lean = 0;
    for (let i = 0; i < (D.tall ? 9 : 6); i++) { const w = 5.6 * (1 - i / (D.tall ? 9 : 6)) + .8; lean = (side ? -1 : 1) * (D.tall ? Math.max(0, i - 5) * .5 : i * 1.1);
      P.e(lean, hy - 7.4 - i * (D.tall ? 1.2 : .9), w, 1.2, i % 2 ? hc : dk(hc)); }
    P.e(0, hy - 4.2, 8.6, 1.7, D.trim || '#f4f1de'); P.b(lean + (side ? -.8 : .8), hy - (D.tall ? 18 : 12.4), 1.6, 1.6, D.pom || '#f4f1de'); }
  if (hat === 'tophat') { P.e(0, hy - 5.4, 9.2, 1.9, dk(hc)); P.b(0, hy - 10.5, 4.8, 5.4, hc); P.e(0, hy - 10.5, 4.8, 5.4, '#8a2a3a', hy - 7.6, hy - 6.6); }
  if (hat === 'band') { P.e(0, hy, 7.8, 7.2, hc, hy - 5, hy - 3.6); if (!side && !up) { } else P.b(side ? -8 : 2, hy - 3.5, 2.4, 1, hc); }
  if (hat === 'goggles' && !up) for (const x of side ? [3.5] : [-3, 3]) { P.b(x, hy - 4.8, 2, 1.8, '#c98a3a'); Q.p(x - .5, hy - 5.2, 1, 1, 'rgba(170,255,200,.8)'); }
  if (hat === 'halo') { const t = D.race === 'triton', hc0 = hy - (t ? 12.2 : 10.5); // anillo oval; en tritón, por encima de la cresta para que no lo parta
    for (let a = 0; a < 48; a++) Q.p(Math.round(Math.cos(a / 48 * 6.283) * 5.4 - .5), Math.round(hc0 + Math.sin(a / 48 * 6.283) * 1.9), 1, 1, 'rgba(255,226,138,.95)'); }
  if (D.race === 'drago' && hat && hat !== 'halo') { const lf = D.leaf || '#4f8a3a', ld = dk(lf); // con casco/sombrero asoman ramitas de hojas por los lados
    for (const sx of side ? [-1] : [-1, 1]) for (let i = 0; i < 3; i++) { const a = (sx < 0 ? Math.PI : 0) + (sx < 0 ? 1 : -1) * (.35 + i * .35), x0 = sx * 7 + (side ? -1 : 0), y0 = hy - 3 - i * .8;
      P.l(x0, y0, x0 + Math.cos(a) * (4 - i * .6), y0 + Math.sin(a) * (4 - i * .6), i % 2 ? ld : lf, 1); } }
  if (D.horns) { const hs = side ? [-.6] : [-5, 5]; for (const x of hs) { P.b(x, hy - 7, 1.6, 2.8, D.horns); P.b(x + (x < 0 ? -.9 : .9), hy - 9.8, 1, 1.6, D.horns); } }
}
function hum(P, Q, D, dir, anim, f, X) {
  const pose = POSES.includes(anim) ? anim : null, { bob, s, af } = anims(pose ? 'idle' : anim, pose ? (pose === 'ride' ? 0 : f % 4) : f), side = dir === 'right', up = dir === 'up', down = dir === 'down', act = af >= 0 ? D.act : null;
  const dw = D.race === 'dwarf', sy = pose === 'med' || pose === 'rest' ? 3 : 0, by = -9 + bob * .5 + sy + (dw ? 1 : 0), hy = -20 + bob + sy + (dw ? 2.5 : 0), w = anim === 'walk' ? s * 1.4 : 0;
  let L = [-7.4, -8 + bob + w + sy], R = [7.4, -8 + bob - w + sy], ang = null;
  if (side) { L = [-s * 3 - 1, -8 + bob]; R = [s * 3 + 1.5, -7.6 + bob]; }
  if (act === 'slash') { ang = SLASH[dir][af]; const Wp = [(up ? -4 : side ? 2 : 4) + Math.cos(ang) * 3.5, -11 + bob + Math.sin(ang) * 3.5]; if (up) L = Wp; else R = Wp; }
  if (act === 'cast') { if (down) { L = [-5, -11.5]; R = [5, -11.5]; } else if (up) { L = [-7.6, -15]; R = [7.6, -15]; } else { R = [7.5, -11.5]; L = [3, -11]; } }
  if (act === 'shoot' || (D.item === 'bow' && !act && !down)) { if (down) { L = [-3, -11 + bob]; R = [3, -11 + bob]; } else if (up) { L = [-4, -16 + bob]; R = [4, -16 + bob]; } else { R = [8, -12 + bob]; L = [2, -12 + bob]; } }
  if (act === 'wave') { const o = f % 2 ? 1 : -1; if (down) R = [8.4 + o, -18]; else if (up) L = [-8.4 + o, -18]; else R = [5 + o, -18]; }
  if (pose === 'med') { if (side) { R = [4, -3]; L = [2.5, -3.5]; } else { L = [-2.4, -3]; R = [2.4, -3]; } }
  if (pose === 'rest') { if (side) { R = [8.5, -9]; L = [6.5, -9.5]; } else { L = [-3.5, -8]; R = [3.5, -8]; } }
  if (pose === 'play') { const o = f % 2 ? .7 : -.7; if (side) { R = [3.5 + o, -7 + bob]; L = [9, -13 + bob]; } else if (up) { R = [1 - o, -7 + bob]; L = [-5, -13 + bob]; } else { R = [-1 + o, -7 + bob]; L = [5, -13 + bob]; } }
  if (pose === 'ride') { if (side) { R = [7, -10]; L = [5.5, -10.5]; } else { L = [-2.6, -10]; R = [2.6, -10]; } }
  if (pose === 'boat') { if (side) { R = [5, -5]; L = [3.5, -5.5]; } else { L = [-3.2, -5]; R = [3.2, -5]; } }
  // De espaldas, lo que hace delante (manos, arma, estela, hechizo) va en una capa trasera que el cuerpo tapa
  const BK = up ? [mk(P.c.canvas.width, P.c.canvas.height), mk(P.c.canvas.width, P.c.canvas.height)] : null;
  const PB = BK ? pen(BK[0].getContext('2d'), P.ox, P.oy, P.k) : P, QB = BK ? pen(BK[1].getContext('2d'), P.ox, P.oy, P.k) : Q, hb = up && (act || pose || D.item === 'bow');
  const hand = (p, back, T = P) => T.b(p[0], p[1], 2.2, 2.1, back ? dk(D.skin) : D.skin);
  const WH = up ? L : R, pull = act === 'shoot' ? [1, 3, 4, 0, 0, 0][af] : 0, rel = act === 'shoot' && (af === 3 || af === 4);
  if (side) hand(L, 1);
  if (up) { if (hb) { hand(L, 0, PB); hand(R, 0, PB); } item(PB, QB, D, dir, WH, ang, af, act, bob); if (hb && D.item && D.item !== 'bow') hand(WH, 0, PB); if (D.item === 'bow') bowD(PB, QB, dir, pull, rel, bob, D.bowCol);
    if (pose === 'play') { const x = 1.5, y = by + 2.4; PB.b(x, y, 3.8, 3.2, '#8a5a2c'); PB.l(x - 1.5, y - 1.5, x - 10, y - 10, '#5a3a22', 1); PB.b(x - 10.5, y - 10.6, 1.4, 1.2, '#5a3a22'); } }
  if (down && D.bag) P.b(-6.8, -12, 3.2, 3.4, '#8a5a33');
  if (pose && pose !== 'play') { } else if (!side) { const lL = anim === 'walk' ? Math.max(0, s) * 1.6 : 0, lR = anim === 'walk' ? Math.max(0, -s) * 1.6 : 0; P.b(-3, -1.6 - lL, 2.6, 1.9, D.boot); P.b(3, -1.6 - lR, 2.6, 1.9, D.boot); }
  else { const o = s * 3.4; P.b(-o, -1.6 - (o < 0 ? .8 : 0), 2.8, 1.9, dk(D.boot)); P.b(o, -1.6 - (o > 0 ? .8 : 0), 2.8, 1.9, D.boot); }
  if (D.race === 'creature') { if (side) { P.l(-4, -6 + bob, -8, -8 + bob, dk(D.skin), 1); P.l(-8, -8 + bob, -9, -12 + bob, dk(D.skin), 1); P.b(-9, -13 + bob, 1.5, 1.5, D.skin); Q.p(-9.5, -13.5 + bob, 1, 1, 'rgba(159,243,255,.9)'); }
    else if (up) { P.l(0, -6 + bob, 0, -2 + bob, dk(D.skin), 1); P.l(0, -2 + bob, 3, 1 + bob, dk(D.skin), 1); P.b(3.6, 1 + bob, 1.5, 1.5, D.skin); Q.p(3.5, .5 + bob, 1, 1, 'rgba(159,243,255,.9)'); } }
  // cola gruesa con anillos, que se afina hacia la punta; de espaldas va por encima del cuerpo
  const tail = () => (side ? [[-5, -5], [-7.6, -3.8], [-10, -2.6], [-12.2, -1.8], [-14, -1.4]] : up ? [[0, -5], [.8, -2.4], [2.4, -.4], [4.4, .8], [6.4, 1.2]] : [[5.4, -3], [8, -2], [10.2, -1.4], [12, -1.2]])
    .forEach(([x, y], i) => { const r = (side || up ? 2.7 : 2) - i * .45; P.b(x, y + bob * .5, r, r * .85, i % 2 ? D.scale : D.skin); });
  if (D.race === 'lizard' && !up) tail();
  const brx = (D.robe ? 7.1 : 6.3) * (dw ? 1.2 : 1), bry = (D.robe ? 6.5 : 6.3) * (dw ? .86 : 1), bcy = D.robe ? by + .7 : by;
  P.b(0, bcy, brx, bry, D.body);
  if (!D.bare && !D.ribs) {
    const x = side ? 2 : -3.5;
    P.l(x, by + 3, x + 4, by + 4, dk(D.body));
    P.p(x + 1, by + 2.5, 2, 1, lt(D.body));
  }
  if (D.fem && !D.robe && !D.bare) { P.e(0, by + 4.2, brx + 1.3, 2.4, D.body); P.e(0, by + 5.6, brx + 1.3, 1.1, dk(D.body)); } // falda de la túnica con vuelo
  if (D.belt) P.e(0, bcy, brx, bry, D.belt, by + .8, by + 1.6);
  if (!up) {
    if (D.apron) P.e(side ? 2.6 : 0, by + 2, side ? 3.4 : 4.4, 4.4, D.apron);
    if (D.plate) {
      const x = side ? 1.8 : 0, metal = D.plateCol || MET;
      P.b(x, by - 2, side ? 3.6 : 4.4, 3.2, metal);
      P.l(x - 2, by - 1, x + 1, by, dk(metal));
      P.p(x + 1, by - 1, 1, 1, lt(metal));
    }
    if (D.ribs) for (let i = 0; i < 3; i++) P.p(side ? 0 : -3, by - 3.5 + i * 2, side ? 4 : 6, 1, '#8f8a7a');
    if (D.race === 'lizard') { const x = side ? 2.6 : -1, y = by - 5.4; P.p(x, y, 2, 2, '#b5582e'); P.p(x, y, 1, 1, '#f0d9a8'); P.p(x + 1, y + 1, 1, 1, '#f0d9a8'); } // pintadera de barro al cuello
    if (D.cross && down) { P.p(-.5, by - 3, 1, 5, '#5fae6a'); P.p(-2.5, by - 1.5, 5, 1, '#5fae6a'); }
  } else { if (D.bag) P.b(0, by - 1, 4.5, 4, '#8a5a33'); if (D.shield) { P.b(0, by - 1, 5, 5, D.shCol || '#7a4f2c'); P.b(0, by - 1, 1.3, 1.3, '#d9a441'); } }
  if (D.race === 'lizard' && up) tail();
  if (pose === 'med' || pose === 'rest') { const lg = dk(D.body);
    if (side) { P.b(3.4, -3.2, 4.2, 2.4, lg); P.b(7, -1.6, 2.6, 1.8, D.boot); }
    else { P.b(-4.2, -1.6, 4.6, 2.2, lg); P.b(4.2, -1.6, 4.6, 2.2, lg); P.b(-1.6, -.8, 2.2, 1.5, D.boot); P.b(1.6, -.8, 2.2, 1.5, D.boot); } }
  if (pose === 'ride') { if (side) { P.b(1.6, -3.6, 2.2, 3.4, dk(D.body)); P.b(2.8, -.6, 2.6, 1.7, D.boot); }
    else for (const x of [-6, 6]) { P.b(x, -4.4, 2.2, 3.4, dk(D.body)); P.b(x * 1.08, -1.4, 2.2, 1.7, D.boot); } }
  // laúd: de espaldas va en la capa trasera (lo tapa el cuerpo, solo asoma el mástil) y en espejo, como las manos
  if (pose === 'play' && !up) { const x = side ? 3 : -1.5, y = by + 2.4; P.l(x + 1.5, y - 1.5, x + 7.5, y - 8, '#5a3a22', 1); P.b(x + 8, y - 8.6, 1.4, 1.2, '#5a3a22');
    P.b(x, y, 3.8, 3.2, '#b8763a'); P.b(x, y, 1.2, 1.1, '#3a2418'); }
  if (!side && !hb) { hand(L); hand(R); }
  HLAG = !SOFT ? 0 : anim === 'walk' ? (bob < 0 ? 1 : -.4) : !pose && anim === 'idle' ? (bob ? -.6 : 0) : 0; headH(P, Q, D, dir, hy); HLAG = 0;
  if (side) hand(R);
  if (!up) { item(P, Q, D, dir, WH, ang, af, act, bob); if (D.item && D.item !== 'bow') hand(WH); // el puño (color de piel) por encima de la empuñadura
    if (D.item === 'bow') bowD(P, Q, dir, pull, rel, bob, D.bowCol, down && !act ? R : null); }
  if (down && D.shield) { P.e(L[0] - .5, L[1] + .5, 4.6, 5.2, dk(D.shRim || MET)); P.b(L[0] - .5, L[1] + .5, 3.8, 4.4, D.shCol || '#7a4f2c'); P.b(L[0] - .5, L[1] + .5, 1.2, 1.2, '#d9a441'); }
  if (act === 'cast') for (const [g, part] of up ? [[X.g, 'ring'], [QB.c, 'glow']] : [[X.g]]) { g.save(); g.translate(X.ox - 16, X.oy - 37); castFx(g, D, dir, af, part); g.restore(); }
  if (BK) { const bc = BK[1].getContext('2d'); bc.globalCompositeOperation = 'destination-out'; bc.drawImage(P.c.canvas, 0, 0);
    P.c.globalCompositeOperation = 'destination-over'; P.c.drawImage(BK[0], 0, 0); P.c.globalCompositeOperation = 'source-over'; X.g.drawImage(BK[1], 0, 0); }
  if (D.quest === '?') { const qy = -38 + (f % 2), c = '#ffb02e'; // interrogación dorada: encargo cumplido
    Q.p(-1.6, qy, 3.2, 1.2, c); Q.p(1, qy + .6, 1.2, 1.8, c); Q.p(-.5, qy + 2.2, 1.6, 1.2, c); Q.p(-.5, qy + 3.2, 1.4, .8, c); Q.p(-.5, qy + 4.6, 1.4, 1.4, c);
  } else if (D.quest) { const qy = -38 + (f % 2); Q.p(-.5, qy, 1.4, 3.6, '#ffd23f'); Q.p(-.5, qy + 4.6, 1.4, 1.4, '#ffd23f'); }
}
function castFx(g, C, dir, f, part) {
  const col = C.fx, t = f / 5, R = 4 + t * 9;
  if (part !== 'glow') {
  g.strokeStyle = rgba(col, 0.9 - t * 0.5); g.lineWidth = 1; g.beginPath(); g.ellipse(16, 37.5, R, R * 0.38, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = rgba(col, 0.95);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + f * 0.5; g.fillRect(Math.round(16 + Math.cos(a) * R), Math.round(37.5 + Math.sin(a) * R * 0.38), 1, 1); }
  }
  if (part === 'ring') return;
  const p = dir === 'down' ? [16, 25] : dir === 'up' ? [16, 18] : [24, 25], rad = [1, 2, 3, 3.5, 5, 1][f];
  if (f < 4) { const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad + 1.5);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, rgba(col, 1)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], rad + 1.5, 0, Math.PI * 2); g.fill(); }
  else if (f === 4) { g.strokeStyle = rgba(col, 0.9); g.beginPath(); g.arc(p[0], p[1], 6, 0, Math.PI * 2); g.stroke(); }
}

// ---------- Criaturas (de lado, mirando a la derecha) ----------
// ---------- Vistas de frente (down) y de espaldas (up) de las criaturas de perfil ----------
// Mismo dibujo y colores que su perfil, visto en la perspectiva 3/4 del resto del juego:
// de frente la cabeza queda delante y abajo; de espaldas, arriba y medio tapada por el lomo.
function fbAnim(anim, f) {
  const ph = anim === 'walk' ? f / 6 * 6.283 : 0, walk = anim === 'walk';
  return { ph, walk, bob: anim === 'idle' ? (f >= 2 ? .5 : 0) : walk && f % 3 === 1 ? -.6 : 0, lu: anim === 'act' ? [0, -1, 2, 3.5, 2, 0][f] : 0,
    wag: walk ? Math.sin(ph) * 1.4 : anim === 'idle' ? [0, 1, 0, -1][f % 4] : 0 };
}
function quadFB(P, Q, D, dir, anim, f) {
  const { ph, walk, bob, lu, wag } = fbAnim(anim, f), down = dir === 'down';
  const { L, brx, bry, fur } = D, fd = dk(fur), bw = Math.max(bry * 1.25, brx * .72), by = -L - bry * .55 + bob, hc = D.head || fur, hr = D.hr;
  const leg = (x, o, far) => { const lift = walk ? Math.max(0, Math.sin(ph + o)) * 1.2 : 0, y0 = far ? -1.6 : 0;
    P.e(x, y0 - L / 2 - .6 - lift, 1.5 * D.lw, L / 2 + .6, far ? fd : fur); P.b(x, y0 - 1.3 - lift, 1.8 * D.lw, 1.3, far ? dk(D.hoof) : D.hoof); };
  const ears = (hx, hy, back) => { const ec = back ? dk(hc) : hc;
    for (const s of [-1, 1]) {
      if (D.ear === 'point') P.b(hx + s * hr * .7, hy - hr * .85, 1.2, 2, ec);
      if (D.ear === 'round') P.b(hx + s * hr * .8, hy - hr * .8, 1.5, 1.5, ec);
      if (D.ear === 'floppy') P.e(hx + s * (hr + .6), hy - hr * .1, 1.1, 2.2, ec);
      if (D.bigHorn) { P.b(hx + s * hr * .65, hy - hr - .8, 1.3, 2.4, D.horn); P.b(hx + s * (hr * .65 + 1.6), hy - hr - 1.6, 1.1, 1.6, D.horn); }
      else if (D.horn) P.b(hx + s * hr * .45, hy - hr - .3, .8, 1.4, D.horn);
    } };
  const tail = () => { const ty = by + bry * .2;
    if (D.tail === 'thin' || D.tail === 'tuft') { P.l(0, ty, wag * .6, ty + bry + 1.4, fd); if (D.tail === 'tuft') P.b(wag * .6, ty + bry + 1.8, 1.4, 1.4, D.tuft || D.mane); }
    if (D.tail === 'bushy') P.b(wag * .4, ty + 1, 1.8, 3, fur);
    if (D.tail === 'long') P.b(wag * .3, ty + 1.6, 1.6, 4, D.hmane); };
  const body = () => { if (D.hump) P.b(0, by - bry * 1.05, 3.6, 3.2, fur);
    P.b(0, by, bw, bry, fur);
    if (!D.wool && !D.spots) furTufts(P, 0, by, bw, bry, fur);
    if (D.belly && down) P.e(0, by + bry * .45, bw * .7, bry * .4, D.belly);
    if (D.spots) { P.e(-bw * .4, by - 1, 1.8, 1.4, D.spots); P.e(bw * .35, by + .6, 1.6, 1.2, D.spots); }
    if (D.wool) for (const [x, y] of [[-.6, -.4], [0, -.7], [.6, -.4], [-.65, .3], [0, .1], [.65, .3]]) P.b(x * bw, by + y * bry, 2.6, 2.4, fur); };
  if (down) {
    const hy = by - bry * .1 - D.hup * .8 + (lu > 2 ? 1 : 0) + lu * .3;
    leg(-bw * .55, Math.PI, 1); leg(bw * .55, 0, 1);
    body();
    leg(-bw * .5, 0, 0); leg(bw * .5, Math.PI, 0);
    if (D.hup) { P.b(0, (by + hy) / 2, 2.6, D.hup * .6 + 1.6, fur); if (D.hmane) P.b(0, (by + hy) / 2 - 1.4, 1.2, D.hup * .5 + 1.4, D.hmane); }
    if (D.mane) P.b(0, hy + .3, hr + 2.4, hr + 2.1, D.mane);
    ears(0, hy, 0);
    P.b(0, hy, hr, hr * .92, hc);
    for (const s of [-1, 1]) { P.p(s * hr * .45 - .7, hy - hr * .3, 1.4, 1.8, '#1c1424'); P.p(s * hr * .45 - .7, hy - hr * .3, 1, 1, '#ffffff'); }
    P.b(0, hy + hr * .55, D.sn, D.sn * .75, D.snout || hc); P.p(-1.1, hy + hr * .5, 1, 1, '#2a1e24'); P.p(.6, hy + hr * .5, 1, 1, '#2a1e24');
    if (D.goatee) P.b(0, hy + hr + 1, .9, 1.6, D.belly);
  } else {
    const hy = by - bry * .75 - D.hup * .8;
    leg(-bw * .5, 0, 1); leg(bw * .5, Math.PI, 1);
    if (D.hup) P.b(0, (by + hy) / 2, 2.6, D.hup * .6 + 1.6, fur);
    ears(0, hy, 1);
    P.b(0, hy, hr, hr * .92, D.mane ? D.mane : hc);
    if (D.hup && D.hmane) P.b(0, (by + hy) / 2 - .6, 1.2, D.hup * .6 + 1.8, D.hmane);
    body();
    tail();
    leg(-bw * .55, Math.PI, 0); leg(bw * .55, 0, 0);
  }
}
function lizardFB(P, Q, D, dir, anim, f) {
  const { ph, walk, lu, wag } = fbAnim(anim, f), c = D.col, down = dir === 'down';
  const by = -4.2 + (anim === 'idle' && f >= 2 ? -.4 : walk && f % 3 === 1 ? -.5 : 0);
  // Pata abierta hacia el lado s, con el pie (y los dedos claros) en el suelo
  const leg = (s, hy, fy, o, far) => { const lift = walk ? Math.max(0, Math.sin(ph + o)) * 1.1 : 0, col = far ? dk(c) : c, fx = s * 7.2;
    P.b(s * 3.6, hy, 1.6, 1.6, col); P.l(s * 3.6, hy + .6, fx, fy - 1 - lift, col, 1);
    P.e(fx, fy - .4 - lift, 1.6, .8, dk(col)); P.p(fx + s * 1.2 - .5, fy - .8 - lift, 1, 1, '#efe6cf'); };
  const tailBalls = (pts) => pts.forEach(([x, y, rx, ry], i) => P.b(x, y, rx, ry, i % 2 ? dk(c) : c));
  if (down) {
    // Cola por detrás del lomo, curvada hacia un lado
    tailBalls([[0, by - 6.2, 2.4, 1.8], [-2 + wag * .3, by - 8.4, 2, 1.5], [-4.6 + wag * .6, by - 9.8, 1.6, 1.2], [-7.2 + wag, by - 10.4, 1.2, 1], [-9.2 + wag, by - 10.4, .8, .7]]);
    leg(-1, by - 3.6, by + 1.2, Math.PI, 1); leg(1, by - 3.6, by + 1.2, 0, 1);
    P.b(0, by - 3.2, 4.2, 3.6, c);
    for (const [x, y] of [[-2, -5], [2, -5], [0, -4], [-2.6, -2.6], [2.6, -2.6]]) P.p(x - .5, by + y, 1.4, 1, D.scale);
    leg(-1, by - .6, 0, 0, 0); leg(1, by - .6, 0, Math.PI, 0);
    const hy = by + .2 + lu * .4, open = lu > 2;
    P.b(0, hy, 3.4, 2.6, c); P.b(0, hy + 1.6, 2.6, 1.4, c);
    if (open) P.p(-1.6, hy + 2.2, 3.2, 1, '#7a2a2a');
    for (const s of [-1, 1]) { P.p(s * 3 - .6, hy + .6, 1.4, 1, D.cheek); P.p(s * 1.8 - .7, hy - 1.2, 1.4, 1.4, '#1c1424'); P.p(s * 1.8 - .7, hy - 1.2, 1, 1, '#f0d070'); }
    if (anim === 'idle' && f === 3) P.l(0, hy + 2.6, .4, hy + 4.4, '#d0506e');
  } else {
    // De espaldas: la cabeza asoma arriba, el lomo con su cresta y la cola hacia el que mira
    leg(-1, by - 6.4, by - 3, 0, 1); leg(1, by - 6.4, by - 3, Math.PI, 1);
    const hy = by - 8.6 - lu * .3;
    P.b(0, hy, 3, 2.4, dk(c)); for (const s of [-1, 1]) { P.p(s * 2.8 - .6, hy, 1.2, 1, D.cheek); P.p(s * 2.2 - .5, hy - 1.2, 1, 1, '#1c1424'); }
    P.b(0, by - 4, 3.8, 4.6, c);
    for (const [x, y] of [[-2.2, -5], [2.2, -5], [-2.6, -2.4], [2.6, -2.4], [-1.6, -.6], [1.6, -.6]]) P.p(x - .5, by + y, 1.4, 1, D.scale);
    for (let y = -7.6; y <= -.4; y += 1.8) P.p(-.5, by + y, 1, 1, dk(c)); // cresta del espinazo
    leg(-1, by - 1.6, 0, Math.PI, 0); leg(1, by - 1.6, 0, 0, 0);
    tailBalls([[0, by + 1.4, 2.4, 1.8], [2.4 + wag * .3, by + 2.8, 2, 1.4], [5.2 + wag * .5, by + 3.4, 1.6, 1.1], [8 + wag, by + 3.2, 1.2, .9], [10.4 + wag, by + 2.6, .8, .7]]);
  }
}
function spiderFB(P, Q, D, dir, anim, f) {
  const { ph, walk, lu } = fbAnim(anim, f), c = D.col, down = dir === 'down', bob = anim === 'idle' ? [0, 0, .6, .3][f % 4] : walk ? [0, -.6, 0, 0, -.6, 0][f] : 0;
  // Cuatro patas por lado: las de delante bajan hacia el que mira (down) o se alejan (up)
  const legs = () => [0, 1, 2, 3].forEach(i => { for (const s of [-1, 1]) { const o = ph + (i % 2 ? Math.PI : 0) + (s < 0 ? Math.PI : 0), up = walk ? Math.max(0, Math.sin(o)) * 1.2 : 0;
    const j = down ? i : 3 - i, kx = s * (6.5 + j * .9), ky = -12.6 + j * 1.1 + bob - up, fx = s * (9.5 + (3 - Math.abs(1.5 - j)) * 1.6), fy = -(j * 1.6) - up * 1.6;
    const col = j >= 2 ? c : lt(c);
    P.l(s * 1.6, -7 + bob, kx, ky, col); P.l(kx, ky, fx, fy, col); P.p(kx - .5, ky - .5, 1.2, 1.2, j >= 2 ? lt(c) : '#efe6cf'); } });
  if (down) {
    P.b(0, -10.6 + bob, 5.2, 4.2, c); // abdomen detrás
    legs();
    P.b(0, -6.4 + bob + lu * .3, 3.8, 3, c);
    for (const s of [-1, 1]) { P.b(s * 1.2, -3.8 + bob + lu * .3, .9, 1.3, dk(c)); P.p(s * 1.2 - .5, -2.8 + bob + lu * .3, 1, 1.4, '#efe6cf'); }
    for (const [x, y, sz] of [[-2, -7.6, 1.6], [.4, -7.6, 1.6], [-2.6, -9, 1], [1.6, -9, 1]]) { P.p(x, y + bob + lu * .3, sz, sz, '#ff4458'); Q.p(x, y + bob + lu * .3, sz, sz, '#ff5a6a'); }
    for (const x of [-2, .4]) P.p(x, -7.6 + bob + lu * .3, 1, 1, '#ffe0e4');
  } else {
    P.b(0, -9.6 + bob, 3.6, 2.8, dk(c)); // cefalotórax, al fondo
    legs();
    P.b(0, -6.4 + bob, 5.4, 4.6, c);
    P.p(-1.1, -8.4 + bob, 2.2, 1.2, '#d8405a'); P.p(-.5, -7.4 + bob, 1, 1, '#d8405a'); P.p(-1.1, -6.6 + bob, 2.2, 1.2, '#d8405a');
  }
}
function scorpionFB(P, Q, D, dir, anim, f) {
  const w = anim === 'walk' ? f / 6 * 6.283 : 0, st = anim === 'act' ? [0, -1, 2, 5, 3, 0][f] : 0, c = D.col, down = dir === 'down';
  const legs = () => { for (let i = 0; i < 3; i++) for (const s of [-1, 1]) P.l(s * 3, -3.4 + i * .8, s * (7 + i * .6), -1.4 + i * .8 + Math.sin(w + i * 2 + (s > 0 ? Math.PI : 0)) * 1, dk(c)); };
  const claws = (y, far) => { for (const s of [-1, 1]) { const col = far ? dk(c) : c; P.l(s * 3, y, s * 6, y + (far ? -1.4 : 1.4), col); P.b(s * 6.6, y + (far ? -2 : 2) + (st > 2 ? s * .4 : 0), 2, 1.5, col); P.p(s * 6.6 - .5, y + (far ? -3.4 : 3.2), 1, 1, dk(col)); } };
  const tail = (seg) => { seg.forEach(([x, y, r]) => P.b(x, y, r, r, c)); };
  if (down) {
    tail([[0, -6, 2.2], [0, -9, 2], [0, -12, 1.8], [0, -14.6 + st * .3, 1.6]]);
    P.b(0, -12.8 + st * .8, 1.2, 1.2, '#e8d46a');
    legs(); P.b(0, -4, 4.4, 3, c); claws(-3, 0); P.b(0, -2.6, 2.6, 1.8, c);
    for (const s of [-1, 1]) P.p(s * 1.2 - .5, -3.6, 1, 1, '#1c1424');
  } else {
    claws(-5, 1); legs(); P.b(0, -4.4, 4.4, 3.2, c);
    tail([[0, -2.4, 2.2], [0, -5.4, 2], [0, -8.6, 1.8], [0, -11.6, 1.6], [0, -14 - st * .4, 1.4]]);
    P.b(0, -16 - st * .6, 1, 1.2, '#e8d46a');
  }
}
function furTufts(P, x, y, rx, ry, fur) {
  P.l(x - rx * .54, y - ry * .22, x - rx * .24, y - ry * .35, lt(fur));
  P.l(x - rx * .25, y + ry * .44, x + rx * .17, y + ry * .50, dk(fur));
}

function quad(P, Q, D, dir, anim, f) {
  if (dir === 'up' || dir === 'down') return quadFB(P, Q, D, dir, anim, f);
  const ph = anim === 'walk' ? f / 6 * Math.PI * 2 : 0, bob = anim === 'idle' ? (f >= 2 ? .5 : 0) : anim === 'walk' && f % 3 === 1 ? -.6 : 0;
  const lunge = anim === 'act' ? [0, -1, 2, 3.5, 2, 0][f] : 0, wag = anim === 'idle' ? [0, 1, 0, -1][f] : 0;
  const { L, brx, bry, fur } = D, by = -L - bry * .55 + bob, fd = dk(fur);
  const leg = (x, o, far) => { const sw = anim === 'walk' ? Math.sin(ph + o) * 2.2 : 0, lift = anim === 'walk' ? Math.max(0, Math.cos(ph + o)) * 1.2 : 0;
    P.e(x + sw * .5, -L / 2 - .6 - lift, 1.5 * D.lw, L / 2 + .6, far ? fd : fur); P.b(x + sw, -1.3 - lift, 1.8 * D.lw, 1.3, far ? dk(D.hoof) : D.hoof); };
  leg(-brx * .58 - 1, Math.PI, 1); leg(brx * .55 - 1, 0, 1);
  if (D.tail === 'thin' || D.tail === 'tuft') { P.l(-brx + .5, by - 1, -brx - 2.5, by + 2 + wag * .5, fd); if (D.tail === 'tuft') P.b(-brx - 2.6, by + 2.6, 1.4, 1.4, D.tuft || D.mane); }
  if (D.tail === 'bushy') P.b(-brx - 2, by - 1 + wag * .4, 3, 1.8, fur);
  if (D.tail === 'long') P.b(-brx - 1.6, by + 1.5, 1.8, 4, D.hmane);
  if (D.hump) { P.b(-1 + lunge * .3, by - bry * 1.05, 4.6, 4, fur); } // joroba del dromedario
  P.b(lunge * .3, by, brx, bry, fur);
  if (!D.wool && !D.spots) furTufts(P, lunge * .3, by, brx, bry, fur);
  if (D.belly) P.e(lunge * .3 + .5, by, brx * .8, bry * .9, D.belly, by + bry * .35);
  if (D.spots) { P.e(-2, by - 1, 2.4, 1.8, D.spots); P.e(3, by + 1, 1.8, 1.4, D.spots); }
  if (D.wool) for (const [x, y] of [[-5, -1.5], [-2, -3], [1.5, -3], [4.5, -1.5], [-4, 1.5], [0, 1], [4, 1.4]]) P.b(x, by + y, 2.6, 2.4, fur);
  leg(-brx * .58, 0, 0); leg(brx * .55, Math.PI, 0);
  const hx = brx * .78 + D.neck + lunge, hy = by - bry * .55 - D.hup + (lunge > 2 ? 1 : 0), hc = D.head || fur;
  if (D.hup) { P.b((brx * .6 + hx) / 2, (by + hy) / 2, 2.6, D.hup * .7 + 1.6, fur); P.b((brx * .6 + hx) / 2 - 1.6, (by + hy) / 2 - .5, 1.4, D.hup * .7 + 2, D.hmane); }
  if (D.mane) P.b(hx - 1.2, hy + .3, D.hr + 2.6, D.hr + 2.3, D.mane);
  if (D.ear === 'point') P.b(hx - 1.2, hy - D.hr * .9, 1.3, 2.2, fur); if (D.ear === 'round') P.b(hx - 1.6, hy - D.hr * .8, 1.6, 1.6, fur);
  if (D.bigHorn) { P.b(hx - 2, hy - D.hr, 1.4, 2.6, D.horn); P.b(hx - 3.6, hy - D.hr - 1.2, 1.2, 1.8, D.horn); }
  P.b(hx, hy, D.hr, D.hr * .92, hc);
  P.b(hx + D.hr * .8, hy + D.hr * .35, D.sn, D.sn * .78, D.snout || hc); P.p(hx + D.hr * .8 + D.sn * .7, hy + D.hr * .1, 1, 1, '#2a1e24');
  P.p(hx + D.hr * .15, hy - D.hr * .35, 1.4, 1.8, '#1c1424'); P.p(hx + D.hr * .15, hy - D.hr * .35, 1, 1, '#ffffff');
  if (D.ear === 'floppy') P.b(hx - D.hr * .6, hy - D.hr * .35, 2.4, 1.1, hc);
  if (D.horn && !D.bigHorn) P.b(hx - .4, hy - D.hr - .4, .9, 1.5, D.horn);
  if (D.goatee) P.b(hx + D.hr * .6, hy + D.hr + .8, .9, 1.6, D.belly);
}
function golem(P, Q, D, dir, anim, f) {
  const { bob, s, af } = anims(anim, f), st = D.stone, up = dir === 'up', sw = anim === 'walk' ? s * 1.2 : 0, slam = af >= 0 ? [0, -4, -9, -3, 2, 0][af] : 0, rc = rgba(D.rune, 1);
  P.b(-4.5, -2.2 - Math.max(0, s) * 1.5, 3.6, 2.4, st); P.b(4.5, -2.2 - Math.max(0, -s) * 1.5, 3.6, 2.4, st);
  P.b(0, -12 + bob, 8.6, 7.6, st);
  if (!up) { P.l(-4, -15 + bob, -1.5, -11 + bob, dk(st)); for (const g of [P, Q]) { g.l(0, -15 + bob, 0, -9 + bob, rc); g.l(-2.5, -12 + bob, 2.5, -12 + bob, rc); } }
  for (const m of [-1, 1]) { P.b(m * 8.5, -16 + bob, 3.8, 3.4, st); P.b(m * 10.6, -10 + bob + m * sw, 2.6, 3, st); P.b(m * 11.4, -5 + bob + m * sw + (m > 0 ? slam : 0), 3.4, 3.2, st); }
  P.b(0, -22.5 + bob, 4.8, 4, st);
  if (D.moss) { P.e(-2, -18.6 + bob, 5, 1.4, '#5a8a4a'); P.e(-8, -18.8 + bob, 2.4, 1, '#5a8a4a'); }
  if (!up) for (const x of [-2.6, 1]) { P.p(x, -23 + bob, 1.6, 1, rc); Q.p(x, -23 + bob, 1.6, 1, rc); }
  if (af === 3 || af === 4) for (let a = 0; a < 20; a++) Q.p(11.4 + Math.cos(a / 20 * 6.283) * (af * 2), Math.sin(a / 20 * 6.283) * af * .7 - .5, 1, 1, rgba(D.rune, .8));
}
// Dragón de frente (down) o de espaldas (up): alas abiertas a los lados, patas que se alternan al andar
function dragonFB(P, Q, D, dir, anim, f) {
  const { bob, s, af } = anims(anim, f), flap = anim === 'act' ? [0, -2, -3, -1, 1, 0][f] : anim === 'walk' ? s * 2 : [0, .6, 1, .6][f];
  const c = D.col, wg = D.wing, by = -11 + bob, bel = D.belly || '#e8c88a', up = dir === 'up', hy = by - 12 + (af >= 2 && af <= 4 && !up ? 1 : 0);
  const wings = () => { for (const m of [-1, 1]) {
    P.g([[m * 4, by - 5], [m * 13, by - 17 - flap * 1.3], [m * 23, by - 12 - flap], [m * 20, by - 6 - flap * .6], [m * 15, by - 2], [m * 7, by + 1]], up ? wg : dk(wg));
    for (const [x, y] of [[13, -17], [19, -13], [21, -8]]) P.l(m * 4.5, by - 4.5, m * x, by + y - flap * (y < -14 ? 1.3 : 1), dk(wg)); } };
  const tail = (sx) => { P.g([[0, by + 2], [sx * 7, by + 6.4], [sx * 12, by + 9.6], [sx * 12, by + 10.6], [sx * 7, by + 8.4], [0, by + 6]], dk(c));
    P.g([[sx * 11, by + 8.2], [sx * 16, by + 9.6], [sx * 11.6, by + 12.2]], wg); };
  const leg = (x, lift, col) => { P.g([[x - 2.4, by + 2.5], [x + 2.4, by + 2.5], [x + 1.4, -1.4 - lift], [x - 1.4, -1.4 - lift]], col); P.p(x - 2, -1.6 - lift, 4, 1.6, dk(col));
    if (!up) for (const cx of [x - 1.6, x, x + 1.6]) P.p(cx - .5, -.4 - lift, 1, 1, '#efe6cf'); };
  const horns = () => { for (const m of [-1, 1]) { P.g([[m * 1.8, hy - 2.6], [m * 3.6, hy - 2], [m * 4.6, hy - 7]], '#efe6cf'); } };
  if (!up) { wings(); tail(1); }
  leg(-4.6, Math.max(0, s) * 1.5, up ? c : dk(c)); leg(4.6, Math.max(0, -s) * 1.5, up ? c : dk(c));
  P.b(0, by, 8.6, 7.2, c);
  if (up) {
    for (const y of [-5, -2, 1, 4]) P.b(0, by + y, 1.2, 1.3, wg); // cresta del lomo
    P.b(0, by - 7, 3.6, 3.4, c); horns(); P.b(0, hy, 4.6, 4, c); P.b(0, hy - 2.4, 1, 1.2, wg);
    tail(-1); wings();
  } else {
    P.e(0, by + 1, 5.4, 6, bel, by - 3); for (const y of [-1, 2, 5]) P.l(-3.4, by + y, 3.4, by + y, dk(bel));
    for (const m of [-1, 1]) P.b(m * 6.4, by + 3, 2, 2.2, c);
    P.b(0, by - 7, 3.6, 3.4, c); horns(); P.b(0, hy, 4.6, 4, c);
    P.b(0, hy + 2.6, 3.2, 2.2, c); for (const m of [-1, 1]) P.p(m * 1.2 - .5, hy + 3, 1, 1, dk(c));
    for (const m of [-1, 1]) { P.p(m * 2.2 - .8, hy - 1.6, 1.6, 1.4, '#ffd23f'); if (D.magma) Q.p(m * 2.2 - .8, hy - 1.6, 1.6, 1.4, '#ffd23f'); }
    if (af >= 2) for (let i = 0; i <= af - 2; i++) { const y = hy + 6 + i * 3; Q.e(0, y, 1.8 + i * .9, 1.3 + i * .6, 'rgba(255,140,50,.85)'); Q.e(0, y - .4, .9 + i * .5, .8 + i * .3, '#ffe08a'); }
  }
  if (D.magma) for (const [a, b, e, g] of [[-5, -1, -1, 2], [2, -3, 5, 1], [-6, 3, -2, 4]]) { P.l(a, by + b, e, by + g, '#ff8a2a'); Q.l(a, by + b, e, by + g, 'rgba(255,140,40,.95)'); }
}
function dragon(P, Q, D, dir, anim, f) {
  if (dir === 'up' || dir === 'down') return dragonFB(P, Q, D, dir, anim, f);
  const { bob, s, af } = anims(anim, f), flap = anim === 'act' ? [0, -2, -3, -1, 1, 0][f] : anim === 'walk' ? s * 2 : [0, .6, 1, .6][f];
  const c = D.col, wg = D.wing, by = -11 + bob, bel = D.belly || '#e8c88a', sw = anim === 'walk' ? s * 2 : 0;
  P.e(-3, by - 9 - flap, 8, 4.4, dk(wg), undefined, by - 7 - flap);
  // Cola: tramo cónico de aristas rectas que acaba en punta de flecha (sin bolas encadenadas)
  P.g([[-6, by - 3], [-12, by + .6], [-16.5, by + 3.4], [-20.5, by + 5.2], [-20.5, by + 6.4], [-16, by + 6.6], [-11.5, by + 5.6], [-6, by + 4]], dk(c));
  P.g([[-6, by - 3], [-12, by + .6], [-16.5, by + 3.4], [-20.5, by + 5.2], [-16.5, by + 5], [-11.8, by + 3.6], [-6, by + 1.6]], c);
  P.g([[-19, by + 4.2], [-24, by + 4.4], [-20.2, by + 8.6]], wg); P.g([[-19.6, by + 4.8], [-22.6, by + 4.8], [-20.2, by + 7.2]], lt(wg));
  // Patas: muslo trapezoidal, tobillo estrecho y pie plano con garras
  const leg = (x, col) => { P.g([[x - 2.6, by + 2.5], [x + 2.4, by + 2.5], [x + 1.4, -1.4], [x - 1.4, -1.4]], col); P.p(x - 1.8, -1.6, 4.2, 1.6, dk(col)); for (const cx of [x - 1.8, x, x + 1.8]) P.p(cx + .6, -.4, 1, 1, '#efe6cf'); };
  leg(-4.5 - sw, dk(c)); leg(4 + sw, dk(c));
  for (const x of [-4, 0, 4]) P.b(x, by - 7, 1.2, 1.4, wg);
  P.b(0, by, 9.5, 7, c); P.e(1, by, 8, 6.4, bel, by + 2.4);
  leg(-5 + sw, c); leg(5 - sw, c);
  P.b(7.5, by - 4.5, 3.4, 3.4, c); P.b(10, by - 8.5, 2.8, 3, c);
  const hx = 13.5 + (af >= 2 && af <= 4 ? 1.5 : 0), hy = by - 13;
  P.b(hx - 2.6, hy - 3.6, 1.1, 2.4, '#efe6cf'); P.b(hx - 3.4, hy - 5.6, .8, 1.4, '#efe6cf');
  P.b(hx, hy, 4.4, 3.8, c); P.b(hx + 3.6, hy + 1.2, 3, 2.2, c); P.p(hx + 5.6, hy + .2, 1, 1, dk(c));
  P.p(hx + .4, hy - 1.2, 1.6, 1.4, '#ffd23f'); if (D.magma) Q.p(hx + .4, hy - 1.2, 1.6, 1.4, '#ffd23f');
  P.e(-1, by - 9 - flap * 1.3, 8.6, 4.8, wg, undefined, by - 7.5 - flap * 1.3);
  for (const x of [-8, -3, 2]) P.l(2, by - 6, x, by - 12 - flap * 1.3 - (x === -3 ? 1.5 : 0), dk(wg));
  if (D.magma) for (const [a, b, e, g] of [[-5, -1, -1, 2], [2, -3, 5, 1], [-7, 3, -3, 4], [10, -9, 8, -5]]) { P.l(a, by + b, e, by + g, '#ff8a2a'); Q.l(a, by + b, e, by + g, 'rgba(255,140,40,.95)'); }
  if (af >= 2) for (let i = 0; i <= af - 2; i++) { const x = hx + 7 + i * 3.2; Q.e(x, hy + 1.6, 1.8 + i * .9, 1.3 + i * .6, 'rgba(255,140,50,.85)'); Q.e(x - .5, hy + 1.6, .9 + i * .5, .8 + i * .3, '#ffe08a'); }
}
// Formas quietas del Trampantojo: no andan; los ojos (en la capa que brilla) parpadean de vez en cuando
function shEyes(P, Q, y, f, anim) { const on = anim === 'idle' ? f === 3 : anim === 'walk' ? f === 2 : f >= 2 && f <= 3;
  for (const x of [-2, 1]) { P.p(x, y, 1, 1, '#1c1424'); if (on) Q.p(x, y, 1, 1, '#d9f99d'); } }
function tree(P, Q, D, dir, anim, f) {
  P.g([[-3.2, 0], [3.2, 0], [2.2, -18], [-2.2, -18]], D.bark); P.b(-3.6, -1, 2, 1.2, D.bark); P.b(3.6, -1, 2, 1.2, D.bark); P.l(1.2, -16, 6, -21, D.bark, 1);
  shEyes(P, Q, -11, f, anim);
  P.b(-7.5, -25, 7, 6, D.leaf); P.b(7.5, -26, 7, 6, D.leaf); P.b(0, -32, 12.5, 10, D.leaf); P.b(-3, -38, 7, 4.8, D.leaf2);
}
function rock(P, Q, D, dir, anim, f) {
  P.b(-7.5, -2.8, 4, 2.8, dk(D.stone)); P.b(6, -3.6, 5, 3.6, D.stone); P.b(-1, -6.4, 9, 6.4, D.stone);
  P.e(-3, -11.6, 4.4, 1.3, D.moss); P.e(-7.6, -5.2, 1.8, .8, D.moss); P.l(3, -11, 4.6, -6, dk(D.stone)); P.l(4.6, -6, 6.2, -4.5, dk(D.stone));
  shEyes(P, Q, -6, f, anim);
}
const KIND = {
  hum, quad, golem, dragon, tree, rock,
  // Araña en 3/4 mirando a la derecha: abdomen grande detrás, cefalotórax delante, 8 patas articuladas
  // (rodilla por encima del cuerpo y pie en el suelo), las 4 del lado lejano más oscuras y detrás del cuerpo
  spider(P, Q, D, dir, anim, f) { if (dir === 'up' || dir === 'down') return spiderFB(P, Q, D, dir, anim, f);
    const c = D.col, ph = anim === 'walk' ? f / 6 * 6.283 : 0, walk = anim === 'walk',
      bob = anim === 'idle' ? [0, 0, .6, .3][f % 4] : walk ? [0, -.6, 0, 0, -.6, 0][f] : 0, lu = anim === 'act' ? [0, -1, 1.5, 3, 1.5, 0][f] : 0, rear = anim === 'act' ? [0, 1, 3, 4, 2, 0][f] : 0;
    // [cadera x, rodilla x, rodilla y, pie x] de delante a atrás
    const L = [[4, 9.5, -12.5, 14.5], [3, 5, -14, 8.5], [2, -2.5, -14, -5.5], [1, -8.5, -12, -14]];
    const legs = far => L.forEach(([hx, kx, ky, fx], i) => { const o = ph + (i % 2 ? Math.PI : 0) + (far ? Math.PI : 0), up = walk ? Math.max(0, Math.sin(o)) : 0,
        sw = walk ? Math.cos(o) * 1.4 : 0, fr = i === 0 ? rear : 0, col = far ? c : lt(c);
      const X = x => far ? x * .78 - .6 : x, ay = far ? -2.4 : .6; // lado lejano: algo más estrecho y más arriba (perspectiva)
      const k = [X(kx + lu * .5 + sw * .5), ky + bob + (far ? -1 : 0) - up * 1.2 - fr * 1.2], ft = [X(fx + lu * .6 + sw - fr * .5), ay - up * 2 - fr * 2.6];
      P.l(X(hx + lu), -6.5 + bob + (far ? -1 : 0), k[0], k[1], col); P.l(k[0], k[1], ft[0], ft[1], col);
      P.p(k[0] - .5, k[1] - .5, 1.2, 1.2, far ? lt(c) : '#efe6cf'); });
    legs(1);
    // Abdomen (con marca roja de reloj de arena) y cefalotórax unidos por una cintura estrecha
    P.b(-5, -8 + bob, 6, 4.8, c); P.p(-6, -11.6 + bob, 2.2, 1.2, '#d8405a'); P.p(-5.4, -10.6 + bob, 1, 1, '#d8405a'); P.p(-6, -9.8 + bob, 2.2, 1.2, '#d8405a');
    P.e(1 + lu * .5, -6.6 + bob, 1.3, 1.1, dk(c));
    legs(0);
    P.b(3.4 + lu, -6.6 + bob, 3.8, 3, c);
    // Quelíceros con colmillos y pedipalpos
    P.b(6.8 + lu, -4.4 + bob, 1.2, 1.4, dk(c)); P.p(7 + lu, -3.4 + bob, 1, 1.4, '#efe6cf'); P.l(6.4 + lu, -5.8 + bob, 8.8 + lu, -5 + bob, lt(c)); P.p(8.6 + lu, -5.4 + bob, 1.2, 1.2, lt(c));
    // Ojos: dos grandes delante y otros pequeños encima, brillan de noche
    for (const [x, y, s] of [[5.2, -8.4, 1.6], [6.8, -7.6, 1.6], [3.8, -9.4, 1], [5.8, -9.8, 1]]) { P.p(x + lu, y + bob, s, s, '#ff4458'); Q.p(x + lu, y + bob, s, s, '#ff5a6a'); }
    for (const [x, y] of [[5.2, -8.4], [6.8, -7.6]]) P.p(x + lu, y + bob, 1, 1, '#ffe0e4'); },
  scorpion(P, Q, D, dir, anim, f) { if (dir === 'up' || dir === 'down') return scorpionFB(P, Q, D, dir, anim, f);
    const w = anim === 'walk' ? f / 6 * 6.283 : 0, st = anim === 'act' ? [0, -1, 2, 5, 3, 0][f] : 0, c = D.col;
    for (let i = 0; i < 3; i++) P.l(-4 + i * 3, -3, -5 + i * 3 + Math.sin(w + i * 2) * 1.2, 0, dk(c));
    [[-6, -5, 2.4], [-8.5, -8, 2.2], [-8.4, -11.5, 2], [-6.6 + st * .4, -14.4, 1.8], [-3.6 + st, -15 + st * .4, 1.6]].forEach(([x, y, r]) => P.b(x, y, r, r, c));
    P.b(-1.6 + st * 1.3, -13.6 + st * .6, 1.2, 1.2, '#e8d46a'); P.b(-1, -4, 6, 3.2, c); P.b(5, -4, 3, 2.6, c);
    P.l(6, -3, 9, -3.5, c); P.b(10.4 + (st > 2 ? 1 : 0), -3.6, 2.2, 1.6, c); P.p(5.6, -5, 1, 1, '#1c1424'); },
  crab(P, Q, D, dir, anim, f) { const w = anim === 'walk' ? Math.sin(f / 6 * 6.283) * 1.5 : 0, cl = anim === 'act' ? [0, 2, 3, 1, 3, 0][f] : anim === 'idle' && f >= 2 ? 1 : 0, c = D.col;
    for (const m of [-1, 1]) for (let i = 0; i < 3; i++) P.l(m * (3 + i * 1.6), -4, m * (6 + i * 1.6) + w, 0, dk(c));
    P.b(0, -6, 8, 5, c); for (const m of [-1, 1]) { P.l(m * 2.5, -9.5, m * 2.5, -12, dk(c)); P.b(m * 2.5, -12.6, 1.4, 1.4, '#ffffff'); P.p(m * 2.5, -12.6, 1, 1, '#1c1424');
      P.l(m * 6, -7, m * 9, -9 - cl, c); P.b(m * 9.6, -10 - cl, 3, 2.4, c); P.p(m * 9.6 - .5, -12 - cl, 1, 1.4, dk(c)); } },
  slime(P, Q, D, dir, anim, f) { const lift = anim === 'walk' ? [0, 2, 4, 4, 2, 0][f] : anim === 'act' ? [0, 1, 3, 1, 0, 0][f] : 0, br = anim === 'idle' ? [0, .4, .8, .4][f] : 0;
    const rx = 7.2 - lift * .3 + br * .4 + (anim === 'act' && f === 4 ? 1.5 : 0), ry = 5.6 + lift * .35 - br * .3, cy = -ry - lift + .5;
    P.b(0, cy, rx, ry, D.col); Q.e(0, cy, rx * .55, ry * .5, 'rgba(120,255,140,.22)'); P.p(-3.8, cy - ry * .45, 1.6, 1.6, '#ffffff');
    for (const x of [-2.4, 2]) { P.p(x, cy - .6, 1.4, 2.2, '#1c3a24'); } P.p(-.6, cy + 2, 1.6, 1, '#1c3a24'); },
  elemental(P, Q, D, dir, anim, f) { const y = -13 + [0, -.6, -1, -.6, 0, .4][f % 6], fl = f % 3;
    P.e(0, y - 2, 6, 7.5, '#e8622c'); P.e(0, y - 1, 4, 4.6, '#ffc35a');
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + f * .7; Q.e(Math.cos(a) * 4.6, y - 3 + Math.sin(a) * 4 - fl, 2.2, 3, 'rgba(255,120,30,.75)'); }
    Q.e(0, y - 4, 4, 7, 'rgba(255,170,60,.7)'); Q.e(0, y - 1, 2.4, 3, '#fff2c0');
    P.b(0, y + 1, 3.6, 3.4, '#5a4a4a'); for (const x of [-1.6, 1]) { P.p(x, y, 1, 1.4, '#ffe08a'); Q.p(x, y, 1, 1.4, '#ffe08a'); } },
  bat(P, Q, D, dir, anim, f) { const fl = [1, 0, -1, 0, 1, 0][f % 6] * (anim === 'act' ? 1.6 : 1), y = -15 + fl * .8 + (anim === 'act' ? [0, 1, 3, 2, 0, 0][f] : 0), c = D.col;
    for (const m of [-1, 1]) { P.e(m * 6.4, y - 1 - fl * 2, 5, 2 + (fl < 0 ? 1 : 0), m < 0 ? dk(c) : c); for (const k of [3.5, 6.5, 9.5]) P.e(m * k, y + .6 - fl * 2, 1.2, 1, '#00000000'); }
    P.b(-1.8, y - 3.4, 1, 1.8, c); P.b(1.8, y - 3.4, 1, 1.8, c); P.b(0, y, 3.6, 3.3, c);
    for (const x of [-1.6, .8]) { P.p(x, y - .8, 1, 1, '#ff6060'); Q.p(x, y - .8, 1, 1, '#ff6060'); } P.p(-.6, y + 1.6, 1, 1, '#f3ead2'); },
  mono(P, Q, D, dir, anim, f) { // Monoloco: mismo diseño (verde menta, brazos en aro agarrando los pies, cara blanca), con volumen y luz
    const c = D.col, d = dk(c), face = D.face, side = dir === 'right', up = dir === 'up', INK = '#1c1424';
    const lift = anim === 'walk' ? [0, 2.5, 4.5, 4.5, 2.5, 0][f] : anim === 'act' ? [0, 1.5, 5, 1, 0, 0][f] : 0;
    const sq = anim === 'walk' ? [1.2, 0, -.4, -.4, 0, 1.2][f] : anim === 'act' ? [1.6, 0, -.6, 1.8, .8, 0][f] : anim === 'idle' ? [0, .3, .6, .3][f] : 0;
    const tilt = anim === 'idle' ? [0, .6, 0, -.6][f] : anim === 'walk' ? [0, .8, 0, 0, -.8, 0][f] : 0, lean = side ? (anim === 'walk' ? 1 : anim === 'act' && f >= 2 && f <= 4 ? 2.4 : 0) : 0;
    const by = -12 - lift + sq * .6, hy = -24 - lift + sq, hx = tilt + lean * 1.3, sx = side ? 1.2 + lean : 0;
    const free = anim === 'act' && f >= 2 && f <= 4, rx = 4.2 + sq * .35, ry = 6 - sq * .3;
    const arm = (pts, col) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.1);
      for (let j = 0; j <= n; j++) P.b(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, 1.75, 1.75, col); } };
    const sh = s => [s * 4 + sx, by - 5.5], foot = s => [s * 2.6 + sx * .5, -1.6 - lift * .5];
    const ring = (s, col) => { const [x0, y0] = sh(s), [fx, fy] = foot(s), o = s * (anim === 'idle' ? [0, .4, .7, .4][f] : 0);
      if (!free) arm([[x0, y0], [x0 + s * 6 + o, y0 + 2], [x0 + s * 7 + o, (y0 + fy) / 2 + 2], [fx + s * 2.6, fy - 1.4]], col);
      else if (f === 2) arm([[x0, y0], [x0 + s * 5, y0 - 5], [x0 + s * 6.5, y0 - 11]], col);
      else { const fw = side ? 5.5 : 0; arm([[x0, y0], [x0 + s * 4 + fw, y0 + 1], [x0 + s * 3 + fw * 1.6, y0 + 4.5]], col); } };
    const tail = () => { const w = anim === 'idle' ? [0, 1, 0, -1][f] : f % 2; const tx = up ? 0 : -5, ty = by + (up ? 3 : 3.5);
      arm(up ? [[tx, ty + 1], [tx + 2 + w * .5, ty - 2.5], [tx + w, ty - 6], [tx - 2 + w, ty - 7]] : [[tx, ty], [tx - 3, ty + 1], [tx - 7 + w, ty - 3], [tx - 7.5 + w, ty - 8], [tx - 5.5 + w, ty - 10]], d); };
    if (side) { tail(); ring(-1, d); }
    // piernas y pies
    for (const s of side ? [1] : [-1, 1]) { const [fx, fy] = foot(s), kx = free && f === 2 ? s * 1.2 : 0;
      P.b(fx - s * .6 + kx, fy - 2.6, 1.6, 2.6, d); P.b(fx + s * .6 + kx + (side ? 1 : 0), fy + .3, 2.3, 1.3, dk(d)); }
    if (side) { const [fx, fy] = foot(-1); P.b(fx - 1.2, fy + .3, 2.3, 1.3, dk(dk(d))); }
    // cuerpo
    P.b(sx, by, rx, ry, c);
    if (!up) P.e(sx + (side ? 1.4 : 0), by + 1.6, rx * .55, ry * .55, lt(c), by - 1);
    if (up) tail();
    if (!side) { ring(-1, c); ring(1, c); } else ring(1, c);
    // cabeza
    const X = hx + (side ? sx + .6 : 0);
    if (!side) { P.b(X - 5.2, hy - 1, 1.9, 1.9, d); P.b(X + 5.2, hy - 1, 1.9, 1.9, d); P.e(X - 5.2, hy - 1, .9, .9, lt(face)); P.e(X + 5.2, hy - 1, .9, .9, lt(face)); }
    else { P.b(X - 2.4, hy - 1, 1.9, 1.9, d); P.e(X - 2.4, hy - 1, .9, .9, lt(face)); }
    P.b(X, hy, 5.4, 5.2, c);
    if (up) return;
    const fx = X + (side ? 2.2 : 0), fr = side ? 3.4 : 4.4, scream = anim === 'act' && f >= 2 && f <= 3;
    P.e(fx, hy + 1.1, fr, 4.1, face); P.e(fx, hy - .3, fr * .95, 1.3, face); P.e(fx - fr * .3, hy - .8, fr * .4, .9, lt(face));
    const blink = anim === 'idle' && f === 3, eyes = side ? [[fx + 1.2, 1.1, 1.5]] : [[fx - 1.9, 1, 1.25], [fx + 2, 1.2, 1.45]];
    for (const [ex, erx, ery] of eyes) { const ey = hy - .6 - (ery - 1.2);
      if (blink) P.p(ex - erx, ey + .6, erx * 2, 1, INK);
      else { P.e(ex, ey, erx, ery, INK); P.p(ex - erx * .3, ey - ery * .6, 1, 1, '#fff'); Q.p(ex - erx * .3, ey - ery * .6, 1, 1, 'rgba(230,255,240,.55)'); } }
    const my = hy + 2.6, mx = fx + (side ? 1 : 0);
    if (scream) { P.e(mx, my + .6, side ? 1.6 : 2.4, 1.9, '#5a1a2a'); P.p(mx - 1.4, my - 1, 1, 1, '#fff'); P.p(mx + .6, my - 1, 1, 1, '#fff'); P.e(mx, my + 1.6, 1.2, .7, '#d8606a'); }
    else { P.p(mx - .6, my - 1.6, 1.2, 1, INK); P.e(mx, my - .2, side ? 1.6 : 2.4, 1.5, INK, my); P.e(mx, my - .6, side ? 1.1 : 1.8, 1.2, face, my); }
    if (anim === 'act' && f === 3) { const ix = side ? 10 : 0, iy = side ? -4 : 1.5; // golpe contra el suelo: destello y polvo
      for (const [a, b] of [[-3, 0], [3, 0], [0, -1.2], [-5.5, -.6], [5.5, -.6]]) Q.p(ix + a, iy + b, 1, 1, 'rgba(255,236,190,.9)'); Q.e(ix, iy, 3.5, 1.2, 'rgba(255,220,160,.35)'); }
  },
  bird(P, Q, D, dir, anim, f) { const hop = anim === 'walk' ? [0, 1.5, 2.5, 2.5, 1.5, 0][f] : 0, fl = anim === 'act' || hop > 1 ? (f % 2 ? 2 : -1) : 0, y = -4.6 - hop;
    P.l(-.5, y + 2, -.5, -0, '#e0902a'); P.l(1, y + 2, 1, 0, '#e0902a'); P.b(-3.6, y - .6, 1.8, 1, dk(D.col));
    P.b(0, y, 3.4, 3, D.col); P.e(0, y + 1, 2.4, 1.6, D.breast || '#f0e6d0', y + 1); P.b(-.6, y - .4 - fl, 2.6, 1.5, dk(D.col));
    P.b(2.6, y - 2.6, 2.2, 2, D.col); P.p(4.6, y - 2.6, 1.6, 1, D.beak || '#f0a030'); P.p(2.8, y - 3.2, 1, 1, '#1c1424'); },
  chicken(P, Q, D, dir, anim, f) { const pk = anim === 'act' ? [0, 2, 4, 2, 4, 0][f] : 0, w = anim === 'walk' ? Math.sin(f / 6 * 6.283) : 0, bob = anim === 'idle' && f >= 2 ? .5 : 0;
    P.l(-1 + w, -3, -1 - w, 0, '#e0902a'); P.l(1.6 - w, -3, 1.6 + w, 0, '#e0902a');
    P.b(-5, -9 + bob, 2, 2.8, '#e8e0d0'); P.b(0, -6 + bob, 5, 4.4, '#f4f0e6'); P.b(-1, -6.4 + bob, 2.8, 1.8, '#e0d8c8');
    const hx = 4 + pk * .4, hy = -10 + bob + pk; P.b(hx, hy - 3, 1.4, 1.1, '#d8343a'); P.b(hx, hy, 2.6, 2.6, '#f4f0e6');
    P.p(hx + 2, hy - .2, 1.8, 1, '#f0a030'); P.b(hx + 1.6, hy + 1.8, .7, 1, '#d8343a'); P.p(hx + .6, hy - 1, 1, 1, '#1c1424'); },
  worm(P, Q, D, dir, anim, f) { const ph = (anim === 'walk' ? f : anim === 'idle' ? f * .5 : f * 1.5) / 6 * 6.283;
    for (let i = 0; i < 6; i++) { const x = -7 + i * 2.6, y = -2.4 - Math.max(0, Math.sin(ph + i * .9)) * 1.6; P.b(x, y, 2.4, 2.3, i === 5 ? lt(D.col) : D.col); }
    const hy = -2.4 - Math.max(0, Math.sin(ph + 4.5)) * 1.6; P.p(7, hy - 1.2, 1, 1, '#1c1424'); },
  seahorse(P, Q, D, dir, anim, f) { const b = [0, -.5, -1, -.5, 0, .5][f % 6] + (anim === 'walk' ? -1 : 0), c = D.col, fw = f % 2 ? 1 : 0;
    seaBelow(P, f, 9); P.b(-1.5, -3 + b, 2.6, 2.4, c); P.b(.2, -1.6 + b, 1.2, 1.2, dk(c));
    P.e(0, -9 + b, 4, 6, c); P.e(1.6, -8.5 + b, 1.8, 4.6, lt(c)); for (let y = -13; y <= -5; y += 2) P.p(-.6, y + b, 3, 1, dk(c));
    P.e(-4, -10 + b, 1.4 + fw * .4, 3, D.fin); P.b(1, -16 + b, 3.4, 3, c); P.p(3, -16.6 + b, 4.6, 2, c); P.p(7, -16.8 + b, 1, 2.4, dk(c));
    P.p(-.4, -20 + b, 1, 2, D.fin); P.p(1.2, -20.4 + b, 1, 2, D.fin); P.p(1.6, -17 + b, 1.2, 1.2, '#1c1424'); seaFront(P, f, 9); },
  jelly(P, Q, D, dir, anim, f) { const b = [0, -1, -2, -1, 0, 1][f % 6], sq = f % 3 === 1 ? .6 : 0;
    seaBelow(P, f, 8); for (let i = -2; i <= 2; i++) P.l(i * 2, -9 + b, i * 2 + Math.sin(f + i) * 1.5, -2 + b, 'rgba(230,170,250,.9)');
    P.e(0, -12 + b, 6 + sq, 4.4 - sq * .5, D.col); P.e(-1.6, -13.4 + b, 2, 1.2, 'rgba(255,240,255,.9)');
    Q.e(0, -12 + b, 4.5, 3, 'rgba(230,160,255,.45)'); Q.p(-1, -11 + b, 2, 1, 'rgba(255,220,255,.9)'); seaFront(P, f, 8); },
  // Lagarto gigante canario: cuerpo largo y bajo, patas abiertas a los lados, cola gruesa y manchas azules en la mejilla
  lizard(P, Q, D, dir, anim, f) { if (dir === 'up' || dir === 'down') return lizardFB(P, Q, D, dir, anim, f);
    const c = D.col, ph = anim === 'walk' ? f / 6 * 6.283 : 0, bob = anim === 'idle' && f >= 2 ? -.4 : anim === 'walk' && f % 3 === 1 ? -.5 : 0;
    const lu = anim === 'act' ? [0, -1, 2, 3.5, 2, 0][f] : 0, wag = anim === 'walk' ? Math.sin(ph) * 1.4 : anim === 'idle' ? [0, .5, 1, .5][f] : 0, by = -4.2 + bob;
    const leg = (x, o, far) => { const sw = anim === 'walk' ? Math.sin(ph + o) * 2 : 0, lift = anim === 'walk' ? Math.max(0, Math.cos(ph + o)) * 1.1 : 0, col = far ? dk(c) : c;
      P.b(x + sw * .3, by + 1.6 - lift * .4, 1.6, 1.7, col); P.l(x + sw * .3, by + 2.4, x + sw * .8, -1.2 - lift, col, 1);
      P.e(x + sw + .8, -.8 - lift, 1.8, .8, dk(col)); P.p(x + sw + 2.2, -1 - lift, 1, 1, '#efe6cf'); };
    leg(-4.6, Math.PI, 1); leg(4.4, 0, 1);
    // Cola gruesa que se afina, con un leve vaivén al andar
    P.g([[-5, by - 2.2], [-11, by - 1 + wag * .3], [-16.5, by + 1 + wag * .7], [-21, by + 3 + wag], [-20.6, by + 4 + wag], [-16, by + 3.4 + wag * .7], [-10.5, by + 2.8 + wag * .3], [-5, by + 2.6]], dk(c));
    P.g([[-5, by - 2.2], [-11, by - 1 + wag * .3], [-16.5, by + 1 + wag * .7], [-21, by + 3 + wag], [-16.2, by + 2.2 + wag * .7], [-10.8, by + 1.2 + wag * .3], [-5, by + 1]], c);
    for (const x of [-8, -12, -16]) P.p(x, by + (x + 8) * -.22 - .6 + wag * (x < -10 ? .5 : .2), 1.4, 1, D.scale);
    P.b(0, by, 7.6, 3.2, c); P.e(.6, by + 1.6, 6.4, 1.4, D.belly, by + 1.2);
    for (const [x, y] of [[-4.5, -1.6], [-1.5, -2.2], [1.5, -2.2], [4.5, -1.6], [-3, -.2], [1, -.4]]) P.p(x, by + y, 1.4, 1, D.scale); // escamas claras del lomo
    for (const x of [-5, -2.5, 0, 2.5, 5]) P.p(x, by - 3.2, 1, 1, dk(c)); // crestita de escamas
    leg(-4, 0, 0); leg(5, Math.PI, 0);
    const hx = 9.6 + lu, hy = by - 1.2 - (anim === 'idle' && f === 2 ? .5 : 0), open = lu > 2;
    P.b(7, by - .4, 2.8, 2.4, c); P.b(hx, hy, 3.4, 2.6, c); P.b(hx + 2.8, hy + .6 - (open ? .6 : 0), 2.4, 1.5, c);
    if (open) { P.p(hx + 1.6, hy + 1.4, 3.6, 1, '#7a2a2a'); P.b(hx + 2.6, hy + 2.2, 2.2, 1, dk(c)); }
    P.p(hx - .6, hy + .6, 2, 1.2, D.cheek); P.p(hx - 2.2, hy + 1.2, 1, 1, D.cheek); // manchas azules de la mejilla
    P.p(hx + .6, hy - 1.2, 1.4, 1.4, '#1c1424'); P.p(hx + .6, hy - 1.2, 1, 1, '#f0d070'); P.p(hx + 4.6, hy, 1, 1, dk(c));
    if (anim === 'idle' && f === 3) P.l(hx + 5, hy + 1, hx + 7, hy + 1.4, '#d0506e'); }, // saca la lengua
  turtle(P, Q, D, dir, anim, f) { const fl = anim === 'walk' ? Math.sin(f / 6 * 6.283) * 1.6 : Math.sin(f / 4 * 6.283) * .6;
    seaBelow(P, f, 12); P.e(-6, -3 + fl, 3, 1.4, D.col); P.e(5, -3 - fl, 3, 1.4, D.col);
    P.e(0, -5, 8, 3.6, D.shell); for (const x of [-4, 0, 4]) P.b(x, -6.4, 1.6, 1.2, lt(D.shell)); P.p(-8, -5, 16, 1, dk(D.shell));
    P.b(9, -5.6, 2.6, 2.2, D.col); P.p(10, -6.6, 1, 1, '#1c1424'); seaFront(P, f, 12); },
  fire(P, Q, D, dir, anim, f) { const fl = [0, 1, 2, 1, 0, -1][f % 6];
    for (let i = -3; i <= 3; i++) P.b(i * 2.5, -1 - (Math.abs(i) < 3 ? 0 : .3), 1.6, 1.2, i % 2 ? '#6b6f7d' : '#7b8090');
    P.b(-4, -2.6, 4.6, 1.7, '#6b4426'); P.b(4, -2.4, 4.6, 1.7, '#5a3a22');
    P.e(0, -7 - fl * .4, 4, 6 + fl * .4, '#f07a2a'); P.e(0, -5.6, 2.4, 3.6, '#ffd06a');
    Q.e(0, -8 - fl * .5, 4.5, 7 + fl * .5, 'rgba(255,110,30,.95)'); Q.e(-1.4 + fl * .5, -7, 2.8, 4.6, 'rgba(255,180,60,1)'); Q.e(0, -5, 1.6, 2.6, '#fff2c0'); },
};
// Agua alrededor de las criaturas marinas (detrás y la ola de delante)
function seaBelow(P, f, r) { P.e(0, -2, r + 2, 3, '#244e7a'); P.e(0, -2.4, r + 1, 2.4, '#3a7ab0'); }
function seaFront(P, f, r) { P.e(0, -.6, r + 1, 1.4, '#3a7ab0'); for (let i = 0; i < 3; i++) P.p(-r + 1 + i * r * .7 + (f % 2), -1.6 + (i % 2), 2, 1, '#8ac8f0'); }
function outline(cv) {
  const W = cv.width, Hh = cv.height, c = cv.getContext('2d'), d = c.getImageData(0, 0, W, Hh), a = d.data, o = new Uint8ClampedArray(a);
  // Contorno de color: un tono más oscuro (y algo más saturado) de la pieza que toca, no negro
  const dark = (r, g, b) => { const m = (r + g + b) / 3; return [Math.max(0, (r + (r - m) * .35) * .46 + 6), Math.max(0, (g + (g - m) * .35) * .42 + 4), Math.max(0, (b + (b - m) * .35) * .5 + 16)]; };
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, al = a[i + 3]; if (al > 200) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (nx < 0 || ny < 0 || nx >= W || ny >= Hh) continue; const j = (ny * W + nx) * 4;
      if (a[j + 3] > 200) { const D = dark(a[j], a[j + 1], a[j + 2]), k = al / 255; // los píxeles suavizados del borde se funden con el contorno
        o[i] = a[i] * k + D[0] * (1 - k); o[i + 1] = a[i + 1] * k + D[1] * (1 - k); o[i + 2] = a[i + 2] * k + D[2] * (1 - k); o[i + 3] = 255; break; } } }
  d.data.set(o); c.putImageData(d, 0, 0);
}
function drawFrame(id, dir, anim, f) {
  const D = SP[id], [sw, sh] = SIZE[D.kind], k = D.k || 1, w = 2 * Math.ceil(sw * k / 2), h = Math.ceil(sh * k);
  const B = mk(w, h), E = mk(w, h), g = E.getContext('2d'), ox = w / 2, oy = h - 3;
  KIND[D.kind](pen(B.getContext('2d'), ox, oy, k), pen(g, ox, oy, k), D, dir, anim, f, { g, ox, oy });
  // Blandura: se aplasta un poco al pisar, se estira al despegar y "respira" en reposo (anclado a los pies)
  const SQ = !SOFT || D.kind === 'fire' || D.kind === 'golem' || D.kind === 'tree' || D.kind === 'rock' ? null : anim === 'walk' ? [[1.03, .96], [1.06, .93], [1, 1], [1.03, .96], [1.06, .93], [1, 1]][f % 6] : anim === 'idle' && D.kind !== 'bat' ? [[1, 1], [1, 1], [1.04, .97], [1.02, .985]][f % 4] : null;
  if (SQ && (SQ[0] !== 1 || SQ[1] !== 1)) for (const cv of [B, E]) { const t = mk(w, h); t.getContext('2d').drawImage(cv, 0, 0); const c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = false; c.drawImage(t, ox - ox * SQ[0], oy - oy * SQ[1], w * SQ[0], h * SQ[1]); }
  outline(B); return { base: B, emis: E, w, h, ox, oy, sr: SHR[D.kind] * k };
}
function flip(src) { const n = mk(src.width, src.height), c = n.getContext('2d'); c.scale(-1, 1); c.drawImage(src, -src.width, 0); return n; }
function tint(src, col) { const n = mk(src.width, src.height), c = n.getContext('2d'); c.drawImage(src, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, n.width, n.height); return n; }
let SOFT = false; // movimiento blando (aplastar al pisar, respirar, pelo con retraso) o el rígido de antes, para compararlos

/** Dibujos con vista propia de frente (down) y de espaldas (up); el resto solo de perfil */
const DIR4_KINDS = new Set(['hum', 'mono', 'golem', 'quad', 'lizard', 'spider', 'scorpion', 'dragon']);
/** ¿Tiene el dibujo `id` vista de frente y de espaldas (no solo de perfil)? */
export function hasFrontBackView(id) { return !!(SP[id] && DIR4_KINDS.has(SP[id].kind)); }
const cache = new Map();
function frame(id, dir, anim, f) {
  const kd = SP[id].kind; if (!DIR4_KINDS.has(kd) && dir !== 'left') dir = 'right';
  if (kd === 'golem' && dir === 'left') dir = 'right';
  const key = id + dir + anim + f; let r = cache.get(key); if (r) return r;
  if (dir === 'left') { const o = frame(id, 'right', anim, f); r = Object.assign({}, o, { base: flip(o.base), emis: flip(o.emis) }); }
  else r = drawFrame(id, dir, anim, f);
  r.sil = tint(r.base, '#fff'); r.shd = tint(r.base, '#000'); cache.set(key, r); return r;
}
// ======================= Poses (dormir, descansar, tocar, cabalgar, navegar) =======================
// Composiciones de la propuesta 5 (stateFrame/makeState): el muñeco sin arma (vid) sobre cama, caballo o barco
function vid(id, closed) { const k = id + (closed ? '~z' : '~p'); if (!SP[k]) { const D = SP[id];
  SP[k] = Object.assign({}, D, { g: 'x', closed, item: null, shield: null, light: D.item === 'staff' || D.item === 'potion' ? null : D.light }); } return k; }
function bbox(cv) { if (cv.bb) return cv.bb; const W = cv.width, d = cv.getContext('2d').getImageData(0, 0, W, cv.height).data; let x0 = W, y0 = cv.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return cv.bb = { x0, y0, x1, y1 }; }
function post(fr, pad, dx, dy, tc, ta) {
  const w = fr.w + pad * 2, h = fr.h + pad * 2, B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d');
  b.drawImage(fr.base, pad + dx, pad + dy); g.drawImage(fr.emis, pad + dx, pad + dy);
  if (ta) { b.globalCompositeOperation = 'source-atop'; b.globalAlpha = ta; b.fillStyle = tc; b.fillRect(0, 0, w, h); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; }
  const bb = bbox(fr.base), x0 = bb.x0 + pad + dx, x1 = bb.x1 + pad + dx, y0 = bb.y0 + pad + dy, y1 = bb.y1 + pad + dy;
  return { base: B, emis: E, w, h, ox: fr.ox + pad, oy: fr.oy + pad, sr: fr.sr, b, g, x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: y0 + (y1 - y0) * .5 };
}
const note = (g, x, y, c) => { px(g, x, y, 2, 2, c); px(g, x + 1, y - 4, 1, 4, c); px(g, x + 2, y - 4, 1, 1, c); px(g, x + 3, y - 3, 1, 1, c); };
const zee = (g, x, y, n, c) => { px(g, x, y, n, 1, c); for (let i = 1; i < n - 1; i++) px(g, x + n - 1 - i, y + i, 1, 1, c); px(g, x, y + n - 1, n, 1, c); };
const SFC = new Map();
const STATES = ['sleep', 'rest', 'play', 'ride', 'boat', 'swim', 'sride', 'dive', 'emerge'];
function stateFrame(id, dir, st, f, sub) {
  const key = id + dir + st + f + (sub || ''); let r = SFC.get(key); if (r) return r;
  if (dir === 'left' && (st === 'ride' || st === 'boat' || st === 'sleep' || st === 'sride')) { const o = stateFrame(id, 'right', st, f, sub); r = Object.assign({}, o, { base: flip(o.base), emis: flip(o.emis) }); }
  else r = makeState(id, dir, st, f, sub);
  SFC.set(key, r); return r;
}
// 🌊 Tritón nadando: solo asoman cabeza y hombros; el cuerpo se balancea con brazadas y salpicaduras
function swimState(id, dir, f) {
  const rd = frame(vid(id, 0), dir, 'walk', f % 6), sink = Math.round(13 * (SP[id].k || 1)), w = Math.max(44, rd.w + 10), ay = rd.oy - sink + 6, h = ay + 6;
  const bob = [0, -1, -1, 0, 1, 1][f % 6], B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d'), ax = w / 2, side = dir === 'left' || dir === 'right';
  ell(b, ax, ay, 15, 4.5, '#244e7a'); ell(b, ax, ay - .4, 13.5, 3.6, '#3a7ab0');
  const C = mk(w, h), cc = C.getContext('2d'), G = mk(w, h), gg = G.getContext('2d'), yy = ay + sink - rd.oy + bob;
  cc.drawImage(rd.base, ax - rd.ox, yy); gg.drawImage(rd.emis, ax - rd.ox, yy);
  for (const k of [cc, gg]) { k.globalCompositeOperation = 'destination-out'; k.fillRect(0, ay - 1, w, h); }
  b.drawImage(C, 0, 0); g.drawImage(G, 0, 0);
  ell(b, ax, ay - .6, 12, 1.6, '#3a7ab0'); for (let i = 0; i < 4; i++) px(b, ax - 11 + i * 6 + (f % 2), ay - 1 + (i % 2), 3, 1, '#8ac8f0');
  const st = f % 6 < 3 ? -1 : 1, sx = side ? (dir === 'right' ? 9 : -9) : st * 10; // brazada: salpica a un lado y al otro
  px(b, ax + sx - 1, ay - 4 - (f % 3), 2, 2, '#d8f0ff'); px(b, ax + sx + (side ? 0 : st * 2), ay - 6 - (f % 2), 1, 1, '#ffffff');
  if (side) px(b, ax - sx * .9, ay - 1, 4, 1, '#d8f0ff');
  return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0, swim: 1 };
}
// 🌊 Tritón entrando al agua: se hunde poco a poco hasta los hombros entre un anillo de espuma y salpicaduras
function diveState(id, dir, f) {
  const rd = frame(vid(id, 0), dir, 'walk', f % 6), full = Math.round(13 * (SP[id].k || 1)), t = Math.min(1, (f + 1) / 6), sink = Math.round(full * t);
  const w = Math.max(48, rd.w + 14), ay = rd.oy + 6, h = ay + 7, B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d'), ax = w / 2;
  const rx = 9 + 8 * t; ell(b, ax, ay, rx + 1.5, 4.5, '#244e7a'); ell(b, ax, ay - .4, rx, 3.6, '#3a7ab0');
  const C = mk(w, h), cc = C.getContext('2d'), G = mk(w, h), gg = G.getContext('2d'), yy = ay - rd.oy + sink - Math.round(3 * Math.sin(t * Math.PI)); // saltito al tirarse
  cc.drawImage(rd.base, ax - rd.ox, yy); gg.drawImage(rd.emis, ax - rd.ox, yy);
  for (const k of [cc, gg]) { k.globalCompositeOperation = 'destination-out'; k.fillRect(0, ay - 1, w, h); }
  b.drawImage(C, 0, 0); g.drawImage(G, 0, 0);
  ell(b, ax, ay - .6, rx - 2, 1.6, '#3a7ab0');
  // Espuma alrededor y gotas que saltan hacia arriba y caen
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, d = rx - 1; px(b, ax + Math.cos(a) * d, ay + Math.sin(a) * 2.6, 2, 1, '#d8f0ff'); }
  for (let i = 0; i < 5; i++) { const sx = (i - 2) * 5, up = Math.round(10 * Math.sin(Math.min(1, t * 1.4) * Math.PI) * (1 - Math.abs(i - 2) * .25));
    if (up > 0) px(b, ax + sx + (i - 2) * f * .6, ay - 4 - up, i % 2 ? 1 : 2, i % 2 ? 1 : 2, i === 2 ? '#ffffff' : '#d8f0ff'); }
  return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0, swim: 1 };
}
// 🌊 Tritón saliendo del agua: sube de un salto, se sacude el agua y gotea sobre un charco que se seca
function emergeState(id, dir, f) {
  const rd = frame(vid(id, 0), dir, f < 3 ? 'walk' : 'idle', f % (f < 3 ? 6 : 4)), t = Math.min(1, f / 5);
  const w = Math.max(44, rd.w + 12), ay = rd.oy + 6, h = ay + 5, B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d'), ax = w / 2;
  ell(b, ax, ay, 11 - 4 * t, 3.2 - t, `rgba(58,122,176,${.85 - .6 * t})`); // charco a los pies
  const hop = Math.round(4 * Math.sin(Math.min(1, t * 1.6) * Math.PI)), shake = f >= 3 ? (f % 2 ? 1 : -1) : 0;
  b.drawImage(rd.base, ax - rd.ox + shake, ay - rd.oy - hop); g.drawImage(rd.emis, ax - rd.ox + shake, ay - rd.oy - hop);
  const top = ay - rd.oy - hop;
  for (let i = 0; i < 6; i++) { const dx = (i % 3 - 1) * 7 + (i > 2 ? 3 : -3), fall = (f * 4 + i * 5) % 20;
    px(b, ax + dx, top + 6 + fall, 1, 2, i % 2 ? '#8ac8f0' : '#d8f0ff'); }
  if (f >= 3) for (const s of [-1, 1]) px(b, ax + s * (10 + f), top + 14 - f, 2, 1, '#d8f0ff'); // se sacude
  return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0 };
}
// 🌊 Tritón a lomos del caballito de mar (de lado, el izquierdo es el espejo)
function seaRideState(id, f, sub) {
  const walk = sub === 'walk', hs = frame('seahorse', 'right', walk ? 'walk' : 'idle', f % 6), rd = frame(vid(id, 0), 'right', 'ride', 0), bob = [0, -1, -1, 0, 1, 1][f % 6];
  const w = Math.max(48, hs.w + 16), h = Math.max(hs.h, rd.h) + 16, ax = w / 2, ay = h - 4, B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d');
  b.drawImage(hs.base, ax - hs.ox, ay - hs.oy + bob); g.drawImage(hs.emis, ax - hs.ox, ay - hs.oy + bob);
  const ry = ay - 13 * 1.2 + bob, rx = ax - 4; b.drawImage(rd.base, rx - rd.ox, ry - rd.oy); g.drawImage(rd.emis, rx - rd.ox, ry - rd.oy);
  if (walk) for (let i = 0; i < 3; i++) px(b, ax - 14 - i * 4 - (f % 2) * 2, ay - 2 - (i % 2), 3, 1, '#d8f0ff'); // estela
  return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0, swim: 1 };
}
function makeState(id, dir, st, f, sub) {
  if (st === 'swim') return swimState(id, dir, f);
  if (st === 'dive') return diveState(id, dir, f);
  if (st === 'emerge') return emergeState(id, dir, f);
  if (st === 'sride') return seaRideState(id, f, sub);
  if (st === 'sleep' && dir !== 'right') { const fr = frame(vid(id, 1), dir, 'idle', f % 4), NW = 2 * Math.ceil(Math.max(30, fr.w) / 2), hd = 20 * (SP[id].k || 1), NH = Math.ceil(fr.h - 6 + 28), B = mk(NW, NH), E = mk(NW, NH), b = B.getContext('2d'), cx = NW / 2, top = NH - fr.h + 2;
    const hy = top + fr.oy - hd; ell(b, cx + 1, (hy - 8 + NH - 2) / 2, 12, (NH - 2 - hy + 8) / 2, '#2c3350'); ball(b, cx, hy + 2, 8, 4.5, '#e8e4ec');
    b.drawImage(fr.base, cx - fr.ox, top); E.getContext('2d').drawImage(fr.emis, cx - fr.ox, top);
    const K = mk(NW, NH), kc = K.getContext('2d'), ky = hy + 7 + Math.round(Math.sin(f / 8 * 6.283) * .6); ball(kc, cx, (ky + NH - 4) / 2 + 1, 11, (NH - 4 - ky) / 2 + 1, '#5a6ab0'); ell(kc, cx, ky + 1, 10.4, 1.7, '#efe6cf'); outline(K); b.drawImage(K, 0, 0);
    const g = E.getContext('2d');
    for (let k = 0; k < 3; k++) { const ph = (f / 8 + k / 3) % 1; zee(g, cx + 6 + ph * 6 + k, hy - 8 - ph * 16, ph < .4 ? 3 : 4, `rgba(220,230,255,${1 - ph * .7})`); }
    return { base: B, emis: E, w: NW, h: NH, ox: cx, oy: NH - 4, sr: 0 }; }
  if (st === 'sleep') { const fr = frame(vid(id, 1), 'down', 'idle', f % 4), NW = 2 * Math.ceil(fr.h / 2) + 8, NH = 44, B = mk(NW, NH), E = mk(NW, NH), b = B.getContext('2d'), by = NH - 12;
    ell(b, NW / 2 + 1, by + 1, 19, 7.5, '#2c3350'); ball(b, NW / 2 - 15, by, 4, 5, '#e8e4ec');
    for (const [cv, c] of [[fr.base, b], [fr.emis, E.getContext('2d')]]) { c.save(); c.translate(NW / 2, by); c.rotate(-Math.PI / 2); c.drawImage(cv, -fr.ox, -(fr.oy - 14)); c.restore(); }
    const K = mk(NW, NH), kc = K.getContext('2d'); ball(kc, NW / 2 + 7, by, 10.5, 8, '#5a6ab0'); ell(kc, NW / 2 - 1.5, by, 1.6, 7.6, '#efe6cf'); outline(K); b.drawImage(K, 0, 0);
    const g = E.getContext('2d');
    for (let k = 0; k < 3; k++) { const ph = (f / 8 + k / 3) % 1; zee(g, NW / 2 - 16 + ph * 8 + k, by - 12 - ph * 18, ph < .4 ? 3 : 4, `rgba(220,230,255,${1 - ph * .7})`); }
    return { base: B, emis: E, w: NW, h: NH, ox: NW / 2, oy: NH - 10, sr: 14 }; }
  if (st === 'rest') return post(frame(vid(id, 0), dir, 'rest', f % 4), 4, 0, 0);
  if (st === 'play') { const o = post(frame(vid(id, 0), dir, 'play', f), 6, 0, 0), g = o.g, C = [[255, 214, 120], [255, 150, 200], [160, 220, 255]];
    for (let k = 0; k < 3; k++) { const ph = (f / 8 + k / 3) % 1; note(g, o.cx + 6 + ph * 7 * (k % 2 ? 1 : -2), o.y0 + 9 - ph * 16, rgba(C[k], 1 - ph * .8)); }
    return o; }
  if (st === 'ride' && dir !== 'right') { const up = dir === 'up', walk = sub === 'walk', HD = SP.horse, rd = frame(vid(id, 0), dir, 'ride', 0), w = Math.max(44, rd.w + 6), h = 66, ax = w / 2, ay = h - 3;
    const sn = walk ? Math.sin(f / 6 * 6.283) : 0, la = Math.max(0, sn) * 2.2, lb = Math.max(0, -sn) * 2.2, bob = walk && f % 3 === 1 ? -1 : 0, tl = walk ? sn : [0, .5, 1, .5][f % 4];
    const lay = () => { const c = mk(w, h); return [c, pen(c.getContext('2d'), ax, ay + bob * 0, 1.25)]; }, [Bk, P] = lay(), [Fr, Q] = lay(), fu = HD.fur, mn = HD.hmane, hf = HD.hoof;
    const leg = (Z, x, y0, lift, near) => { Z.b(x, y0 - lift, 1.5, 3.4, near ? fu : dk(fu)); Z.b(x, -1 - lift, 1.6, 1.1, hf); };
    if (!up) { leg(P, -3.4, -5.6, lb, 0); leg(P, 3.4, -5.6, la, 0); P.b(0, -11 + bob * .5, 8, 5.4, fu); P.e(-1, -14.6 + bob * .5, 4, 1.4, mn);
      leg(Q, -3.4, -4.2, la, 1); leg(Q, 3.4, -4.2, lb, 1); Q.b(0, -8.4 + bob * .5, 5, 3.4, HD.belly);
      const hy = -11 + bob * .5; Q.b(0, hy, 3.3, 4.6, fu); Q.b(0, hy + 3.2, 2.6, 2, HD.snout); Q.p(-1.5, hy + 3.4, 1, 1, '#2a1a14'); Q.p(.8, hy + 3.4, 1, 1, '#2a1a14');
      Q.p(-3, hy - 1.6, 1, 1.4, '#1c1424'); Q.p(2.2, hy - 1.6, 1, 1.4, '#1c1424'); for (const x of [-2.2, 2.2]) Q.b(x, hy - 5, 1, 1.8, fu); Q.b(0, hy - 4, 1.7, 1.4, mn); }
    else { P.b(0, -15.4 + bob * .5, 2.5, 3.2, fu); for (const x of [-1.7, 1.7]) P.b(x, -18.6 + bob * .5, .9, 1.5, fu); P.b(0, -13.6 + bob * .5, 2, 2.2, mn);
      leg(P, -3.4, -5, la, 0); leg(P, 3.4, -5, lb, 0); P.b(0, -11 + bob * .5, 8, 5.4, fu);
      leg(Q, -3.4, -4.4, lb, 1); leg(Q, 3.4, -4.4, la, 1); Q.b(0, -8.8 + bob * .5, 6.6, 4.4, fu); Q.p(-.5, -12 + bob * .5, 1, 6, dk(fu));
      Q.l(0, -11 + bob * .5, tl * .8, -5, mn, 1); Q.b(tl, -4.4, 1.6, 2.6, mn); }
    outline(Bk); outline(Fr); const B = mk(w, h), E = mk(w, h), b = B.getContext('2d');
    b.drawImage(Bk, 0, 0); b.drawImage(rd.base, ax - rd.ox, ay - 12 + bob - rd.oy); E.getContext('2d').drawImage(rd.emis, ax - rd.ox, ay - 12 + bob - rd.oy); b.drawImage(Fr, 0, 0);
    return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 8.5 }; }
  if (st === 'ride') { const hs = frame('horse', 'right', sub, f), rd = frame(vid(id, 0), 'right', 'ride', 0), bob = sub === 'walk' && f % 3 === 1 ? -1 : 0;
    const w = hs.w + 8, h = hs.h + 30, B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d'), ax = w / 2, ay = h - 3;
    b.drawImage(hs.base, ax - hs.ox, ay - hs.oy); g.drawImage(hs.emis, ax - hs.ox, ay - hs.oy);
    b.drawImage(rd.base, ax - 4 - rd.ox, ay - 10 + bob - rd.oy); g.drawImage(rd.emis, ax - 4 - rd.ox, ay - 10 + bob - rd.oy);
    return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: hs.sr }; }
  if (st === 'boat' && dir !== 'right') { const up = dir === 'up', w = 52, h = 64, ax = 26, ay = h - 6, bob = Math.round(Math.sin(f / 8 * 6.283)), B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d');
    ell(b, ax, ay - 4, 19, 10, '#244e7a'); ell(b, ax, ay - 4.5, 17.5, 8.8, '#3a7ab0');
    for (let i = 0; i < 6; i++) px(b, ax - 15 + i * 6 + (f % 2), ay - 8 + (i % 2) * 4, 3, 1, '#8ac8f0');
    const Bk = mk(w, h), P = pen(Bk.getContext('2d'), ax, ay - 6 + bob, 1), Fr = mk(w, h), Q = pen(Fr.getContext('2d'), ax, ay - 6 + bob, 1);
    P.e(0, -6, 9.5, 8, '#8b5a2b'); P.e(0, -6, 7.6, 6.4, '#4a3020'); P.p(-7, -6, 14, 1, '#6b4426');
    P.p(-.7, -50, 1.4, 42, '#6b4426'); P.p(.7, -52, 4, 2, '#d24a43');
    for (let y = -46; y <= -24; y++) { const wd = 8 + (y + 46) / 22 * 7; P.p(-wd, y, wd * 2, 1, '#efe6cf'); P.p(wd * .3, y, wd * .7, 1, '#d8ccb0'); if (y === -36 || y === -35) P.p(-wd, y, wd * 2, 1, '#c0463e'); }
    P.p(-15, -24, 30, 1, '#6b4426');
    Q.e(0, 0, 9.5, 4.2, '#5a3a22', -1, 5); Q.e(-.5, -.3, 8.6, 3.4, '#8b5a2b', -1, 4); Q.e(0, -1, 9.5, 1.2, '#b07a42'); Q.p(-8, 2, 16, 1, '#6b4426');
    if (!up) Q.b(0, 3.6, 1.6, 1.4, '#d9a441');
    const lx = up ? -8 : -7, lyy = up ? -12 : -18; (up ? Q : P).l(lx, up ? -1 : -8, lx, lyy + 1, '#4a3a2a');
    outline(Bk); outline(Fr); b.drawImage(Bk, 0, 0);
    const rd = frame(vid(id, 0), dir, 'boat', f % 4); b.drawImage(rd.base, ax - rd.ox, ay - 3 + bob - rd.oy); g.drawImage(rd.emis, ax - rd.ox, ay - 3 + bob - rd.oy);
    b.drawImage(Fr, 0, 0);
    ell(b, ax, ay + 1, 15, 2.4, '#3a7ab0'); for (let i = 0; i < 5; i++) px(b, ax - 13 + i * 6 - (f % 2), ay + (i % 2), 3, 1, '#8ac8f0');
    px(g, ax + lx - 1, ay - 6 + bob + lyy - 1, 3, 3, 'rgba(255,200,110,1)'); px(g, ax + lx, ay - 6 + bob + lyy, 1, 1, '#fff6d8');
    for (let i = 0; i < 4; i++) px(g, ax - 14 + ((i * 9 + f * 3) % 28), ay - 2 + (i % 2) * 2, 1, 1, 'rgba(170,225,255,.6)');
    return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0, noSh: 1, lx, ly: lyy - 6 }; }
  if (st === 'boat') { const w = 64, h = 60, ax = 32, ay = h - 6, bob = Math.round(Math.sin(f / 8 * 6.283)), B = mk(w, h), E = mk(w, h), b = B.getContext('2d'), g = E.getContext('2d');
    ell(b, ax, ay - 2, 27, 6.5, '#244e7a'); ell(b, ax, ay - 2.5, 25, 5.4, '#3a7ab0');
    for (let i = 0; i < 8; i++) px(b, ax - 24 + i * 6 + (f % 2), ay - 4 + (i % 2) * 3, 3, 1, '#8ac8f0');
    const rd = frame(vid(id, 0), 'right', 'boat', f % 4); b.drawImage(rd.base, ax - 7 - rd.ox, ay - 5 + bob - rd.oy); g.drawImage(rd.emis, ax - 7 - rd.ox, ay - 5 + bob - rd.oy);
    const Hc = mk(w, h), P = pen(Hc.getContext('2d'), ax, ay - 6 + bob, 1);
    P.p(3, -34, 1.4, 30, '#6b4426'); P.p(4.4, -36, 4, 2, '#d24a43');
    for (let y = -33; y <= -9; y++) { const wd = (y + 33) / 24 * 11 + 1; P.p(4.6, y, wd, 1, '#efe6cf'); P.p(4.6 + wd * .6, y, wd * .4, 1, '#d8ccb0'); if (y === -21 || y === -20) P.p(4.6, y, wd, 1, '#c0463e'); }
    P.l(-15, -1, -15, -10, '#4a3a2a'); P.e(0, 0, 17, 6.5, '#5a3a22', 0, 7); P.e(-.5, -.5, 16, 5.5, '#8b5a2b', 0, 6); P.e(0, 0, 17, 1.6, '#b07a42'); P.p(-14, 2.5, 28, 1, '#6b4426');
    outline(Hc); b.drawImage(Hc, 0, 0);
    ell(b, ax, ay, 22, 2.4, '#3a7ab0'); for (let i = 0; i < 6; i++) px(b, ax - 18 + i * 7 - (f % 2), ay - 1 + (i % 2), 3, 1, '#8ac8f0');
    px(g, ax - 16, ay - 18 + bob, 3, 3, 'rgba(255,200,110,1)'); px(g, ax - 15, ay - 17 + bob, 1, 1, '#fff6d8');
    for (let i = 0; i < 4; i++) px(g, ax - 20 + ((i * 11 + f * 3) % 40), ay - 3 + (i % 2) * 2, 1, 1, 'rgba(170,225,255,.6)');
    return { base: B, emis: E, w, h, ox: ax, oy: ay, sr: 0, noSh: 1 }; }
  return frame(id, dir, 'idle', 0);
}
// ======================= Puente con el juego =======================
export { SP, RACE, frame as roundFrame };

// Colores de la creación de personaje (mismas tablas que el simulador de la propuesta)
const SKIN = {
  human: ['#f6d3b3', '#f0bf96', '#d9a07a', '#b97a52', '#8a5a3a', '#5e3c28'],
  // El último tono de cada raza es el «oscuro»: así todas tienen al menos 4 muestras distintas
  creature: ['#9eaaf0', '#b9a0f0', '#8ac0f0', '#c8b4e8', '#6a6ac0'],
  triton: [['#76c7b4', '#2f8f9a'], ['#5fb0c8', '#2f6f9a'], ['#8ad0a0', '#3a8a5a'], ['#4f9a9a', '#2a6a7a'], ['#2f7a7a', '#1f4f5a']],
  lizard: [['#8a7a52', '#5f5236'], ['#6f7a4a', '#4a5530'], ['#9a6a42', '#6a4428'], ['#5a5a4a', '#3a3a30'], ['#4a4030', '#2e281e']],
  orc: ['#7a9a4a', '#8aaa5a', '#7a9a4a', '#5f8040', '#6a7a4a', '#3f5a30'],
  // Drago: corteza (piel) y color de la copa de hojas
  drago: [['#9a7a56', '#4f8a3a'], ['#b08a62', '#5f9a3a'], ['#9a7a56', '#4f8a3a'], ['#7a5a3e', '#3f7a32'], ['#8a7a66', '#5a7a4a'], ['#5a3e2a', '#2f5a2a']],
};
// Enanos y humanos comparten los mismos tonos de piel (incluido el oscuro)
SKIN.dwarf = SKIN.human;
SKIN.elf = SKIN.human; // los elfos, de cualquier tono humano
/** Raza del juego → raza de la propuesta (el gallotia es el lagarto) */
const RACE_OF = { dwarf: 'dwarf', creature: 'creature', triton: 'triton', gallotia: 'lizard', lizard: 'lizard', elf: 'elf', orc: 'orc', drago: 'drago' };
// Tono de piel del juego (SKIN_COLORS) → índice de la tabla de cada raza
const SKIN_INDEX = { light: 1, medium: 2, tan: 3, dark: 5, gray: 3, green: 2 };
// Color de pelo del juego (HAIR_COLORS) → color de la propuesta
const HAIR = { black: '#1e1a16', brown: '#5a3a2a', blonde: '#e8d08a', red: '#8a3b22', white: '#eef0ff', gray: '#c9c3d6', grey: '#c9c3d6', blue: '#3a5fa8', green: '#3aa7a0', purple: '#c9c0ff' };
// Color de túnica del juego (TUNIC_COLORS) → camisa cuando no lleva nada en el cuerpo
const TUNIC = { blue: '#3e6fb5', red: '#a63d40', green: '#3f8a52', yellow: '#d9a441', purple: '#6a3aa8', brown: '#8a5a33', black: '#34343e', white: '#ece6d4', orange: '#c9702e', pink: '#d97a9a', gray: '#7a7a86', grey: '#7a7a86' };
const STYLE = { 1: 'short', 2: 'long', 3: 'bald', 4: 'ponytail', 5: 'braids', 6: 'buzz', 7: 'mohawk', short: 'short', long: 'long', bald: 'bald', ponytail: 'ponytail', braids: 'braids', buzz: 'buzz', crest: 'mohawk', mohawk: 'mohawk' };

// Objetos del juego (js/systems/ItemTypes.js) → cómo se ven en el muñeco
const GEAR = {
  HELMET_LEATHER: ['head', { hat: 'helm', helmCol: '#8a5a33', crest: 'none', openHelm: 1 }],
  HELMET_FULL: ['head', { hat: 'helm', crest: '#d24a43' }],
  HELMET_GOLD: ['head', { hat: 'helm', helmCol: '#e0b84a', crest: '#3a5fa8' }],
  HOOD_MAGE: ['head', { hat: 'hood', hoodCol: '#4a3a8a' }],
  TURBAN_DESERT: ['head', { hat: 'turban', hatCol: '#e8dcc0' }],
  CIRCLET_ELVEN: ['head', { hat: 'circlet' }],
  HAT_WIZARD: ['head', { hat: 'wizard' }],
  HOOD_ARCHER: ['head', { hat: 'hood', hoodCol: '#3f8a52' }],
  HALO: ['head', { hat: 'halo' }],
  ARMOR_LEATHER: ['body', { body: '#8a5a33', belt: '#4a2f27' }],
  ARMOR_PLATE: ['body', { body: '#7b8aa3', belt: '#4a2f27', plate: 1 }],
  ARMOR_PLATE_GOLD: ['body', { body: '#b8902e', belt: '#7a4a1a', plate: 1, plateCol: '#f0c75a' }],
  ROBE_MAGE: ['body', { body: '#3e4fb5', robe: 1, belt: '#d9a441' }],
  ROBE_DESERT: ['body', { body: '#e2cfa0', robe: 1, belt: '#b5562a' }],
  CLOAK_ELVEN: ['body', { body: '#3f7a4a', robe: 1, belt: '#c9a24a' }],
  MAIL_WARRIOR: ['body', { body: '#a63d40', belt: '#4a2f27', plate: 1 }],
  TUNIC_ARCHER: ['body', { body: '#3f8a52', belt: '#6b4a2b' }],
  HABIT_CLERIC: ['body', { body: '#ece6d4', robe: 1, belt: '#d9a441' }],
  SWORD: ['weapon', { item: 'sword', act: 'slash' }],
  SWORD_IRON: ['weapon', { item: 'sword', blade: '#eef3fa', act: 'slash' }],
  // Armas fluorescentes (de noche brillan, ver PlayerLight.js)
  SWORD_GLOW: ['weapon', { item: 'sword', blade: '#9effd8', act: 'slash' }],
  SPEAR_GLOW: ['weapon', { item: 'spear', blade: '#d6a8ff', act: 'slash' }],
  SCIMITAR: ['weapon', { item: 'scimitar', blade: '#f0e2b0', act: 'slash' }],
  AXE: ['weapon', { item: 'axe', blade: '#a8b0b8', act: 'slash' }],
  AXE_IRON: ['weapon', { item: 'axe', act: 'slash' }],
  PICKAXE: ['weapon', { item: 'pickaxe', blade: '#a8b0b8', act: 'slash' }],
  PICKAXE_IRON: ['weapon', { item: 'pickaxe', act: 'slash' }],
  FISHING_ROD: ['weapon', { item: 'rod', act: 'slash' }],
  BOW: ['weapon', { item: 'bow', act: 'shoot' }],
  BOW_ELVEN: ['weapon', { item: 'bow', bowCol: '#d9c27a', act: 'shoot' }],
  BOW_LONG_ELVEN: ['weapon', { item: 'bow', bowCol: '#efe6b8', act: 'shoot' }],
  STAFF_MAGE: ['weapon', { item: 'staff', orb: '#9ff3ff', fx: [111, 232, 255], light: { x: 7, y: -24, r: 24, i: .6, c: [111, 232, 255] } }],
  MACE: ['weapon', { item: 'mace' }],
  SHIELD: ['shield', { shield: 1 }],
  SHIELD_IRON: ['shield', { shield: 1, shCol: '#8a96a8', shRim: '#c7d2de' }],
  SHIELD_BRONZE: ['shield', { shield: 1, shCol: '#b0703a', shRim: '#d9a441' }],
  // Navidad (mismos colores que su icono en CozyItems)
  SANTA_SUIT: ['body', { body: '#c8262c', robe: 1, belt: '#2a2a33' }],
  SANTA_HAT: ['head', { hat: 'stocking', hatCol: '#c8262c', trim: '#f4f1de', pom: '#f4f1de' }],
  ELF_TUNIC: ['body', { body: '#2f9a45', belt: '#c8262c' }],
  ELF_HAT: ['head', { hat: 'stocking', hatCol: '#2f9a45', trim: '#c8262c', pom: '#ffd84a', tall: 1 }],
  CANDY_CANE: ['weapon', { item: 'club', blade: '#e8343c', act: 'slash' }],
  // Civilizaciones de Calima (mismos colores que su icono en CozyItems)
  TEZEZE_MAHO: ['weapon', { item: 'club', act: 'slash' }],
  PELLICO_MAHO: ['body', { body: '#b89a6a', robe: 1, belt: '#5a3a1e' }],
  BONETE_MAHO: ['head', { hat: 'cap', hatCol: '#9a6a3a', plume: '#f4f1de' }],
  BANOT_GUANCHE: ['weapon', { item: 'spear', blade: '#5a3c22', act: 'slash' }],
  TAMARCO_MENCEY: ['body', { body: '#a9763f', robe: 1, belt: '#b8343a' }],
  TARJA_DRAGO: ['shield', { shield: 1, shCol: '#9a4a32', shRim: '#c9785a' }],
  ESPADA_CASTELLANA: ['weapon', { item: 'sword', blade: '#f0f4f8', act: 'slash' }],
  COTA_CASTELLANA: ['body', { body: '#9aa3ad', belt: '#6e4526', plate: 1, plateCol: '#c8343a' }],
  CELADA_CASTELLANA: ['head', { hat: 'helm', helmCol: '#a8b0b8', crest: '#e0a526' }],
  TRIDENTE_ATLANTE: ['weapon', { item: 'spear', blade: '#f0a070', prongs: 1, act: 'slash' }],
  CORAZA_ORICALCO: ['body', { body: '#d8904a', belt: '#2f6f9a', plate: 1, plateCol: '#f8c890' }],
  JOPESH_TIRO: ['weapon', { item: 'scimitar', blade: '#f0c27a', act: 'slash' }],
  TUNICA_PURPURA: ['body', { body: '#8a3a9a', robe: 1, belt: '#e0a526' }],
  ARCO_TEJO_BRETON: ['weapon', { item: 'bow', bowCol: '#b06a3a', act: 'shoot' }],
  BRIGANTINA_BRETONA: ['body', { body: '#4a3e36', belt: '#c9cbc4', plate: 1, plateCol: '#7a6a5a' }],
  FRANCISCA_FRANCA: ['weapon', { item: 'axe', blade: '#e6edf5', act: 'slash' }],
  LORIGA_FRANCA: ['body', { body: '#8a96a3', belt: '#7a5129', plate: 1, plateCol: '#2f4fa8' }],
  ESCUDO_UMBO_FRANCO: ['shield', { shield: 1, shCol: '#2f4fa8', shRim: '#c9d2dc' }],
};
const RACE_LIGHT = { creature: { x: 0, y: -22, r: 20, i: .45, c: [159, 243, 255] }, triton: { x: 0, y: -20, r: 16, i: .35, c: [120, 255, 220] } };
const BARE = { head: { hat: null, hoodCol: null, helmCol: null, crest: null, openHelm: null, hatCol: null, plume: null, trim: null, pom: null, tall: null },
  body: { robe: null, plate: null, plateCol: null, apron: null }, weapon: { item: null, blade: null, bowCol: null, orb: null, light: null, prongs: null },
  shield: { shield: null, shCol: null, shRim: null } };

/** Id base de un objeto ('SWORD_IRON~R~str4' → 'SWORD_IRON') */
const baseItem = id => (typeof id === 'string' ? id : id && (id.id || id.type) || '').split('~')[0].toUpperCase();

/** Entrada de la tabla SKIN (color o [piel, secundario]) para una raza de la propuesta y un tono del juego */
function skinEntry(race, skinColor) {
  const skins = SKIN[race], si = SKIN_INDEX[String(skinColor || '').toLowerCase()];
  return skins[Math.min(skins.length - 1, si ?? (race === 'human' || race === 'dwarf' || race === 'elf' ? 1 : 0))];
}

/**
 * Color de piel real con el que se pinta el muñeco (raza del juego + tono elegido).
 * Sirve para que las muestras del creador coincidan con el personaje final.
 * @returns {string} hex
 */
export function roundSkinHex(race, skinColor) {
  const r = RACE_OF[String(race || '').toLowerCase()] || 'human', s = skinEntry(r, skinColor);
  return Array.isArray(s) ? s[0] : s;
}

/** Clase del juego → muñeco base de la propuesta */
function baseClass(cls) {
  const c = String(cls || '').toLowerCase();
  if (c === 'mage' || c === 'wizard' || c === 'sorcerer') return 'mage';
  if (c === 'cleric' || c === 'priest' || c === 'healer' || c === 'druid') return 'cleric';
  if (c === 'archer' || c === 'hunter' || c === 'ranger') return 'archer';
  if (c === 'shapeshifter') return 'shapeshifter';
  return 'warrior';
}

/**
 * Definición del muñeco a partir de la apariencia del juego y el equipo puesto.
 * @param {Object} a - {race, skinColor, tunicColor, hairColor, hairStyle, gender, outfit, class}
 * @param {Object} [eq] - {head, body, weapon, shield} con ids de ItemTypes (o null)
 */
export function roundPlayerDef(a = {}, eq = {}) {
  const cls = baseClass(a.class), base = SP[cls];
  const race = RACE_OF[String(a.race || '').toLowerCase()] || 'human';
  const fem = a.gender === 'female' || a.gender === 2 || a.gender === 'f';
  const D = Object.assign({}, base, race === 'human' ? {} : RACE[race].ov(cls === 'shapeshifter' ? 'warrior' : cls, base));
  // Ropa base: camisa del color de la túnica elegida; el equipo puesto la tapa
  Object.assign(D, BARE.head, BARE.body, BARE.weapon, BARE.shield, { body: TUNIC[String(a.tunicColor || '').toLowerCase()] || '#cbbf9f', belt: '#6b4a2b' });
  let act = null;
  for (const slot of ['head', 'body', 'weapon', 'shield']) {
    const g = GEAR[baseItem(eq && eq[slot])]; if (!g || g[0] !== slot) continue;
    const { act: ac, ...set } = g[1]; Object.assign(D, set); if (ac) act = ac;
  }
  if (!D.light && RACE_LIGHT[race]) D.light = RACE_LIGHT[race]; // brillo propio de la raza (criatura, tritón)
  D.act = act || (base.act === 'shoot' ? 'wave' : base.act);
  if (D.item !== 'staff') D.fx = base.fx;
  let skin = skinEntry(race, a.skinColor), sec = null;
  if (Array.isArray(skin)) [skin, sec] = skin; // tritón: piel y aletas; gallotia: piel y escamas
  const style = STYLE[a.hairStyle] || (fem ? (race === 'dwarf' ? 'braids' : 'long') : 'short');
  Object.assign(D, { g: 'none', fem: fem ? 1 : null, skin, hair: HAIR[String(a.hairColor || '').toLowerCase()] || D.hair,
    long: style === 'long' ? 1 : null, ponytail: style === 'ponytail' ? 1 : null, braids: style === 'braids' ? 1 : null, bald: style === 'bald' ? 1 : null,
    buzz: style === 'buzz' ? 1 : null, mohawk: style === 'mohawk' ? 1 : null,
    beard: fem ? null : race === 'dwarf' ? 'big' : null, stache: null });
  if (race === 'triton') D.fin = sec;
  if (race === 'lizard') Object.assign(D, { scale: sec, bald: 1, long: null, braids: null, buzz: null, mohawk: null, ears: null });
  // Drago: respeta peinado y color de pelo elegidos; la copa de hojas se pinta siempre encima (también calvo)
  if (race === 'drago') Object.assign(D, { leaf: sec, ears: null });
  if (String(a.outfit || '').toLowerCase() === 'nude' && !(eq && GEAR[baseItem(eq.body)]))
    Object.assign(D, { body: skin, boot: dk(skin), belt: null, bare: 1, ribs: null, cross: null });
  return D;
}

let defSeq = 0;
const defIds = new Map();
/** Registra una definición en el catálogo (una vez por combinación) y devuelve su id */
function defId(D) {
  const key = JSON.stringify(D);
  let id = defIds.get(key);
  if (!id) { id = '_g' + (++defSeq); SP[id] = D; defIds.set(key, id); }
  return id;
}

const spriteCache = new Map();
/**
 * Sprite del juego en el estilo de la propuesta 5.
 * @param {string|Object} who - id del catálogo (goblin, merchant…) o una definición
 * @param {string} dir - down | up | left | right
 * @param {number} [TILE=32]
 * @returns {HTMLCanvasElement} canvas con round=true y el anclaje ax/ay
 */
export function roundSprite(who, dir = 'down', TILE = 32, anim = 'idle', f = 0) {
  const id = typeof who === 'string' ? who : defId(who);
  if (!SP[id]) return null;
  const key = id + '|' + dir + '|' + TILE + '|' + anim + f;
  let cv = spriteCache.get(key);
  if (cv) return cv;
  const [st, sub] = anim.split(':');
  const fr = STATES.includes(st) ? stateFrame(id, dir, st, f, sub || (st === 'ride' ? 'idle' : undefined)) : frame(id, dir, anim, f);
  // Base + capa emisiva (llamas, orbes, ojos que brillan) en un solo canvas
  cv = mk(fr.w, fr.h);
  const c = cv.getContext('2d'); c.drawImage(fr.base, 0, 0); c.drawImage(fr.emis, 0, 0);
  cv.round = true;
  // Luz que emite (orbe, ojos, llama...): de noche ilumina el entorno (NightLight.js)
  const L = SP[id].light, sk = SP[id].k || 1;
  if (fr.noSh) cv.lt = { x: fr.ox + (fr.lx ?? (dir === 'left' ? 16 : -16)), y: fr.oy + (fr.ly ?? -18), r: 44, i: .75, c: [255, 200, 110] }; // farol del barco
  else if (L) cv.lt = { x: fr.ox + (dir === 'left' ? -1 : 1) * ((dir === 'up' || dir === 'down') && SP[id].kind !== 'hum' ? 0 : L.x || 0) * sk, y: fr.oy + (L.y || 0) * sk, r: L.r * sk, i: L.i, c: L.c };
  cv.ax = Math.round(fr.ox - TILE / 2);   // centrado en la casilla
  cv.ay = Math.round(fr.oy - (TILE - 3)); // pies a 3 px del borde inferior, como los sprites del juego
  spriteCache.set(key, cv);
  return cv;
}

/**
 * Animaciones de los personajes: nombre de la animación, n.º de fotogramas y ms por fotograma
 * (mismos tiempos que la escena de la propuesta 5). 'act' se reproduce una vez desde el golpe.
 */
export const ROUND_ANIMS = {
  idle: [4, 260], walk: [6, 95], act: [6, 70], med: [8, 160], sleep: [8, 260], rest: [6, 110],
  play: [8, 150], ride: [4, 220], 'ride:walk': [6, 60], boat: [8, 180], swim: [6, 150], 'swim:walk': [6, 90], sride: [6, 200], 'sride:walk': [6, 90],
  dive: [6, 85], emerge: [6, 85],
};
export const IDLE_STILL_MS = 1500; // ms quieto en el fotograma de reposo antes de respirar
export const ROUND_ACT_MS = ROUND_ANIMS.act[0] * ROUND_ANIMS.act[1];

/**
 * Estado de animación de un personaje a partir de lo que está haciendo.
 * @param {Object} s - { moving, attackAge (ms desde el golpe), meditating, sailing, pose: sleep|play|ride|rest }
 * @param {number} now - reloj en ms
 * @returns {{anim:string, f:number}}
 */
export function roundAnimState(s = {}, now = Date.now()) {
  const loop = anim => { const [n, ms] = ROUND_ANIMS[anim]; return { anim, f: Math.floor(now / ms) % n }; };
  if (s.sailing) return loop('boat');
  // 🌊 Al cruzar la orilla nadando: se sumerge (entra al agua) o sale del agua, una sola vez
  if (s.waterAge != null && s.waterAge >= 0 && (s.waterMove === 'dive' || s.waterMove === 'emerge')) {
    const [n, ms] = ROUND_ANIMS[s.waterMove];
    if (s.waterAge < n * ms) return { anim: s.waterMove, f: Math.floor(s.waterAge / ms) };
  }
  // 🌊 Tritón en el agua sin barca: nada (o cabalga su caballito de mar)
  if (s.swimming) return loop(s.pose === 'ride' ? (s.moving ? 'sride:walk' : 'sride') : (s.moving ? 'swim:walk' : 'swim'));
  if (s.pose === 'ride') return loop(s.moving ? 'ride:walk' : 'ride');
  if (s.attackAge != null && s.attackAge >= 0 && s.attackAge < ROUND_ACT_MS) return { anim: 'act', f: Math.floor(s.attackAge / ROUND_ANIMS.act[1]) };
  if (s.moving) return loop('walk');
  if (s.meditating) return loop('med');
  if (s.pose === 'sleep' || s.pose === 'play' || s.pose === 'rest') return loop(s.pose);
  // Al pararse queda en el fotograma de reposo de su dirección (sin arrastrar la fase de un reloj global)
  // y la respiración (sube y baja un píxel) no empieza hasta un rato después, para que no parezca un paso de más
  if (s.restAge != null && s.restAge >= 0) {
    const [n, ms] = ROUND_ANIMS.idle, t = s.restAge - IDLE_STILL_MS;
    return { anim: 'idle', f: t < 0 ? 0 : Math.floor(t / ms) % n };
  }
  return loop('idle');
}

/** Sprite animado del jugador (andar, atacar, meditar, dormir, tocar, cabalgar, navegar) */
export function roundPlayerAnimSprite(appearance, equipment, facing = 'down', TILE = 32, state = {}, now = Date.now()) {
  const { anim, f } = roundAnimState(state, now);
  const dir = ['up', 'left', 'right'].includes(facing) ? facing : 'down';
  return roundSprite(roundPlayerDef(appearance, equipment), dir, TILE, anim, f);
}

/** Los cuatro sprites del personaje (misma interfaz que generateCustomCharacterSprites) */
export function generateRoundCharacterSprites(appearance = {}, TILE = 32, equipment = {}) {
  const D = roundPlayerDef(appearance, equipment);
  return {
    player: roundSprite(D, 'down', TILE), playerUp: roundSprite(D, 'up', TILE),
    playerLeft: roundSprite(D, 'left', TILE), playerRight: roundSprite(D, 'right', TILE),
  };
}

/** Sprites del jugador según hacia dónde mira, con su equipo dibujado en el muñeco */
export function roundPlayerSprite(appearance, equipment, facing = 'down', TILE = 32) {
  return roundSprite(roundPlayerDef(appearance, equipment), ['up', 'left', 'right'].includes(facing) ? facing : 'down', TILE);
}

// PNJ del juego (NPCSprites.js) → PNJ de la propuesta
export const ROUND_NPCS = {
  npc: 'quest_giver', npc_merchant: 'merchant', npc_blacksmith: 'blacksmith', npc_healer: 'healer', npc_banker: 'banker',
  npc_trainer: 'trainer', npc_alchemist: 'alchemist', npc_guard: 'guard', npc_mage: 'spellseller', npc_carpenter: 'carpenter',
  npc_innkeeper: 'innkeeper', npc_quest_giver: 'quest_giver', npc_spellseller: 'spellseller', npc_bard: 'bard',
};
// Enemigos y animales del juego → misma clave en la propuesta
export const ROUND_MOBS = ['goblin', 'bandit', 'orc', 'skeleton', 'troll', 'cave_troll', 'mountain_troll', 'mountain_giant', 'demon',
  'cave_golem', 'ancient_guardian', 'wolf', 'lion', 'bear', 'mountain_goat', 'monoloco', 'spider', 'scorpion', 'crab', 'slime', 'bat',
  'elemental', 'wyrmling', 'dragon', 'magma_dragon', 'great_dragon', 'horse', 'cow', 'sheep', 'majorera_goat', 'camel', 'giant_lizard', 'chicken', 'bird', 'pardela', 'worm', 'seahorse', 'jellyfish', 'sea_turtle'];

/**
 * Sprites de PNJ y enemigos en el estilo de la propuesta 5 (sustituyen a los de las
 * mismas claves). Los enemigos se dibujan de frente si son humanoides y de lado si no.
 */
export function generateRoundWorldSprites(TILE = 32) {
  if (typeof document === 'undefined') return {};
  const out = {};
  for (const [key, id] of Object.entries(ROUND_NPCS)) out[key] = roundSprite(id, 'down', TILE);
  for (const id of ROUND_MOBS) {
    const kd = SP[id].kind;
    out[id] = roundSprite(id, kd === 'hum' || kd === 'mono' || kd === 'golem' ? 'down' : 'right', TILE);
  }
  return out;
}

/**
 * Dibuja el muñeco redondo del personaje (de frente, sin equipo salvo el que se pase) recortado y
 * ampliado a píxeles enteros para que llene el canvas: vista previa de crear y elegir personaje.
 * @returns {boolean} si se ha dibujado
 */
export function drawRoundPreview(canvas, appearance = {}, equipment = {}, { alpha = 1, now = 0 } = {}) {
  if (!canvas || typeof document === 'undefined') return false;
  const sp = roundSprite(roundPlayerDef(appearance, equipment), 'down', 32, 'idle', Math.floor(now / ROUND_ANIMS.idle[1]) % ROUND_ANIMS.idle[0]);
  if (!sp) return false;
  const bb = bbox(sp), bw = bb.x1 - bb.x0 + 1, bh = bb.y1 - bb.y0 + 1, W = canvas.width, H = canvas.height;
  const s = Math.max(1, Math.floor(Math.min(W / bw, H / bh)));
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false; c.globalAlpha = alpha;
  c.drawImage(sp, bb.x0, bb.y0, bw, bh, Math.round((W - bw * s) / 2), Math.round((H - bh * s) / 2), bw * s, bh * s);
  c.globalAlpha = 1;
  return true;
}

/**
 * Variantes de dibujo que manda el servidor (`variant`): pelaje del caballo y color del pájaro,
 * mismas tablas que GodotEnemySprites (HORSE_COATS, BIRD_COLORS) y Godot.
 */
const VARIANT_COLORS = {
  horse: [['#8a5a32', '#3a2618'], ['#2a2420', '#141010'], ['#e4e0d8', '#a8a098'], ['#b0602a', '#7a3a18'], ['#d8b060', '#f2ead0'], ['#f0ece4', '#3a2618', '#7a4a28']],
  bird: [['#8a6a4a', '#e8d8c0', '#e0a020'], ['#c02828', '#e86a5a', '#f0b020'], ['#3a6ac8', '#e8eef8', '#e0a020'], ['#e8c020', '#f8ec90', '#e08020'],
    ['#2a2a2a', '#3e3a36', '#f0a020'], ['#4a9a3a', '#c8e8a0', '#e0a020'], ['#7a6a5a', '#e06a30', '#d09030']],
};
/** Id del catálogo para la variante v de un dibujo (o el id normal si no tiene variantes) */
export function roundVariantId(look, v) {
  const T = VARIANT_COLORS[look];
  if (!T || !SP[look] || !Number.isInteger(v)) return SP[look] ? look : null;
  const n = ((v % T.length) + T.length) % T.length, id = look + '#' + n;
  if (!SP[id]) {
    const [a, b, c] = T[n];
    SP[id] = Object.assign({}, SP[look], look === 'horse'
      ? { fur: a, hmane: b, belly: c || lt(a), snout: c || lt(a) }
      : { col: a, breast: b, beak: c });
  }
  return id;
}
/** Sprite redondo de un monstruo/animal con su variante (como generateRoundWorldSprites) */
export function roundVariantSprite(look, v, TILE = 32) {
  const id = roundVariantId(look, v);
  if (!id) return null;
  const kd = SP[id].kind;
  return roundSprite(id, kd === 'hum' || kd === 'mono' || kd === 'golem' ? 'down' : 'right', TILE);
}

/**
 * Sprite redondo de un monstruo/animal mirando hacia `dir` (up|down|left|right), ya orientado
 * (no hay que voltearlo). Los dibujos que solo existen de perfil usan `facing` (<0 izquierda)
 * al ir arriba/abajo. Sin `dir` (aún no se ha movido): los humanoides de frente, el resto de perfil.
 */
export function roundMobSprite(look, variant, dir, facing = 1, TILE = 32) {
  const id = roundVariantId(look, variant);
  if (!id) return null;
  const kd = SP[id].kind, side = facing < 0 ? 'left' : 'right';
  let d = dir;
  if (!d) d = kd === 'hum' || kd === 'mono' || kd === 'golem' ? 'down' : side;
  if ((d === 'up' || d === 'down') && !DIR4_KINDS.has(kd)) d = side;
  return roundSprite(id, d, TILE);
}
