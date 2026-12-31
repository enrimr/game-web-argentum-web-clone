/**
 * Intro del juego: lore mínimo, de qué va y qué hacer al empezar.
 * Se muestra la primera vez que se entra al mundo (online u offline), se puede
 * saltar y no vuelve a salir sola; se puede reabrir desde el menú ("Intro").
 */

export const INTRO_SEEN_KEY = 'introSeen.v1';

export const INTRO_SLIDES = [
    {
        icon: '🏰',
        title: 'Las Tierras de Argentum',
        body: [
            'Hace generaciones el reino vivía en paz alrededor de sus ciudades: <strong>Ullathorpe</strong>, en los prados; <strong>Piedra Alta</strong>, en las montañas; <strong>Arenaria</strong>, junto al desierto, y la aldea élfica de <strong>Sylvaran</strong>, oculta en el bosque.',
            'Hoy los caminos ya no son seguros. Bandidos en los bosques, no-muertos en la <strong>Cripta Olvidada</strong>, fuego en el <strong>Cráter Ardiente</strong>… y en una isla a la que solo se llega en barca despierta el <strong>Gran Dragón Ancestral</strong>.'
        ]
    },
    {
        icon: '⚔️',
        title: 'Tu historia empieza aquí',
        body: [
            'Eres un aventurero recién llegado a <strong>Ullathorpe</strong>. Nadie te conoce y llevas lo puesto.',
            'Lucha contra monstruos, trabaja como minero, leñador, pescador o herrero, comercia, navega y únete a otros jugadores en party. Sirve al reino junto a la <strong>Armada Real</strong>… o abraza el <strong>Caos</strong> y vive fuera de la ley. Tú decides qué leyenda dejas.'
        ]
    },
    {
        icon: '🧭',
        title: 'Tus primeros pasos',
        list: [
            '🗣️ <strong>Habla con los NPCs</strong> de la ciudad (Espacio o toca al NPC): el sacerdote te cura y los comerciantes te venden equipo.',
            '📜 <strong>Acepta encargos</strong> y sigue tu progreso en <strong>Misiones</strong>.',
            '🐗 <strong>Sal a los campos</strong> y caza criaturas de tu nivel para ganar experiencia y oro.',
            '⛏️ <strong>Trabaja</strong> en minas, árboles y agua para conseguir materiales y fabricar.',
            '🛡️ <strong>Cuidado con los guardias</strong>: si atacas a inocentes te volverás criminal.'
        ],
        footer: 'Muévete con flechas/WASD o el joystick, ataca con Espacio o el botón Atacar y abre el chat con Enter. El 📖 Manual tiene todo lo demás.'
    }
];

export const INTRO_SLIDES_EN = [
    {
        icon: '🏰',
        title: 'The Lands of Argentum',
        body: [
            'For generations the kingdom lived in peace around its cities: <strong>Ullathorpe</strong>, in the meadows; <strong>Piedra Alta</strong>, in the mountains; <strong>Arenaria</strong>, by the desert; and the elven village of <strong>Sylvaran</strong>, hidden in the forest.',
            'Today the roads are no longer safe. Bandits roam the woods, the undead stir in the <strong>Forgotten Crypt</strong>, fire rages in the <strong>Burning Crater</strong>… and on an island reachable only by boat, the <strong>Great Ancient Dragon</strong> awakens.'
        ]
    },
    {
        icon: '⚔️',
        title: 'Your story begins here',
        body: [
            'You are an adventurer who has just arrived in <strong>Ullathorpe</strong>. Nobody knows you and you own little more than your clothes.',
            'Fight monsters, work as a miner, lumberjack, fisher or blacksmith, trade, sail and team up with other players in a party. Serve the kingdom with the <strong>Royal Navy</strong>… or embrace <strong>Chaos</strong> and live outside the law. You decide what legend you leave behind.'
        ]
    },
    {
        icon: '🧭',
        title: 'Your first steps',
        list: [
            '🗣️ <strong>Talk to the NPCs</strong> in town (Space or tap the NPC): the priest heals you and merchants sell you gear.',
            '📜 <strong>Accept tasks</strong> and follow your progress in <strong>Quests</strong>.',
            '🐗 <strong>Head out to the fields</strong> and hunt creatures of your level to earn experience and gold.',
            '⛏️ <strong>Work</strong> mines, trees and water to gather materials and craft.',
            '🛡️ <strong>Beware of the guards</strong>: attacking innocents makes you a criminal.'
        ],
        footer: 'Move with arrows/WASD or the joystick, attack with Space or the Attack button and open chat with Enter. The 📖 Manual covers everything else.'
    }
];

const UI_TEXT = {
    es: { skip: 'Saltar ⏭', prev: '◀ Atrás', next: 'Siguiente ▶', play: '¡A jugar! ⚔️', label: 'Introducción al juego' },
    en: { skip: 'Skip ⏭', prev: '◀ Back', next: 'Next ▶', play: 'Play! ⚔️', label: 'Game introduction' }
};

/** Idioma de la intro: el del selector del juego (window.I18N), español por defecto. */
export function introLang(lang = globalThis.I18N?.lang) {
    return lang === 'en' ? 'en' : 'es';
}

export function getIntroSlides(lang) {
    return introLang(lang) === 'en' ? INTRO_SLIDES_EN : INTRO_SLIDES;
}

export function hasSeenIntro(storage = globalThis.localStorage) {
    try { return storage?.getItem(INTRO_SEEN_KEY) === '1'; } catch { return false; }
}

export function markIntroSeen(storage = globalThis.localStorage) {
    try { storage?.setItem(INTRO_SEEN_KEY, '1'); } catch { /* almacenamiento no disponible */ }
}

/** La intro automática se omite en el editor de mapas o con ?nointro. */
export function shouldShowIntro({ storage = globalThis.localStorage, search = globalThis.location?.search || '' } = {}) {
    const params = new URLSearchParams(search);
    if (params.has('nointro') || params.has('mapgenerator') || params.get('mode') === 'mapgenerator') return false;
    return !hasSeenIntro(storage);
}

function renderSlide(slide) {
    let html = `<div class="intro-icon" aria-hidden="true">${slide.icon}</div><h2 class="intro-title">${slide.title}</h2>`;
    for (const p of slide.body || []) html += `<p>${p}</p>`;
    if (slide.list) html += `<ul class="intro-list">${slide.list.map(li => `<li>${li}</li>`).join('')}</ul>`;
    if (slide.footer) html += `<p class="intro-footer">${slide.footer}</p>`;
    return html;
}

let current = null;

/**
 * Muestra la intro. Devuelve una promesa que se resuelve al cerrarla.
 * Saltarla o terminarla la marca como vista.
 */
export function showIntro({ doc = globalThis.document, storage = globalThis.localStorage, lang } = {}) {
    if (!doc?.body) return Promise.resolve();
    if (current) return current.promise;
    const slides = getIntroSlides(lang);
    const ui = UI_TEXT[introLang(lang)];

    let index = 0;
    let resolveFn;
    const promise = new Promise(r => { resolveFn = r; });

    const overlay = doc.createElement('div');
    overlay.id = 'introOverlay';
    overlay.className = 'intro-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', ui.label);
    overlay.setAttribute('data-no-i18n', ''); // ya viene en el idioma elegido; evita traducciones parciales
    overlay.innerHTML = `
        <div class="intro-card">
            <button type="button" class="intro-skip" data-intro="skip">${ui.skip}</button>
            <div class="intro-content" data-intro="content"></div>
            <div class="intro-dots" data-intro="dots"></div>
            <div class="intro-nav">
                <button type="button" class="intro-btn intro-btn-secondary" data-intro="prev">${ui.prev}</button>
                <button type="button" class="intro-btn" data-intro="next">${ui.next}</button>
            </div>
        </div>`;

    const q = name => overlay.querySelector(`[data-intro="${name}"]`);
    const content = q('content');
    const dots = q('dots');
    const prev = q('prev');
    const next = q('next');

    function update() {
        content.innerHTML = renderSlide(slides[index]);
        content.scrollTop = 0;
        dots.innerHTML = slides.map((_, i) => `<span class="intro-dot${i === index ? ' active' : ''}"></span>`).join('');
        prev.style.visibility = index === 0 ? 'hidden' : 'visible';
        next.textContent = index === slides.length - 1 ? ui.play : ui.next;
    }

    function close() {
        markIntroSeen(storage);
        doc.removeEventListener('keydown', onKey, true);
        overlay.remove();
        current = null;
        resolveFn();
    }

    function go(delta) {
        const target = index + delta;
        if (target >= slides.length) return close();
        index = Math.max(0, target);
        update();
    }

    // Mientras la intro está abierta, el teclado no llega al juego (Espacio atacaría)
    function onKey(e) {
        e.stopPropagation();
        e.preventDefault();
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') go(1);
    }

    q('skip').addEventListener('click', close);
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    doc.addEventListener('keydown', onKey, true);

    update();
    doc.body.appendChild(overlay);
    next.focus?.();

    current = { promise, close };
    return promise;
}

/** Muestra la intro solo si el jugador no la ha visto todavía. */
export function maybeShowIntro(opts = {}) {
    if (!shouldShowIntro(opts)) return Promise.resolve(false);
    return showIntro(opts).then(() => true);
}
