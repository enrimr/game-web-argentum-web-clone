// Generado por tools/renderWorldMap.mjs a partir de js/world/maps/*.json. No editar a mano.
export const WORLD_MAP_LAYOUT = {
 "image": "img/world_map.png",
 "width": 1332,
 "height": 1872,
 "maps": {
  "bandit_cave": {
   "name": "🕳️ Cueva de los Bandidos",
   "description": "Primera cueva: goblins, murciélagos y el botín de los bandidos. Niveles 6-9.",
   "type": "dungeon",
   "x": 1116,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1140,
     "y": 1461,
     "to": "forest_outskirts_3",
     "name": "🌲 Salida al bosque"
    }
   ]
  },
  "dark_forest_center": {
   "name": "🌲🌑 Claro del Ermitaño",
   "description": "Campamento seguro en el corazón del Bosque Oscuro, con piedra de viaje. Niveles 9-12.",
   "type": "forest",
   "x": 756,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 837,
     "y": 825,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    },
    {
     "x": 852,
     "y": 825,
     "to": "mountain_city",
     "name": "🌀 Piedra de viaje: Piedra Alta"
    },
    {
     "x": 780,
     "y": 780,
     "to": "forest_crypt",
     "name": "⚰️ Cripta Olvidada"
    }
   ]
  },
  "dark_forest_east": {
   "name": "🌲🌑 Bosque Oscuro (Este)",
   "description": "Telarañas por todas partes; al fondo, la entrada a una cueva. Niveles 10-13.",
   "type": "forest",
   "x": 936,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1086,
     "y": 846,
     "to": "forest_cave",
     "name": "🕳️ Cueva de las Arañas"
    }
   ]
  },
  "dark_forest_north": {
   "name": "🌲🌑 Bosque Oscuro (Norte)",
   "description": "El bosque se abre hacia las montañas. Niveles 12-15.",
   "type": "forest",
   "x": 756,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dark_forest_south": {
   "name": "🌲🌑 Bosque Oscuro (Sur)",
   "description": "La luz apenas atraviesa las copas. Niveles 7-10.",
   "type": "forest",
   "x": 756,
   "y": 876,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "desert_city": {
   "name": "🏜️🏘️ Ciudad de Arenaria",
   "description": "Ciudad amurallada junto a un oasis, al oeste de las ruinas. Cimitarras, bronce y el bazar de los mineros.",
   "type": "city",
   "x": 396,
   "y": 1596,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 477,
     "y": 1674,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    }
   ]
  },
  "desert_ruins": {
   "name": "🏜️ Ruinas del Desierto",
   "description": "Dunas, cactus y los muros caídos de una ciudad antigua. Niveles 5-8.",
   "type": "desert",
   "x": 756,
   "y": 1596,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dragon_isle": {
   "name": "🐉 Isla del Dragón",
   "description": "Isla salvaje al sur del mar: solo se llega en barca. Leones fieros y un dragón enorme. Niveles 30-40.",
   "type": "island",
   "x": 936,
   "y": 1716,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "elf_village": {
   "name": "🌳🏘️ Aldea Élfica de Sylvaran",
   "description": "Aldea élfica oculta al norte del Bosque Oscuro. Arcos largos, capas élficas y madera noble.",
   "type": "city",
   "x": 936,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1035,
     "y": 591,
     "to": "fairy_glade",
     "name": "🧚 Piedra de viaje: Claro de las Hadas"
    },
    {
     "x": 1017,
     "y": 594,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    }
   ]
  },
  "fairy_glade": {
   "name": "🧚 Claro de las Hadas",
   "description": "Poblado oculto donde viven las hadas que los jugadores liberan al pasar de nivel 7.",
   "type": "city",
   "x": 1116,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1206,
     "y": 627,
     "to": "elf_village",
     "name": "🌀 Piedra de viaje: Aldea Élfica de Sylvaran"
    }
   ]
  },
  "fields_arenaria": {
   "name": "🌾 Llanos de Arenaria",
   "description": "Llanos de labor que bajan hacia la Ciudad de Arenaria. Niveles 3-6.",
   "type": "field",
   "x": 396,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_brook": {
   "name": "🌾 Praderas del Arroyo",
   "description": "Praderas cruzadas por un arroyo, al sur de los Campos de Entrenamiento. Niveles 1-3.",
   "type": "field",
   "x": 756,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_coast_road": {
   "name": "🏖️ Prados de la Costa",
   "description": "Prados salados que asoman a una bahía, sobre la Playa de las Caracolas. Niveles 3-6.",
   "type": "field",
   "x": 936,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_dryland": {
   "name": "🌾 Tierras de Secano",
   "description": "Secanos de cereal donde la tierra empieza a volverse arena. Niveles 3-6.",
   "type": "field",
   "x": 216,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_east_pasture": {
   "name": "🌳 Robledal del Este",
   "description": "Bosquete de robles entre la Linde del Bosque y la costa. Niveles 2-5.",
   "type": "field",
   "x": 936,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_far_west": {
   "name": "🏖️ Calas de Poniente",
   "description": "Prados que bajan a una cala de arena en la costa oeste. Niveles 2-5.",
   "type": "field",
   "x": 216,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_farms": {
   "name": "🌾 Granjas del Sur",
   "description": "Granjas con corrales y campos de labranza. Niveles 1-3.",
   "type": "field",
   "x": 396,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_heath": {
   "name": "🌳 Sotos del Brezo",
   "description": "Lomas de brezo con sotos de árboles al norte. Niveles 2-5.",
   "type": "field",
   "x": 396,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_high_pasture": {
   "name": "🌲 Linde del Pinar",
   "description": "Claros de pasto entre los pinos, bajo el Pinar de Tamadaba. Niveles 2-5.",
   "type": "field",
   "x": 576,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_mill": {
   "name": "🌊 Acantilados del Molino",
   "description": "Lomas del viejo molino que terminan en acantilados sobre el mar. Niveles 2-5.",
   "type": "field",
   "x": 216,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_north": {
   "name": "🌾 Prados del Norte",
   "description": "Prados al norte de Ullathorpe que se adentran en el bosque del Sendero del Norte. Niveles 1-3.",
   "type": "field",
   "x": 576,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_northwest": {
   "name": "🌾 Huertas del Noroeste",
   "description": "Huertas y setos entre Ullathorpe y las colinas. Niveles 1-3.",
   "type": "field",
   "x": 396,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_ruins_road": {
   "name": "🌾 Eras del Camino Viejo",
   "description": "Eras de trilla junto al camino a las Ruinas del Desierto. Niveles 3-6.",
   "type": "field",
   "x": 756,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_south": {
   "name": "🌾 Campos del Sur",
   "description": "Campos de cultivo a las puertas sur de Ullathorpe. Niveles 1-3.",
   "type": "field",
   "x": 576,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_tuneras": {
   "name": "🌵 Campos de Tuneras",
   "description": "Campos de tuneras y millo antes de las Dunas de Maspalomas. Niveles 3-6.",
   "type": "field",
   "x": 576,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_vineyard": {
   "name": "🍇 Viñedos del Suroeste",
   "description": "Viñas y bancales al suroeste de la ciudad. Niveles 2-5.",
   "type": "field",
   "x": 216,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_west": {
   "name": "🌾 Prados de Poniente",
   "description": "Prados abiertos a las puertas oeste de Ullathorpe. Niveles 1-3.",
   "type": "field",
   "x": 396,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "fields_wheat": {
   "name": "🌾 Campos de Trigo",
   "description": "Trigales dorados que se pierden en el horizonte. Niveles 2-5.",
   "type": "field",
   "x": 216,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_cave": {
   "name": "🕳️ Cueva de las Arañas",
   "description": "Cueva húmeda llena de arañas gigantes. Niveles 11-14.",
   "type": "dungeon",
   "x": 1116,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1206,
     "y": 864,
     "to": "dark_forest_east",
     "name": "🌲 Salida al bosque"
    }
   ]
  },
  "forest_crypt": {
   "name": "⚰️ Cripta Olvidada",
   "description": "Mazmorra bajo el bosque: pasillos de piedra y no muertos. Niveles 12-16.",
   "type": "dungeon",
   "x": 576,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 600,
     "y": 861,
     "to": "dark_forest_center",
     "name": "🌲 Subir al bosque"
    }
   ]
  },
  "forest_outskirts_1": {
   "name": "🌲 Sendero del Norte",
   "description": "Camino forestal hacia el Bosque Oscuro. Niveles 3-6.",
   "type": "forest",
   "x": 756,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_2": {
   "name": "🌲 Linde del Bosque",
   "description": "Bosque claro con limos y lobos jóvenes. Niveles 2-5.",
   "type": "forest",
   "x": 936,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_3": {
   "name": "🌲 Bosque de los Bandidos",
   "description": "El bosque se cierra; los bandidos se esconden en una cueva. Niveles 4-7.",
   "type": "forest",
   "x": 1116,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1260,
     "y": 1266,
     "to": "bandit_cave",
     "name": "🕳️ Cueva de los Bandidos"
    }
   ]
  },
  "garajonay_forest": {
   "name": "🌿 Laurisilva de Garajonay",
   "description": "Bosque de laureles envuelto en niebla, entre el Bosque Oscuro y Sylvaran. Niveles 11-14.",
   "type": "forest",
   "x": 936,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "lava_tube": {
   "name": "🕳️ Tubo Volcánico de Echeyde",
   "description": "Galería de lava bajo el cráter. En su fondo aguardan el Tibicena y Guayota, el demonio del volcán. Niveles 22-28.",
   "type": "dungeon",
   "x": 576,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 600,
     "y": 261,
     "to": "volcano_crater",
     "name": "🌋 Salida al cráter"
    }
   ]
  },
  "masca_ravine": {
   "name": "🏞️ Barranco de Masca",
   "description": "Barranco profundo con un caserío, un arroyo y palmeras; une Piedra Alta con el paso. Niveles 15-18.",
   "type": "mountain",
   "x": 576,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "maspalomas_dunes": {
   "name": "🏝️ Dunas de Maspalomas",
   "description": "Mar de dunas junto al océano, con la charca de las palmeras y el faro. Niveles 6-9.",
   "type": "desert",
   "x": 576,
   "y": 1596,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_city": {
   "name": "⛰️🏘️ Ciudad de Piedra Alta",
   "description": "Ciudad fortificada y refugio antes de la cumbre, con piedra de viaje.",
   "type": "city",
   "x": 396,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 477,
     "y": 474,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    },
    {
     "x": 495,
     "y": 474,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    }
   ]
  },
  "mountain_dungeon": {
   "name": "🏰 Mazmorra de la Montaña",
   "description": "Fortaleza excavada en la roca. Niveles 21-25.",
   "type": "dungeon",
   "x": 936,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 960,
     "y": 261,
     "to": "mountain_pass_upper",
     "name": "⛰️ Salida al paso"
    },
    {
     "x": 1095,
     "y": 252,
     "to": "mountain_dungeon_deep",
     "name": "⬇️ Escaleras a las profundidades"
    }
   ]
  },
  "mountain_dungeon_deep": {
   "name": "🔥 Profundidades de la Montaña",
   "description": "El nivel más profundo, guardado por el Guardián Ancestral. Niveles 24-28.",
   "type": "dungeon",
   "x": 936,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 1092,
     "y": 291,
     "to": "mountain_dungeon",
     "name": "⬆️ Subir a la mazmorra"
    },
    {
     "x": 1056,
     "y": 369,
     "to": "mountain_peak",
     "name": "✨ Portal a la Cumbre"
    }
   ]
  },
  "mountain_pass_lower": {
   "name": "⛰️ Paso de Montaña Inferior",
   "description": "Inicio del ascenso; al oeste, el Barranco de Masca baja hacia Piedra Alta. Niveles 15-18.",
   "type": "mountain",
   "x": 756,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_middle": {
   "name": "⛰️ Paso de Montaña Medio",
   "description": "Desfiladeros entre crestas de roca. Niveles 17-20.",
   "type": "mountain",
   "x": 756,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_upper": {
   "name": "⛰️ Paso de Montaña Alto",
   "description": "Nieve, gigantes y la entrada a la mazmorra. Niveles 19-22.",
   "type": "mountain",
   "x": 756,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 900,
     "y": 192,
     "to": "mountain_dungeon",
     "name": "🏰 Mazmorra de la Montaña"
    }
   ]
  },
  "mountain_peak": {
   "name": "🏔️ Cima de la Montaña",
   "description": "El final del viaje: la guarida del dragón. Niveles 26-30.",
   "type": "mountain",
   "x": 756,
   "y": 36,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 858,
     "y": 135,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    }
   ]
  },
  "newbie_city": {
   "name": "🏘️ Ciudad de Ullathorpe",
   "description": "Ciudad inicial. Al este, los Campos de Entrenamiento; en la plaza, las piedras de viaje.",
   "type": "city",
   "x": 576,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 654,
     "y": 1311,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    },
    {
     "x": 678,
     "y": 1311,
     "to": "mountain_city",
     "name": "🌀 Piedra de viaje: Piedra Alta"
    }
   ]
  },
  "roque_nublo": {
   "name": "🗿 Cumbres del Roque Nublo",
   "description": "Meseta de pinos y roca bajo el gran monolito, antes de los pasos de montaña. Niveles 13-16.",
   "type": "mountain",
   "x": 756,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "sunny_coast": {
   "name": "🏖️ Playa de las Caracolas",
   "description": "Arena, palmeras y arrecifes de coral al sur del bosque. Niveles 3-6.",
   "type": "beach",
   "x": 936,
   "y": 1596,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "tamadaba_pines": {
   "name": "🌲 Pinar de Tamadaba",
   "description": "Pinar canario sobre los acantilados del oeste, camino del Bosque Oscuro. Niveles 5-8.",
   "type": "forest",
   "x": 756,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "training_fields": {
   "name": "🏞️ Campos de Entrenamiento",
   "description": "Praderas al este de Ullathorpe. Niveles 1-4.",
   "type": "field",
   "x": 756,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "volcano_crater": {
   "name": "🌋 Cráter Ardiente",
   "description": "Ríos de lava, géiseres y obsidiana junto al paso de montaña. Niveles 19-22.",
   "type": "volcanic",
   "x": 576,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 714,
     "y": 303,
     "to": "lava_tube",
     "name": "🕳️ Tubo Volcánico de Echeyde"
    }
   ]
  }
 },
 "links": [
  [
   "bandit_cave",
   "forest_outskirts_3",
   "entrance"
  ],
  [
   "dark_forest_center",
   "dark_forest_south",
   "road"
  ],
  [
   "dark_forest_center",
   "dark_forest_north",
   "road"
  ],
  [
   "dark_forest_center",
   "dark_forest_east",
   "road"
  ],
  [
   "dark_forest_center",
   "newbie_city",
   "waystone"
  ],
  [
   "dark_forest_center",
   "mountain_city",
   "waystone"
  ],
  [
   "dark_forest_center",
   "forest_crypt",
   "entrance"
  ],
  [
   "dark_forest_east",
   "garajonay_forest",
   "road"
  ],
  [
   "dark_forest_east",
   "forest_cave",
   "entrance"
  ],
  [
   "dark_forest_north",
   "roque_nublo",
   "road"
  ],
  [
   "dark_forest_south",
   "tamadaba_pines",
   "road"
  ],
  [
   "desert_city",
   "maspalomas_dunes",
   "road"
  ],
  [
   "desert_city",
   "fields_arenaria",
   "road"
  ],
  [
   "desert_city",
   "newbie_city",
   "waystone"
  ],
  [
   "desert_ruins",
   "sunny_coast",
   "road"
  ],
  [
   "desert_ruins",
   "maspalomas_dunes",
   "road"
  ],
  [
   "desert_ruins",
   "fields_ruins_road",
   "road"
  ],
  [
   "dragon_isle",
   "sunny_coast",
   "road"
  ],
  [
   "elf_village",
   "garajonay_forest",
   "road"
  ],
  [
   "elf_village",
   "fairy_glade",
   "road"
  ],
  [
   "elf_village",
   "fairy_glade",
   "waystone"
  ],
  [
   "elf_village",
   "dark_forest_center",
   "waystone"
  ],
  [
   "fields_arenaria",
   "fields_farms",
   "road"
  ],
  [
   "fields_arenaria",
   "fields_tuneras",
   "road"
  ],
  [
   "fields_arenaria",
   "fields_dryland",
   "road"
  ],
  [
   "fields_brook",
   "training_fields",
   "road"
  ],
  [
   "fields_brook",
   "fields_ruins_road",
   "road"
  ],
  [
   "fields_brook",
   "fields_east_pasture",
   "road"
  ],
  [
   "fields_brook",
   "fields_south",
   "road"
  ],
  [
   "fields_coast_road",
   "fields_east_pasture",
   "road"
  ],
  [
   "fields_coast_road",
   "sunny_coast",
   "road"
  ],
  [
   "fields_coast_road",
   "fields_ruins_road",
   "road"
  ],
  [
   "fields_dryland",
   "fields_vineyard",
   "road"
  ],
  [
   "fields_east_pasture",
   "forest_outskirts_2",
   "road"
  ],
  [
   "fields_far_west",
   "fields_wheat",
   "road"
  ],
  [
   "fields_far_west",
   "fields_vineyard",
   "road"
  ],
  [
   "fields_far_west",
   "fields_west",
   "road"
  ],
  [
   "fields_farms",
   "fields_west",
   "road"
  ],
  [
   "fields_farms",
   "fields_south",
   "road"
  ],
  [
   "fields_farms",
   "fields_vineyard",
   "road"
  ],
  [
   "fields_heath",
   "fields_northwest",
   "road"
  ],
  [
   "fields_heath",
   "fields_high_pasture",
   "road"
  ],
  [
   "fields_heath",
   "fields_mill",
   "road"
  ],
  [
   "fields_high_pasture",
   "fields_north",
   "road"
  ],
  [
   "fields_mill",
   "fields_wheat",
   "road"
  ],
  [
   "fields_north",
   "newbie_city",
   "road"
  ],
  [
   "fields_north",
   "forest_outskirts_1",
   "road"
  ],
  [
   "fields_north",
   "fields_northwest",
   "road"
  ],
  [
   "fields_northwest",
   "fields_west",
   "road"
  ],
  [
   "fields_northwest",
   "fields_wheat",
   "road"
  ],
  [
   "fields_ruins_road",
   "fields_tuneras",
   "road"
  ],
  [
   "fields_south",
   "newbie_city",
   "road"
  ],
  [
   "fields_south",
   "fields_tuneras",
   "road"
  ],
  [
   "fields_tuneras",
   "maspalomas_dunes",
   "road"
  ],
  [
   "fields_west",
   "newbie_city",
   "road"
  ],
  [
   "forest_outskirts_1",
   "training_fields",
   "road"
  ],
  [
   "forest_outskirts_1",
   "tamadaba_pines",
   "road"
  ],
  [
   "forest_outskirts_2",
   "training_fields",
   "road"
  ],
  [
   "forest_outskirts_2",
   "forest_outskirts_3",
   "road"
  ],
  [
   "lava_tube",
   "volcano_crater",
   "entrance"
  ],
  [
   "masca_ravine",
   "mountain_city",
   "road"
  ],
  [
   "masca_ravine",
   "mountain_pass_lower",
   "road"
  ],
  [
   "mountain_city",
   "newbie_city",
   "waystone"
  ],
  [
   "mountain_dungeon",
   "mountain_pass_upper",
   "entrance"
  ],
  [
   "mountain_dungeon",
   "mountain_dungeon_deep",
   "entrance"
  ],
  [
   "mountain_dungeon_deep",
   "mountain_peak",
   "entrance"
  ],
  [
   "mountain_pass_lower",
   "roque_nublo",
   "road"
  ],
  [
   "mountain_pass_lower",
   "mountain_pass_middle",
   "road"
  ],
  [
   "mountain_pass_middle",
   "mountain_pass_upper",
   "road"
  ],
  [
   "mountain_pass_middle",
   "volcano_crater",
   "road"
  ],
  [
   "mountain_pass_upper",
   "mountain_peak",
   "road"
  ],
  [
   "mountain_peak",
   "newbie_city",
   "waystone"
  ],
  [
   "newbie_city",
   "training_fields",
   "road"
  ]
 ]
};
