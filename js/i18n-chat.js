/**
 * Calima Online - i18n for system chat messages (Spanish → English).
 *
 * System messages are built with interpolated values ("¡Has derrotado al Goblin!
 * +5 oro, +10 EXP"), so the exact-string dictionary in i18n.js cannot match
 * them. This module adds sentence templates with placeholders, translates the
 * interpolated values too, and re-renders every system message already in the
 * chat log whenever the language changes (the Spanish original is kept in
 * data-i18n-chat, so switching back restores it).
 *
 * Extends window.I18N with: translateChat(str), renderChat(el, text), refreshChat().
 * Load after js/i18n.js.
 */
(function (global) {
    'use strict';

    const I18N = global.I18N || (typeof require === 'function' ? require('./i18n.js') : null);
    if (!I18N) return;

    // Extra words that show up as interpolated values in chat messages.
    const WORDS = {
        'Goblin': 'Goblin', 'Araña Gigante': 'Giant Spider', 'Lobo Salvaje': 'Wild Wolf', 'Lobo': 'Wolf',
        'Esqueleto': 'Skeleton', 'Orco': 'Orc', 'Dragón': 'Dragon', 'Murciélago': 'Bat', 'Rata': 'Rat',
        'Serpiente': 'Snake', 'Oso': 'Bear', 'Jabalí': 'Boar', 'Ciervo': 'Deer', 'Conejo': 'Rabbit',
        'Gallina': 'Chicken', 'Vaca': 'Cow', 'Cerdo': 'Pig', 'Caballo': 'Horse', 'Oveja': 'Sheep',
        'Guardia': 'Guard', 'guardia': 'guard', 'Sacerdote': 'Priest', 'Mercader': 'Merchant', 'Herrero': 'Blacksmith',
        'Ciudadano': 'Citizen', 'Criminal': 'Criminal', 'Neutral': 'Neutral', 'CRIMINAL': 'CRIMINAL',
        'ciudadano': 'citizen', 'criminal': 'criminal', 'neutral': 'neutral',
        'Árbol': 'Tree', 'árbol': 'tree', 'Veta de Hierro': 'Iron Vein', 'Veta de Oro': 'Gold Vein',
        'Veta de Plata': 'Silver Vein', 'Zona de Pesca': 'Fishing Spot', 'veta de hierro': 'iron vein',
        'veta de oro': 'gold vein', 'veta de plata': 'silver vein', 'zona de pesca': 'fishing spot', 'oveja': 'sheep',
        'talar': 'chop', 'picar': 'mine', 'esquilar': 'shear', 'pescar en': 'fish at', 'pescar': 'fish',
        'Hacha': 'Axe', 'Pico': 'Pickaxe', 'Tijeras': 'Shears', 'Caña de Pescar': 'Fishing Rod',
        'un hacha': 'an axe', 'un pico': 'a pickaxe', 'unas tijeras': 'shears', 'una caña de pescar': 'a fishing rod',
        'Madera': 'Wood', 'madera': 'wood', 'Pescado': 'Fish', 'Lana': 'Wool', 'Hierro': 'Iron', 'Plata': 'Silver',
        'Mineral de Hierro': 'Iron Ore', 'Mineral de Oro': 'Gold Ore', 'Mineral de Plata': 'Silver Ore',
        'Lingote de Hierro': 'Iron Ingot', 'Lingote de Oro': 'Gold Ingot', 'Lingote de Plata': 'Silver Ingot',
        'Flechas': 'Arrows', 'Flecha': 'Arrow', 'flechas': 'arrows', 'Barca': 'Boat', 'barca': 'boat',
        'Poción de Vida': 'Health Potion', 'Poción de Maná': 'Mana Potion', 'Poción de Mana': 'Mana Potion',
        'Antídoto': 'Antidote', 'Espada': 'Sword', 'Arco': 'Bow', 'Escudo': 'Shield', 'Casco': 'Helmet',
        'Armadura': 'Armor', 'Daga': 'Dagger', 'Bastón': 'Staff', 'Cofre': 'Chest',
        'Domar': 'Taming', 'Navegación': 'Navigation', 'Herrería': 'Blacksmithing', 'Carpintería': 'Carpentry',
        'Comercio': 'Trade', 'Magia': 'Magic', 'Pesca': 'Fishing', 'Talar': 'Woodcutting', 'Minería': 'Mining',
        'Ciudad': 'City', 'ciudad': 'city', 'Hoguera': 'Bonfire', 'la hoguera': 'the bonfire',
        'Pulsa E': 'Press E', 'pulsa E': 'press E', 'Toca de nuevo': 'Tap again', 'Ataca de nuevo': 'Attack again',
        'Envenenamiento': 'Poison', 'Parálisis': 'Paralysis', 'Veneno': 'Poison',
    };

    // Sentence templates. "{}" = interpolated value (translated recursively).
    // English may use "{0}", "{1}"... to reorder values. Leading emoji are optional:
    // templates are tried against the full message and against it without them.
    const TEMPLATES = [
        // Chat commands / social
        ['/admin - Panel de administración (solo admin/moderator)', '/admin - Admin panel (admin/moderator only)'],
        ['/help - Mostrar esta ayuda', '/help - Show this help'],
        ['/party nombre · /party aceptar · /party rechazar · /party salir · /party echar nombre · /g mensaje (chat de grupo en la pestaña Grupo)',
            '/party name · /party aceptar (accept) · /party rechazar (decline) · /party salir (leave) · /party echar name (kick) · /g message (party chat in the Party tab)'],
        ['Uso: /comerciar nombre (tenéis que estar cerca)', 'Usage: /comerciar name (you must be close to each other)'],
        ['Comandos disponibles:', 'Available commands:'],
        ['Comando desconocido: {}', 'Unknown command: {}'],
        ['Usa /help para ver comandos disponibles', 'Use /help to see available commands'],
        ['No hay otros jugadores online para enviar mensaje privado.', 'There are no other players online to send a private message to.'],
        ['No tienes permisos para acceder al panel de administración', 'You do not have permission to access the admin panel'],
        ['Abriendo panel de administración...', 'Opening admin panel...'],
        ['Error al abrir panel de administración', 'Error opening the admin panel'],
        ['Error al enviar mensaje', 'Error sending message'],
        ['No estás en ningún grupo. Invita con /party nombre', 'You are not in a party. Invite with /party name'],
        ['Los grupos, el comercio y el banco solo funcionan online', 'Parties, trading and the bank only work online'],
        ['{} te invita a su grupo (/party aceptar)', '{} invites you to their party (/party aceptar)'],
        ['Petición de comercio enviada a {}', 'Trade request sent to {}'],
        ['{} quiere comerciar contigo', '{} wants to trade with you'],
        ['No puedes ofrecer lo que llevas puesto', 'You cannot offer what you are wearing'],
        ['El banco solo está disponible jugando online', 'The bank is only available when playing online'],
        ['Llevas puesto ese objeto: quítatelo antes de guardarlo', 'You are wearing that item: take it off before storing it'],
        ['{} se ha unido al juego', '{} joined the game'],
        ['{} ha salido del juego', '{} left the game'],
        ['{} ha llegado al mapa', '{} arrived on the map'],
        ['Hay {} jugador(es) en este mapa', 'There are {} player(s) on this map'],
        ['Hay {} criatura(s) en este mapa', 'There are {} creature(s) on this map'],

        // Combat
        ['{} {} ataca a {} ({} daño)', '{} {} attacks {} ({} damage)'],
        ['¡Un {} te ataca causando {} de daño!', 'A {} attacks you for {} damage!'],
        ['{} te ataca causando {} de daño!', '{} attacks you for {} damage!'],
        ['Intentando atacar a {}...', 'Trying to attack {}...'],
        ['¡Atacando al enemigo {}!', 'Attacking enemy {}!'],
        ['¡Atacando al enemigo!', 'Attacking the enemy!'],
        ['¡Atacas a {} causando {} de daño!', 'You hit {} for {} damage!'],
        ['¡Has derrotado al {}! +{} oro, +{} EXP', 'You defeated the {}! +{} gold, +{} EXP'],
        ['¡Has derrotado a {}! +{} oro, +{} EXP', 'You defeated {}! +{} gold, +{} EXP'],
        ['¡Has matado a {}!', 'You killed {}!'],
        ['¡Evento todos contra todos! Se puede pelear en {} durante {} min, sin ganar criminalidad.',
            'Free-for-all event! You can fight in {} for {} min without gaining criminality.'],
        ['Fin del evento todos contra todos: las ciudades vuelven a ser zona segura.', 'Free-for-all event over: cities are safe zones again.'],
        ['Estás en una ciudad: aquí no se puede atacar a otros jugadores', 'You are in a city: you cannot attack other players here'],
        ['ADVERTENCIA: Atacar a {} te convertirá en criminal! Toca de nuevo para confirmar.', 'WARNING: Attacking {} will make you a criminal! Tap again to confirm.'],
        ['ADVERTENCIA: Atacar a {} te convertirá en criminal!', 'WARNING: Attacking {} will make you a criminal!'],
        ['Los guardias te atacarán. {} para confirmar.', 'The guards will attack you. {} to confirm.'],
        ['Disparas una flecha!', 'You shoot an arrow!'],
        ['¡Disparas una flecha!', 'You shoot an arrow!'],
        ['¡Flecha impacta al {} causando {} de daño!', 'Arrow hits the {} for {} damage!'],
        ['¡Flechas agotadas! Desequipando munición', 'Out of arrows! Unequipping ammo'],
        ['¡Flechas agotadas!', 'Out of arrows!'],
        ['¡No tienes flechas equipadas!', 'You have no arrows equipped!'],
        ['Equipo: {} (+{} de daño) y {}. Puedes cambiar el equipo desde el inventario.', 'Gear: {} (+{} damage) and {}. You can change your gear from the inventory.'],
        ['Has equipado: {}', 'Equipped: {}'],
        ['Has desequipado: {}', 'Unequipped: {}'],
        ['{} reemplazado por {}', '{} replaced by {}'],
        ['Objetivo: Jugador {}', 'Target: Player {}'],
        ['Objetivo: {}', 'Target: {}'],
        ['Este NPC no puede ser atacado.', 'This NPC cannot be attacked.'],
        ['Este NPC ya está muerto.', 'This NPC is already dead.'],
        ['No puedes atacar a un fantasma', 'You cannot attack a ghost'],
        ['No puedes atacar a un fantasma.', 'You cannot attack a ghost.'],
        ['No puedes atacar estando muerto', 'You cannot attack while dead'],
        ['El jugador ya está muerto (fantasma).', 'That player is already dead (ghost).'],
        ['{} es la mascota de {}.', '{} is {}\'s pet.'],

        // Status effects / magic
        ['El efecto de {} ha terminado.', 'The {} effect has ended.'],
        ['El objetivo no está envenenado.', 'The target is not poisoned.'],
        ['El veneno se ha disipado.', 'The poison has worn off.'],
        ['Ya no estás paralizado.', 'You are no longer paralyzed.'],
        ['Ya no estás envenenado.', 'You are no longer poisoned.'],
        ['El {} sufre {} de daño por veneno.', 'The {} takes {} poison damage.'],
        ['Sufres {} de daño por veneno.', 'You take {} poison damage.'],
        ['Debes esperar para lanzar otro hechizo.', 'You must wait before casting another spell.'],
        ['{} no está listo. Espera {} segundos.', '{} is not ready. Wait {} seconds.'],
        ['Has fallado al lanzar {}.', 'You failed to cast {}.'],
        ['Has usado {}! +{} Mana', 'You used {}! +{} Mana'],
        ['Has usado {}! +{} HP', 'You used {}! +{} HP'],
        ['Has usado {}! Veneno curado', 'You used {}! Poison cured'],
        ['Has usado {}!', 'You used {}!'],
        ['Lanzamiento de hechizo cancelado.', 'Spell casting cancelled.'],
        ['No puedes meditar con el maná completo.', 'You cannot meditate with full mana.'],
        ['No tienes suficiente habilidad en Magia ({} requerido).', 'You do not have enough Magic skill ({} required).'],
        ['Tu maná se ha recuperado completamente. Has dejado de meditar.', 'Your mana is fully restored. You stopped meditating.'],
        ['Has dejado de meditar para moverte.', 'You stopped meditating to move.'],
        ['No tienes suficiente maná.', 'You do not have enough mana.'],
        ['Hechizo no encontrado.', 'Spell not found.'],
        ['No conoces ese hechizo.', 'You do not know that spell.'],
        ['Objetivo no válido para este hechizo.', 'Invalid target for this spell.'],
        ['Selecciona un hechizo primero.', 'Select a spell first.'],
        ['Error: Pergamino sin hechizo definido', 'Error: scroll has no spell defined'],
        ['El servidor ha corregido tu lista de hechizos.', 'The server corrected your spell list.'],
        ['Ya conoces este hechizo.', 'You already know this spell.'],
        ['¡Has aprendido el hechizo {}!', 'You learned the spell {}!'],
        ['¡Has sido curado completamente!', 'You have been fully healed!'],

        // Progression
        ['¡HAS SUBIDO AL NIVEL {}!', 'YOU REACHED LEVEL {}!'],
        ['¡NIVEL {}! +{} HP máx, +{} Maná máx, +{} puntos de habilidad', 'LEVEL {}! +{} max HP, +{} max Mana, +{} skill points'],
        ['HP Máximo: {} (+10) | Mana Máximo: {} (+5)', 'Max HP: {} (+10) | Max Mana: {} (+5)'],
        ['¡Has ganado 50 puntos de experiencia!', 'You gained 50 experience points!'],
        ['¡{} subió a nivel {}!', '{} reached level {}!'],
        ['Habilidad {} aumentada a {}', '{} skill increased to {}'],
        ['¡Tu habilidad de {} ha mejorado a nivel {}!', 'Your {} skill improved to level {}!'],
        ['¡Tu habilidad ha subido a nivel {}!', 'Your skill rose to level {}!'],
        ['¡Tu {} ha subido a nivel {}!', 'Your {} rose to level {}!'],
        ['No te quedan puntos de habilidad.', 'You have no skill points left.'],
        ['Estás descansado: tus próximos {} de EXP cazando valen el doble{}.', 'You are rested: your next {} hunting EXP count double{}.'],
        ['Se acabó tu descanso: la experiencia vuelve a ser normal.', 'Your rest is over: experience is back to normal.'],
        ['¡Entrenamiento completado! +10 HP máximo', 'Training complete! +10 max HP'],
        ['¡Has completado la misión «{}»!', 'You completed the quest "{}"!'],
        ['Misión «{}»: {}. {}', 'Quest "{}": {}. {}'],
        ['Siguiente: {}. {}', 'Next: {}. {}'],
        ['¡Paso completado: {}! +{}', 'Step completed: {}! +{}'],

        // Criminality
        ['+{} puntos criminales ({}/100)', '+{} criminal points ({}/100)'],
        ['Criminalidad: {} → {}', 'Criminality: {} → {}'],
        ['Has eliminado un criminal: {} puntos ({} → {})', 'You eliminated a criminal: {} points ({} → {})'],
        ['Has ganado {} puntos criminales', 'You gained {} criminal points'],
        ['Has matado a un ciudadano: +{} puntos criminales!', 'You killed a citizen: +{} criminal points!'],
        ['La guardia te ha impartido justicia: -30 puntos criminales', 'The guard has brought you to justice: -30 criminal points'],
        ['La guardia te ha impartido justicia: -{} puntos (10%)', 'The guard has brought you to justice: -{} points (10%)'],
        ['La guardia te ha impartido justicia: -{} puntos ({} → {})', 'The guard has brought you to justice: -{} points ({} → {})'],
        ['Maltratar animales en la ciudad: +{} puntos criminales', 'Mistreating animals in the city: +{} criminal points'],
        ['Status: {} ({}) → {} ({})', 'Status: {} ({}) → {} ({})'],
        ['Status: {} → {}', 'Status: {} → {}'],
        ['Tu status ha cambiado: {} → {}', 'Your status changed: {} → {}'],
        ['Status criminal: {} ({}/100)', 'Criminal status: {} ({}/100)'],
        ['¡Ahora eres un CRIMINAL! Los guardias te atacarán.', 'You are now a CRIMINAL! The guards will attack you.'],
        ['Ya no eres criminal. Los guardias dejarán de atacarte.', 'You are no longer a criminal. The guards will stop attacking you.'],
        ['Ya no eres un criminal. Los guardias dejarán de atacarte.', 'You are no longer a criminal. The guards will stop attacking you.'],

        // Death / resurrection
        ['Busca un sacerdote para resucitarte y recuperar tus objetos.', 'Find a priest to resurrect you and recover your items.'],
        ['No se pudo resucitar: {}', 'Could not resurrect: {}'],
        ['{} ha resucitado sin items (perdió todo al morir)', '{} was resurrected without items (lost everything on death)'],
        ['{} ha resucitado', '{} has been resurrected'],
        ['{} ha muerto y se ha convertido en fantasma.', '{} died and became a ghost.'],
        ['{} ha muerto a manos de {}', '{} was killed by {}'],
        ['{} ha muerto', '{} died'],
        ['¡Has muerto! Ahora eres un fantasma.', 'You died! You are now a ghost.'],
        ['Como fantasma no puedes abrir cofres.', 'As a ghost you cannot open chests.'],
        ['Como fantasma no puedes atacar.', 'As a ghost you cannot attack.'],
        ['Como fantasma no puedes pescar.', 'As a ghost you cannot fish.'],
        ['Como fantasma no puedes recoger items.', 'As a ghost you cannot pick up items.'],
        ['Como fantasma no puedes recoger objetos.', 'As a ghost you cannot pick up items.'],
        ['Como fantasma no puedes recoger oro.', 'As a ghost you cannot pick up gold.'],
        ['Como fantasma no puedes recolectar recursos.', 'As a ghost you cannot gather resources.'],
        ['Como fantasma puedes caminar, usar teletransportadores y hablar con sacerdotes.', 'As a ghost you can walk, use teleporters and talk to priests.'],
        ['Como fantasma solo puedes hablar con NPCs. Busca un sacerdote.', 'As a ghost you can only talk to NPCs. Find a priest.'],
        ['Los fantasmas no pueden usar items ni equiparse objetos.', 'Ghosts cannot use or equip items.'],
        ['Todos tus objetos ({}) han caído al suelo en ({}, {}).', 'All your items ({}) dropped on the ground at ({}, {}).'],
        ['Tus objetos ({}) han caído al suelo en ({}, {}).', 'Your items ({}) dropped on the ground at ({}, {}).'],
        ['{} ha soltado {} objetos en ({}, {}).', '{} dropped {} items at ({}, {}).'],
        ['¡Recuperaste {} objetos caídos!', 'You recovered {} dropped items!'],
        ['Descansas en {}: vida y maná al máximo. Si mueres, podrás reavivar aquí.', 'You rest at {}: health and mana fully restored. If you die, you can revive here.'],
        ['Has reavivado en {}. Vuelves a estar vivo.', 'You revived at {}. You are alive again.'],
        ['[DEBUG] Jugador eliminado', '[DEBUG] Player killed'],
        ['[DEBUG] Agregado {} oro', '[DEBUG] Added {} gold'],

        // Items / loot / trade
        ['¡Has abierto un cofre y encontrado {} de oro!', 'You opened a chest and found {} gold!'],
        ['¡Has recogido {} de oro!', 'You picked up {} gold!'],
        ['¡Has recogido {}x {}!', 'You picked up {}x {}!'],
        ['¡Recogiste {}x {}!', 'You picked up {}x {}!'],
        ['¡Recogiste {}!', 'You picked up {}!'],
        ['¡Obtuviste {}x {}!', 'You obtained {}x {}!'],
        ['Botín de {}: {}', '{} loot: {}'],
        ['Botín: {}', 'Loot: {}'],
        ['Has comprado {}x {} por {} oro.', 'You bought {}x {} for {} gold.'],
        ['Has vendido {}x {} por {} oro.', 'You sold {}x {} for {} gold.'],
        ['Has tirado {}x {} al suelo', 'You dropped {}x {} on the ground'],
        ['No puedes tirar tus embarcaciones.', 'You cannot drop your boats.'],
        ['No se ha podido tirar.', 'Could not drop it.'],
        ['No se ha podido recoger.', 'Could not pick it up.'],
        ['El servidor dice que no tienes eso.', 'The server says you do not have that.'],
        ['Has tirado demasiados montones; recoge alguno antes.', 'You have dropped too many piles; pick some up first.'],
        ['Acércate más para recogerlo.', 'Get closer to pick it up.'],
        ['Eso ya no está en el suelo.', 'That is no longer on the ground.'],
        ['Sin conexión: no puedes recoger esos lingotes ahora.', 'Offline: you cannot pick up those ingots now.'],
        ['¡Inventario lleno! No puedes recoger el item.', 'Inventory full! You cannot pick up the item.'],
        ['¡Inventario lleno! No puedes recoger el objeto.', 'Inventory full! You cannot pick up the item.'],
        ['¡Inventario lleno! No puedes recogerlo.', 'Inventory full! You cannot pick it up.'],
        ['No tienes sitio en el inventario para las flechas.', 'You have no room in your inventory for the arrows.'],
        ['No tienes sitio en el inventario.', 'You have no room in your inventory.'],
        ['Este item no se puede equipar.', 'This item cannot be equipped.'],
        ['No puedes usar este item.', 'You cannot use this item.'],
        ['¡Equipo reparado completamente!', 'Gear fully repaired!'],
        ['¡Poción creada! Sistema de crafting próximamente...', 'Potion created! Crafting system coming soon...'],
        ['Sistema de alquimia próximamente...', 'Alchemy system coming soon...'],
        ['Sistema de entrenamiento próximamente...', 'Training system coming soon...'],
        ['Sistema de mejora próximamente...', 'Upgrade system coming soon...'],

        // Gathering / crafting
        ['{} Comenzaste a {} el {}...', '{} You started to {} the {}...'],
        ['Ya estás recolectando un recurso.', 'You are already gathering a resource.'],
        ['Inventario lleno, la recolección se detuvo.', 'Inventory full, gathering stopped.'],
        ['Desequipaste la herramienta, la recolección se detuvo.', 'You unequipped the tool, gathering stopped.'],
        ['Te has movido, la recolección se detuvo.', 'You moved, gathering stopped.'],
        ['Recolección cancelada.', 'Gathering cancelled.'],
        ['Este {} ya está agotado.', 'This {} is already depleted.'],
        ['El {} se ha agotado temporalmente.', 'The {} is temporarily depleted.'],
        ['El {} se ha agotado completamente.', 'The {} is completely depleted.'],
        ['Recurso restante: {}/{} ({}%)', 'Resource left: {}/{} ({}%)'],
        ['Necesitas equipar una caña de pescar para pescar.', 'You need to equip a fishing rod to fish.'],
        ['Necesitas equipar {} para {} {}.', 'You need to equip {} to {} {}.'],
        ['No has conseguido extraer nada del {}.', 'You did not manage to extract anything from the {}.'],
        ['No estás lo suficientemente cerca del agua', 'You are not close enough to the water'],
        ['No puedes acceder a esa zona de agua.', 'You cannot reach that water area.'],
        ['Has hecho {}.', 'You made {}.'],
        ['Has construido {}.', 'You built {}.'],
        ['Necesitas {} nivel {} para hacer {} (tienes {}).', 'You need {} level {} to make {} (you have {}).'],
        ['Necesitas Herrería nivel {} para hacer {} (tienes {}).', 'You need Blacksmithing level {} to make {} (you have {}).'],
        ['No tienes materiales para {}: {}.', 'You do not have the materials for {}: {}.'],
        ['Ya tenías: {}. No se ha gastado madera; está en tu inventario.', 'You already had: {}. No wood was spent; it is in your inventory.'],
        ['Solo los Piratas (navegantes) pueden construir y usar el {}.', 'Only Pirates (sailors) can build and use the {}.'],
        ['Has trabajado {} de madera: +{} flechas. Carpintería {}/{} para la barca.', 'You worked {} wood: +{} arrows. Carpentry {}/{} for the boat.'],
        ['Necesitas Carpintería nivel {} para construir: {} (tienes {}). Usa el serrucho con madera para practicar.',
            'You need Carpentry level {} to build: {} (you have {}). Use the saw with wood to practice.'],
        ['Necesitas Carpintería nivel {} para construir {} (tienes {}).', 'You need Carpentry level {} to build {} (you have {}).'],
        ['Necesitas un Serrucho de Carpintero en el inventario para construir: {}. Lo vende el Mercader Andrés.',
            'You need a Carpenter\'s Saw in your inventory to build: {}. Merchant Andrés sells it.'],
        ['Necesitas un Serrucho de Carpintero en el inventario.', 'You need a Carpenter\'s Saw in your inventory.'],
        ['Necesitas al menos {} de madera para trabajar con el serrucho. Tala árboles con el hacha.', 'You need at least {} wood to work with the saw. Chop trees with the axe.'],
        ['Necesitas {} de madera para construir: {} (tienes {}). Tala árboles con el hacha.', 'You need {} wood to build: {} (you have {}). Chop trees with the axe.'],

        // Taming / pets
        ['Acércate más al animal (2 casillas).', 'Get closer to the animal (2 tiles).'],
        ['Domar solo funciona en el mundo online.', 'Taming only works in the online world.'],
        ['Intentas domar a {}…', 'You try to tame {}…'],
        ['No hay ningún animal a 2 casillas. Acércate a uno para domarlo.', 'There is no animal within 2 tiles. Get close to one to tame it.'],
        ['No hay ningún animal que domar ahí.', 'There is no animal to tame there.'],
        ['{} no se puede domar.', '{} cannot be tamed.'],
        ['Has liberado a tu mascota. Ya puedes domar otra.', 'You released your pet. You can tame another one now.'],
        ['Ya tienes una mascota ({}). Libérala en el panel de habilidades para domar otra.', 'You already have a pet ({}). Release it in the skills panel to tame another.'],
        ['{} ha caído en combate. Volverá contigo en un minuto.', '{} fell in combat. It will be back with you in a minute.'],
        ['{} vuelve a tu lado.', '{} is back at your side.'],
        ['{} ya es la mascota de {}.', '{} is now {}\'s pet.'],

        // Movement / interaction / world
        ['Camino bloqueado, movimiento cancelado', 'Path blocked, movement cancelled'],
        ['Posición alcanzada', 'Position reached'],
        ['Moviendo hacia el agua para pescar', 'Moving to the water to fish'],
        ['Moviendo hacia objeto para interactuar', 'Moving to the object to interact'],
        ['Moviendo hacia portal para teletransportarse', 'Moving to the portal to teleport'],
        ['Moviendo hacia posición ({}, {})', 'Moving to position ({}, {})'],
        ['Moviendo hacia puerta para abrir/cerrar', 'Moving to the door to open/close'],
        ['Moviendo hacia recurso para recolectar', 'Moving to the resource to gather'],
        ['Conversando con {}', 'Talking with {}'],
        ['Interactuando con {}...', 'Interacting with {}...'],
        ['Para hablar con el guardia, míralo y usa {}.', 'To talk to the guard, face him and use {}.'],
        ['El NPC se ha movido, ya no está en rango', 'The NPC moved and is no longer in range'],
        ['El NPC ya no está disponible', 'The NPC is no longer available'],
        ['El guardia se ha movido, ya no está en rango', 'The guard moved and is no longer in range'],
        ['El guardia ya no está disponible', 'The guard is no longer available'],
        ['El jugador se ha movido, ya no está en rango', 'The player moved and is no longer in range'],
        ['El jugador ya no está conectado', 'The player is no longer connected'],
        ['El portal ya no existe', 'The portal no longer exists'],
        ['Enemigo ya no está en rango', 'Enemy no longer in range'],
        ['Enemigo ya no existe', 'Enemy no longer exists'],
        ['Jugador ya no disponible', 'Player no longer available'],
        ['La puerta no está en rango', 'The door is not in range'],
        ['La puerta ya no existe', 'The door no longer exists'],
        ['NPC ya no disponible', 'NPC no longer available'],
        ['NPC ya no está en rango', 'NPC no longer in range'],
        ['NPC ya no existe', 'NPC no longer exists'],
        ['Objeto ya no existe', 'Object no longer exists'],
        ['Recurso no está en rango', 'Resource not in range'],
        ['Recurso ya no existe', 'Resource no longer exists'],
        ['¡Error! Mapa destino no encontrado.', 'Error! Destination map not found.'],
        ['¡Error! No se pudo generar el mapa de destino.', 'Error! Could not generate the destination map.'],
        ['¡Error! No se puede acceder al mapa destino.', 'Error! Cannot access the destination map.'],
        ['¡Viajas a {}!', 'You travel to {}!'],
        ['Has abierto la puerta.', 'You opened the door.'],
        ['Has cerrado la puerta.', 'You closed the door.'],
        ['No hay ninguna puerta frente a ti para abrir o cerrar.', 'There is no door in front of you to open or close.'],
        ['La puerta está cerrada. Necesitas abrirla primero (pulsa E).', 'The door is closed. You need to open it first (press E).'],
        ['¡Has descubierto un nuevo edificio! Su interior será visible cuando estés fuera.', 'You discovered a new building! Its interior will be visible when you are outside.'],
    ];

    const LETTER = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]/;
    const MAX_DEPTH = 3;

    function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    // Most specific first: more literal text wins over generic templates.
    const COMPILED = TEMPLATES.map(([es, en]) => {
        const parts = es.split('{}');
        return {
            re: new RegExp('^' + parts.map(escapeRe).join('(.+?)') + '$'),
            en, literal: es.length - (parts.length - 1) * 2,
        };
    }).sort((a, b) => b.literal - a.literal);

    function fill(en, args) {
        if (/\{\d\}/.test(en)) return en.replace(/\{(\d)\}/g, (_, i) => args[+i] ?? '');
        let i = 0;
        return en.replace(/\{\}/g, () => args[i++] ?? '');
    }

    function word(s) {
        if (Object.prototype.hasOwnProperty.call(WORDS, s)) return WORDS[s];
        const out = I18N.translateString(s);
        return out !== s ? out : null;
    }

    function matchTemplates(body, depth) {
        for (const c of COMPILED) {
            const m = body.match(c.re);
            if (m) return fill(c.en, m.slice(1).map((a) => translateChat(a, depth + 1)));
        }
        return null;
    }

    /** Translate a Spanish chat message to English; unknown text is returned unchanged. */
    function translateChat(str, depth = 0) {
        if (typeof str !== 'string' || !LETTER.test(str) || depth > MAX_DEPTH) return str;
        const [, lead, body, trail] = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
        let out = word(body);
        if (out == null) out = matchTemplates(body, depth);
        if (out == null) {
            // Leading emoji/symbols ("⚔️ ", "❌ ") are kept as-is
            const mm = body.match(/^([^A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡\d([«"+\-/]+)([\s\S]+)$/);
            if (mm) {
                const rest = word(mm[2]) ?? matchTemplates(mm[2], depth);
                if (rest != null) out = mm[1] + rest;
            }
        }
        return out == null ? str : lead + out + trail;
    }

    /**
     * Render a system message into `el`, remembering the Spanish original so
     * it can be re-translated when the language changes. Plain text only.
     */
    function renderChat(el, text) {
        if (!el) return el;
        const original = String(text ?? '');
        el.setAttribute('data-no-i18n', '');
        el.setAttribute('data-i18n-chat', original);
        el.textContent = I18N.lang === 'en' ? translateChat(original) : original;
        return el;
    }

    /** Re-render every system message in the document for the current language. */
    function refreshChat(root) {
        const scope = root || (typeof document !== 'undefined' ? document : null);
        if (!scope) return;
        scope.querySelectorAll('[data-i18n-chat]').forEach((el) => {
            const original = el.getAttribute('data-i18n-chat');
            el.textContent = I18N.lang === 'en' ? translateChat(original) : original;
        });
    }

    I18N.translateChat = translateChat;
    I18N.renderChat = renderChat;
    I18N.refreshChat = refreshChat;
    I18N.chatTemplates = TEMPLATES;

    if (typeof global.addEventListener === 'function') {
        global.addEventListener('languagechange-calima', () => refreshChat());
    }

    if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
})(typeof window !== 'undefined' ? window : globalThis);
