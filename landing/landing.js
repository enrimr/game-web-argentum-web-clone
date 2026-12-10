// Landing de Calima Online: parallax por scroll (y por ratón en el hero),
// revelado de secciones, autoplay de vídeos visibles y visor de capturas.
(function () {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const topbar = document.querySelector('.topbar');

    // ---- Parallax ----
    // Cada [data-speed] se desplaza según la distancia del centro de su bloque
    // [data-parallax-root] al centro de la ventana. speed > 0 = más lento que el scroll.
    const items = Array.from(document.querySelectorAll('[data-speed]')).map((el) => ({
        el,
        root: el.closest('[data-parallax-root]') || el.parentElement,
        speed: parseFloat(el.dataset.speed) || 0,
        tilt: parseFloat(el.dataset.tilt) || 0,
    }));
    let pointerX = 0, pointerY = 0;
    let ticking = false;

    function update() {
        ticking = false;
        const vh = window.innerHeight;
        for (const it of items) {
            const r = it.root.getBoundingClientRect();
            if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) continue; // fuera de pantalla
            const isHero = it.root.classList.contains('hero');
            // En el hero el origen es el inicio de la página; en el resto, el centro del bloque.
            const delta = isHero ? -r.top : (r.top + r.height / 2) - vh / 2;
            const y = isHero ? delta * it.speed : -delta * it.speed;
            const tx = pointerX * it.tilt, ty = pointerY * it.tilt;
            it.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${(y + ty).toFixed(1)}px, 0)`;
        }
        if (topbar) topbar.classList.toggle('scrolled', window.scrollY > 40);
    }
    function requestUpdate() {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    if (!reduceMotion) {
        window.addEventListener('scroll', requestUpdate, { passive: true });
        window.addEventListener('resize', requestUpdate);
        const hero = document.querySelector('.hero');
        if (hero && window.matchMedia('(pointer: fine)').matches) {
            hero.addEventListener('pointermove', (e) => {
                pointerX = (e.clientX / window.innerWidth - 0.5) * -1;
                pointerY = (e.clientY / window.innerHeight - 0.5) * -1;
                requestUpdate();
            });
        }
        update();
    } else if (topbar) {
        window.addEventListener('scroll', () => topbar.classList.toggle('scrolled', window.scrollY > 40), { passive: true });
    }

    // ---- Revelado de secciones y autoplay de vídeos ----
    if ('IntersectionObserver' in window) {
        const revealObs = new IntersectionObserver((entries) => {
            for (const e of entries) {
                if (e.isIntersecting) { e.target.classList.add('visible'); revealObs.unobserve(e.target); }
            }
        }, { threshold: 0.12 });
        document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el));

        const videoObs = new IntersectionObserver((entries) => {
            for (const e of entries) {
                const v = e.target;
                if (e.isIntersecting) { v.play().catch(() => {}); } else { v.pause(); }
            }
        }, { threshold: 0.35 });
        document.querySelectorAll('video[data-autoplay]').forEach((v) => videoObs.observe(v));
    } else {
        document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
    }

    // ---- Visor de capturas ----
    const lightbox = document.querySelector('.lightbox');
    const lightboxImg = lightbox.querySelector('img');
    document.querySelectorAll('.shot').forEach((btn) => {
        btn.addEventListener('click', () => {
            const img = btn.querySelector('img');
            lightboxImg.src = img.src;
            lightboxImg.alt = img.alt;
            lightbox.hidden = false;
        });
    });
    lightbox.addEventListener('click', () => { lightbox.hidden = true; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lightbox.hidden = true; });
})();
