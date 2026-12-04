#!/usr/bin/env node
/**
 * Genera la imagen del mapa del mundo (img/world_map.png) a partir de los JSON reales
 * de js/world/maps (los mismos que usan servidor y Godot), y el fichero de disposición
 * js/world/WorldMapLayout.js que usa la interfaz (js/ui/WorldMap.js).
 *
 * Cada mapa se pinta casilla a casilla con colores naturales, ruido y sombreado de relieve,
 * colocado en su `worldPosition`. Cuevas y mazmorras se dibujan en su celda con marco de roca.
 *
 * Uso: node tools/renderWorldMap.mjs   (volver a ejecutar tras scripts/buildWorld.js)
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAPS_DIR = path.join(ROOT, 'js/world/maps');
const PX = 3;                      // píxeles por casilla
const CELL_W = 60 * PX, CELL_H = 40 * PX;
const MARGIN = 36;

// ---------- Carga de mapas ----------
const maps = {};
for (const f of fs.readdirSync(MAPS_DIR).filter(f => f.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(MAPS_DIR, f), 'utf8'));
  const wp = m.worldPosition;
  if (!wp || wp.x > 20 || wp.y > 20 || m.type === 'test_arena') continue;
  maps[f.slice(0, -5)] = m;
}
const cols = Math.max(...Object.values(maps).map(m => m.worldPosition.x)) + 1;
const rows = Math.max(...Object.values(maps).map(m => m.worldPosition.y)) + 1;
const W = cols * CELL_W + MARGIN * 2, H = rows * CELL_H + MARGIN * 2;

// ---------- Ruido determinista ----------
function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(x, y, scale, s) {
  const gx = x / scale, gy = y / scale, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => smooth(x, y, 40, s) * 0.5 + smooth(x, y, 14, s + 1) * 0.3 + smooth(x, y, 5, s + 2) * 0.2;

// ---------- Paleta ----------
const COLORS = {
  0: [92, 128, 62], 1: [48, 92, 138], 2: [128, 126, 118], 3: [44, 86, 40], 4: [96, 88, 80],
  5: [150, 78, 58], 6: [96, 86, 74], 7: [36, 32, 30], 8: [168, 142, 98], 9: [150, 130, 100],
  11: [176, 166, 146], 14: [186, 172, 140], 15: [168, 128, 92], 17: [120, 100, 80], 19: [120, 100, 80],
  20: [206, 188, 138], 21: [180, 160, 120], 22: [118, 108, 98], 23: [86, 82, 80], 28: [140, 120, 90],
  31: [74, 70, 68], 32: [150, 144, 134], 34: [84, 70, 54], 36: [110, 104, 96], 37: [160, 158, 150],
  38: [124, 86, 52]
};
const HEIGHT = { 3: 0.6, 4: 0.8, 5: 0.9, 7: 1, 15: 0.7, 22: 1, 23: 1.3, 34: 0.4, 36: 0.6, 37: 0.8 };
const TREE = new Set([3, 34]);

// ---------- Lienzo ----------
const img = new Uint8Array(W * H * 3);
const put = (x, y, [r, g, b]) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = Math.max(0, Math.min(255, r)); img[i + 1] = Math.max(0, Math.min(255, g)); img[i + 2] = Math.max(0, Math.min(255, b));
};
const get = (x, y) => { const i = (y * W + x) * 3; return [img[i], img[i + 1], img[i + 2]]; };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// Fondo: tierra salvaje sin cartografiar (pergamino con relieve tenue)
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 7);
    put(x, y, mix([196, 176, 132], [150, 128, 90], n).map(v => v + (hash(x, y, 9) - 0.5) * 5));
  }
}

function renderMap(id, m) {
  const ox = MARGIN + m.worldPosition.x * CELL_W, oy = MARGIN + m.worldPosition.y * CELL_H;
  const base = m.layers.base, props = m.layers.props || [], roofs = m.layers.roofs || [];
  const h = base.length, w = base[0].length;
  const underground = m.type === 'dungeon';
  const tileAt = (tx, ty) => {
    tx = Math.max(0, Math.min(w - 1, tx)); ty = Math.max(0, Math.min(h - 1, ty));
    return roofs[ty]?.[tx] ? 5 : (props[ty]?.[tx] || base[ty][tx]);
  };
  const height = (tx, ty) => HEIGHT[tileAt(tx, ty)] || 0;
  for (let py = 0; py < h * PX; py++) {
    for (let px = 0; px < w * PX; px++) {
      const tx = Math.floor(px / PX), ty = Math.floor(py / PX);
      const t = tileAt(tx, ty);
      let c = COLORS[t] || [110, 110, 110];
      const gx = ox + px, gy = oy + py;
      // Variación natural
      const n = fbm(gx, gy, 3) - 0.5, grain = (hash(gx, gy, 5) - 0.5);
      c = c.map(v => v * (1 + n * 0.3) + grain * 6);
      if (t === 1) { // agua: más clara cerca de la orilla, reflejos
        const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(tx + dx, ty + dy) !== 1);
        if (shore) c = mix(c, [96, 150, 170], 0.45);
        if (hash(gx, gy, 11) > 0.97) c = mix(c, [220, 235, 245], 0.5);
      }
      if (TREE.has(t)) { // copa redondeada con luz arriba-izquierda
        const fx = (px % PX) / (PX - 1 || 1), fy = (py % PX) / (PX - 1 || 1);
        c = c.map(v => v * (1.25 - (fx + fy) * 0.3));
      }
      // Relieve: sombreado por pendiente (luz desde el noroeste)
      const slope = height(tx - 1, ty - 1) - height(tx + 1, ty + 1);
      c = c.map(v => v * (1 - slope * 0.18));
      if (underground) c = c.map(v => v * 0.85);
      put(gx, gy, c);
    }
  }
  // Suavizado (aspecto pictórico en vez de píxeles moteados)
  const bw = w * PX, bh = h * PX;
  for (let pass = 0; pass < 2; pass++) {
    const src = new Float32Array(bw * bh * 3);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) src.set(get(ox + x, oy + y), (y * bw + x) * 3);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const acc = [0, 0, 0]; let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
        const k = (yy * bw + xx) * 3, wgt = dx === 0 && dy === 0 ? 4 : 1;
        acc[0] += src[k] * wgt; acc[1] += src[k + 1] * wgt; acc[2] += src[k + 2] * wgt; n += wgt;
      }
      put(ox + x, oy + y, acc.map(v => v / n + (hash(ox + x, oy + y, 20 + pass) - 0.5) * 2));
    }
  }
  // Marco: borde suave para mapas de superficie, marco de roca para cuevas y mazmorras
  const frame = underground ? 4 : 0;
  for (let i = 0; i < frame; i++) {
    for (let x = ox - i; x < ox + w * PX + i; x++) {
      put(x, oy - 1 - i, underground ? [28, 24, 22] : mix(get(x, oy), [0, 0, 0], 0.15));
      put(x, oy + h * PX + i, underground ? [28, 24, 22] : mix(get(x, oy + h * PX - 1), [0, 0, 0], 0.15));
    }
    for (let y = oy - i; y < oy + h * PX + i; y++) {
      put(ox - 1 - i, y, underground ? [28, 24, 22] : mix(get(ox, y), [0, 0, 0], 0.15));
      put(ox + w * PX + i, y, underground ? [28, 24, 22] : mix(get(ox + w * PX - 1, y), [0, 0, 0], 0.15));
    }
  }
}
for (const [id, m] of Object.entries(maps)) renderMap(id, m);

// Viñeta de pergamino envejecido
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x / W - 0.5) * 2, dy = (y / H - 0.5) * 2;
    const v = Math.max(0, Math.hypot(dx, dy) - 0.75) * 0.55;
    if (v > 0) put(x, y, mix(get(x, y), [60, 40, 20], Math.min(0.6, v)));
  }
}

// ---------- PNG ----------
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
const raw = Buffer.alloc((W * 3 + 1) * H);
const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
for (let y = 0; y < H; y++) { // filtro Paeth: PNG mucho más pequeño
  const o = y * (W * 3 + 1); raw[o] = 4;
  for (let i = 0; i < W * 3; i++) {
    const cur = img[y * W * 3 + i], a = i >= 3 ? img[y * W * 3 + i - 3] : 0;
    const b = y ? img[(y - 1) * W * 3 + i] : 0, c = y && i >= 3 ? img[(y - 1) * W * 3 + i - 3] : 0;
    raw[o + 1 + i] = (cur - paeth(a, b, c)) & 255;
  }
}
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync(path.join(ROOT, 'img/world_map.png'), png);

// ---------- Disposición para la interfaz ----------
const layout = { image: 'img/world_map.png', width: W, height: H, maps: {}, links: [] };
const seen = new Set();
const addLink = (a, b, kind) => {
  const key = [a, b].sort().join('|') + kind;
  if (seen.has(key) || !maps[a] || !maps[b]) return;
  seen.add(key); layout.links.push([a, b, kind]);
};
for (const [id, m] of Object.entries(maps)) {
  layout.maps[id] = {
    name: m.name, description: m.description || '', type: m.type,
    x: MARGIN + m.worldPosition.x * CELL_W, y: MARGIN + m.worldPosition.y * CELL_H, w: CELL_W, h: CELL_H,
    portals: (m.portals || []).map(p => ({ x: MARGIN + m.worldPosition.x * CELL_W + p.x * PX, y: MARGIN + m.worldPosition.y * CELL_H + p.y * PX, to: p.targetMap, name: p.name }))
  };
  for (const to of Object.values(m.adjacentMaps || {})) addLink(id, to, 'road');
  for (const p of m.portals || []) {
    const kind = /piedra de viaje/i.test(p.name || '') ? 'waystone' : 'entrance';
    addLink(id, p.targetMap, kind);
  }
}
fs.writeFileSync(path.join(ROOT, 'js/world/WorldMapLayout.js'),
  `// Generado por tools/renderWorldMap.mjs a partir de js/world/maps/*.json. No editar a mano.\nexport const WORLD_MAP_LAYOUT = ${JSON.stringify(layout, null, 1)};\n`);
console.log(`✅ img/world_map.png ${W}x${H}, ${Object.keys(maps).length} mapas, ${layout.links.length} conexiones`);
