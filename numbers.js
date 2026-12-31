// Seiten mit Zahlen: Server-Statistik (stats.html) und eigenes Profil (profile.html)
'use strict';
(async () => {
    const root = $('numbers');
    const picker = $('server');
    const isProfile = root.dataset.page === 'profile';
    const COLORS = { messages: '#8B5CF6', voice: '#0891B2', joins: '#DB2777' };

    // ===================== ZAHLEN =====================
    const number = value => value.toLocaleString('en');
    const short = value => (value < 10000 ? number(value) : new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value));
    const time = s => (s >= 3600 ? `${number(Math.floor(s / 3600))}h ${Math.floor((s % 3600) / 60)}m` : s ? `${Math.max(1, Math.floor(s / 60))}m` : '0m');
    const sum = list => list.reduce((a, b) => a + b, 0);
    const dateText = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });

    // ===================== DIAGRAMM =====================
    // Glatte Obergrenze für die Achse: 1, 2, 4, 5, 10, 20 …
    function ceiling(max) {
        const base = 10 ** Math.floor(Math.log10(max));
        return [1, 2, 4, 5, 10].map(f => f * base).find(v => v >= max);
    }
    function chart({ title, dates, values, color, kind }) {
        const isTime = kind === 'time';
        const unit = isTime ? (Math.max(...values) >= 3600 ? 3600 : 60) : 1;
        const max = Math.max(ceiling(Math.max(...values, unit) / unit), 1) * unit;
        const format = isTime ? time : number;
        const axis = value => (isTime ? `${number(value / unit)}${unit === 3600 ? 'h' : 'm'}` : short(value));
        const ticks = max / unit > 1 && Number.isInteger(max / unit / 2) ? [max, max / 2, 0] : [max, 0];
        const bars = values.map(value => h('div', { class: 'bar-slot' }, h('div', { class: 'bar', style: `height: ${value ? Math.max((value / max) * 100, 1.5) : 0}%; background: ${color}` })));
        const tip = h('div', { class: 'chart-tip', hidden: true });
        const plot = h('div', { class: 'plot', tabindex: '0', role: 'img', 'aria-label': `${title}: ${format(sum(values))} in ${values.length} days. Use the arrow keys to read single days.` },
            ticks.map(t => h('div', { class: 'grid-line', style: `bottom: ${(t / max) * 100}%` }, h('span', {}, axis(t)))), h('div', { class: 'bars' }, bars), tip);
        let at = -1;
        function show(index) {
            bars[at]?.classList.remove('on');
            at = index;
            tip.hidden = at < 0;
            if (at < 0) return;
            bars[at].classList.add('on');
            tip.replaceChildren(h('strong', {}, format(values[at])), dateText(dates[at]));
            const area = plot.getBoundingClientRect();
            const bar = bars[at].getBoundingClientRect();
            const half = tip.offsetWidth / 2;
            tip.style.left = `${Math.min(Math.max(bar.left - area.left + bar.width / 2, half), area.width - half)}px`;
        }
        const find = event => {
            const area = plot.querySelector('.bars').getBoundingClientRect();
            show(Math.min(Math.max(Math.floor(((event.clientX - area.left) / area.width) * values.length), 0), values.length - 1));
        };
        plot.addEventListener('pointermove', find);
        plot.addEventListener('pointerdown', find);
        plot.addEventListener('pointerleave', () => show(-1));
        plot.addEventListener('blur', () => show(-1));
        plot.addEventListener('keydown', event => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            show(Math.min(Math.max(at < 0 ? values.length - 1 : at + step, 0), values.length - 1));
        });
        return h('section', { class: 'field chart' }, h('div', { class: 'chart-head' }, h('h2', {}, title), h('span', {}, `${format(sum(values))} total`)), plot,
            h('div', { class: 'chart-dates' }, h('span', {}, dateText(dates[0])), h('span', {}, dateText(dates.at(-1)))),
            h('details', {}, h('summary', {}, 'Show as table'), h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Day'), h('th', {}, title))),
                h('tbody', {}, dates.map((d, i) => h('tr', {}, h('td', {}, dateText(d)), h('td', {}, format(values[i])))).reverse()))));
    }

    // Rangliste mit Balken
    function ranking(title, list, color, format, sign = '') {
        const max = Math.max(...list.map(e => e.value), 1);
        return h('section', { class: 'field' }, h('h2', { class: 'field-label' }, title), h('div', { class: 'rank-list' }, list.length ? list.map(e => h('div', { class: 'rank' },
            h('div', { class: 'rank-row' }, e.avatar && h('img', { src: e.avatar, alt: '' }), h('span', {}, sign + e.name), h('strong', {}, format(e.value))),
            h('div', { class: 'rank-track' }, h('div', { style: `width: ${Math.max((e.value / max) * 100, 1)}%; background: ${color}` })))) : h('p', { class: 'dash-sub' }, 'Nothing here yet.')));
    }
    const tile = (label, value, note) => h('div', { class: 'status-card' }, h('span', {}, label), h('strong', {}, value), note && h('small', {}, note));

    // ===================== STATISTIK =====================
    let days = 7;
    function drawStats(data) {
        const cut = list => list.slice(-days);
        const top = data.top[days];
        // Vergleich geht nur, wenn auch der Zeitraum davor geladen ist
        const compare = list => {
            const before = sum(list.slice(-days * 2, -days));
            if (list.length < days * 2 || !before) return null;
            const change = Math.round((sum(cut(list)) / before - 1) * 100);
            return change ? `${change > 0 ? '▲' : '▼'} ${number(Math.abs(change))}% to the week before` : 'Same as the week before';
        };
        const dates = cut(data.dates);
        const tabs = h('div', { class: 'tabs' }, [7, 30].map(d => h('button', { class: d === days ? 'active' : '', type: 'button', 'aria-pressed': String(d === days), onclick: () => { days = d; drawStats(data); } }, `${d} days`)));
        root.replaceChildren(h('div', { class: 'toolbar' }, tabs),
            h('div', { class: 'status-grid' }, tile('Members', number(data.members), `${number(data.bots)} bots, ${number(data.boosts)} boosts`), tile('Active members', number(top.active), 'wrote or talked'),
                tile('Messages', short(sum(cut(data.messages))), compare(data.messages)), tile('Voice time', time(sum(cut(data.voice))), compare(data.voice)), tile('New members', number(sum(cut(data.joins))), compare(data.joins))),
            h('div', { class: 'chart-grid' }, chart({ title: 'Messages', dates, values: cut(data.messages), color: COLORS.messages }),
                chart({ title: 'Voice time', dates, values: cut(data.voice), color: COLORS.voice, kind: 'time' }), chart({ title: 'New members', dates, values: cut(data.joins), color: COLORS.joins })),
            h('div', { class: 'rank-grid' }, ranking('Most active channels', top.channels, COLORS.messages, number, '# '), ranking('Most active members', top.members, COLORS.messages, number),
                ranking('Voice channels', top.voiceChannels, COLORS.voice, time, '🔊 '), ranking('Members in voice', top.voiceMembers, COLORS.voice, time)),
            h('p', { class: 'page-note' }, 'Updated every 5 minutes. Days are in UTC.'));
    }

    // ===================== PROFIL =====================
    function drawProfile({ user, level, coins, invites, dates, messages, voice, channels, voiceChannels }) {
        const percent = Math.min(Math.round((level.xp / level.needed) * 100), 100);
        root.replaceChildren(h('section', { class: 'field profile' }, h('img', { class: 'profile-avatar', src: user.avatar, alt: '' }), h('div', { class: 'profile-main' },
            h('h2', {}, user.name, user.booster ? ' 🚀' : ''), user.joined && h('p', {}, `Here since ${new Date(user.joined).toLocaleDateString('en', { dateStyle: 'medium' })}`),
            h('div', { class: 'level-row' }, h('strong', {}, `Level ${number(level.level)}`), h('span', {}, `${number(level.xp)} / ${number(level.needed)} XP`)),
            h('div', { class: 'level-track', role: 'progressbar', 'aria-label': 'Progress to the next level', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(percent) }, h('div', { style: `width: ${percent}%` })),
            level.next && h('p', {}, `Next reward: @${level.next.role} at level ${number(level.next.level)}`),
            user.roles.length ? h('div', { class: 'tags' }, user.roles.map(r => h('span', { class: 'tag plain' }, h('span', { class: 'dot', style: `background: ${r.color === '#000000' ? '#94A3B8' : r.color}` }), r.name))) : null)),
        h('div', { class: 'status-grid' }, tile('Rank', level.rank && level.total ? `#${number(level.rank)}` : '–', `${number(level.total)} XP in total`), tile('Coins', short(coins.wallet + coins.bank), `${short(coins.bank)} in the bank`),
            tile('Invites', number(invites)), tile('Messages', number(sum(messages)), 'last 30 days'), tile('Voice time', time(sum(voice)), 'last 30 days')),
        h('div', { class: 'chart-grid' }, chart({ title: 'Your messages', dates, values: messages, color: COLORS.messages }), chart({ title: 'Your voice time', dates, values: voice, color: COLORS.voice, kind: 'time' })),
        h('div', { class: 'rank-grid' }, ranking('Your channels', channels, COLORS.messages, number, '# '), ranking('Your voice channels', voiceChannels, COLORS.voice, time, '🔊 ')),
        h('p', { class: 'page-note' }, '🔒 Only you can see this page.'));
    }

    // ===================== LADEN =====================
    const message = (icon, title, text, button) => root.replaceChildren(h('div', { class: 'dash-box' }, h('div', { class: 'big' }, icon), h('h2', { class: 'dash-title' }, title), h('p', {}, text), button));
    const login = () => {
        picker.hidden = true;
        message('🔐', 'Log in', isProfile ? 'Log in with Discord to see your level, coins and activity.' : 'Log in with Discord to see the statistics of your server.', h('a', { class: 'btn btn-primary', href: loginUrl() }, 'Login with Discord'));
    };
    const failed = (error, again) => (error.relogin ? login() : message('😕', 'That did not work', error.message, h('button', { class: 'btn btn-primary', type: 'button', onclick: again }, 'Try again')));
    async function open() {
        const id = picker.value;
        history.replaceState(null, '', `#${id}`);
        root.replaceChildren(h('div', { class: 'dash-loading' }, h('span', { class: 'spinner' }), ' Loading…'));
        try {
            const data = await api(isProfile ? `/api/profile?guild=${id}` : `/api/dashboard?guild=${id}&section=stats`);
            if (picker.value === id) (isProfile ? drawProfile(data) : drawStats(data.values));
        } catch (error) {
            if (picker.value === id) failed(error, open);
        }
    }
    async function start() {
        try {
            const guilds = (await api('/api/auth/guilds')).guilds.filter(g => g.hasBot && (isProfile || g.manage));
            if (!guilds.length) return message('🤷', 'No servers', isProfile ? 'You are not on a server with Akhi yet.' : 'You do not manage a server with Akhi yet.', h('a', { class: 'btn btn-primary', href: 'index.html' }, 'Back'));
            picker.replaceChildren(...guilds.map(g => h('option', { value: g.id }, g.name)));
            picker.hidden = false;
            const wanted = location.hash.slice(1);
            if (guilds.some(g => g.id === wanted)) picker.value = wanted;
            picker.addEventListener('change', open);
            return open();
        } catch (error) {
            return failed(error, start);
        }
    }
    if ((await me).loggedIn) start(); else login();
})();
