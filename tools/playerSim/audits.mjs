/**
 * Comprobaciones visuales que haría un jugador mirando la pantalla.
 * Las funciones "puras" se exportan aparte para poder testearlas sin navegador.
 */

/** Ancho aproximado de un nombre pintado en el canvas, en casillas (medido en capturas: ~0.2 casillas/letra). */
export const LABEL_TILES_PER_CHAR = 0.2;

/**
 * Problemas con los nombres de NPC pintados sobre el mapa:
 * dos NPC en la misma casilla, nombres que se pisan en la misma fila y nombres repetidos.
 */
export function npcLabelIssues(npcs) {
    const out = [];
    for (let i = 0; i < npcs.length; i++) {
        for (let j = i + 1; j < npcs.length; j++) {
            const a = npcs[i], b = npcs[j];
            if (a.x === b.x && a.y === b.y) { out.push(`NPC en la misma casilla (${a.x},${a.y}): "${a.name}" y "${b.name}"`); continue; }
            if (a.y !== b.y) continue;
            const halfWidths = (a.name.length + b.name.length) * LABEL_TILES_PER_CHAR / 2;
            if (Math.abs(a.x - b.x) < halfWidths) out.push(`Nombres de NPC solapados en la fila ${a.y}: "${a.name}" (x=${a.x}) y "${b.name}" (x=${b.x})`);
        }
    }
    const counts = {};
    for (const n of npcs) counts[n.name] = (counts[n.name] || 0) + 1;
    for (const [name, c] of Object.entries(counts)) if (c > 1) out.push(`NPC repetido en el mapa: "${name}" aparece ${c} veces`);
    return out;
}

export async function auditNpcLabels(page) {
    const npcs = await page.evaluate(async () => {
        const { gameState: s } = await import('/js/state.js');
        return (s.npcs || []).filter(n => !n.currentMap || n.currentMap === s.currentMap)
            .map(n => ({ name: String(n.name || ''), x: n.x, y: n.y }));
    }).catch(() => []);
    return npcLabelIssues(npcs);
}

/**
 * Botones/controles visibles: que no se salgan de la pantalla, que no se tapen entre sí
 * y que la página no tenga scroll horizontal.
 */
export async function auditLayout(page) {
    const raw = await page.evaluate(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const issues = [];
        if (document.documentElement.scrollWidth > vw + 1) issues.push(`La página tiene scroll horizontal (${document.documentElement.scrollWidth}px > ${vw}px)`);
        const label = el => (el.getAttribute('aria-label') || el.id || el.textContent || el.className || el.tagName).toString().trim().replace(/\s+/g, ' ').slice(0, 40);
        const els = [...document.querySelectorAll('button, a.login-button, input:not([type=hidden]), select, .spell-slot, .quick-slot, [data-action]')]
            .filter(el => {
                const cs = getComputedStyle(el), r = el.getBoundingClientRect();
                return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && el.offsetParent !== null
                    && el.closest('[hidden]') === null;
            })
            // Solo lo que está pintado encima de todo en su centro (descarta lo tapado por modales)
            .filter(el => {
                const r = el.getBoundingClientRect();
                const cx = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
                const top = document.elementFromPoint(cx, cy);
                return top && (el.contains(top) || top.contains(el));
            });
        const rects = els.map(el => { const r = el.getBoundingClientRect(); return { el, x: r.left, y: r.top, w: r.width, h: r.height }; });
        for (const r of rects) {
            if (r.y > vh || r.y + r.h < 0) continue; // fuera de scroll vertical: aceptable
            if (r.x < -1 || r.x + r.w > vw + 1) issues.push(`"${label(r.el)}" se sale por el lateral de la pantalla`);
        }
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i], b = rects[j];
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (w > 6 && h > 6) issues.push(`"${label(a.el)}" y "${label(b.el)}" se solapan (${Math.round(w)}x${Math.round(h)}px)`);
        }
        return issues;
    }).catch(() => []);
    return raw;
}
