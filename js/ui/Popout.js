/**
 * Popout.js
 * Ventana modal genérica para mostrar paneles que viven en la barra lateral
 * cuando ésta está oculta (móvil / ventana estrecha) o contenido suelto
 * (misiones, estadísticas) abierto desde el menú ☰.
 */

let current = null; // { el, parent, next, onClose }

/** ¿El elemento está dentro de la barra lateral y ésta no se ve? */
export function isInHiddenSidebar(el, win = globalThis.window) {
    const sidebar = el && el.closest ? el.closest('.sidebar') : null;
    if (!sidebar || !win || !win.getComputedStyle) return false;
    return win.getComputedStyle(sidebar).display === 'none';
}

function ensureOverlay(doc) {
    let overlay = doc.getElementById('uiPopout');
    if (overlay) return overlay;
    overlay = doc.createElement('div');
    overlay.id = 'uiPopout';
    overlay.className = 'ui-popout';
    overlay.innerHTML = '<div class="ui-popout-box"><div class="ui-popout-header">' +
        '<h3 class="ui-popout-title"></h3><button type="button" class="ui-popout-close" aria-label="Cerrar">✕</button>' +
        '</div><div class="ui-popout-body"></div></div>';
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closePopout(); });
    overlay.querySelector('.ui-popout-close').addEventListener('click', () => closePopout());
    doc.body.appendChild(overlay);
    return overlay;
}

/**
 * Abre `el` en la ventana modal. Si `el` ya estaba en el DOM se mueve
 * (conservando sus listeners) y se devuelve a su sitio al cerrar.
 */
export function openPopout(el, { title = '', onClose = null } = {}, doc = document) {
    closePopout();
    const overlay = ensureOverlay(doc);
    overlay.querySelector('.ui-popout-title').textContent = title;
    current = { el, parent: el.parentNode, next: el.nextSibling, onClose };
    overlay.querySelector('.ui-popout-body').appendChild(el);
    overlay.style.display = 'flex';
}

/** Cierra la ventana modal (si hay alguna abierta). */
export function closePopout(doc = document) {
    if (!current) return;
    const { el, parent, next, onClose } = current;
    current = null;
    if (parent) parent.insertBefore(el, next && next.parentNode === parent ? next : null);
    else el.remove();
    const overlay = doc.getElementById('uiPopout');
    if (overlay) overlay.style.display = 'none';
    if (onClose) onClose();
}

export function isPopoutOpen(el) {
    return !!current && (!el || current.el === el);
}
