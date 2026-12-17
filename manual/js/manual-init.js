/**
 * manual-init.js
 * Genera el contenido del manual con los datos y dibujos del juego:
 *  - game-catalog.js: objetos, hechizos y monstruos animados
 *  - world-catalog.js: clases, habilidades, recursos, NPCs y mapas
 */

import { renderGameCatalog } from './game-catalog.js';
import { renderWorldCatalog } from './world-catalog.js';

export function initializeManual() {
    for (const [name, render] of [['catálogo del juego', renderGameCatalog], ['catálogo del mundo', renderWorldCatalog]]) {
        try {
            render();
        } catch (err) {
            console.error(`No se pudo generar el ${name}:`, err);
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeManual);
} else {
    initializeManual();
}

/**
 * Marca en el índice la sección que se está leyendo y, en móvil (índice en
 * una fila deslizable), desplaza esa fila para que el enlace activo se vea.
 */
function setupActiveNav() {
    const links = [...document.querySelectorAll('nav a[href^="#"]')];
    const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const sections = [...byId.keys()].map(id => document.getElementById(id)).filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const list = links[0].closest('ul');
    let current = null;
    const activate = (id) => {
        const link = byId.get(id);
        if (!link || link === current) return;
        current?.classList.remove('active');
        current?.removeAttribute('aria-current');
        link.classList.add('active');
        link.setAttribute('aria-current', 'location');
        current = link;
        if (list && list.scrollWidth > list.clientWidth) {
            const left = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
            list.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        }
    };
    const visible = new Set();
    const observer = new IntersectionObserver((entries) => {
        for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
        const first = sections.find(s => visible.has(s));
        if (first) activate(first.id);
    }, { rootMargin: '-70px 0px -55% 0px' });
    sections.forEach(s => observer.observe(s));
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupActiveNav);
} else {
    setupActiveNav();
}
