/**
 * NPCTypes.js
 * Definiciones de NPCs y sus tipos
 * Catálogo de tipos de NPC
 */

// Tipos de NPCs
export const NPC_TYPE = {
    MERCHANT: 'merchant',           // Comerciante
    BLACKSMITH: 'blacksmith',       // Herrero
    CARPENTER: 'carpenter',         // Carpintero
    BANKER: 'banker',               // Banquero
    GUARD: 'guard',                 // Guardia
    TRAINER: 'trainer',             // Entrenador
    QUEST_GIVER: 'quest_giver',     // Dador de misiones
    INNKEEPER: 'innkeeper',         // Posadero
    ALCHEMIST: 'alchemist',         // Alquimista
    HEALER: 'healer',               // Sacerdote/Curandero
    MAGE: 'mage',                   // Mago/Vendedor de hechizos
    BONFIRE: 'bonfire'              // Hoguera (descansar / reavivar)
};

// Definiciones de NPCs específicos
// Precios ajustados con el simulador de equilibrio del servidor
// (calima-online-server: npm run sim:balance; SHOP_REFERENCE en src/config/balance.js).
export const NPC_DEFINITIONS = {
    // Hoguera (idea de Dark Souls): los mapas del servidor la traen como NPC `bonfire`. Ver js/systems/Bonfire.js
    bonfire: {
        name: 'Hoguera',
        type: NPC_TYPE.BONFIRE,
        sprite: 'npc_bonfire',
        dialogue: {
            greeting: 'Las brasas crepitan. El calor te reconforta.',
            rest: 'Te sientas junto al fuego. Tus heridas se cierran.',
            rekindle: 'Tu alma reconoce este fuego y vuelve a tu cuerpo.',
            farewell: 'Te alejas del fuego.'
        },
        services: {}
    },

    // Comerciantes
    merchant_general: {
        name: 'Mercader Andrés',
        type: NPC_TYPE.MERCHANT,
        sprite: 'npc_merchant',
        dialogue: {
            greeting: '¡Bienvenido a mi tienda! ¿Qué deseas comprar?',
            trade: 'Aquí están mis productos.',
            farewell: '¡Vuelve pronto!'
        },
        inventory: [
            { itemType: 'GOFIO', quantity: 80, price: 8 },
            { itemType: 'PAPAS_MOJO', quantity: 40, price: 18 },
            { itemType: 'QUESO_MAJORERO', quantity: 50, price: 14 },
            { itemType: 'POTION_RED', quantity: 50, price: 20 },
            { itemType: 'POTION_BLUE', quantity: 50, price: 20 },
            { itemType: 'POTION_GREEN', quantity: 30, price: 15 },
            { itemType: 'ARROW', quantity: 500, price: 2 },
            // 🪶 Alas: transforman en pardela (js/systems/Shapeshift.js)
            { itemType: 'ALAS', quantity: 3, price: 600 },
            // Herramienta para construir la barca (js/systems/Boat.js)
            { itemType: 'CARPENTER_SAW', quantity: 10, price: 150 },
            // Caballo de monta: /cabalgar para ir más rápido (js/systems/PoseSync.js)
            { itemType: 'HORSE', quantity: 5, price: 1500 },
            // Laúd: /tocar (js/systems/PoseSync.js)
            { itemType: 'LUTE', quantity: 5, price: 250 },
            // Antorcha: de noche agranda tu halo de luz (js/systems/PlayerLight.js)
            { itemType: 'TORCH', quantity: 20, price: 60 }
        ]
    },
    
    // Herrero
    blacksmith_ullathorpe: {
        name: 'Herrero Goliath',
        type: NPC_TYPE.BLACKSMITH,
        sprite: 'npc_blacksmith',
        dialogue: {
            greeting: 'Bienvenido a mi herrería. ¿Necesitas armas o armaduras?',
            craft: 'Puedo forjar eso por ti, pero necesitarás los materiales.',
            trade: 'Mira lo que tengo disponible.',
            farewell: '¡Que tu espada nunca se rompa!'
        },
        inventory: [
            // Armas
            { itemType: 'SWORD', quantity: 5, price: 250 },
            { itemType: 'SWORD_IRON', quantity: 3, price: 900 },
            // Escudos
            { itemType: 'SHIELD', quantity: 5, price: 200 },
            { itemType: 'SHIELD_IRON', quantity: 3, price: 1200 },
            // Armaduras corporales
            { itemType: 'ARMOR_LEATHER', quantity: 5, price: 400 },
            { itemType: 'ARMOR_PLATE', quantity: 3, price: 2500 },
            { itemType: 'ARMOR_PLATE_GOLD', quantity: 1, price: 8000 },
            // Cascos
            { itemType: 'HELMET_LEATHER', quantity: 5, price: 150 },
            { itemType: 'HELMET_FULL', quantity: 3, price: 1000 },
            { itemType: 'HELMET_GOLD', quantity: 1, price: 4000 },
            // Civilizaciones: castellanos y francos
            { itemType: 'ESPADA_CASTELLANA', quantity: 3, price: 1400 },
            { itemType: 'COTA_CASTELLANA', quantity: 2, price: 2800 },
            { itemType: 'CELADA_CASTELLANA', quantity: 3, price: 1100 },
            { itemType: 'FRANCISCA_FRANCA', quantity: 3, price: 1300 },
            { itemType: 'LORIGA_FRANCA', quantity: 2, price: 2600 },
            { itemType: 'ESCUDO_UMBO_FRANCO', quantity: 3, price: 1300 },
            // Armas fluorescentes: de noche brillan y agrandan tu halo de luz
            { itemType: 'SWORD_GLOW', quantity: 2, price: 1800 },
            { itemType: 'SPEAR_GLOW', quantity: 2, price: 2000 }
        ],
        crafting: {
            canCraft: true,
            recipes: [
                {
                    result: 'SWORD_IRON',
                    materials: [
                        { itemType: 'IRON_ORE', quantity: 10 },
                        { itemType: 'COAL', quantity: 5 }
                    ],
                    skillRequired: { skill: 'herreria', level: 15 },
                    cost: 200
                }
            ]
        }
    },
    
    // Carpintero
    carpenter_banderbill: {
        name: 'Carpintero Eleuterio',
        type: NPC_TYPE.CARPENTER,
        sprite: 'npc_carpenter',
        dialogue: {
            greeting: '¡Ah, un aventurero! ¿Necesitas arcos o flechas?',
            craft: 'Con buena madera, puedo hacer maravillas.',
            trade: 'Aquí tienes mis creaciones.',
            farewell: '¡Que tus flechas vuelen certeras!'
        },
        inventory: [
            { itemType: 'BOW', quantity: 5, price: 250 },
            { itemType: 'BOW_ELVEN', quantity: 2, price: 1100 },
            { itemType: 'ARROW', quantity: 1000, price: 1 }
        ],
        crafting: {
            canCraft: true,
            recipes: [
                {
                    result: 'BOW',
                    materials: [
                        { itemType: 'WOOD', quantity: 15 },
                        { itemType: 'STRING', quantity: 2 }
                    ],
                    skillRequired: { skill: 'carpinteria', level: 10 },
                    cost: 100
                },
                {
                    result: 'ARROW',
                    materials: [
                        { itemType: 'WOOD', quantity: 1 },
                        { itemType: 'FEATHER', quantity: 1 }
                    ],
                    skillRequired: { skill: 'carpinteria', level: 5 },
                    quantity: 10,
                    cost: 10
                }
            ]
        }
    },
    
    // Banquero
    banker_city: {
        name: 'Banquero Martín',
        type: NPC_TYPE.BANKER,
        sprite: 'npc_banker',
        dialogue: {
            greeting: 'Bienvenido al Banco Imperial. ¿En qué puedo ayudarte?',
            deposit: 'Tu oro está seguro conmigo.',
            withdraw: 'Aquí tienes tu oro.',
            farewell: '¡Cuida bien tu dinero!'
        },
        services: ['deposit', 'withdraw', 'balance']
    },
    
    // Guardia
    guard_city: {
        name: 'Guardia Real',
        type: NPC_TYPE.GUARD,
        sprite: 'npc_guard',
        dialogue: {
            greeting: 'Mantén la paz en la ciudad.',
            warning: '¡No causes problemas aquí!',
            attack: '¡Enfrentarás la justicia!'
        },
        combat: {
            hp: 150,
            damage: { min: 15, max: 25 },
            defense: 20,
            attacksOnCriminal: true
        }
    },
    
    // Entrenador
    trainer_skills: {
        name: 'Maestro Karim',
        type: NPC_TYPE.TRAINER,
        sprite: 'npc_trainer',
        dialogue: {
            greeting: 'Busco aventureros con potencial. ¿Quieres entrenar?',
            train: 'Te enseñaré todo lo que sé.',
            farewell: 'La práctica hace al maestro.'
        },
        training: {
            skills: ['Magia', 'Combate', 'Defensa'],
            costPerLevel: 500
        }
    },
    
    // Alquimista
    alchemist_market: {
        name: 'Alquimista Morgana',
        type: NPC_TYPE.ALCHEMIST,
        sprite: 'npc_alchemist',
        dialogue: {
            greeting: 'Bienvenido a mi laboratorio. Las pociones son mi especialidad.',
            craft: 'Con los ingredientes correctos, puedo crear maravillas.',
            trade: 'Mira mis creaciones.',
            farewell: '¡Usa mis pociones sabiamente!'
        },
        inventory: [
            { itemType: 'POTION_RED', quantity: 100, price: 25 },
            { itemType: 'POTION_BLUE', quantity: 100, price: 25 },
            { itemType: 'POTION_GREEN', quantity: 50, price: 18 }
        ],
        crafting: {
            canCraft: true,
            recipes: [
                {
                    result: 'POTION_RED',
                    materials: [
                        { itemType: 'RED_HERB', quantity: 3 },
                        { itemType: 'WATER_FLASK', quantity: 1 }
                    ],
                    skillRequired: { skill: 'alquimia', level: 5 },
                    quantity: 5,
                    cost: 50
                }
            ]
        }
    },
    
    // Sacerdote/Curandero
    healer_city: {
        name: 'Sacerdote Marcos',
        type: NPC_TYPE.HEALER,
        sprite: 'npc_healer',
        dialogue: {
            greeting: 'La paz sea contigo, viajero.',
            heal: 'Deja que cure tus heridas. Los servicios de curación son gratuitos en nuestra iglesia.',
            resurrect: 'Te devolveré a la vida por la gracia divina. Ten más cuidado en adelante.',
            farewell: 'Ve con la bendición de los dioses.'
        },
        services: {
            canHeal: true,
            canResurrect: true,
            resurrectCost: 0, // GRATIS - Resurrección gratuita
            healCost: 0       // GRATIS - Curación gratuita
        }
    },
    
    // Mago vendedor de hechizos
    mage_city: {
        name: 'Mago Nemesius',
        type: NPC_TYPE.MAGE,
        sprite: 'npc_mage',
        dialogue: {
            greeting: '¡Saludos, buscador de conocimientos arcanos! Mis libros de hechizos contienen gran poder.',
            trade: 'Estos son los hechizos que puedo ofrecerte. Úsalos con sabiduría.',
            teach: 'Aprender magia requiere disciplina y mana, pero sus recompensas son inigualables.',
            farewell: 'Que la magia te acompañe en tu camino.'
        },
        inventory: [
            { itemType: 'SPELLBOOK_MAGIC_ARROW', quantity: 5, price: 300 },
            { itemType: 'SPELLBOOK_FIREBALL', quantity: 3, price: 900 },
            { itemType: 'SPELLBOOK_HEAL_WOUNDS', quantity: 5, price: 500 },
            { itemType: 'SPELLBOOK_PARALYZE', quantity: 2, price: 1200 },
            { itemType: 'SPELLBOOK_STRENGTHEN', quantity: 3, price: 700 },
            { itemType: 'SPELLBOOK_ANTIDOTE', quantity: 5, price: 250 },
            { itemType: 'SPELLBOOK_HEAL_ANIMAL', quantity: 3, price: 400 },
            { itemType: 'SPELLBOOK_EMPOWER_ANIMAL', quantity: 2, price: 1000 },
            { itemType: 'SCROLL_LIGHTNING', quantity: 10, price: 150 },
            { itemType: 'SCROLL_POISON', quantity: 10, price: 100 },
            { itemType: 'POTION_BLUE', quantity: 100, price: 18 }  // Poción de maná más barata
            // (El hada ya no se vende: acompaña sola a los novatos hasta nivel 7, ver js/systems/FairyHelper.js)
        ]
    },
    
    // Maestro meditador - NPC especial que siempre está meditando
    meditation_master: {
        name: 'Maestro Zennin',
        type: NPC_TYPE.MAGE,
        sprite: 'npc_mage',
        meditating: true, // Este NPC siempre está meditando
        dialogue: {
            greeting: '¡Bienvenido joven aprendiz! *No abre los ojos* Como puedes ver, estoy reuniendo mi ki a través de la meditación.',
            teach: 'La meditación es una técnica poderosa que te permite recuperar tu maná rápidamente mientras estás quieto.',
            farewell: 'Continúa tu camino... y recuerda que puedes meditar presionando la tecla "M".'
        },
        inventory: [
            { itemType: 'POTION_BLUE', quantity: 100, price: 15 }  // Vende pociones de maná a buen precio
        ]
    },
    
    // Dador de misiones secundarias (los mapas del servidor lo traen como NPC `quest_giver`
    // con su id y la lista de misiones). Ver js/systems/SideQuests.js
    quest_giver: {
        name: 'Dador de misiones',
        type: NPC_TYPE.QUEST_GIVER,
        sprite: 'npc_quest_giver',
        dialogue: {
            greeting: 'Hola, forastero. ¿Tienes un momento?',
            nothing: 'Por ahora no necesito nada más. ¡Gracias por tu ayuda!',
            offline: 'Vuelve cuando estés conectado al mundo: entonces te contaré mi problema.',
            farewell: '¡Buen viaje!'
        }
    },

    // Reclutadores de Facciones
    recruiter_kingdom: {
        name: 'Capitán Rodrigo',
        type: NPC_TYPE.QUEST_GIVER,
        sprite: 'npc_guard',
        dialogue: {
            greeting: '¡Saludos, aventurero! Soy el Capitán Rodrigo, reclutador del Reino.',
            recruit: 'El Reino busca ciudadanos valientes y honorables. ¿Te unirás a nosotros?',
            benefits: 'Como miembro del Reino recibirás: descuentos en tiendas, protección de guardias, y acceso a zonas exclusivas.',
            requirements: 'Requisitos: Nivel 5+, No ser criminal, 500 de oro',
            farewell: '¡Que la luz del Reino te guíe!'
        },
        faction: 'Ciudadano'
    },
    
    recruiter_legion: {
        name: 'Comandante Oscuro',
        type: NPC_TYPE.QUEST_GIVER,
        sprite: 'npc_dark_commander',
        dialogue: {
            greeting: 'Hmm... veo potencial en ti. Soy el Comandante de la Legión Oscura.',
            recruit: 'La Legión ofrece poder a quienes no temen la oscuridad. ¿Te atreves?',
            benefits: 'Como legionario: +10% daño vs Reino/Armada, acceso a fortalezas oscuras.',
            requirements: 'Requisitos: Nivel 5+, 500 de oro. Los guardias te atacarán.',
            farewell: 'La oscuridad te espera...'
        },
        faction: 'Criminal'
    },
    
    recruiter_chaos: {
        name: 'Heraldo del Caos',
        type: NPC_TYPE.QUEST_GIVER,
        sprite: 'npc_chaos_herald',
        dialogue: {
            greeting: '¡JAJAJA! El caos te llama, mortal. Únete a nosotros.',
            recruit: 'El Caos no tiene reglas. Poder absoluto sin restricciones. ¿Aceptas?',
            benefits: '+15% daño contra todos, sin penalización por crímenes, acceso a zonas prohibidas.',
            requirements: 'Requisitos: Nivel 5+, 500 de oro. TODOS te considerarán enemigo.',
            farewell: '¡Que el caos reine!'
        },
        faction: 'Caos'
    },
    
    recruiter_armada: {
        name: 'Almirante Silva',
        type: NPC_TYPE.QUEST_GIVER,
        sprite: 'npc_guard',
        dialogue: {
            greeting: 'Bienvenido a bordo, marinero. Soy el Almirante Silva de la Armada Real.',
            recruit: 'La Armada protege los mares del reino. ¿Navegarás con nosotros?',
            benefits: 'Como miembro de la Armada: bonus marítimo, acceso a puertos exclusivos, alianza con Reino.',
            requirements: 'Requisitos: Nivel 5+, No ser criminal, 500 de oro',
            farewell: '¡Viento en popa!'
        },
        faction: 'Armada'
    },

    // ===== Arenaria (ciudad del desierto): objetos que no se venden en otras ciudades =====
    armorer_arenaria: {
        name: 'Armero Zahir',
        type: NPC_TYPE.BLACKSMITH,
        sprite: 'npc_blacksmith',
        dialogue: {
            greeting: 'El acero curvo de Arenaria corta hasta el viento.',
            trade: 'Cimitarras, bronce y túnicas: lo mejor para cruzar las dunas.',
            farewell: '¡Que la arena no te ciegue!'
        },
        inventory: [
            { itemType: 'SCIMITAR', quantity: 4, price: 600 },
            { itemType: 'SHIELD_BRONZE', quantity: 4, price: 650 },
            { itemType: 'TURBAN_DESERT', quantity: 6, price: 300 },
            { itemType: 'ROBE_DESERT', quantity: 4, price: 800 },
            // Fenicios: bronce y púrpura de Tiro traídos por mar
            { itemType: 'JOPESH_TIRO', quantity: 3, price: 1000 },
            { itemType: 'TUNICA_PURPURA', quantity: 3, price: 900 }
        ]
    },
    merchant_arenaria: {
        name: 'Bazar de Yasmina',
        type: NPC_TYPE.MERCHANT,
        sprite: 'npc_merchant',
        dialogue: {
            greeting: '¡Pasa, pasa! En mi bazar hay de todo para los mineros del desierto.',
            trade: 'Picos, carbón y mineral recién llegados de las canteras.',
            farewell: '¡Vuelve cuando quieras, amigo!'
        },
        inventory: [
            { itemType: 'PICKAXE', quantity: 10, price: 80 },
            { itemType: 'PICKAXE_IRON', quantity: 4, price: 450 },
            { itemType: 'COAL', quantity: 200, price: 6 },
            { itemType: 'IRON_ORE', quantity: 200, price: 10 },
            { itemType: 'POTION_GREEN', quantity: 60, price: 12 },
            { itemType: 'ANFORA_GARUM', quantity: 40, price: 30 }
        ]
    },

    // ===== Sylvaran (aldea élfica): objetos que no se venden en otras ciudades =====
    bowyer_sylvaran: {
        name: 'Arquera Lúthien',
        type: NPC_TYPE.CARPENTER,
        sprite: 'npc_carpenter',
        dialogue: {
            greeting: 'Bienvenido a Sylvaran. Nuestros arcos no fallan.',
            trade: 'Arcos élficos y hachas para la madera noble.',
            farewell: 'Que el bosque te proteja.'
        },
        inventory: [
            { itemType: 'BOW_LONG_ELVEN', quantity: 2, price: 2600 },
            { itemType: 'AXE', quantity: 10, price: 60 },
            { itemType: 'AXE_IRON', quantity: 4, price: 380 },
            { itemType: 'FISHING_ROD_GOOD', quantity: 4, price: 300 },
            // Bretones: tejo y brigantina de Armórica
            { itemType: 'ARCO_TEJO_BRETON', quantity: 2, price: 1600 },
            { itemType: 'BRIGANTINA_BRETONA', quantity: 3, price: 1200 }
        ]
    },
    druid_sylvaran: {
        name: 'Druida Elarion',
        type: NPC_TYPE.MAGE,
        sprite: 'npc_mage',
        dialogue: {
            greeting: 'Las hojas susurraban que vendrías.',
            trade: 'Prendas tejidas por los elfos y madera de los árboles antiguos.',
            farewell: 'Camina en armonía.'
        },
        inventory: [
            { itemType: 'CLOAK_ELVEN', quantity: 3, price: 1500 },
            { itemType: 'CIRCLET_ELVEN', quantity: 3, price: 900 },
            { itemType: 'ELVEN_WOOD', quantity: 100, price: 30 },
            { itemType: 'OAK_WOOD', quantity: 200, price: 5 },
            { itemType: 'HIDROMIEL_BRETON', quantity: 40, price: 22 }
        ]
    }
};

// Posiciones por defecto de NPCs en mapas
export const NPC_SPAWN_POSITIONS = {
    city: [
        { npcType: 'merchant_general', x: 25, y: 15 },
        { npcType: 'banker_city', x: 20, y: 20 },
        { npcType: 'guard_city', x: 15, y: 10 },
        { npcType: 'guard_city', x: 35, y: 25 },
        { npcType: 'healer_city', x: 30, y: 10 },
        { npcType: 'mage_city', x: 10, y: 15 },
        { npcType: 'meditation_master', x: 20, y: 25 } // Añadimos al maestro de meditación
    ],
    market: [
        { npcType: 'merchant_general', x: 10, y: 10 },
        { npcType: 'alchemist_market', x: 25, y: 15 }
    ],
    field: [
        { npcType: 'trainer_skills', x: 30, y: 30 },
        { npcType: 'healer_city', x: 15, y: 20 },
        { npcType: 'meditation_master', x: 20, y: 25 } // Añadimos al maestro de meditación
    ]
};
