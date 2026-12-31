// Startseite: Video und Effekte (Fortschrittsbalken, Mauszeiger, Lichtkegel, Neigung)
'use strict';
(() => {
    const [box, video, button] = ['videoBox', 'promo', 'videoPlay'].map($);
    const show = playing => {
        box.classList.toggle('playing', playing);
        video.controls = playing;
    };
    button.addEventListener('click', async () => {
        if (matchMedia('(max-width: 600px)').matches) video.src = 'video/akhi-phone.mp4';
        show(true);
        video.focus();
        try {
            await video.play();
        } catch (error) {
            if (error.name === 'AbortError') return;
            show(false);
            toast('The video could not be played. Please try again.');
        }
    });
    video.addEventListener('ended', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        show(false);
    });
})();

(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches && !calm;
    const mockup = $('mockupInner');

    function onScroll() {
        const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
        $('scrollProgress').style.width = `${scrollHeight > clientHeight ? (scrollTop / (scrollHeight - clientHeight)) * 100 : 0}%`;
        if (!calm) mockup.style.transform = `rotateX(${(22 - Math.min(22, scrollTop * 0.045)).toFixed(1)}deg)`;
    }
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (!mouse) return;

    const [dot, ring, hero] = ['cursorDot', 'cursorRing', 'hero'].map($);
    const target = { x: innerWidth / 2, y: innerHeight / 2 };
    const small = { ...target };
    const big = { ...target };
    document.body.classList.add('custom-cursor');
    addEventListener('mousemove', event => {
        target.x = event.clientX;
        target.y = event.clientY;
        ring.classList.toggle('hover', Boolean(event.target.closest?.('a, button, summary, input')));
    }, { passive: true });
    (function draw() {
        for (const [el, at, speed] of [[dot, small, 0.42], [ring, big, 0.16]]) {
            at.x += (target.x - at.x) * speed;
            at.y += (target.y - at.y) * speed;
            el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
        }
        requestAnimationFrame(draw);
    })();

    hero.addEventListener('mousemove', event => {
        const box = hero.getBoundingClientRect();
        hero.style.setProperty('--sx', `${event.clientX - box.left}px`);
        hero.style.setProperty('--sy', `${event.clientY - box.top}px`);
    }, { passive: true });
    for (const el of document.querySelectorAll('.magnetic')) {
        el.addEventListener('mousemove', event => {
            const box = el.getBoundingClientRect();
            el.style.transform = `translate(${(event.clientX - box.left - box.width / 2) * 0.2}px, ${(event.clientY - box.top - box.height / 2) * 0.25}px)`;
        });
        el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    }
})();
