/**
 * Rareza y propiedades aleatorias de los objetos (estilo Diablo).
 *
 * Las genera el servidor al soltar el botín (calima-online-server/src/data/itemRarity.js) y
 * viajan en el id del objeto, así inventario, banco, comercio y equipo funcionan sin cambios:
 *
 *   BASE~RAREZA~afijo+valor.afijo+valor      p. ej.  SWORD_IRON~R~str4.def2
 *
 *   RAREZA: M mágico (1 propiedad), R raro (2), L legendario (3). Sin sufijo: normal.
 *   str Fuerza (+daño), def Defensa (+% reducción), xp Sabiduría (+% experiencia).
 *
 * Funciones puras (sin dependencias) para poder probarlas en Node.
 */

export const RARITY_SEP = '~';

export const RARITIES = {
    M: { key: 'magic', name: 'Mágico', color: '#4f8cff' },
    R: { key: 'rare', name: 'Raro', color: '#f2d22e' },
    L: { key: 'legendary', name: 'Legendario', color: '#ff8a1f' }
};

/** Mismos rangos que el servidor; aquí solo hace falta el máximo (para recortar) y el texto */
export const AFFIXES = {
    str: { name: 'Fuerza', suffix: 'del Oso', max: 8, format: v => `+${v} fuerza (daño)` },
    def: { name: 'Defensa', suffix: 'de la Tortuga', max: 6, format: v => `+${v}% defensa` },
    xp: { name: 'Sabiduría', suffix: 'del Búho', max: 15, format: v => `+${v}% experiencia` }
};
const AFFIX_KEYS = Object.keys(AFFIXES);
export const MAX_XP_BONUS = 50;

/** { baseId, rarity: 'M'|'R'|'L'|null, affixes: {str?, def?, xp?} } */
export function parseItemId(id) {
    const [baseId, r, list] = String(id ?? '').split(RARITY_SEP);
    const out = { baseId, rarity: null, affixes: {} };
    if (!RARITIES[r]) return out;
    out.rarity = r;
    for (const part of String(list || '').split('.')) {
        const m = /^([a-z]+)(\d+)$/.exec(part);
        if (!m || !AFFIXES[m[1]]) continue;
        out.affixes[m[1]] = Math.min(AFFIXES[m[1]].max, parseInt(m[2], 10));
    }
    return out;
}

export function isRarityId(id) {
    return typeof id === 'string' && id.includes(RARITY_SEP);
}

/**
 * Definición de un objeto con rareza a partir de la del objeto base.
 * Nombre: «Espada de Hierro del Oso» (sufijo de la propiedad más alta).
 * @returns {Object|undefined}
 */
export function deriveItemDef(id, baseTypes) {
    const { baseId, rarity, affixes } = parseItemId(id);
    const base = baseTypes[baseId];
    if (!base || !rarity) return undefined;
    const keys = AFFIX_KEYS.filter(k => affixes[k] > 0);
    if (!keys.length) return undefined;
    const top = keys.reduce((a, b) => (affixes[b] / AFFIXES[b].max > affixes[a] / AFFIXES[a].max ? b : a));
    const r = RARITIES[rarity];
    const lines = keys.map(k => AFFIXES[k].format(affixes[k]));
    return {
        ...base,
        name: `${base.name} ${AFFIXES[top].suffix}`,
        baseId,
        rarity: r.key,
        rarityName: r.name,
        rarityColor: r.color,
        affixes,
        affixLines: lines,
        description: `${base.description || ''} · ${r.name}: ${lines.join(', ')}`
    };
}

/** Suma de propiedades del equipo ({ slot: itemId }) */
export function equipmentAffixes(equipped) {
    const total = { str: 0, def: 0, xp: 0 };
    for (const id of Object.values(equipped || {})) {
        if (!isRarityId(id)) continue;
        const { affixes } = parseItemId(id);
        for (const k of AFFIX_KEYS) total[k] += affixes[k] || 0;
    }
    total.xp = Math.min(MAX_XP_BONUS, total.xp);
    return total;
}
