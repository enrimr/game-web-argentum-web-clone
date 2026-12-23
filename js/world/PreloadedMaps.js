/**
 * PreloadedMaps.js
 * Sistema para precargar mapas JSON y tenerlos disponibles para el juego
 */
import { fetchWithTimeout } from '../core/SafeRun.js';

// Inicializar objeto global de mapas precargados
window.__PRELOADED_MAPS__ = {};

/**
 * Carga un mapa JSON desde un archivo
 * @param {string} mapId - Identificador del mapa
 * @param {string} filePath - Ruta al archivo JSON
 * @returns {Promise} - Promesa que se resuelve cuando el mapa está cargado
 */
export function loadMapFromJson(mapId, filePath) {
    // Con tiempo límite: un JSON colgado bloqueaba Promise.all y el juego no arrancaba
    return fetchWithTimeout((...a) => fetch(...a), filePath, 15000)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Error cargando mapa ${mapId}: ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            // En partidas online el servidor es el maestro: no pisar mapas ya sincronizados
            if (window.__SERVER_MAP_IDS__?.has(mapId)) {
                return window.__PRELOADED_MAPS__[mapId];
            }
            window.__PRELOADED_MAPS__[mapId] = data;
            console.log(`✅ Mapa ${mapId} cargado con éxito desde ${filePath}`);
            return data;
        })
        .catch(error => {
            console.error(`❌ Error cargando mapa ${mapId} desde ${filePath}:`, error);
        });
}

/**
 * Inicializa la precarga de todos los mapas necesarios
 * @returns {Promise} - Promesa que se resuelve cuando todos los mapas están cargados
 */
let preloadPromise = null;

export function preloadAllMaps() {
    // Se llama al cargar el módulo y otra vez en initGame: reutilizar la misma carga
    // en vez de descargar de nuevo los ~50 JSON en el momento de entrar al juego.
    if (preloadPromise) return preloadPromise;
    console.log('🗺️ Iniciando precarga de mapas...');
    
    // Lista de mapas a precargar
    const mapsList = [
        // Generados por calima-online-server/src/scripts/buildWorld.js (copia de los del servidor)
        { id: 'newbie_city', path: 'js/world/maps/newbie_city.json' },
        { id: 'training_fields', path: 'js/world/maps/training_fields.json' },
        { id: 'mountain_city', path: 'js/world/maps/mountain_city.json' },
        { id: 'bandit_cave', path: 'js/world/maps/bandit_cave.json' },
        { id: 'forest_crypt', path: 'js/world/maps/forest_crypt.json' },
        { id: 'mountain_dungeon_deep', path: 'js/world/maps/mountain_dungeon_deep.json' },

        // ===== ZONA 1: BOSQUES EXTERIORES =====
        { id: 'forest_outskirts_1', path: 'js/world/maps/forest_outskirts_1.json' },
        { id: 'forest_outskirts_2', path: 'js/world/maps/forest_outskirts_2.json' },
        { id: 'forest_outskirts_3', path: 'js/world/maps/forest_outskirts_3.json' },

        // ===== ZONA 2: BOSQUE OSCURO =====
        { id: 'dark_forest_north', path: 'js/world/maps/dark_forest_north.json' },
        { id: 'dark_forest_center', path: 'js/world/maps/dark_forest_center.json' },
        { id: 'dark_forest_south', path: 'js/world/maps/dark_forest_south.json' },
        { id: 'dark_forest_east', path: 'js/world/maps/dark_forest_east.json' },

        // ===== ZONA 3: MONTAÑAS =====
        { id: 'mountain_pass_lower', path: 'js/world/maps/mountain_pass_lower.json' },
        { id: 'mountain_pass_middle', path: 'js/world/maps/mountain_pass_middle.json' },
        { id: 'mountain_pass_upper', path: 'js/world/maps/mountain_pass_upper.json' },
        { id: 'mountain_peak', path: 'js/world/maps/mountain_peak.json' },
        { id: 'volcano_crater', path: 'js/world/maps/volcano_crater.json' },

        // ===== ZONA 4: COSTA Y DESIERTO =====
        { id: 'sunny_coast', path: 'js/world/maps/sunny_coast.json' },
        { id: 'desert_ruins', path: 'js/world/maps/desert_ruins.json' },
        { id: 'dragon_isle', path: 'js/world/maps/dragon_isle.json' }, // solo en barca, al sur de sunny_coast

        // ===== CIUDADES NUEVAS =====
        { id: 'desert_city', path: 'js/world/maps/desert_city.json' }, // al oeste de desert_ruins
        { id: 'elf_village', path: 'js/world/maps/elf_village.json' }, // al norte de dark_forest_east
        { id: 'fairy_glade', path: 'js/world/maps/fairy_glade.json' }, // poblado de las hadas (portal desde elf_village)

        // ===== CAMPOS ALREDEDOR DE ULLATHORPE (dos anillos al oeste, norte y sur) =====
        { id: 'fields_west', path: 'js/world/maps/fields_west.json' },
        { id: 'fields_far_west', path: 'js/world/maps/fields_far_west.json' },
        { id: 'fields_northwest', path: 'js/world/maps/fields_northwest.json' },
        { id: 'fields_wheat', path: 'js/world/maps/fields_wheat.json' },
        { id: 'fields_heath', path: 'js/world/maps/fields_heath.json' },
        { id: 'fields_mill', path: 'js/world/maps/fields_mill.json' },
        { id: 'fields_north', path: 'js/world/maps/fields_north.json' },
        { id: 'fields_high_pasture', path: 'js/world/maps/fields_high_pasture.json' },
        { id: 'fields_vineyard', path: 'js/world/maps/fields_vineyard.json' },
        { id: 'fields_farms', path: 'js/world/maps/fields_farms.json' },
        { id: 'fields_south', path: 'js/world/maps/fields_south.json' },
        { id: 'fields_brook', path: 'js/world/maps/fields_brook.json' },
        { id: 'fields_east_pasture', path: 'js/world/maps/fields_east_pasture.json' },
        { id: 'fields_dryland', path: 'js/world/maps/fields_dryland.json' },
        { id: 'fields_arenaria', path: 'js/world/maps/fields_arenaria.json' },
        { id: 'fields_tuneras', path: 'js/world/maps/fields_tuneras.json' },
        { id: 'fields_ruins_road', path: 'js/world/maps/fields_ruins_road.json' },
        { id: 'fields_coast_road', path: 'js/world/maps/fields_coast_road.json' },

        // ===== MAPAS INTERMEDIOS (CANARIAS) =====
        { id: 'tamadaba_pines', path: 'js/world/maps/tamadaba_pines.json' },
        { id: 'garajonay_forest', path: 'js/world/maps/garajonay_forest.json' },
        { id: 'roque_nublo', path: 'js/world/maps/roque_nublo.json' },
        { id: 'masca_ravine', path: 'js/world/maps/masca_ravine.json' },
        { id: 'maspalomas_dunes', path: 'js/world/maps/maspalomas_dunes.json' },

        // ===== MAZMORRAS =====
        { id: 'forest_cave', path: 'js/world/maps/forest_cave.json' },
        { id: 'mountain_dungeon', path: 'js/world/maps/mountain_dungeon.json' },

        // ===== MAPAS DE PRUEBA =====
        { id: 'guard_test_arena', path: 'js/world/maps/guard_test_arena.json' }

        // Los mapas de Canarias están en backup/ temporalmente
        // Se añadirán más mapas del mundo aquí conforme se creen
    ];
    
    // Cargar todos los mapas en paralelo
    const loadPromises = mapsList.map(map => loadMapFromJson(map.id, map.path));
    
    preloadPromise = Promise.all(loadPromises)
        .then(() => {
            console.log('🎮 Todos los mapas han sido precargados correctamente');
        })
        .catch(error => {
            console.error('❌ Error durante la precarga de mapas:', error);
        });
    return preloadPromise;
}

// Exportar los mapas precargados
export function getPreloadedMap(mapId) {
    return window.__PRELOADED_MAPS__[mapId] || null;
}

// Inicializar precarga de mapas al cargar este módulo
preloadAllMaps();
