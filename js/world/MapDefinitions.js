// Map definitions for complex world system
// Mundo principal de Calima Online - Zonas Ullathorpe
export const MAP_DEFINITIONS = {
    // ===== ZONA 0: CIUDAD INICIAL =====
    'newbie_city': {
        name: '🏘️ Ciudad de Ullathorpe',
        description: 'Ciudad inicial para aventureros novatos',
        worldX: 200, worldY: 750,
        zone: 'city',
        portals: [
            { x: 57, y: 20, targetMap: 'training_fields', targetX: 1, targetY: 20, name: 'Campos de Entrenamiento' }
        ]
    },

    // ===== ZONA 1: CAMPOS DE ENTRENAMIENTO =====
    'training_fields': {
        name: '🏞️ Campos de Entrenamiento',
        description: 'Campos abiertos perfectos para entrenar habilidades básicas',
        worldX: 350, worldY: 750,
        zone: 'fields',
        portals: [
            { x: 59, y: 20, targetMap: 'newbie_city', targetX: 57, targetY: 20, name: 'Ciudad' },
            { x: 1, y: 20, targetMap: 'forest_outskirts_2', targetX: 59, targetY: 20, name: 'Bosque Exterior Este' }
        ]
    },

    // ===== ZONA 2: BOSQUES EXTERIORES =====
    'forest_outskirts_1': {
        name: '🌲 Bosque Exterior Norte',
        description: 'El límite norte de los campos de entrenamiento. Los árboles comienzan a densificarse.',
        worldX: 350, worldY: 650,
        zone: 'forest',
        portals: [
            { x: 30, y: 39, targetMap: 'training_fields', targetX: 30, targetY: 1, name: 'Campos Sur' },
            { x: 30, y: 1, targetMap: 'tamadaba_pines', targetX: 30, targetY: 39, name: 'Pinar de Tamadaba' }
        ]
    },

    'forest_outskirts_2': {
        name: '🌲 Bosque Exterior Este',
        description: 'Bosque más denso al este de los campos de entrenamiento. Los árboles se hacen más abundantes.',
        worldX: 450, worldY: 750,
        zone: 'forest',
        portals: [
            { x: 1, y: 20, targetMap: 'training_fields', targetX: 59, targetY: 20, name: 'Campos Oeste' },
            { x: 59, y: 20, targetMap: 'forest_outskirts_3', targetX: 1, targetY: 20, name: 'Bosque Exterior Extremo' }
        ]
    },

    'forest_outskirts_3': {
        name: '🌲 Bosque Exterior Extremo',
        description: 'La zona más densa del bosque exterior. Los árboles casi bloquean el paso en algunas áreas.',
        worldX: 550, worldY: 750,
        zone: 'forest',
        portals: [
            { x: 1, y: 20, targetMap: 'forest_outskirts_2', targetX: 59, targetY: 20, name: 'Bosque Exterior Oeste' }
        ]
    },

    // ===== ZONA 3: BOSQUE OSCURO =====
    'dark_forest_north': {
        name: '🌲🌑 Bosque Oscuro Norte',
        description: 'El bosque se abre hacia las montañas. Niveles 12-15.',
        worldX: 350, worldY: 350,
        zone: 'dark_forest',
        portals: [
            { x: 30, y: 39, targetMap: 'dark_forest_center', targetX: 30, targetY: 1, name: 'Bosque Oscuro Centro' },
            { x: 30, y: 1, targetMap: 'roque_nublo', targetX: 30, targetY: 39, name: 'Cumbres del Roque Nublo' }
        ]
    },

    'dark_forest_center': {
        name: '🌲🌑 Claro del Ermitaño',
        description: 'Campamento seguro en el corazón del Bosque Oscuro, con piedra de viaje. Niveles 9-12.',
        worldX: 350, worldY: 450,
        zone: 'dark_forest',
        portals: [
            { x: 30, y: 39, targetMap: 'dark_forest_south', targetX: 30, targetY: 1, name: 'Bosque Oscuro Sur' },
            { x: 30, y: 1, targetMap: 'dark_forest_north', targetX: 30, targetY: 39, name: 'Bosque Oscuro Norte' },
            { x: 59, y: 20, targetMap: 'dark_forest_east', targetX: 1, targetY: 20, name: 'Bosque Oscuro Este' }
        ]
    },

    'dark_forest_south': {
        name: '🌲🌑 Bosque Oscuro Sur',
        description: 'La luz apenas atraviesa las copas. Niveles 7-10.',
        worldX: 350, worldY: 550,
        zone: 'dark_forest',
        portals: [
            { x: 30, y: 39, targetMap: 'tamadaba_pines', targetX: 30, targetY: 1, name: 'Pinar de Tamadaba' },
            { x: 30, y: 1, targetMap: 'dark_forest_center', targetX: 30, targetY: 39, name: 'Claro del Ermitaño' }
        ]
    },

    'dark_forest_east': {
        name: '🌲🌑 Bosque Oscuro Este',
        description: 'El límite oriental del bosque oscuro. La transición a las montañas comienza aquí.',
        worldX: 450, worldY: 450,
        zone: 'dark_forest',
        portals: [
            { x: 1, y: 20, targetMap: 'dark_forest_center', targetX: 59, targetY: 20, name: 'Bosque Oscuro Oeste' }
        ]
    },

    // ===== ZONA 4: MONTAÑAS =====
    'mountain_city': {
        name: '⛰️🏘️ Ciudad de Piedra Alta',
        description: 'Una ciudad fortificada construida en las montañas. Refugio de comerciantes, aventureros y mineros.',
        worldX: 250, worldY: 250,
        zone: 'city',
        portals: [
            { x: 59, y: 20, targetMap: 'masca_ravine', targetX: 1, targetY: 20, name: 'Barranco de Masca' }
        ]
    },

    'mountain_pass_lower': {
        name: '⛰️ Paso de Montaña Inferior',
        description: 'El inicio de las peligrosas montañas. Los caminos son estrechos y los peligros abundan.',
        worldX: 350, worldY: 250,
        zone: 'mountain',
        portals: [
            { x: 30, y: 39, targetMap: 'roque_nublo', targetX: 30, targetY: 1, name: 'Cumbres del Roque Nublo' },
            { x: 30, y: 1, targetMap: 'mountain_pass_middle', targetX: 30, targetY: 39, name: 'Paso de Montaña Medio' },
            { x: 1, y: 20, targetMap: 'masca_ravine', targetX: 59, targetY: 20, name: 'Barranco de Masca' }
        ]
    },

    'mountain_pass_middle': {
        name: '⛰️ Paso de Montaña Medio',
        description: 'La zona intermedia del paso de montaña. Las pendientes se hacen más pronunciadas y los peligros aumentan.',
        worldX: 350, worldY: 190,
        zone: 'mountain',
        portals: [
            { x: 30, y: 39, targetMap: 'mountain_pass_lower', targetX: 30, targetY: 1, name: 'Paso Inferior' },
            { x: 30, y: 1, targetMap: 'mountain_pass_upper', targetX: 30, targetY: 39, name: 'Paso Superior' }
        ]
    },

    'mountain_pass_upper': {
        name: '⛰️ Paso de Montaña Alto',
        description: 'Las alturas extremas del paso de montaña. El aire es frío y los vientos son intensos. Solo los más valientes llegan aquí.',
        worldX: 350, worldY: 130,
        zone: 'mountain',
        portals: [
            { x: 30, y: 39, targetMap: 'mountain_pass_middle', targetX: 30, targetY: 1, name: 'Paso Medio' },
            { x: 30, y: 1, targetMap: 'mountain_peak', targetX: 30, targetY: 39, name: 'Cima de la Montaña' }
        ]
    },

    'mountain_peak': {
        name: '⛰️ Cima de la Montaña',
        description: 'La cumbre más alta de las montañas. Desde aquí se divisa todo el mundo. El aire es extremadamente frío y las vistas son espectaculares.',
        worldX: 350, worldY: 70,
        zone: 'mountain',
        portals: [
            { x: 30, y: 39, targetMap: 'mountain_pass_upper', targetX: 30, targetY: 1, name: 'Paso Alto' }
        ]
    },

    // ===== MAPAS DE PRUEBA =====
    'guard_test_arena': {
        name: '⚔️ Arena de Prueba de Guardias',
        description: 'Arena pequeña para probar el sistema de guardias atacando criminales (10x10)',
        worldX: 900, worldY: 900,
        zone: 'test',
        isDungeon: false,
        portals: []
    },

    // ===== MAZMORRAS =====
    'lava_tube': {
        name: '🕳️ Tubo Volcánico de Echeyde',
        description: 'Galería de lava bajo el cráter: guarida del Tibicena y de Guayota. Niveles 22-28.',
        zone: 'dungeon',
        isDungeon: true,
        portals: [
            { x: 8, y: 35, targetMap: 'volcano_crater', targetX: 46, targetY: 10, name: 'Salida al cráter' }
        ]
    },
    'forest_cave': {
        name: '🏔️ Cueva del Bosque Oscuro',
        description: 'Una mazmorra subterránea llena de peligros. Corredores estrechos conectan varias salas grandes.',
        worldX: 650, worldY: 450,
        zone: 'dungeon',
        isDungeon: true,
        portals: [
            { x: 30, y: 30, targetMap: 'dark_forest_center', targetX: 30, targetY: 30, name: 'Salida' }
        ]
    },

    'mountain_dungeon': {
        name: '🏔️ Mazmorra de la Montaña',
        description: 'Una antigua mazmorra excavada en las profundidades de las montañas. Corredores estrechos conectan salas amplias llenas de peligros y tesoros.',
        worldX: 650, worldY: 130,
        zone: 'dungeon',
        isDungeon: true,
        portals: [
            { x: 30, y: 30, targetMap: 'mountain_pass_upper', targetX: 30, targetY: 30, name: 'Salida' }
        ]
    },
    // ===== MAPAS INTERMEDIOS INSPIRADOS EN CANARIAS =====
    'tamadaba_pines': {
        name: '🌲 Pinar de Tamadaba',
        description: 'Pinar canario sobre los acantilados del oeste. Niveles 5-8.',
        zone: 'forest',
        portals: [
            { x: 30, y: 39, targetMap: 'forest_outskirts_1', targetX: 30, targetY: 1, name: 'Sendero del Norte' },
            { x: 30, y: 1, targetMap: 'dark_forest_south', targetX: 30, targetY: 39, name: 'Bosque Oscuro Sur' }
        ]
    },
    'roque_nublo': {
        name: '🗿 Cumbres del Roque Nublo',
        description: 'Meseta de pinos y roca bajo el gran monolito. Niveles 13-16.',
        zone: 'mountain',
        portals: [
            { x: 30, y: 39, targetMap: 'dark_forest_north', targetX: 30, targetY: 1, name: 'Bosque Oscuro Norte' },
            { x: 30, y: 1, targetMap: 'mountain_pass_lower', targetX: 30, targetY: 39, name: 'Paso de Montaña Inferior' }
        ]
    },
    'masca_ravine': {
        name: '🏞️ Barranco de Masca',
        description: 'Barranco profundo con caserío, arroyo y palmeras. Niveles 15-18.',
        zone: 'mountain',
        portals: [
            { x: 1, y: 20, targetMap: 'mountain_city', targetX: 59, targetY: 20, name: 'Ciudad de Piedra Alta' },
            { x: 59, y: 20, targetMap: 'mountain_pass_lower', targetX: 1, targetY: 20, name: 'Paso de Montaña Inferior' }
        ]
    },
    'garajonay_forest': {
        name: '🌿 Laurisilva de Garajonay',
        description: 'Bosque de laureles envuelto en niebla. Niveles 11-14.',
        zone: 'forest',
        portals: [
            { x: 30, y: 39, targetMap: 'dark_forest_east', targetX: 30, targetY: 1, name: 'Bosque Oscuro Este' },
            { x: 30, y: 1, targetMap: 'elf_village', targetX: 30, targetY: 39, name: 'Aldea Élfica de Sylvaran' }
        ]
    },
    'maspalomas_dunes': {
        name: '🏝️ Dunas de Maspalomas',
        description: 'Mar de dunas junto al océano, con charca y faro. Niveles 6-9.',
        zone: 'desert',
        portals: [
            { x: 1, y: 20, targetMap: 'desert_city', targetX: 59, targetY: 20, name: 'Ciudad de Arenaria' },
            { x: 59, y: 20, targetMap: 'desert_ruins', targetX: 1, targetY: 20, name: 'Ruinas del Desierto' }
        ]
    }
};

// World map connections (which maps are connected)
export const WORLD_CONNECTIONS = [
    // ===== ZONA INICIAL =====
    ['newbie_city', 'training_fields'],

    // ===== CAMPOS DE ENTRENAMIENTO =====
    ['training_fields', 'forest_outskirts_1'],
    ['training_fields', 'forest_outskirts_2'],

    // ===== BOSQUES EXTERIORES =====
    ['forest_outskirts_1', 'tamadaba_pines'],
    ['tamadaba_pines', 'dark_forest_south'],
    ['forest_outskirts_2', 'forest_outskirts_3'],

    // ===== BOSQUE OSCURO =====
    ['dark_forest_south', 'dark_forest_center'],
    ['dark_forest_center', 'dark_forest_north'],
    ['dark_forest_center', 'dark_forest_east'],

    // ===== MONTAÑAS =====
    ['mountain_city', 'masca_ravine'],
    ['masca_ravine', 'mountain_pass_lower'],
    ['dark_forest_north', 'roque_nublo'],
    ['roque_nublo', 'mountain_pass_lower'],
    ['dark_forest_east', 'garajonay_forest'],
    ['mountain_pass_lower', 'mountain_pass_middle'],
    ['mountain_pass_middle', 'mountain_pass_upper'],
    ['mountain_pass_upper', 'mountain_peak'],

    // ===== MAZMORRAS =====
    ['dark_forest_center', 'forest_cave'],
    ['volcano_crater', 'lava_tube'],
    ['mountain_pass_upper', 'mountain_dungeon'],

    // ===== CAMPOS ALREDEDOR DE ULLATHORPE =====
    ['fields_arenaria', 'fields_farms'], ['desert_city', 'fields_arenaria'], ['fields_arenaria', 'fields_tuneras'],
    ['fields_arenaria', 'fields_dryland'], ['training_fields', 'fields_brook'], ['fields_brook', 'fields_ruins_road'],
    ['fields_brook', 'fields_east_pasture'], ['fields_brook', 'fields_south'], ['fields_coast_road', 'fields_east_pasture'],
    ['sunny_coast', 'fields_coast_road'], ['fields_coast_road', 'fields_ruins_road'], ['fields_dryland', 'fields_vineyard'],
    ['forest_outskirts_2', 'fields_east_pasture'], ['fields_far_west', 'fields_wheat'], ['fields_far_west', 'fields_vineyard'],
    ['fields_far_west', 'fields_west'], ['fields_farms', 'fields_west'], ['fields_farms', 'fields_south'],
    ['fields_farms', 'fields_vineyard'], ['fields_heath', 'fields_northwest'], ['fields_heath', 'fields_high_pasture'],
    ['fields_heath', 'fields_mill'], ['fields_high_pasture', 'fields_north'], ['fields_mill', 'fields_wheat'],
    ['newbie_city', 'fields_north'], ['forest_outskirts_1', 'fields_north'], ['fields_north', 'fields_northwest'],
    ['fields_northwest', 'fields_west'], ['fields_northwest', 'fields_wheat'], ['desert_ruins', 'fields_ruins_road'],
    ['fields_ruins_road', 'fields_tuneras'], ['newbie_city', 'fields_south'], ['fields_south', 'fields_tuneras'],
    ['maspalomas_dunes', 'fields_tuneras'], ['newbie_city', 'fields_west']
];
