/**
 * ServerNPCDialogue.js
 * Diálogo de los NPCs no hostiles que vienen del servidor (gameState.syncedNPCs):
 * mascotas, animales, comerciantes/sacerdotes del servidor, etc.
 * Solo texto (sin acciones): los servicios siguen en los NPCs locales de cada ciudad.
 */

const FAREWELL = { text: 'Hasta luego', response: null };

const KIND_GREETINGS = {
    merchant: 'Bienvenido, viajero. Ahora mismo no tengo género a la venta, pero los mercaderes de la ciudad sí.',
    priest: 'Que la luz te acompañe. Para curarte o resucitar, visita al sacerdote del templo.',
    trainer: 'Entrena duro y vuelve cuando seas más fuerte.',
    banker: 'Tu oro está a salvo en el banco de la ciudad.',
    quest: 'Tengo mucho que contar, pero no es el momento.'
};

/**
 * @param {object} npc NPC sincronizado ({name, npcKind, description, petOf, behavior, level})
 * @param {string} [myName] nombre del jugador (para reconocer a su mascota)
 * @returns {{text: string, options: Array<{text: string, response: string|null}>}}
 */
export function getServerNPCDialogue(npc, myName = '') {
    const name = (npc && npc.name) || 'NPC';
    const description = npc && typeof npc.description === 'string' ? npc.description.trim() : '';

    if (npc && npc.petOf) {
        const owner = npc.petOf.name || 'otro jugador';
        const mine = myName && owner === myName;
        return {
            text: mine
                ? `${name} te mira con lealtad, esperando tus órdenes.`
                : `${name} es la mascota de ${owner}. Te observa con desconfianza.`,
            options: [FAREWELL]
        };
    }

    if (npc && (npc.npcKind === 'animal' || (npc.behavior && npc.behavior.animal))) {
        return {
            text: description || `${name} te mira con curiosidad y sigue a lo suyo.`,
            options: [
                { text: 'Observar', response: `${name} parece tranquilo... mientras no lo molestes.` },
                FAREWELL
            ]
        };
    }

    const greeting = KIND_GREETINGS[npc && npc.npcKind];
    const text = description ? `«${description}»` : (greeting || `${name} te saluda con un gesto.`);
    const options = [];
    if (description && greeting) options.push({ text: '¿A qué te dedicas?', response: greeting });
    options.push(FAREWELL);
    return { text, options };
}
