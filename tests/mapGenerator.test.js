/**
 * Tests del generador unificado de mapas
 */

import { generateMap, isWalkable, UnifiedMapGenerator } from '../js/world/MapGenerator.js';
import { createFallbackMap } from '../js/world/generators/BaseGenerator.js';

export const mapGeneratorTests = assert => [
    {
        name: 'generateMap devuelve array válido para field',
        test: () => {
            const map = generateMap('field');
            assert.isArray(map, 'Map debería ser un array');
            assert.greaterThan(map.length, 0, 'Map debería tener filas');
            assert.isArray(map[0], 'Primera fila debería ser un array');
            assert.greaterThan(map[0].length, 0, 'Primera fila debería tener columnas');
        }
    },
    {
        name: 'generateMap devuelve array válido para city',
        test: () => {
            const map = generateMap('city');
            assert.isArray(map, 'Map debería ser un array');
            assert.greaterThan(map.length, 0, 'Map debería tener filas');
        }
    },
    {
        name: 'generateMap maneja tipos de mapa desconocidos',
        test: () => {
            const map = generateMap('unknown_map_type');
            assert.isArray(map, 'Debería devolver fallback para tipo desconocido');
            assert.greaterThan(map.length, 0, 'Fallback debería tener filas');
        }
    },
    {
        name: 'generateMap devuelve mapa válido para newbie_city',
        test: () => {
            const map = generateMap('newbie_city').map;
            assert.isArray(map, 'Newbie city debería ser un array');
            assert.greaterThan(map.length, 0, 'Newbie city debería tener filas');
        }
    },
    {
        name: 'generateMap devuelve mapa válido para newbie_field',
        test: () => {
            const map = generateMap('newbie_field').map;
            assert.isArray(map, 'Newbie field debería ser un array');
            assert.greaterThan(map.length, 0, 'Newbie field debería tener filas');
        }
    },
    {
        name: 'isWalkable funciona correctamente',
        test: () => {
            const map = generateMap('field');
            // Probar una posición que debería ser caminable (dentro del mapa)
            const walkable = isWalkable(map, 5, 5);
            assert.exists(walkable, 'isWalkable debería devolver un booleano');
            // Probar posición fuera del mapa
            const notWalkable = isWalkable(map, -1, -1);
            assert.equals(notWalkable, false, 'Posición fuera del mapa no debería ser caminable');
        }
    },
    {
        name: 'El generador unificado devuelve las casillas del mapa',
        test: () => {
            const map = UnifiedMapGenerator.generateMap('newbie_city', { useCache: false }).map;
            assert.isArray(map, 'El generador unificado devuelve filas');
            assert.greaterThan(map.length, 0, 'El mapa debe tener filas');
            assert.isArray(map[0], 'Cada fila contiene casillas');
        }
    },
    {
        name: 'createFallbackMap funciona correctamente',
        test: () => {
            const fallback = createFallbackMap();
            assert.isArray(fallback, 'Fallback debería ser un array');
            assert.greaterThan(fallback.length, 0, 'Fallback debería tener filas');
            assert.isArray(fallback[0], 'Primera fila debería ser un array');
        }
    }
];
