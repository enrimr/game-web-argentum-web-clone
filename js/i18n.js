/**
 * Calima Online - i18n (Spanish source → English).
 *
 * The UI is authored in Spanish. When the selected language is English this
 * module translates visible text nodes and common attributes (placeholder,
 * title, aria-label) in place, and keeps translating whatever the game adds
 * later through a MutationObserver. Originals are remembered so switching back
 * to Spanish restores them without reloading.
 *
 * Public API (window.I18N): lang, setLang(lang), toggle(), t(str), translateString(str),
 * apply(root), mountSwitcher(el).
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'calima_lang';
    const SUPPORTED = ['es', 'en'];

    // Exact strings (trimmed). Leading emoji/symbols and trailing ":" are handled
    // automatically, so "📦 Inventario" and "Oro:" only need "Inventario"/"Oro".
    const EN = {
        // General / HUD
        'Calima Online - MMORPG 2D': 'Calima Online - 2D MMORPG',
        'Cargando recursos del juego...': 'Loading game resources...',
        'Iniciando...': 'Starting...',
        'Algunos recursos no se pudieron cargar': 'Some resources could not be loaded',
        'Reintentar': 'Retry',
        // Temporadas
        '¡Feliz Navidad!': 'Merry Christmas!', 'Nieva sobre las islas y los árboles se visten de luces': 'Snow falls over the islands and the trees light up',
        '¡Feliz Año Nuevo!': 'Happy New Year!', 'Fuegos artificiales iluminan el cielo': 'Fireworks light up the sky',
        '¡Felices Reyes!': 'Happy Epiphany!', 'La estrella guía a los Reyes Magos': 'The star guides the Three Wise Men',
        'Continuar de todos modos': 'Continue anyway',
        '¡Bienvenido a': 'Welcome to',
        'Personaje': 'Character', 'Jugador': 'Player', 'Clase': 'Class', 'Facción': 'Faction',
        'Sin Facción': 'No Faction', 'Nivel': 'Level', 'Oro': 'Gold', 'Mana': 'Mana', 'HP': 'HP',
        'EXP': 'EXP', 'Mapa': 'Map', 'Pos': 'Pos', 'Estadísticas': 'Statistics', 'Cofres': 'Chests',
        'Enemigos': 'Enemies', 'Sistema': 'System', 'Estado': 'Status',
        'Habilidades': 'Skills', 'Ver Habilidades': 'View Skills', 'Hechizos': 'Spells',
        'Inventario': 'Inventory', 'Misiones': 'Quests', 'Minimapa': 'Minimap', 'Meditar': 'Meditate',
        'Lanzar': 'Cast', 'Enviar': 'Send', 'Mostrar': 'Show', 'Ocultar': 'Hide', 'Cerrar': 'Close',
        'Cerrar (ESC)': 'Close (ESC)', '(ESC o Q)': '(ESC or Q)',
        'Chat del Juego': 'Game Chat', 'Global': 'Global', 'Grupo': 'Party', 'Cercanos': 'Nearby',
        'Ayuda & Audio': 'Help & Audio', 'Ver Manual del Juego': 'View Game Manual',
        'Manual del Juego': 'Game Manual',
        'Música: ON': 'Music: ON', 'Música: OFF': 'Music: OFF',
        'Efectos: ON': 'Sound FX: ON', 'Efectos: OFF': 'Sound FX: OFF',
        'Música on/off': 'Music on/off', 'Efectos on/off': 'Sound FX on/off',
        'Mapas': 'Maps', 'Mapa del Mundo': 'World Map', 'Mostrar Mapa del Mundo': 'Show World Map',
        'Mostrar Minimap': 'Show Minimap', 'Editor de Mapas': 'Map Editor',
        'Haz click en un mapa para viajar (si tienes acceso)': 'Click a map to travel (if you have access)',
        'Portal Ciudad': 'City Portal', 'Portal Mazmorra': 'Dungeon Portal', 'Campo': 'Field', 'Terreno': 'Terrain',
        'Menú': 'Menu', 'Salir': 'Exit', 'Salir del juego': 'Exit game',
        'Ocultar controles': 'Hide controls', 'Mostrar controles': 'Show controls',
        'Controles: Flechas o WASD para moverte | ESPACIO para interactuar/atacar':
            'Controls: Arrows or WASD to move | SPACE to interact/attack',
        'Usa las flechas o WASD para moverte por el mapa.': 'Use the arrows or WASD to move around the map.',
        'Desliza el joystick para moverte por el mapa.': 'Slide the joystick to move around the map.',
        'Presiona ESPACIO para interactuar con objetos o atacar enemigos.': 'Press SPACE to interact with objects or attack enemies.',
        'Presiona E para abrir y cerrar puertas.': 'Press E to open and close doors.',
        'Ya conoces lo básico. Explora el mundo, habla con los NPC y sube de nivel.':
            'You know the basics. Explore the world, talk to NPCs and level up.',
        'Profesiones': 'Professions', 'Idioma': 'Language',

        // Login / character
        '¡Explora un mundo fantástico inspirado en las Islas Canarias!': 'Explore a fantasy world inspired by the Canary Islands!',
        'Comprobando servidor...': 'Checking server...', 'Conectado': 'Connected', 'Muerto': 'Dead',
        'Servidor offline - Modo local disponible': 'Server offline - Local mode available',
        'Servidor': 'Server', 'Añadir servidor': 'Add server', 'Quitar servidor': 'Remove server', 'Añadir': 'Add',
        'no oficial': 'unofficial', 'Oficial': 'Official', 'Dirección no válida': 'Invalid address',
        'No se pudo conectar con ese servidor': 'Could not connect to that server',
        'El servidor está en mantenimiento': 'The server is under maintenance',
        'El servidor está offline. Por favor, inténtalo más tarde.': 'The server is offline. Please try again later.',
        'Aviso legal': 'Legal notice', 'aviso legal': 'legal notice', 'Privacidad': 'Privacy', 'Cookies': 'Cookies',
        'política de privacidad': 'privacy policy', 'Acepto el': 'I accept the', 'y la': 'and the', 'y el': 'and the',
        'Iniciar Sesión': 'Log In', 'Crear Cuenta': 'Create Account', 'Cerrar Sesión': 'Log Out',
        'Inicia sesión aquí': 'Log in here', 'Regístrate aquí': 'Sign up here',
        '¿No tienes cuenta?': "Don't have an account?", '¿Ya tienes cuenta?': 'Already have an account?',
        'Nombre de usuario': 'Username', 'Usuario': 'Username', 'Contraseña': 'Password',
        'Confirmar contraseña': 'Confirm password', 'Correo electrónico': 'Email',
        'Usuario o contraseña incorrectos': 'Incorrect username or password',
        'Las credenciales no son válidas': 'Invalid credentials',
        'El nombre de usuario ya está en uso': 'That username is already taken',
        'El nombre ya está en uso': 'That name is already taken',
        'Las contraseñas no coinciden': 'Passwords do not match',
        'Debes aceptar los términos y condiciones': 'You must accept the terms and conditions',
        'Debes seleccionar un color de túnica': 'You must choose a tunic color',
        'Debes seleccionar una profesión': 'You must choose a profession',
        '¡Cuenta creada exitosamente! Ahora puedes iniciar sesión.': 'Account created! You can now log in.',
        'Error al iniciar sesión': 'Login error',
        'Selecciona tu Personaje': 'Select your Character', 'Crear Nuevo Personaje': 'Create New Character',
        'Crear Personaje': 'Create Character', 'Slot vacío': 'Empty slot', 'Jugar': 'Play',
        'Jugar como Fantasma': 'Play as Ghost', 'Muerto - Modo Fantasma': 'Dead - Ghost Mode',
        'Desconectar': 'Disconnect', 'Eliminar': 'Delete', 'Confirmar': 'Confirm', 'Cancelar': 'Cancel',
        'Eliminar personaje': 'Delete character', 'Has alcanzado el máximo de personajes': 'You have reached the character limit',
        // Nombres de mapas (selección de personaje)
        'Cueva de los Bandidos': 'Bandits\' Cave', 'Claro del Ermitaño': 'Hermit\'s Glade', 'Bosque Oscuro (Este)': 'Dark Forest (East)',
        'Bosque Oscuro (Norte)': 'Dark Forest (North)', 'Bosque Oscuro (Sur)': 'Dark Forest (South)', 'Ciudad de Arenaria': 'Arenaria City',
        'Ruinas del Desierto': 'Desert Ruins', 'Isla del Dragón': 'Dragon Isle', 'Aldea Élfica de Sylvaran': 'Sylvaran Elven Village',
        'Claro de las Hadas': 'Fairy Glade', 'Llanos de Arenaria': 'Arenaria Plains', 'Praderas del Arroyo': 'Brook Meadows',
        'Prados de la Costa': 'Coastal Meadows', 'Tierras de Secano': 'Drylands', 'Robledal del Este': 'Eastern Oak Grove',
        'Calas de Poniente': 'Western Coves', 'Granjas del Sur': 'Southern Farms', 'Sotos del Brezo': 'Heather Groves',
        'Linde del Pinar': 'Pine Forest Edge', 'Acantilados del Molino': 'Mill Cliffs', 'Prados del Norte': 'Northern Meadows',
        'Huertas del Noroeste': 'Northwest Orchards', 'Eras del Camino Viejo': 'Old Road Threshing Fields', 'Campos del Sur': 'Southern Fields',
        'Campos de Tuneras': 'Prickly Pear Fields', 'Viñedos del Suroeste': 'Southwest Vineyards', 'Prados de Poniente': 'Western Meadows',
        'Campos de Trigo': 'Wheat Fields', 'Cueva de las Arañas': 'Spider Cave', 'Cripta Olvidada': 'Forgotten Crypt',
        'Sendero del Norte': 'Northern Trail', 'Linde del Bosque': 'Forest Edge', 'Bosque de los Bandidos': 'Bandit Woods',
        'Laurisilva de Garajonay': 'Garajonay Laurel Forest', 'Tubo Volcánico de Echeyde': 'Echeyde Lava Tube', 'Barranco de Masca': 'Masca Ravine',
        'Dunas de Maspalomas': 'Maspalomas Dunes', 'Ciudad de Piedra Alta': 'Highstone City', 'Mazmorra de la Montaña': 'Mountain Dungeon',
        'Profundidades de la Montaña': 'Mountain Depths', 'Paso de Montaña Inferior': 'Lower Mountain Pass', 'Paso de Montaña Medio': 'Middle Mountain Pass',
        'Paso de Montaña Alto': 'Upper Mountain Pass', 'Cima de la Montaña': 'Mountain Peak', 'Ciudad de Ullathorpe': 'Ullathorpe City',
        'Cumbres del Roque Nublo': 'Roque Nublo Summits', 'Playa de las Caracolas': 'Seashell Beach', 'Pinar de Tamadaba': 'Tamadaba Pine Forest',
        'Campos de Entrenamiento': 'Training Fields', 'Cráter Ardiente': 'Burning Crater', 'Arena de Prueba de Guardias': 'Guard Test Arena',
        'Campos de Ullathorpe': 'Ullathorpe Fields', 'Bosque Oscuro': 'Dark Forest', 'Campo Principal': 'Main Field', 'Ciudad Imperial': 'Imperial City',
        'Mazmorra Antigua': 'Ancient Dungeon', 'Bosque Encantado': 'Enchanted Forest', 'Las Palmas de GC': 'Las Palmas de GC',
        'Playa de Las Canteras': 'Las Canteras Beach', 'Campos': 'Fields', 'Montaña': 'Mountain', 'Desierto': 'Desert', 'Mazmorra': 'Dungeon',
        'Cueva': 'Cave', 'Ciudad': 'City', 'Costa': 'Coast', 'Playa': 'Beach', 'Tierras desconocidas': 'Unknown lands',
        'Bosque Exterior Norte': 'North Outer Forest', 'Bosque Exterior Este': 'East Outer Forest', 'Bosque Exterior Extremo': 'Far Outer Forest',
        'Bosque Oscuro Norte': 'North Dark Forest', 'Bosque Oscuro Sur': 'South Dark Forest', 'Bosque Oscuro Este': 'East Dark Forest',
        'Cueva del Bosque Oscuro': 'Dark Forest Cave',
        'Volver': 'Back', '← Volver': '← Back', 'Inicio': 'Home', 'Aceptar': 'Accept', 'Rechazar': 'Decline',
        'Esta acción no se puede deshacer.': 'This action cannot be undone.',
        'Nombre del Personaje': 'Character Name', 'Nombre (3-20 caracteres)': 'Name (3-20 characters)',
        'Solo letras, números, guiones y guiones bajos': 'Letters, numbers, hyphens and underscores only',
        'Apariencia': 'Appearance', 'Vista Previa': 'Preview', 'Raza': 'Race', 'Profesión': 'Profession',
        'Piel': 'Skin', 'Túnica': 'Tunic', 'Color de Cabello': 'Hair Color', 'Color de Piel': 'Skin Color',
        'Color de Túnica': 'Tunic Color', 'Estilo de Cabello': 'Hair Style',
        'Género': 'Gender', 'Masculino': 'Male', 'Femenino': 'Female', 'Debes seleccionar un género': 'You must select a gender',
        'Configura tu personaje para ver una vista previa': 'Customize your character to see a preview',
        'Las clases tienen bonificaciones y penalizaciones en diferentes habilidades':
            'Classes have bonuses and penalties in different skills',
        'Versión Demo': 'Demo Version',
        'Jugar en Modo Local': 'Play in Local Mode', 'Jugar en Modo Multijugador': 'Play in Multiplayer Mode',
        'Modo de selección de objetivo para hechizo': 'Spell target selection mode',

        // Panels: trade / bank / skills / spells
        'Comprar': 'Buy', 'Vender': 'Sell', 'Depositar': 'Deposit', 'Retirar': 'Withdraw', 'Tirar': 'Drop',
        'Banco': 'Bank', 'En el banco': 'In the bank', 'Tu inventario': 'Your inventory',
        'Oro del jugador': 'Player gold', 'Precio': 'Price', 'Cantidad de oro': 'Gold amount',
        'Selecciona un item para ver detalles': 'Select an item to see details',
        '¿Cuántas unidades quieres tirar?': 'How many units do you want to drop?',
        '(toca para guardar)': '(tap to store)', '(toca para sacar)': '(tap to withdraw)',
        '(toca para ofrecer 1)': '(tap to offer 1)', '(el mismo en todas las ciudades)': '(the same in every city)',
        'equipado': 'equipped', 'Vacío': 'Empty', 'Nada': 'Nothing', 'Todo': 'All', 'Todas': 'All',
        'Quítatelo para poder usarlo aquí': 'Take it off to use it here', 'Salir del grupo': 'Leave party',
        'Puntos de habilidad disponibles': 'Available skill points',
        'Gastar 1 punto para subir esta habilidad': 'Spend 1 point to raise this skill',
        'No conoces ningún hechizo.': "You don't know any spells.",
        'Selecciona un hechizo primero.': 'Select a spell first.',
        'Lanzamiento de hechizo cancelado.': 'Spell casting cancelled.',
        'Misión completada!': 'Quest completed!', '¡Misión completada!': 'Quest completed!',
        'No tienes suficiente oro.': "You don't have enough gold.",
        'No tienes suficiente oro para el entrenamiento.': "You don't have enough gold for training.",
        'No tienes este item': "You don't have this item", 'El mercader no tiene este item': "The merchant doesn't have this item",
        'La cantidad debe ser mayor a 0': 'The amount must be greater than 0',
        '¡Equipo reparado completamente!': 'Equipment fully repaired!',
        'Acción': 'Action', 'Atacar': 'Attack', 'Disparar': 'Shoot', 'Especial': 'Special',
        'Combate': 'Combat', 'Comercio': 'Trade', 'Crafteo': 'Crafting', 'Trabajo': 'Work', 'Social': 'Social',
        'Texto del diálogo': 'Dialogue text',

        // Chat / game messages (leading emoji is preserved automatically)
        'Sistema': 'System', 'Debes esperar para lanzar otro hechizo.': 'You must wait to cast another spell.',
        'Ya estás recolectando un recurso.': 'You are already gathering a resource.',
        '¡Atacando al enemigo!': 'Attacking the enemy!',
        'Inventario lleno, la recolección se detuvo.': 'Inventory full, gathering stopped.',
        'Busca un sacerdote para resucitarte y recuperar tus objetos.': 'Find a priest to resurrect you and recover your items.',
        'No puedes tirar tus embarcaciones.': "You can't drop your boats.",
        'Posición alcanzada': 'Position reached',
        'Ya no eres criminal. Los guardias dejarán de atacarte.': 'You are no longer a criminal. Guards will stop attacking you.',
        'Ya no eres un criminal. Los guardias dejarán de atacarte.': 'You are no longer a criminal. Guards will stop attacking you.',
        'No puedes meditar con el maná completo.': "You can't meditate with full mana.",
        'Tu maná se ha recuperado completamente. Has dejado de meditar.': 'Your mana is fully restored. You stopped meditating.',
        'Camino bloqueado, movimiento cancelado': 'Path blocked, movement cancelled',
        'Enemigo ya no está en rango': 'Enemy is no longer in range', 'Enemigo ya no existe': 'Enemy no longer exists',
        'NPC ya no está en rango': 'NPC is no longer in range', 'NPC ya no existe': 'NPC no longer exists',
        'NPC ya no disponible': 'NPC no longer available', 'Jugador ya no disponible': 'Player no longer available',
        'Este NPC no puede ser atacado.': 'This NPC cannot be attacked.', 'Este NPC ya está muerto.': 'This NPC is already dead.',
        'Este item no se puede equipar.': 'This item cannot be equipped.', 'No puedes usar este item.': "You can't use this item.",
        'Hechizo no encontrado.': 'Spell not found.', 'No conoces ese hechizo.': "You don't know that spell.",
        'Objetivo no válido para este hechizo.': 'Invalid target for this spell.',
        'Necesitas equipar una caña de pescar para pescar.': 'You need to equip a fishing rod to fish.',
        'No estás lo suficientemente cerca del agua': "You're not close enough to the water",
        'No puedes atacar a un fantasma': "You can't attack a ghost", 'No puedes atacar a un fantasma.': "You can't attack a ghost.",
        'No puedes atacar estando muerto': "You can't attack while dead",
        'La puerta no está en rango': 'The door is not in range', 'La puerta ya no existe': 'The door no longer exists',
        'Objeto ya no existe': 'Object no longer exists', 'Recolección cancelada.': 'Gathering cancelled.',
        'Recurso no está en rango': 'Resource is not in range', 'Recurso ya no existe': 'Resource no longer exists',
        '¡Flechas agotadas!': 'Out of arrows!', '¡No tienes flechas equipadas!': "You don't have arrows equipped!",
        '¡Inventario lleno! No puedes recoger el item.': "Inventory full! You can't pick up the item.",
        '¡Inventario lleno! No puedes recoger el objeto.': "Inventory full! You can't pick up the item.",
        'No hay ninguna puerta frente a ti para abrir o cerrar.': 'There is no door in front of you to open or close.',
        '¡Has descubierto un nuevo edificio! Su interior será visible cuando estés fuera.': 'You discovered a new building! Its interior will be visible when you are outside.',
        '¡Disparas una flecha!': 'You shoot an arrow!', '¡Flechas agotadas! Desequipando munición': 'Out of arrows! Unequipping ammo',
        'Como fantasma no puedes atacar.': "As a ghost you can't attack.",
        'Como fantasma no puedes abrir cofres.': "As a ghost you can't open chests.",
        'Como fantasma no puedes recoger items.': "As a ghost you can't pick up items.",
        'Como fantasma puedes caminar, usar teletransportadores y hablar con sacerdotes.': 'As a ghost you can walk, use teleporters and talk to priests.',
        'Como fantasma solo puedes hablar con NPCs. Busca un sacerdote.': 'As a ghost you can only talk to NPCs. Find a priest.',
        'Los fantasmas no pueden usar items ni equiparse objetos.': "Ghosts can't use or equip items.",
        '¡Has muerto! Ahora eres un fantasma.': 'You died! You are now a ghost.',
        'Ya no estás envenenado.': 'You are no longer poisoned.',
        'Ya conoces este hechizo.': 'You already know this spell.',
        'La puerta está cerrada. Necesitas abrirla primero (pulsa E).': 'The door is closed. You need to open it first (press E).',
        'No tienes suficiente maná.': "You don't have enough mana.",
        '¡Ahora eres un CRIMINAL! Los guardias te atacarán.': 'You are now a CRIMINAL! Guards will attack you.',
        'Estás en una ciudad: aquí no se puede atacar a otros jugadores': "You're in a city: you can't attack other players here",
        'Has dejado de meditar para moverte.': 'You stopped meditating to move.',
        'Comandos disponibles': 'Available commands', 'Usa /help para ver comandos disponibles': 'Use /help to see available commands',
        'Equipo: Espada (+6 de daño) y Escudo. Puedes cambiar el equipo desde el inventario.': 'Equipment: Sword (+6 damage) and Shield. You can change your equipment from the inventory.',

        // Classes, races, professions, factions
        'Guerrero': 'Warrior', 'Mago': 'Mage', 'Pícaro': 'Rogue', 'Clérigo': 'Cleric', 'Paladín': 'Paladin',
        'Cazador': 'Hunter', 'Bardo': 'Bard', 'Druida': 'Druid', 'Asesino': 'Assassin', 'Arquero': 'Archer',
        'Ladrón': 'Thief', 'Bandido': 'Bandit', 'Pirata': 'Pirate', 'Trampantojo': 'Shapeshifter', 'Trabajador': 'Worker',
        'Última vez': 'Last played', 'Ahora mismo': 'Just now', 'Humano': 'Human', 'Elfo': 'Elf', 'Enano': 'Dwarf', 'Elfo Oscuro': 'Dark Elf', 'Gnomo': 'Gnome',
        'Herrero': 'Blacksmith', 'Carpintero': 'Carpenter', 'Leñador': 'Lumberjack', 'Minero': 'Miner',
        'Pescador': 'Fisher', 'Sastre': 'Tailor', 'Alquimista': 'Alchemist', 'Cocinero': 'Cook',
        'Domador': 'Tamer', 'Navegante': 'Sailor', 'Mercader': 'Merchant',
        'Ciudadano': 'Citizen', 'Criminal': 'Criminal', 'Neutral': 'Neutral', 'Armada': 'Navy', 'Caos': 'Chaos',

        // Skills
        'Magia': 'Magic', 'Robar': 'Steal', 'Ocultarse': 'Hide', 'Supervivencia': 'Survival', 'Talar': 'Woodcutting',
        'Pesca': 'Fishing', 'Minería': 'Mining', 'Herrería': 'Blacksmithing', 'Carpintería': 'Carpentry',
        'Sastrería': 'Tailoring', 'Alquimia': 'Alchemy', 'Cocina': 'Cooking', 'Navegación': 'Sailing',
        'Liderazgo': 'Leadership', 'Defensa': 'Defense', 'Sabiduría': 'Wisdom', 'Fuerza': 'Strength', 'Agilidad': 'Agility', 'Inteligencia': 'Intelligence', 'Constitución': 'Constitution', 'Carisma': 'Charisma', 'Defensa extra': 'Extra defense',
        'Abrir Cerraduras': 'Lockpicking', 'Domar Animales': 'Animal Taming', 'Defensa con Escudos': 'Shield Defense',
        'Evasión en Combate': 'Combat Evasion', 'Combate Cuerpo a Cuerpo': 'Melee Combat',
        'Combate a Distancia': 'Ranged Combat', 'Combate con Armas': 'Weapon Combat', 'Apuñalar': 'Stab',

        // Spells
        'Bola de Fuego': 'Fireball', 'Curar Heridas': 'Heal Wounds', 'Flecha Mágica': 'Magic Arrow',
        'Paralizar': 'Paralyze', 'Relámpago': 'Lightning', 'Envenenar': 'Poison',

        // Colors / hair
        'Rojo': 'Red', 'Azul': 'Blue', 'Verde': 'Green', 'Amarillo': 'Yellow', 'Negro': 'Black', 'Blanco': 'White',
        'Gris': 'Grey', 'Marrón': 'Brown', 'Naranja': 'Orange', 'Púrpura': 'Purple', 'Rosa': 'Pink',
        'Rubio': 'Blond', 'Castaño': 'Chestnut', 'Pelirrojo': 'Red-haired', 'Morena': 'Tan', 'Clara': 'Light',
        'Oscura': 'Dark', 'Media': 'Medium', 'Calvo': 'Bald', 'Corto': 'Short', 'Largo': 'Long',
        'Coleta': 'Ponytail', 'Trenzas': 'Braids',

        // Item rarity
        'Raro': 'Rare', 'Mágico': 'Magic', 'Legendario': 'Legendary', 'Común': 'Common', 'Épico': 'Epic',

        // Creatures (server onlineSpawns.js + client EnemyTypes.js). Canarian names
        // (Guayota, Tibicena) are proper nouns and stay as they are.
        'Gallina': 'Chicken', 'Pájaro': 'Bird', 'Gusano': 'Worm', 'Vaca': 'Cow', 'Oveja': 'Sheep',
        'Caballo': 'Horse', 'Caballito de mar': 'Seahorse', 'Camello': 'Camel', 'Medusa': 'Jellyfish',
        'Tortuga marina': 'Sea Turtle', 'Cabra Majorera': 'Majorera Goat', 'Cabra Montesa': 'Mountain Goat',
        'Cangrejo Gigante': 'Giant Crab', 'Lagarto Gigante': 'Giant Lizard', 'Escorpión Gigante': 'Giant Scorpion',
        'Araña Gigante': 'Giant Spider', 'Araña de Cueva': 'Cave Spider', 'Tejedora Abisal': 'Abyssal Weaver',
        'Murciélago': 'Bat', 'Esqueleto': 'Skeleton', 'Slime': 'Slime', 'Goblin': 'Goblin',
        'Goblin Bandido': 'Goblin Bandit', 'Orco Guerrero': 'Orc Warrior', 'Señor de la Guerra Orco': 'Orc Warlord',
        'Lobo Salvaje': 'Wild Wolf', 'Lobo Sombrío': 'Shadow Wolf', 'Huargo de Montaña': 'Mountain Warg',
        'Oso Pardo': 'Brown Bear', 'León Fiero': 'Fierce Lion', 'Monoloco': 'Crazy Monkey',
        'Troll': 'Troll', 'Troll de Montaña': 'Mountain Troll', 'Troll de las Cavernas': 'Cave Troll',
        'Gólem de Piedra': 'Stone Golem', 'Gigante de Montaña': 'Mountain Giant', 'Elemental de Hielo': 'Ice Elemental',
        'Demonio de Lava': 'Lava Demon', 'Guardián Ancestral': 'Ancient Guardian', 'Dragoncillo': 'Whelp',
        'Dragón': 'Dragon', 'Dragón de Magma': 'Magma Dragon', 'Gran Dragón Ancestral': 'Great Ancient Dragon',
        'Guayota': 'Guayota', 'Tibicena': 'Tibicena', 'este animal': 'this animal', 'objetivo': 'target',

        // Gathering resources and tools (ResourceGathering.js; lowercase forms are used mid-sentence)
        'Árbol': 'Tree', 'Veta de Hierro': 'Iron Vein', 'Veta de Oro': 'Gold Vein', 'Veta de Plata': 'Silver Vein',
        'Zona de Pesca': 'Fishing Spot', 'árbol': 'tree', 'veta de hierro': 'iron vein', 'veta de oro': 'gold vein',
        'veta de plata': 'silver vein', 'zona de pesca': 'fishing spot', 'oveja': 'sheep',
        'un hacha': 'an axe', 'un pico': 'a pickaxe', 'unas tijeras de esquilar': 'shears',
        'una caña de pescar': 'a fishing rod', 'una herramienta': 'a tool',

        // Items (ItemTypes.js)
        'Poción Roja': 'Red Potion', 'Poción Azul': 'Blue Potion', 'Poción Verde': 'Green Potion', 'Flecha': 'Arrow',
        'Hacha': 'Axe', 'Hacha de Hierro': 'Iron Axe', 'Laúd': 'Lute', 'Serrucho de Carpintero': "Carpenter's Saw",
        'Barca': 'Rowboat', 'Carabela': 'Caravel', 'Nao': 'Carrack', 'Barco pirata': 'Pirate Ship',
        'Pico': 'Pickaxe', 'Pico de Hierro': 'Iron Pickaxe', 'Caña de Pescar': 'Fishing Rod',
        'Caña de Pescar Buena': 'Good Fishing Rod', 'Madera': 'Wood', 'Madera de Roble': 'Oak Wood',
        'Madera Élfica': 'Elven Wood', 'Mineral de Hierro': 'Iron Ore', 'Carbón': 'Coal', 'Mineral de Plata': 'Silver Ore',
        'Mineral de Oro': 'Gold Ore', 'Lingote de Hierro': 'Iron Ingot', 'Lingote de Plata': 'Silver Ingot',
        'Lingote de Oro': 'Gold Ingot', 'Cuero Curtido': 'Tanned Leather', 'Lana': 'Wool', 'Pez': 'Fish',
        'Pez Grande': 'Big Fish', 'Pez Raro': 'Rare Fish', 'Gofio': 'Gofio', 'Papas con Mojo': 'Potatoes with Mojo',
        'Queso Majorero': 'Majorero Cheese', 'Pez Asado': 'Grilled Fish', 'Pez Grande Asado': 'Grilled Big Fish',
        'Pez Raro Asado': 'Grilled Rare Fish', 'Pez Dorado': 'Golden Fish', 'Gelatina de Slime': 'Slime Jelly',
        'Ala de Murciélago': 'Bat Wing', 'Colmillo': 'Fang', 'Seda de Araña': 'Spider Silk', 'Oreja de Goblin': 'Goblin Ear',
        'Cuero de Troll': 'Troll Hide', 'Núcleo de Piedra': 'Stone Core', 'Cetro de los Silbadores': 'Scepter of the Whistlers',
        'Escama de Dragón': 'Dragon Scale', 'Espada de Hierro': 'Iron Sword', 'Espada Fluorescente': 'Glowing Sword',
        'Lanza Fluorescente': 'Glowing Spear', 'Antorcha': 'Torch', 'Hada Acompañante': 'Fairy Companion',
        'Arco': 'Bow', 'Arco Élfico': 'Elven Bow', 'Escudo de Hierro': 'Iron Shield', 'Armadura de Cuero': 'Leather Armor',
        'Armadura de Placas': 'Plate Armor', 'Armadura Dorada': 'Golden Armor', 'Túnica de Mago': 'Mage Robe',
        'Casco de Cuero': 'Leather Helmet', 'Casco Completo': 'Full Helmet', 'Casco Dorado': 'Golden Helmet',
        'Capucha Mágica': 'Magic Hood', 'Cimitarra': 'Scimitar', 'Escudo de Bronce': 'Bronze Shield',
        'Turbante del Desierto': 'Desert Turban', 'Túnica del Desierto': 'Desert Robe', 'Arco Largo Élfico': 'Elven Longbow',
        'Capa Élfica': 'Elven Cloak', 'Diadema Élfica': 'Elven Circlet', 'Tezeze de Acebuche': 'Wild Olive Tezeze',
        'Pellico de Cabra Majorera': 'Majorera Goatskin Pellico', 'Bonete de Plumas Maho': 'Maho Feather Bonnet',
        'Banot de Tea': 'Pinewood Banot', 'Tamarco de Mencey': "Mencey's Tamarco", 'Tarja de Drago': 'Dragon Tree Shield',
        'Espada Castellana': 'Castilian Sword', 'Cota de Malla Castellana': 'Castilian Chainmail',
        'Celada Castellana': 'Castilian Sallet', 'Tridente de Oricalco': 'Orichalcum Trident',
        'Coraza de Oricalco': 'Orichalcum Cuirass', 'Elixir de la Atlántida': 'Elixir of Atlantis',
        'Jopesh de Bronce de Tiro': 'Tyrian Bronze Khopesh', 'Túnica de Púrpura de Tiro': 'Tyrian Purple Robe',
        'Ánfora de Garum': 'Amphora of Garum', 'Arco Largo de Tejo Bretón': 'Breton Yew Longbow',
        'Brigantina Bretona': 'Breton Brigandine', 'Hidromiel de Armórica': 'Armorican Mead', 'Francisca': 'Francisca',
        'Loriga Franca': 'Frankish Lorica', 'Escudo Franco de Umbo': 'Frankish Boss Shield',

        // Debug panels (DebugPanel.js / DebugSkills.js)
        'Panel de depuración': 'Debug panel', 'Capas del mapa': 'Map layers', 'Mapa base': 'Base map',
        'Árboles': 'Trees', 'Casas completas': 'Full houses', 'Mostrar bots en minimapa': 'Show bots on minimap',
        'Edificios individuales': 'Individual buildings', 'Actualizar lista de edificios': 'Refresh building list',
        'Panel de Habilidades': 'Skills Panel', 'Oro (Debug)': 'Gold (Debug)', 'Vida (Debug)': 'Health (Debug)',
        'Matar Jugador': 'Kill Player', 'Super Velocidad': 'Super Speed', 'Desactivar Super Velocidad': 'Disable Super Speed',
        'Activar Super Velocidad': 'Enable Super Speed', 'Velocidad: Normal (1x)': 'Speed: Normal (1x)',
        'Teletransportar': 'Teleport', '-- Seleccionar mapa --': '-- Select map --',
        'No hay edificios detectados': 'No buildings detected', 'Super velocidad desactivada': 'Super speed disabled',
        'Panel de Debug: Habilidades': 'Debug Panel: Skills',
        'Habilidades Mágicas': 'Magic Skills', 'Meditación': 'Meditation', 'MapaID': 'MapID',
    };

    // Dynamic strings: [regex on Spanish, replacement]
    const PATTERNS = [
        [/^Nivel (\d+)$/, 'Level $1'],
        [/^Nv\.? ?(\d+)$/, 'Lv. $1'],
        [/^Ciudadano \((\d+)\)$/, 'Citizen ($1)'],
        [/^(\d[\d.,]*) oro$/, '$1 gold'],
        [/^\+(\d+) oro$/, '+$1 gold'],
        [/^\+(\d+) (?:EXP|exp|experiencia)$/, '+$1 EXP'],
        [/^Precio: (.+)$/, 'Price: $1'],
        [/^Oro: (.+)$/, 'Gold: $1'],
        [/^Has ganado (\d+) (?:de )?oro\.?$/, 'You earned $1 gold.'],
        [/^Has ganado (\d+) (?:de )?(?:experiencia|EXP)\.?$/, 'You earned $1 experience.'],
        [/^¡Has subido al nivel (\d+)!$/, 'You reached level $1!'],
        [/^Página (\d+) de (\d+)$/, 'Page $1 of $2'],
        [/^Hace 1 (minuto|hora|día)$/, (m, u) => `1 ${{ minuto: 'minute', hora: 'hour', día: 'day' }[u]} ago`],
        [/^Hace (\d+) (minutos|horas|días)$/, (m, n, u) => `${n} ${{ minutos: 'minutes', horas: 'hours', días: 'days' }[u]} ago`],
        [/^Servidor online - (\d+) jugador(?:es)? conectados?$/, (m, n) => `Server online - ${n} player${n === '1' ? '' : 's'} connected`],
        [/^Libro: (.+)$/, (m, s) => 'Book: ' + translateCore(s)],
        [/^Pergamino: (.+)$/, (m, s) => 'Scroll: ' + translateCore(s)],
    ];

    const ATTRS = ['placeholder', 'title', 'aria-label'];
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'CANVAS', 'NOSCRIPT']);
    const LETTER = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]/;

    const textOriginals = new WeakMap();   // Text node -> Spanish original
    const textApplied = new WeakMap();     // Text node -> English we wrote
    let lang = detectLang();
    let observer = null;

    function detectLang() {
        if (typeof document === 'undefined') return 'es';
        try {
            const q = new URLSearchParams(global.location ? global.location.search : '').get('lang');
            if (q && SUPPORTED.includes(q)) return q;
            const stored = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
            if (stored && SUPPORTED.includes(stored)) return stored;
        } catch (_) { /* ignore */ }
        const nav = (global.navigator && (global.navigator.language || '')) || '';
        return nav.toLowerCase().startsWith('es') || !nav ? 'es' : 'en';
    }

    function translateCore(s) {
        if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
        for (const [re, rep] of PATTERNS) {
            if (re.test(s)) return s.replace(re, rep);
        }
        for (const tpl of TEMPLATES) {
            const m = tpl.re.exec(s);
            if (m) return tpl.en.replace(/\{(\d+)\}/g, (_, i) => translateString(m[+i + 1] || ''));
        }
        return null;
    }

    // Message templates ("{0}", "{1}"... are placeholders; captured values are
    // translated recursively). Used for chat/system messages built at runtime.
    const TEMPLATES = [];
    const escapeRe = (x) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    /** Register Spanish→English templates, e.g. {'¡Has matado a {0}!': 'You killed {0}!'}. */
    function addTemplates(map) {
        for (const [es, en] of Object.entries(map || {})) {
            if (!/\{\d+\}/.test(es)) { EN[es] = en; continue; }
            const order = [];
            const src = es.split(/\{(\d+)\}/).map((part, i) => {
                if (i % 2) { order.push(+part); return '([\\s\\S]+?)'; }
                return escapeRe(part).replace(/\{/g, '\\{').replace(/\}/g, '\\}');
            }).join('');
            // Map capture group positions back to placeholder numbers
            const enMapped = en.replace(/\{(\d+)\}/g, (_, n) => '{' + order.indexOf(+n) + '}');
            TEMPLATES.push({ re: new RegExp('^' + src + '$'), en: enMapped, weight: es.replace(/\{\d+\}/g, '').length });
        }
        TEMPLATES.sort((a, b) => b.weight - a.weight);
        cache.clear();
    }

    /** Translate a Spanish string to English; returns the input unchanged if unknown. */
    const cache = new Map();
    function translateString(str) {
        if (typeof str !== 'string' || !LETTER.test(str)) return str;
        if (cache.has(str)) return cache.get(str);
        const res = translateUncached(str);
        if (cache.size > 3000) cache.clear();
        cache.set(str, res);
        return res;
    }

    function translateUncached(str) {
        const m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const [, lead, body, trail] = m;
        let out = translateCore(body);
        if (out == null) {
            // Strip leading symbols/emoji (keep ¿¡ and "←") and trailing ":" or " "
            const mm = body.match(/^([^A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡(←\d]*)([\s\S]*?)(\s*:?\s*)$/);
            if (mm && (mm[1] || mm[3])) {
                const core = translateCore(mm[2]);
                if (core != null) out = mm[1] + core + mm[3];
            }
        }
        return out == null ? str : lead + out + trail;
    }

    function t(str) { return lang === 'en' ? translateString(str) : str; }

    function translateTextNode(node) {
        const current = node.nodeValue;
        if (lang === 'en') {
            if (textApplied.get(node) === current) return; // already ours
            const next = translateString(current);
            if (next !== current) {
                textOriginals.set(node, current);
                textApplied.set(node, next);
                node.nodeValue = next;
            }
        } else if (textOriginals.has(node)) {
            if (textApplied.get(node) === current) node.nodeValue = textOriginals.get(node);
            textOriginals.delete(node);
            textApplied.delete(node);
        }
    }

    function translateAttrs(el) {
        for (const attr of ATTRS) {
            if (!el.hasAttribute(attr)) continue;
            const key = 'data-i18n-orig-' + attr;
            const current = el.getAttribute(attr);
            if (lang === 'en') {
                if (el.getAttribute('data-i18n-en-' + attr) === current) continue;
                const next = translateString(current);
                if (next !== current) {
                    el.setAttribute(key, current);
                    el.setAttribute('data-i18n-en-' + attr, next);
                    el.setAttribute(attr, next);
                }
            } else if (el.hasAttribute(key)) {
                if (el.getAttribute('data-i18n-en-' + attr) === current) el.setAttribute(attr, el.getAttribute(key));
                el.removeAttribute(key);
                el.removeAttribute('data-i18n-en-' + attr);
            }
        }
    }

    function skip(el) {
        return !el || SKIP_TAGS.has(el.tagName) || el.isContentEditable ||
            (el.closest && el.closest('[data-no-i18n]'));
    }

    /** Translate (or restore) a subtree according to the current language. */
    function apply(root) {
        if (!root) return;
        if (root.nodeType === 3) {
            if (!skip(root.parentElement)) translateTextNode(root);
            return;
        }
        if (root.nodeType !== 1 && root.nodeType !== 9) return;
        if (root.nodeType === 1) {
            if (skip(root)) return;
            translateAttrs(root);
        }
        const doc = root.ownerDocument || root;
        const walker = doc.createTreeWalker(root, 5 /* ELEMENT | TEXT */, {
            acceptNode(n) {
                if (n.nodeType === 1) return skip(n) ? 2 /* REJECT */ : 1;
                return 1;
            },
        });
        let n;
        while ((n = walker.nextNode())) {
            if (n.nodeType === 3) translateTextNode(n);
            else translateAttrs(n);
        }
    }

    function startObserver() {
        if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
        observer = new MutationObserver((mutations) => {
            for (const m of mutations) {
                m.addedNodes && m.addedNodes.forEach((n) => {
                    if (n.nodeType !== 1) return;
                    if (n.matches('[data-i18n-switcher]')) mountSwitcher(n);
                    n.querySelectorAll('[data-i18n-switcher]').forEach(mountSwitcher);
                });
            }
            if (lang !== 'en') return;
            for (const m of mutations) {
                if (m.type === 'childList') m.addedNodes.forEach(apply);
                else if (m.type === 'characterData') apply(m.target);
                else if (m.type === 'attributes' && m.target.nodeType === 1 && !skip(m.target)) translateAttrs(m.target);
            }
        });
        observer.observe(document.body, {
            childList: true, subtree: true, characterData: true,
            attributes: true, attributeFilter: ATTRS,
        });
    }

    function updateDocument() {
        document.documentElement.lang = lang;
        if (!document.documentElement.dataset.i18nTitle) document.documentElement.dataset.i18nTitle = document.title;
        const origTitle = document.documentElement.dataset.i18nTitle;
        document.title = lang === 'en' ? translateString(origTitle) : origTitle;
        document.querySelectorAll('[data-i18n-switcher]').forEach(renderSwitcher);
    }

    function setLang(next) {
        if (!SUPPORTED.includes(next)) return;
        lang = next;
        api.lang = next;
        try { global.localStorage.setItem(STORAGE_KEY, next); } catch (_) { /* ignore */ }
        if (document.body) apply(document.body);
        updateDocument();
        try { global.dispatchEvent(new CustomEvent('languagechange-calima', { detail: { lang: next } })); } catch (_) { /* ignore */ }
    }

    function toggle() { setLang(lang === 'en' ? 'es' : 'en'); }

    function renderSwitcher(el) {
        el.setAttribute('data-no-i18n', '');
        el.textContent = lang === 'en' ? '🌐 Español' : '🌐 English';
        el.setAttribute('aria-label', lang === 'en' ? 'Cambiar a español' : 'Switch to English');
    }

    /** Turn an element (usually a <button>) into a language toggle. */
    function mountSwitcher(el) {
        if (!el || el.dataset.i18nBound) return;
        el.dataset.i18nBound = '1';
        el.setAttribute('data-i18n-switcher', '');
        el.addEventListener('click', (e) => { e.preventDefault(); toggle(); });
        renderSwitcher(el);
    }

    function init() {
        document.querySelectorAll('[data-i18n-switcher]').forEach(mountSwitcher);
        if (lang === 'en') apply(document.body);
        updateDocument();
        startObserver();
    }

    const api = { lang, setLang, toggle, t, translateString, apply, mountSwitcher, addTemplates, dictionary: EN };
    global.I18N = api;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
        else init();
    }

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
