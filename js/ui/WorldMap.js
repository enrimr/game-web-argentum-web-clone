/**
 * WorldMap.js
 * Sistema de mapa del mundo
 */

import { gameState } from '../state.js';
import { WORLD_MAP_LAYOUT } from '../world/WorldMapLayout.js';

// World map variables
let worldMapCanvas = null;
let worldMapCtx = null;
let worldMapVisible = false;

// Initialize canvas references when needed
function initWorldMapCanvas() {
    if (!worldMapCanvas) {
        worldMapCanvas = document.getElementById('worldMapCanvas');
        if (worldMapCanvas) {
            worldMapCtx = worldMapCanvas.getContext('2d');
        }
    }
}

/**
 * Toggle world map visibility
 */
export function toggleWorldMap() {
    // Initialize canvas if not already done
    initWorldMapCanvas();
    
    const container = document.getElementById('worldMapContainer');
    const button = document.getElementById('toggleWorldMap');
    const mapDetailsElement = document.getElementById('worldMapDetails');
    
    if (!container) return; // Safety check

    // Vive en la barra lateral, que se oculta en móvil/ventanas estrechas:
    // colgarlo de <body> para que se vea siempre (es una capa fija)
    if (container.parentNode !== document.body) document.body.appendChild(container);

    worldMapVisible = !worldMapVisible;

    if (worldMapVisible) {
        // Ocultar la información del mapa original
        if (mapDetailsElement) {
            mapDetailsElement.innerHTML = '';
            mapDetailsElement.style.display = 'none';
        }
        
        // Centrar el mapa en pantalla y mostrarlo
        centerWorldMapOnScreen();
        container.style.display = 'flex';
        if (button) button.textContent = 'Ocultar Mapa del Mundo';
        
        // Crear el botón de cierre si no existe o actualizarlo si ya existe
        let closeButton = document.getElementById('closeWorldMapBtn');
        if (!closeButton) {
            closeButton = document.createElement('button');
            closeButton.id = 'closeWorldMapBtn';
            closeButton.className = 'world-map-close-btn';
            closeButton.textContent = '✕';
            closeButton.style.position = 'absolute';
            closeButton.style.top = '5px';
            closeButton.style.right = '5px';
            closeButton.style.background = 'rgba(200, 0, 0, 0.7)';
            closeButton.style.color = 'white';
            closeButton.style.border = 'none';
            closeButton.style.borderRadius = '50%';
            closeButton.style.width = '24px';
            closeButton.style.height = '24px';
            closeButton.style.cursor = 'pointer';
            closeButton.style.fontSize = '14px';
            closeButton.style.fontWeight = 'bold';
            closeButton.style.display = 'flex';
            closeButton.style.justifyContent = 'center';
            closeButton.style.alignItems = 'center';
            closeButton.style.zIndex = '1000';
            closeButton.addEventListener('click', closeWorldMap);
            container.appendChild(closeButton);
        } else {
            closeButton.style.display = 'flex';
        }

        resetWorldMapView();
        ensureZoomControls(container);
        renderWorldMap();
    } else {
        closeWorldMap();
    }
}

/**
 * Close the world map
 */
function closeWorldMap() {
    const container = document.getElementById('worldMapContainer');
    const button = document.getElementById('toggleWorldMap');
    const mapDetailsElement = document.getElementById('worldMapDetails');
    
    if (!container) return; // Safety check

    worldMapVisible = false;
    container.style.display = 'none';
    if (button) button.textContent = 'Mostrar Mapa del Mundo';
    
    // Restaurar visibilidad de elementos originales
    if (mapDetailsElement) {
        mapDetailsElement.style.display = 'block';
        mapDetailsElement.innerHTML = '';
    }
    
    // Ocultar el botón de cierre
    const closeButton = document.getElementById('closeWorldMapBtn');
    if (closeButton) {
        closeButton.style.display = 'none';
    }
    
    // Limpiar el canvas
    if (worldMapCanvas && worldMapCtx) {
        worldMapCtx.clearRect(0, 0, worldMapCanvas.width, worldMapCanvas.height);
    }
}

/**
 * Center the world map on screen
 */
function centerWorldMapOnScreen() {
    const container = document.getElementById('worldMapContainer');
    if (!container) return;
    
    // Limpiar cualquier contenido HTML existente, excepto el canvas
    const canvas = worldMapCanvas;
    container.innerHTML = '';
    if (canvas) {
        container.appendChild(canvas);
    }
    
    // Establecer estilos para posicionar el mapa en el centro de la pantalla
    container.style.position = 'fixed';
    container.style.top = '50%';
    container.style.left = '50%';
    container.style.transform = 'translate(-50%, -50%)';
    container.style.maxWidth = '96vw';
    container.style.maxHeight = '92vh';
    container.style.boxSizing = 'border-box';
    container.style.overflow = 'auto';
    container.style.width = 'auto';
    container.style.height = 'auto';
    container.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
    container.style.border = '2px solid #ffd700';
    container.style.borderRadius = '8px';
    container.style.padding = window.innerWidth <= 768 ? '28px 8px 8px' : '20px';
    container.style.boxShadow = '0 0 20px rgba(255, 215, 0, 0.5)';
    container.style.zIndex = '10001';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'center';
}

/**
 * Render the world map
 * Fondo: img/world_map.png, generada con tools/renderWorldMap.mjs a partir de los mapas reales.
 * Conexiones (caminos, entradas a cuevas/mazmorras y piedras de viaje) de WorldMapLayout.js.
 */
const L = WORLD_MAP_LAYOUT;
const LINK_STYLE = {
    road: { color: '#f5deb3', dash: [], width: 3, label: 'Camino entre zonas' },
    entrance: { color: '#f87171', dash: [6, 4], width: 2, label: 'Entrada a cueva/mazmorra' },
    waystone: { color: '#a78bfa', dash: [2, 6], width: 2, label: 'Piedra de viaje' }
};
const TYPE_LABEL = { city: '🏘️ Ciudad', field: '🏞️ Campo', forest: '🌲 Bosque', mountain: '⛰️ Montaña', dungeon: '🕳️ Cueva/Mazmorra' };
let worldMapImage = null;
let selectedMapId = null;

function getWorldMapImage() {
    if (!worldMapImage) {
        worldMapImage = new Image();
        worldMapImage.onload = () => { if (worldMapVisible) renderWorldMap(); };
        worldMapImage.src = L.image;
    }
    return worldMapImage;
}

const center = m => ({ x: m.x + m.w / 2, y: m.y + m.h / 2 });

export function renderWorldMap() {
    initWorldMapCanvas();
    if (!worldMapVisible || !worldMapCanvas || !worldMapCtx) return;

    const canvas = worldMapCanvas;
    const ctx = worldMapCtx;
    canvas.width = L.width;
    canvas.height = L.height;
    canvas.style.maxHeight = '75vh';
    canvas.style.imageRendering = 'auto';
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.style.width = 'auto';

    canvas.style.touchAction = 'none';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1b2a3a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Vista ampliada: el mapa (y lo que va sobre él) se escala; leyenda y panel no
    ctx.setTransform(view.zoom, 0, 0, view.zoom, -view.x * view.zoom, -view.y * view.zoom);
    const img = getWorldMapImage();
    if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, 0, 0, L.width, L.height);
    } else {
        ctx.fillStyle = '#c4b084';
        ctx.fillRect(0, 0, L.width, L.height);
    }

    drawConnections(ctx);
    drawMapLabels(ctx);
    drawPlayerIndicator(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (view.zoom === 1) drawLegend(ctx);
    drawInfoPanel(ctx);
}

function drawConnections(ctx) {
    ctx.save();
    for (const [a, b, kind] of L.links) {
        const ma = L.maps[a], mb = L.maps[b];
        if (!ma || !mb) continue;
        const st = LINK_STYLE[kind] || LINK_STYLE.road;
        let p1 = center(ma), p2 = center(mb);
        if (kind !== 'road') {
            // Desde el portal real hacia el portal de vuelta
            const pa = ma.portals.find(p => p.to === b), pb = mb.portals.find(p => p.to === a);
            if (pa) p1 = pa;
            if (pb) p2 = pb;
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = st.width + 2;
        ctx.setLineDash(st.dash);
        ctx.beginPath();
        if (kind === 'waystone') {
            // Arco para distinguir el teletransporte de los caminos
            const mx = (p1.x + p2.x) / 2 - (p2.y - p1.y) * 0.25, my = (p1.y + p2.y) / 2 + (p2.x - p1.x) * 0.25;
            ctx.moveTo(p1.x, p1.y); ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
        } else {
            ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
        }
        ctx.stroke();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width;
        ctx.stroke();
    }
    ctx.setLineDash([]);
    // Marcadores de portales
    for (const m of Object.values(L.maps)) {
        for (const p of m.portals) {
            const way = /piedra de viaje/i.test(p.name || '');
            ctx.fillStyle = way ? '#a78bfa' : '#f87171';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }
    ctx.restore();
}

function drawMapLabels(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px serif';
    for (const [id, m] of Object.entries(L.maps)) {
        const c = center(m);
        const name = (m.name || id).replace(/^\S+\s/, '');
        const isCurrent = id === gameState.currentMap, isSelected = id === selectedMapId;
        if (isCurrent || isSelected) {
            ctx.strokeStyle = isCurrent ? '#fbbf24' : '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeRect(m.x + 1.5, m.y + 1.5, m.w - 3, m.h - 3);
        }
        const tw = ctx.measureText(name).width + 12;
        ctx.fillStyle = 'rgba(40, 26, 12, 0.72)';
        ctx.fillRect(c.x - tw / 2, m.y + m.h - 24, tw, 18);
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(name, c.x, m.y + m.h - 10);
    }
    ctx.restore();
}

function drawPlayerIndicator(ctx) {
    const m = L.maps[gameState.currentMap];
    if (!m) return;
    const px = gameState.player?.x, py = gameState.player?.y;
    const tile = m.w / 60;
    const x = Number.isFinite(px) ? m.x + (px + 0.5) * tile : m.x + m.w / 2;
    const y = Number.isFinite(py) ? m.y + (py + 0.5) * tile : m.y + m.h / 2;
    ctx.save();
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'black';
    ctx.shadowBlur = 4;
    ctx.fillText('¡ESTÁS AQUÍ!', x, y - 14);
    ctx.restore();
}

function drawLegend(ctx) {
    const x = 14, y = 14, w = 230, h = 30 + Object.keys(LINK_STYLE).length * 20 + 20;
    ctx.save();
    ctx.fillStyle = 'rgba(40, 26, 12, 0.8)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px serif';
    ctx.textAlign = 'left';
    ctx.fillText('🗺️ Mundo de Calima', x + 10, y + 20);
    ctx.font = '12px sans-serif';
    Object.values(LINK_STYLE).forEach((st, i) => {
        const ly = y + 40 + i * 20;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width;
        ctx.setLineDash(st.dash);
        ctx.beginPath();
        ctx.moveTo(x + 10, ly - 4);
        ctx.lineTo(x + 40, ly - 4);
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(st.label, x + 50, ly);
    });
    ctx.setLineDash([]);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x + 25, y + h - 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.fillText('Tu posición', x + 50, y + h - 10);
    ctx.restore();
}

function drawInfoPanel(ctx) {
    const canvas = ctx.canvas;
    const m = selectedMapId ? L.maps[selectedMapId] : null;
    const y0 = canvas.height - 70;
    ctx.save();
    ctx.fillStyle = 'rgba(40, 26, 12, 0.82)';
    ctx.fillRect(14, y0, canvas.width - 28, 56);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, y0, canvas.width - 28, 56);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef3c7';
    if (m) {
        ctx.font = 'bold 14px serif';
        ctx.fillText(`${m.name} · ${TYPE_LABEL[m.type] || m.type}`, canvas.width / 2, y0 + 20);
        ctx.font = '12px sans-serif';
        const desc = (m.description || '').slice(0, 110);
        ctx.fillText(desc, canvas.width / 2, y0 + 38);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(selectedMapId === gameState.currentMap ? '✅ Estás aquí' : 'Viaja por los bordes, portales o piedras de viaje', canvas.width / 2, y0 + 52);
    } else {
        ctx.font = '13px sans-serif';
        ctx.fillText('Clic en una zona para ver su información · Rueda, pellizco o + / − para ampliar · Arrastra para moverte', canvas.width / 2, y0 + 33);
    }
    ctx.restore();
}

/** Punto del evento en píxeles del canvas (sin la vista aplicada) */
function canvasPoint(event) {
    const rect = worldMapCanvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * (worldMapCanvas.width / rect.width),
        y: (event.clientY - rect.top) * (worldMapCanvas.height / rect.height)
    };
}

function mapAtEvent(event) {
    const p = canvasPoint(event);
    const x = view.x + p.x / view.zoom;
    const y = view.y + p.y / view.zoom;
    for (const [id, m] of Object.entries(L.maps)) {
        if (x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) return id;
    }
    return null;
}

/**
 * World map click handler
 */
function handleWorldMapClick(event) {
    initWorldMapCanvas();
    if (!worldMapVisible || !worldMapCanvas || !worldMapCtx) return;
    if (suppressClick) { suppressClick = false; return; } // fin de un arrastre/pellizco
    selectedMapId = mapAtEvent(event);
    renderWorldMap();
    const m = selectedMapId ? L.maps[selectedMapId] : null;
    const detailsDiv = document.getElementById('worldMapDetails');
    if (detailsDiv && m) {
        detailsDiv.innerHTML = `<strong>${m.name}</strong><br>${m.description}<br><em>Estado: ${selectedMapId === gameState.currentMap ? 'Estás aquí' : 'Disponible'}</em>`;
    }
}

/**
 * World map hover handler
 */
function handleWorldMapHover(event) {
    initWorldMapCanvas();
    if (!worldMapVisible || !worldMapCanvas) return;
    if (gesture?.moved) { worldMapCanvas.style.cursor = 'grabbing'; return; }
    worldMapCanvas.style.cursor = view.zoom > 1 ? 'grab' : (mapAtEvent(event) ? 'pointer' : 'default');
}

// ---------------------------------------------------------------------------
// Zoom y desplazamiento: rueda del ratón, pellizco, arrastre, doble clic y botones
// ---------------------------------------------------------------------------
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
const view = { zoom: 1, x: 0, y: 0 }; // x/y: esquina superior izquierda visible, en píxeles del mapa
const pointers = new Map();           // pointerId → punto en píxeles del canvas
let gesture = null;                   // arrastre/pellizco en curso
let suppressClick = false;

/** Ajusta la vista para que no se salga del mapa */
export function clampView(v, width = L.width, height = L.height) {
    v.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom));
    v.x = Math.min(width - width / v.zoom, Math.max(0, v.x));
    v.y = Math.min(height - height / v.zoom, Math.max(0, v.y));
    return v;
}

/** Cambia el zoom manteniendo fijo bajo el punto del canvas (cx, cy) lo que ya había */
export function zoomViewAt(v, newZoom, cx, cy, width = L.width, height = L.height) {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));
    const wx = v.x + cx / v.zoom, wy = v.y + cy / v.zoom;
    v.zoom = z;
    v.x = wx - cx / z;
    v.y = wy - cy / z;
    return clampView(v, width, height);
}

function resetWorldMapView() {
    view.zoom = 1; view.x = 0; view.y = 0;
    pointers.clear();
    gesture = null;
}

function refreshView() {
    renderWorldMap();
    updateZoomButtons();
}

function zoomBy(factor, cx = L.width / 2, cy = L.height / 2) {
    zoomViewAt(view, view.zoom * factor, cx, cy);
    refreshView();
}

/** Amplía y centra la vista en la posición del jugador */
function zoomToPlayer() {
    const m = L.maps[gameState.currentMap];
    if (!m) return;
    const tile = m.w / 60;
    const px = Number.isFinite(gameState.player?.x) ? m.x + (gameState.player.x + 0.5) * tile : m.x + m.w / 2;
    const py = Number.isFinite(gameState.player?.y) ? m.y + (gameState.player.y + 0.5) * tile : m.y + m.h / 2;
    view.zoom = Math.max(view.zoom, 3);
    view.x = px - L.width / view.zoom / 2;
    view.y = py - L.height / view.zoom / 2;
    clampView(view);
    refreshView();
}

function ensureZoomControls(container) {
    let bar = document.getElementById('worldMapZoomControls');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'worldMapZoomControls';
        bar.className = 'world-map-zoom';
        const mk = (id, label, title, fn) => {
            const b = document.createElement('button');
            b.id = id; b.type = 'button'; b.textContent = label; b.title = title;
            b.setAttribute('aria-label', title);
            b.addEventListener('click', e => { e.stopPropagation(); fn(); });
            bar.appendChild(b);
        };
        mk('worldMapZoomIn', '+', 'Ampliar', () => zoomBy(1.5));
        mk('worldMapZoomOut', '−', 'Reducir', () => zoomBy(1 / 1.5));
        mk('worldMapZoomMe', '📍', 'Ir a mi posición', zoomToPlayer);
        mk('worldMapZoomReset', '⤢', 'Ver el mapa completo', () => { resetWorldMapView(); refreshView(); });
    }
    if (bar.parentNode !== container) container.appendChild(bar);
    updateZoomButtons();
}

function updateZoomButtons() {
    const set = (id, off) => { const b = document.getElementById(id); if (b) b.disabled = off; };
    set('worldMapZoomIn', view.zoom >= MAX_ZOOM - 1e-6);
    set('worldMapZoomOut', view.zoom <= MIN_ZOOM + 1e-6);
    set('worldMapZoomReset', view.zoom <= MIN_ZOOM + 1e-6);
}

function handleWheel(event) {
    if (!worldMapVisible) return;
    event.preventDefault();
    const p = canvasPoint(event);
    zoomBy(Math.exp(-event.deltaY * 0.0015), p.x, p.y);
}

function startGesture(moved = false) {
    const pts = [...pointers.values()];
    if (pts.length === 1) {
        gesture = { mode: 'pan', start: pts[0], vx: view.x, vy: view.y, moved };
    } else if (pts.length >= 2) {
        const [a, b] = pts;
        gesture = {
            mode: 'pinch', moved: true,
            dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
            zoom: view.zoom,
            // Punto del mapa bajo el centro del pellizco
            wx: view.x + (a.x + b.x) / 2 / view.zoom,
            wy: view.y + (a.y + b.y) / 2 / view.zoom
        };
    } else {
        gesture = null;
    }
}

function handlePointerDown(event) {
    if (!worldMapVisible || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointers.set(event.pointerId, canvasPoint(event));
    try { worldMapCanvas.setPointerCapture(event.pointerId); } catch { /* sin captura */ }
    startGesture(!!gesture?.moved);
}

function handlePointerMove(event) {
    if (!pointers.has(event.pointerId) || !gesture) return;
    pointers.set(event.pointerId, canvasPoint(event));
    const pts = [...pointers.values()];
    if (gesture.mode === 'pan' && pts.length === 1) {
        const dx = pts[0].x - gesture.start.x, dy = pts[0].y - gesture.start.y;
        if (!gesture.moved && Math.hypot(dx, dy) < 12) return; // todavía es un clic
        gesture.moved = true;
        view.x = gesture.vx - dx / view.zoom;
        view.y = gesture.vy - dy / view.zoom;
        clampView(view);
        renderWorldMap();
    } else if (gesture.mode === 'pinch' && pts.length >= 2) {
        const [a, b] = pts;
        const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, gesture.zoom * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist));
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        view.zoom = z;
        view.x = gesture.wx - cx / z;
        view.y = gesture.wy - cy / z;
        clampView(view);
        refreshView();
    }
}

function handlePointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    const moved = !!gesture?.moved;
    if (pointers.size) {
        startGesture(true); // queda un dedo tras un pellizco: sigue arrastrando
    } else {
        gesture = null;
        if (moved) {
            // El click llega justo tras el pointerup: ignorarlo, pero sin bloquear el siguiente
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 0);
        }
    }
}

function attachWorldMapListeners(canvas) {
    canvas.addEventListener('click', handleWorldMapClick);
    canvas.addEventListener('mousemove', handleWorldMapHover);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    canvas.addEventListener('dblclick', e => { const p = canvasPoint(e); zoomBy(2, p.x, p.y); });
}

/**
 * Initialize world map event listeners
 */
export function initWorldMap() {
    // Initialize canvas references
    initWorldMapCanvas();
    
    if (!worldMapCanvas) {
        // The canvas might not be available yet at module load time
        // Try again when the DOM is fully loaded
        window.addEventListener('DOMContentLoaded', () => {
            initWorldMapCanvas();
            if (worldMapCanvas) attachWorldMapListeners(worldMapCanvas);
        });
        return;
    }
    
    // If we already have the canvas, attach listeners now
    attachWorldMapListeners(worldMapCanvas);
}

/**
 * Check if world map is visible
 * @returns {boolean} True if world map is visible
 */
export function isWorldMapVisible() {
    return worldMapVisible;
}
