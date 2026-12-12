// Generado por tools/renderWorldMap.mjs a partir de js/world/maps/*.json. No editar a mano.
export const WORLD_MAP_LAYOUT = {
 "image": "img/world_map.png",
 "width": 792,
 "height": 1392,
 "maps": {
  "bandit_cave": {
   "name": "🕳️ Cueva de los Bandidos",
   "description": "Primera cueva: goblins, murciélagos y el botín de los bandidos. Niveles 6-9.",
   "type": "dungeon",
   "x": 576,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 600,
     "y": 1221,
     "to": "forest_outskirts_3",
     "name": "🌲 Salida al bosque"
    }
   ]
  },
  "dark_forest_center": {
   "name": "🌲🌑 Claro del Ermitaño",
   "description": "Campamento seguro en el corazón del Bosque Oscuro, con piedra de viaje. Niveles 9-12.",
   "type": "forest",
   "x": 216,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 297,
     "y": 705,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    },
    {
     "x": 312,
     "y": 705,
     "to": "mountain_city",
     "name": "🌀 Piedra de viaje: Piedra Alta"
    },
    {
     "x": 240,
     "y": 660,
     "to": "forest_crypt",
     "name": "⚰️ Cripta Olvidada"
    }
   ]
  },
  "dark_forest_east": {
   "name": "🌲🌑 Bosque Oscuro (Este)",
   "description": "Telarañas por todas partes; al fondo, la entrada a una cueva. Niveles 10-13.",
   "type": "forest",
   "x": 396,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 546,
     "y": 726,
     "to": "forest_cave",
     "name": "🕳️ Cueva de las Arañas"
    }
   ]
  },
  "dark_forest_north": {
   "name": "🌲🌑 Bosque Oscuro (Norte)",
   "description": "El bosque se abre hacia las montañas. Niveles 12-15.",
   "type": "forest",
   "x": 216,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dark_forest_south": {
   "name": "🌲🌑 Bosque Oscuro (Sur)",
   "description": "La luz apenas atraviesa las copas. Niveles 7-10.",
   "type": "forest",
   "x": 216,
   "y": 756,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "desert_city": {
   "name": "🏜️🏘️ Ciudad de Arenaria",
   "description": "Ciudad amurallada junto a un oasis, al oeste de las ruinas. Cimitarras, bronce y el bazar de los mineros.",
   "type": "city",
   "x": 36,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 117,
     "y": 1194,
     "to": "newbie_city",
     "name": "🌀 Piedra de viaje: Ullathorpe"
    }
   ]
  },
  "desert_ruins": {
   "name": "🏜️ Ruinas del Desierto",
   "description": "Dunas, cactus y los muros caídos de una ciudad antigua. Niveles 5-8.",
   "type": "desert",
   "x": 216,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "dragon_isle": {
   "name": "🐉 Isla del Dragón",
   "description": "Isla salvaje al sur del mar: solo se llega en barca. Leones fieros y un dragón enorme. Niveles 30-40.",
   "type": "island",
   "x": 396,
   "y": 1236,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "elf_village": {
   "name": "🌳🏘️ Aldea Élfica de Sylvaran",
   "description": "Aldea élfica oculta al norte del Bosque Oscuro. Arcos largos, capas élficas y madera noble.",
   "type": "city",
   "x": 396,
   "y": 516,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 477,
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
   "x": 576,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 666,
     "y": 744,
     "to": "dark_forest_east",
     "name": "🌲 Salida al bosque"
    }
   ]
  },
  "forest_crypt": {
   "name": "⚰️ Cripta Olvidada",
   "description": "Mazmorra bajo el bosque: pasillos de piedra y no muertos. Niveles 12-16.",
   "type": "dungeon",
   "x": 36,
   "y": 636,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 60,
     "y": 741,
     "to": "dark_forest_center",
     "name": "🌲 Subir al bosque"
    }
   ]
  },
  "forest_outskirts_1": {
   "name": "🌲 Sendero del Norte",
   "description": "Camino forestal hacia el Bosque Oscuro. Niveles 3-6.",
   "type": "forest",
   "x": 216,
   "y": 876,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_2": {
   "name": "🌲 Linde del Bosque",
   "description": "Bosque claro con limos y lobos jóvenes. Niveles 2-5.",
   "type": "forest",
   "x": 396,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "forest_outskirts_3": {
   "name": "🌲 Bosque de los Bandidos",
   "description": "El bosque se cierra; los bandidos se esconden en una cueva. Niveles 4-7.",
   "type": "forest",
   "x": 576,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 720,
     "y": 1026,
     "to": "bandit_cave",
     "name": "🕳️ Cueva de los Bandidos"
    }
   ]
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
   "x": 396,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 420,
     "y": 261,
     "to": "mountain_pass_upper",
     "name": "⛰️ Salida al paso"
    },
    {
     "x": 555,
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
   "x": 396,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 552,
     "y": 291,
     "to": "mountain_dungeon",
     "name": "⬆️ Subir a la mazmorra"
    },
    {
     "x": 516,
     "y": 369,
     "to": "mountain_peak",
     "name": "✨ Portal a la Cumbre"
    }
   ]
  },
  "mountain_pass_lower": {
   "name": "⛰️ Paso de Montaña Inferior",
   "description": "Inicio del ascenso; al oeste, la ciudad de Piedra Alta. Niveles 15-18.",
   "type": "mountain",
   "x": 216,
   "y": 396,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_middle": {
   "name": "⛰️ Paso de Montaña Medio",
   "description": "Desfiladeros entre crestas de roca. Niveles 17-20.",
   "type": "mountain",
   "x": 216,
   "y": 276,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "mountain_pass_upper": {
   "name": "⛰️ Paso de Montaña Alto",
   "description": "Nieve, gigantes y la entrada a la mazmorra. Niveles 19-22.",
   "type": "mountain",
   "x": 216,
   "y": 156,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 360,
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
   "x": 216,
   "y": 36,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 318,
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
   "x": 36,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": [
    {
     "x": 114,
     "y": 1071,
     "to": "dark_forest_center",
     "name": "🌀 Piedra de viaje: Claro del Ermitaño"
    },
    {
     "x": 138,
     "y": 1071,
     "to": "mountain_city",
     "name": "🌀 Piedra de viaje: Piedra Alta"
    }
   ]
  },
  "sunny_coast": {
   "name": "🏖️ Playa de las Caracolas",
   "description": "Arena, palmeras y arrecifes de coral al sur del bosque. Niveles 3-6.",
   "type": "beach",
   "x": 396,
   "y": 1116,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "training_fields": {
   "name": "🏞️ Campos de Entrenamiento",
   "description": "Praderas al este de Ullathorpe. Niveles 1-4.",
   "type": "field",
   "x": 216,
   "y": 996,
   "w": 180,
   "h": 120,
   "portals": []
  },
  "volcano_crater": {
   "name": "🌋 Cráter Ardiente",
   "description": "Ríos de lava, géiseres y obsidiana junto al paso de montaña. Niveles 19-22.",
   "type": "volcanic",
   "x": 36,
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
   "elf_village",
   "road"
  ],
  [
   "dark_forest_east",
   "forest_cave",
   "entrance"
  ],
  [
   "dark_forest_north",
   "mountain_pass_lower",
   "road"
  ],
  [
   "dark_forest_south",
   "forest_outskirts_1",
   "road"
  ],
  [
   "desert_city",
   "desert_ruins",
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
   "dragon_isle",
   "sunny_coast",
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
   "mountain_city",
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
