/**
 * Configuración global del juego
 * Todas las constantes y valores de balance en un solo lugar
 */

import { resolveServerConfig } from "./core/ServerList.js";

// ==================== URLs DEL SERVIDOR ====================
// Las URLs se leen de window.ENV (definido en env.js, ignorado por git).
// Si env.js no existe, se usan los valores de fallback definidos aquí.
//
// Para cambiar de entorno, edita env.js (cópialo desde env.example.js).

// Multi-servidor: window.ENV.SERVERS lista los servidores oficiales y el jugador puede
// elegir uno o añadir uno no oficial desde la pantalla de inicio (ver js/core/ServerList.js).
const hasWindow = typeof window !== 'undefined';
let browserStorage = null;
try { browserStorage = hasWindow ? window.localStorage : null; } catch { browserStorage = null; }
// Un enlace ?server=<url> nunca cambia de servidor sin que el jugador lo confirme.
function confirmServerFromLink(server) {
    if (!hasWindow || typeof window.confirm !== 'function') return false;
    let lang = 'es';
    try {
        lang = window.localStorage?.getItem('calima_lang')
            || (String(window.navigator?.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
    } catch { /* ignore */ }
    const msg = lang === 'en'
        ? `A link wants to connect you to ${server.official ? 'the official server' : 'an UNOFFICIAL server'}:\n\n${server.url}\n\n`
          + (server.official ? '' : 'Only accept if you trust it. Never use your official-server password there.\n\n')
          + 'Switch to this server?'
        : `Un enlace quiere conectarte ${server.official ? 'al servidor oficial' : 'a un servidor NO OFICIAL'}:\n\n${server.url}\n\n`
          + (server.official ? '' : 'Acepta solo si confías en él. No uses ahí la contraseña del servidor oficial.\n\n')
          + '¿Cambiar a este servidor?';
    return window.confirm(msg) === true;
}

export const SERVER_CONFIG = resolveServerConfig(
    (hasWindow && window.ENV) || {},
    browserStorage,
    hasWindow ? window.location?.search : '',
    confirmServerFromLink,
);

// Quita ?server= de la barra de direcciones para no volver a preguntar al recargar.
try {
    if (hasWindow && window.history?.replaceState && window.location?.search?.includes('server=')) {
        const u = new URL(window.location.href);
        if (u.searchParams.has('server')) {
            u.searchParams.delete('server');
            window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
        }
    }
} catch { /* ignore */ }

// ==================== VISTA DEL MAPA EN MÓVIL ====================
// En móvil (vertical u horizontal) el mapa ocupa toda la pantalla (los controles van encima).
// El lado corto muestra MOBILE_SHORT_SIDE_TILES casillas y el largo tantas como pide
// la proporción de la pantalla, así el canvas la llena sin franjas negras.
// Se recalcula al girar el móvil (ver updateViewportTiles / RendererCore).
export const DESKTOP_VIEWPORT = { width: 20, height: 13 };
export const MOBILE_PORTRAIT_COLUMNS = 11;
export const MOBILE_LANDSCAPE_ROWS = 11;
const MOBILE_MIN_ROWS = 13;
const MOBILE_MAX_ROWS = 40; // = MAP_HEIGHT
const MOBILE_MIN_COLUMNS = 13;
const MOBILE_MAX_COLUMNS = 60; // = MAP_WIDTH

export function getViewportTiles(win = (typeof window !== 'undefined' ? window : undefined)) {
    const mq = (q) => !!win?.matchMedia?.(q)?.matches;
    const mobilePortrait = mq('(max-width: 768px) and (orientation: portrait)');
    // Mismo criterio que el CSS de horizontal móvil (max-width: 768px y max-height: 560px)
    const mobileLandscape = !mobilePortrait && mq('(max-width: 768px) and (max-height: 560px) and (orientation: landscape)');
    if (!mobilePortrait && !mobileLandscape) return DESKTOP_VIEWPORT;
    const w = win.innerWidth || (mobilePortrait ? 390 : 844);
    const h = win.innerHeight || (mobilePortrait ? 844 : 390);
    // ceil: el canvas queda un poco mayor que la pantalla y object-fit: cover recorta
    // como mucho media casilla en vez de dejar franjas.
    if (mobilePortrait) {
        const rows = Math.ceil(MOBILE_PORTRAIT_COLUMNS * h / w);
        return {
            width: MOBILE_PORTRAIT_COLUMNS,
            height: Math.max(MOBILE_MIN_ROWS, Math.min(MOBILE_MAX_ROWS, rows)),
        };
    }
    const cols = Math.ceil(MOBILE_LANDSCAPE_ROWS * w / h);
    return {
        width: Math.max(MOBILE_MIN_COLUMNS, Math.min(MOBILE_MAX_COLUMNS, cols)),
        height: MOBILE_LANDSCAPE_ROWS,
    };
}

const VIEWPORT_TILES = getViewportTiles();

/**
 * Recalcula la vista (p. ej. al girar el móvil) y la guarda en CONFIG.
 * @returns {boolean} true si ha cambiado
 */
export function updateViewportTiles(win) {
    const vp = getViewportTiles(win);
    if (vp.width === CONFIG.VIEWPORT_WIDTH && vp.height === CONFIG.VIEWPORT_HEIGHT) return false;
    CONFIG.VIEWPORT_WIDTH = vp.width;
    CONFIG.VIEWPORT_HEIGHT = vp.height;
    return true;
}

export const CONFIG = {
    // Dimensiones del juego
    TILE_SIZE: 32,
    VIEWPORT_WIDTH: VIEWPORT_TILES.width,   // Celdas visibles horizontalmente (20 en escritorio)
    VIEWPORT_HEIGHT: VIEWPORT_TILES.height, // Celdas visibles verticalmente (13 en escritorio)
    MAP_WIDTH: 60,       // Mapa total ancho (3x más grande)
    MAP_HEIGHT: 40,      // Mapa total alto (3x más grande)
    MAX_INVENTORY_SLOTS: 30, // Huecos del inventario (igual que el servidor y Godot); objetos iguales comparten hueco
    INVENTORY_SLOTS_PER_PAGE: 9, // Slots visibles por página

    // Configuración de edificios
    BUILDING: {
        // Si es false, los techos se vuelven a mostrar cuando el jugador sale del edificio
        // Si es true, los techos permanecen ocultos una vez visitado el edificio
        PERSISTENT_ROOF_VISIBILITY: false,
    },

    // Canvas
    CANVAS_WIDTH: 640,
    CANVAS_HEIGHT: 416,

    // Jugador
    PLAYER: {
        STARTING_X: 18,
        STARTING_Y: 15,
        STARTING_HP: 100,
        STARTING_MANA: 50,
        MOVE_DELAY: 150, // milliseconds
        BASE_DAMAGE_MIN: 10,
        BASE_DAMAGE_MAX: 15,
        DAMAGE_PER_LEVEL: 2,
    },

    // Sistema de niveles
    LEVEL: {
        STARTING_LEVEL: 1,
        STARTING_EXP: 0,
        BASE_EXP_TO_LEVEL: 100,
        EXP_MULTIPLIER: 1.5, // Cada nivel requiere 1.5x más EXP
        HP_GAIN_PER_LEVEL: 20,
        MANA_GAIN_PER_LEVEL: 10,
    },

    // Enemigos
    ENEMY: {
        COUNT: 4,
        HP: 30,
        BASE_MOVE_DELAY: 800,
        MOVE_DELAY_VARIANCE: 400,
        ATTACK_DELAY: 2000,
        ATTACK_RANGE: 1, // tiles
        DETECTION_RANGE: 8, // tiles
        DAMAGE_MIN: 5,
        DAMAGE_MAX: 10,
        EXP_REWARD: 40,
        GOLD_DROP_MIN: 10,
        GOLD_DROP_MAX: 20,
    },

    // Objetos del mundo
    WORLD: {
        CHEST_COUNT: 3,
        CHEST_GOLD_MIN: 20,
        CHEST_GOLD_MAX: 50,
        COIN_COUNT: 5,
        COIN_VALUE_MIN: 5,
        COIN_VALUE_MAX: 20,
    },

    // Generación del mapa
    MAP: {
        TREE_PROBABILITY: 0.1,
        STONE_PROBABILITY: 0.05,
    },

    // Tiles
    TILES: {
        GRASS: 0,
        WATER: 1,
        STONE: 2,
        TREE: 3,
        WALL: 4,      // Solid walls for city/dungeon borders
        BUILDING: 5,  // Buildings in city
        FLOOR: 6,     // Dungeon floor
        DUNGEON_WALL: 7, // Dungeon walls
        PATH: 8       // Dirt paths to other areas
    },

    // Audio
    AUDIO: {
        ENABLED: true,
        MUSIC_ENABLED: false,  // Control separado para música
        SFX_ENABLED: true,     // Efectos de sonido activados por defecto (el jugador puede apagarlos con 🔊 Efectos)
        VOLUMES: {
            MASTER: 1.0,
            MUSIC: 0.1,      // Volumen de música de fondo
            BATTLE: 0.8,
            ENEMIES: 0.7,
            GATHERING: 0.6,
            INVENTORY: 0.5,
            WORLD: 0.7
        },
        COOLDOWN_MS: 100, // Tiempo mínimo entre reproducción del mismo sonido
        POOL_SIZE: 5, // Cantidad de instancias por sonido para overlapping
        FALLBACK_ENEMY_SOUND: 'general', // Sonido por defecto para enemigos
        MUSIC: {
            FADE_DURATION: 2000, // Duración del crossfade en ms
            LOOP: true,          // Música en loop
            PRELOAD: 'auto'      // Precarga de música
        },
        // Mapeo de tipos de mapa a música
        MAP_MUSIC: {
            'village': 'village',     // Ciudades y pueblos
            'forest': 'forest',       // Bosques
            'mountain': 'mountain',   // Montañas
            'default': 'forest'       // Por defecto
        }
    },

    // Preloader
    PRELOADER: {
        ENABLED: false,        // Si es false, salta la pantalla de precarga
        MAX_RETRIES: 3,       // Número máximo de reintentos por recurso
        RETRY_DELAY: 1000,    // Delay base entre reintentos (ms)
        TIMEOUT: 10000,       // Timeout por recurso (ms)
        CONCURRENCY: 5        // Número de recursos a cargar en paralelo
    },

    // Sistema de Combate (PvP y PvE)
    COMBAT: {
        ATTACK_COOLDOWN: 1500,        // ms - Tiempo mínimo entre ataques
        MELEE_RANGE: 1.5,             // tiles - Rango de ataque cuerpo a cuerpo
        RANGED_RANGE: 8,              // tiles - Rango de ataque a distancia
        CRIMINAL_POINTS_PER_ATTACK: 10,  // Puntos al atacar ciudadano
        CRIMINAL_POINTS_PER_KILL: 20,    // Puntos adicionales al matar ciudadano
        CRIMINAL_THRESHOLD: 50,          // Puntos para ser considerado criminal
        DEATH_PENALTY_CRIMINAL: -30,     // Reducción de puntos al morir por guardia
        // Rangos de criminalidad
        CRIMINAL_STATUS: {
            CITIZEN: { min: 0, max: 49, name: 'Ciudadano', color: '#00ff00' },
            CRIMINAL: { min: 50, max: 99, name: 'Criminal', color: '#ffff00' },
            ASSASSIN: { min: 100, max: Infinity, name: 'Asesino', color: '#ff0000' }
        }
    },
};
