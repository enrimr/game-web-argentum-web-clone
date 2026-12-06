/**
 * Configuración global del juego
 * Todas las constantes y valores de balance en un solo lugar
 */

// ==================== URLs DEL SERVIDOR ====================
// Las URLs se leen de window.ENV (definido en env.js, ignorado por git).
// Si env.js no existe, se usan los valores de fallback definidos aquí.
//
// Para cambiar de entorno, edita env.js (cópialo desde env.example.js).

export const SERVER_CONFIG = {
    API_URL: (typeof window !== 'undefined' && window.ENV?.API_URL)
        ? window.ENV.API_URL
        : 'http://localhost:3000/api',
    WS_URL: (typeof window !== 'undefined' && window.ENV?.WS_URL)
        ? window.ENV.WS_URL
        : 'http://localhost:3000',
};

// ==================== VISTA DEL MAPA EN MÓVIL ====================
// En un móvil en vertical el mapa ocupa toda la pantalla (los controles van encima).
// Se muestran MOBILE_PORTRAIT_COLUMNS casillas de ancho y tantas filas como pide
// la proporción de la pantalla, así el canvas la llena sin franjas negras.
export const DESKTOP_VIEWPORT = { width: 20, height: 13 };
export const MOBILE_PORTRAIT_COLUMNS = 11;
const MOBILE_MIN_ROWS = 13;
const MOBILE_MAX_ROWS = 40; // = MAP_HEIGHT

export function getViewportTiles(win = (typeof window !== 'undefined' ? window : undefined)) {
    const mobilePortrait = !!win?.matchMedia?.('(max-width: 768px) and (orientation: portrait)')?.matches;
    if (!mobilePortrait) return DESKTOP_VIEWPORT;
    const w = win.innerWidth || 390;
    const h = win.innerHeight || 844;
    // ceil: el canvas queda un poco más alto que la pantalla y object-fit: cover recorta
    // como mucho media casilla arriba/abajo en vez de dejar franjas a los lados.
    const rows = Math.ceil(MOBILE_PORTRAIT_COLUMNS * h / w);
    return {
        width: MOBILE_PORTRAIT_COLUMNS,
        height: Math.max(MOBILE_MIN_ROWS, Math.min(MOBILE_MAX_ROWS, rows)),
    };
}

const VIEWPORT_TILES = getViewportTiles();

export const CONFIG = {
    // Dimensiones del juego
    TILE_SIZE: 32,
    VIEWPORT_WIDTH: VIEWPORT_TILES.width,   // Celdas visibles horizontalmente (20 en escritorio)
    VIEWPORT_HEIGHT: VIEWPORT_TILES.height, // Celdas visibles verticalmente (13 en escritorio)
    MAP_WIDTH: 60,       // Mapa total ancho (3x más grande)
    MAP_HEIGHT: 40,      // Mapa total alto (3x más grande)
    MAX_INVENTORY_SLOTS: 45, // Máximo de items (9 slots x 5 páginas)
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
        SFX_ENABLED: false,    // Control separado para efectos de sonido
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
