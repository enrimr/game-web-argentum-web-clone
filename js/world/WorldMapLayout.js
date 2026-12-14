// Generado por tools/renderWorldMap.mjs a partir de js/world/maps/*.json. No editar a mano.
export const WORLD_MAP_LAYOUT = {
 "image": "img/world_map.png",
 "width": 972,
 "height": 1632,
 "maps": {
  "bandit_cave": {
   "name": "🕳️ Cueva de los Bandidos",
   "description": "Primera cueva: goblins, murciélagos y el botín de los bandidos. Niveles 6-9.",
   "type": "dungeon",
   "x": 756,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 780,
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
   "x": 396,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 477,
     "y": 825,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    },
    {
     "x": 492,
     "y": 825,
     "to": "mountain_city",
     "name": "🌀 Piedra de viaje: Piedra Alta"
    },
    {
     "x": 420,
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
   "x": 576,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 726,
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
   "x": 396,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dark_forest_south": {
   "name": "🌲🌑 Bosque Oscuro (Sur)",
   "description": "La luz apenas atraviesa las copas. Niveles 7-10.",
   "type": "forest",
   "x": 396,
   "y": 876,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "desert_city": {
   "name": "🏜️🏘️ Ciudad de Arenaria",
   "description": "Ciudad amurallada junto a un oasis, al oeste de las ruinas. Cimitarras, bronce y el bazar de los mineros.",
   "type": "city",
   "x": 36,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 117,
     "y": 1434,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    }
   ]
  },
  "desert_ruins": {
   "name": "🏜️ Ruinas del Desierto",
   "description": "Dunas, cactus y los muros caídos de una ciudad antigua. Niveles 5-8.",
   "type": "desert",
   "x": 396,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dragon_isle": {
   "name": "🐉 Isla del Dragón",
   "description": "Isla salvaje al sur del mar: solo se llega en barca. Leones fieros y un dragón enorme. Niveles 30-40.",
   "type": "island",
   "x": 576,
   "y": 1476,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "elf_village": {
   "name": "🌳🏘️ Aldea Élfica de Sylvaran",
   "description": "Aldea élfica oculta al norte del Bosque Oscuro. Arcos largos, capas élficas y madera noble.",
   "type": "city",
   "x": 576,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 657,
     "y": 594,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    }
   ]
  },
  "forest_cave": {
   "name": "🕳️ Cueva de las Arañas",
   "description": "Cueva húmeda llena de arañas gigantes. Niveles 11-14.",
   "type": "dungeon",
   "x": 756,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 846,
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
   "x": 216,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 240,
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
   "x": 396,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_2": {
   "name": "🌲 Linde del Bosque",
   "description": "Bosque claro con limos y lobos jóvenes. Niveles 2-5.",
   "type": "forest",
   "x": 576,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_3": {
   "name": "🌲 Bosque de los Bandidos",
   "description": "El bosque se cierra; los bandidos se esconden en una cueva. Niveles 4-7.",
   "type": "forest",
   "x": 756,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 900,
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
   "x": 576,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "masca_ravine": {
   "name": "🏞️ Barranco de Masca",
   "description": "Barranco profundo con un caserío, un arroyo y palmeras; une Piedra Alta con el paso. Niveles 15-18.",
   "type": "mountain",
   "x": 216,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "maspalomas_dunes": {
   "name": "🏝️ Dunas de Maspalomas",
   "description": "Mar de dunas junto al océano, con la charca de las palmeras y el faro. Niveles 6-9.",
   "type": "desert",
   "x": 216,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_city": {
   "name": "⛰️🏘️ Ciudad de Piedra Alta",
   "description": "Ciudad fortificada y refugio antes de la cumbre, con piedra de viaje.",
   "type": "city",
   "x": 36,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 117,
     "y": 474,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    },
    {
     "x": 135,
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
   "x": 576,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 600,
     "y": 261,
     "to": "mountain_pass_upper",
     "name": "⛰️ Salida al paso"
    },
    {
     "x": 735,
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
   "x": 576,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 732,
     "y": 291,
     "to": "mountain_dungeon",
     "name": "⬆️ Subir a la mazmorra"
    },
    {
     "x": 696,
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
   "x": 396,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_middle": {
   "name": "⛰️ Paso de Montaña Medio",
   "description": "Desfiladeros entre crestas de roca. Niveles 17-20.",
   "type": "mountain",
   "x": 396,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_upper": {
   "name": "⛰️ Paso de Montaña Alto",
   "description": "Nieve, gigantes y la entrada a la mazmorra. Niveles 19-22.",
   "type": "mountain",
   "x": 396,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 540,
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
   "x": 396,
   "y": 36,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 498,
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
   "x": 216,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 294,
     "y": 1311,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    },
    {
     "x": 318,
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
   "x": 396,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "sunny_coast": {
   "name": "🏖️ Playa de las Caracolas",
   "description": "Arena, palmeras y arrecifes de coral al sur del bosque. Niveles 3-6.",
   "type": "beach",
   "x": 576,
   "y": 1356,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "tamadaba_pines": {
   "name": "🌲 Pinar de Tamadaba",
   "description": "Pinar canario sobre los acantilados del oeste, camino del Bosque Oscuro. Niveles 5-8.",
   "type": "forest",
   "x": 396,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "training_fields": {
   "name": "🏞️ Campos de Entrenamiento",
   "description": "Praderas al este de Ullathorpe. Niveles 1-4.",
   "type": "field",
   "x": 396,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "volcano_crater": {
   "name": "🌋 Cráter Ardiente",
   "description": "Ríos de lava, géiseres y obsidiana junto al paso de montaña. Niveles 19-22.",
   "type": "volcanic",
   "x": 216,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": []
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
   "dark_forest_center",
   "waystone"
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
   "forest_outskirts_2",
   "sunny_coast",
   "road"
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
