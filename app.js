// Für alle Seiten: Menü, Login, Hinweise, Live-Zahlen und Einblenden beim Scrollen
'use strict';

// Baut ein Element. Texte werden nie als HTML gelesen, deshalb können fremde Namen nichts kaputt machen.
function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue;
        if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
        else if (key === 'class') el.className = value;
        else if (key === 'style') el.style.cssText = value;
        else if (key in el && typeof value !== 'string') el[key] = value;
        else el.setAttribute(key, value);
    }
    el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
    return el;
}
const $ = id => document.getElementById(id);

let toastTimer;
function toast(text, bad = false) {
    const el = $('toast');
    el.textContent = text;
    el.classList.toggle('bad', bad);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), bad ? 6000 : 2500);
}

// ===================== MENÜ =====================
$('navToggle').addEventListener('click', () => $('navToggle').setAttribute('aria-expanded', $('navLinks').classList.toggle('open')));
addEventListener('scroll', () => $('navbar').classList.toggle('scrolled', scrollY > 30), { passive: true });

// ===================== LOGIN =====================
const me = fetch('/api/auth/me').then(r => r.json()).catch(() => ({ loggedIn: false }));
// Nach dem Login zurück auf diese Seite, von den normalen Seiten aus ins Dashboard
const OWN_LOGIN = /^\/(builder|profile|stats)(\.html)?$/;
const loginUrl = () => `/api/auth/login?returnTo=${encodeURIComponent(OWN_LOGIN.test(location.pathname) ? location.pathname : '/dashboard.html')}`;

// Anfrage an die eigene Webseite. Mit values wird gespeichert. Fehler haben einen Text für Nutzer.
// eslint-disable-next-line no-unused-vars -- wird in den anderen Dateien benutzt
async function api(url, values) {
    let response;
    let data;
    try {
        response = await fetch(url, values && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) });
        data = await response.json();
    } catch {
        throw new Error('No connection. Please try again.');
    }
    if (response.ok) return data;
    throw Object.assign(new Error(data.error || 'Something went wrong.'), { relogin: data.relogin });
}

me.then(({ loggedIn, user }) => {
    const box = $('authContainer');
    if (!loggedIn) return box.append(h('a', { class: 'auth-btn', href: loginUrl() }, 'Login', h('span', { class: 'long' }, 'with Discord')));
    const menu = h('div', { class: 'user-menu-dropdown' },
        h('div', { class: 'user-menu-header' }, h('div', { class: 'user-menu-header-name' }, user.name), h('div', { class: 'user-menu-header-id' }, `@${user.username}`)),
        h('a', { class: 'user-menu-item', href: 'profile.html' }, '👤 My profile'),
        h('a', { class: 'user-menu-item', href: 'dashboard.html' }, '⚙️ Dashboard'),
        h('a', { class: 'user-menu-item', href: 'builder.html' }, '🎨 Message builder'),
        h('button', {
            class: 'user-menu-item danger', type: 'button', onclick: async () => {
                await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
                location.href = '/';
            }
        }, '🚪 Log out'));
    const open = h('button', { class: 'user-menu-trigger', type: 'button', 'aria-label': 'Account' },
        h('img', { class: 'user-avatar', src: user.avatar, alt: '' }), h('span', { class: 'user-name' }, user.name));
    open.addEventListener('click', event => { event.stopPropagation(); menu.classList.toggle('active'); });
    document.addEventListener('click', event => { if (!menu.contains(event.target)) menu.classList.remove('active'); });
    return box.append(h('div', { class: 'user-menu' }, open, menu));
});

const loginError = new URLSearchParams(location.search).get('auth_error');
if (loginError) {
    toast(loginError === 'access_denied' ? 'Login cancelled.' : 'The login did not work. Please try again.', true);
    history.replaceState(null, '', location.pathname);
}

// ===================== LIVE-ZAHLEN =====================
function setLive(name, value) {
    for (const el of document.querySelectorAll(`[data-live="${name}"]`)) el.textContent = typeof value === 'number' ? value.toLocaleString('en') : value;
}
if (document.querySelector('[data-live="servers"]')) {
    fetch('/api/status').then(r => r.json()).catch(() => ({ online: false })).then(s => {
        if (s.online) {
            if (s.servers) {
                setLive('servers', s.servers);
                setLive('users', s.users);
                for (const el of document.querySelectorAll('[data-size]')) el.hidden = el.dataset.size === 'small';
            }
            setLive('commands', s.commands);
            setLive('ping', `${s.ping} ms`);
        }
        $('heroDot')?.classList.toggle('offline', !s.online);
        if (!$('statusTitle')) return;
        $('statusTitle').textContent = s.online ? 'Akhi is online' : 'Akhi is offline';
        $('statusText').textContent = s.online ? `Running since ${new Date(s.since).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}.`
            : 'Akhi is not answering right now. It is probably restarting, please check again in a few minutes.';
    });
}

// ===================== EINBLENDEN =====================
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); }
}, { threshold: 0.08 }) : null;
for (const el of document.querySelectorAll('.reveal')) if (observer) observer.observe(el); else el.classList.add('in');
