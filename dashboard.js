// Dashboard. Welche Bereiche und Felder es gibt, sagt der Bot. Neue Einstellungen erscheinen deshalb von selbst.
'use strict';
(async () => {
    const root = $('dash');
    const INVITE = document.querySelector('.nav-btn').href;
    const clone = value => JSON.parse(JSON.stringify(value));
    const spinner = text => h('div', { class: 'dash-loading' }, h('span', { class: 'spinner' }), ` ${text}`);
    const box = (icon, title, text, button) => h('div', { class: 'dash-box' }, h('div', { class: 'big' }, icon), h('h1', {}, title), h('p', {}, text), button);
    const link = (text, href) => h('a', { class: 'btn btn-primary', href }, text);
    const loginBox = () => box('🔐', 'Log in', 'Log in with Discord to see your servers. Akhi can only see your name and your server list.', link('Login with Discord', loginUrl()));

    if (!(await me).loggedIn) return root.replaceChildren(loginBox());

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
    const url = (guild, section, action) => `/api/dashboard?${new URLSearchParams({ guild, ...(section && { section }), ...(action && { action }) })}`;
    const showError = (target, error, retry) => target.replaceChildren(error.relogin ? loginBox()
        : box('😕', 'That did not work', error.message, h('button', { class: 'btn btn-primary', type: 'button', onclick: retry }, 'Try again')));

    // ===================== SPEICHERN-LEISTE =====================
    let page = null; // { values, saved, save, reset }
    const bar = h('div', { class: 'savebar' }, h('span', {}, 'You have unsaved changes'),
        h('button', { class: 'btn btn-secondary btn-small', type: 'button', onclick: () => page?.reset() }, 'Undo'),
        h('button', { class: 'btn btn-primary btn-small', type: 'button', onclick: () => page?.save() }, 'Save'));
    document.body.append(bar);
    const isDirty = () => Boolean(page) && JSON.stringify(page.values) !== page.saved;
    const changed = () => bar.classList.toggle('show', isDirty());
    addEventListener('beforeunload', event => { if (isDirty()) event.preventDefault(); });

    // ===================== FELDER =====================
    let server = null;
    const channelName = c => `${{ text: '#', category: '📁 ' }[c.kind] ?? '🔊 '}${c.name}`;
    const allowed = (field, c) => (field.kind === 'any' ? true : c.kind === (field.kind || 'text'));
    const fits = (field, r) => (field.give ? r.canGive : !r.managed);

    function channelOptions(field, skip = []) {
        const groups = new Map();
        for (const c of server.channels.filter(x => allowed(field, x) && !skip.includes(x.id))) {
            if (!groups.has(c.parent)) groups.set(c.parent, []);
            groups.get(c.parent).push(h('option', { value: c.id }, channelName(c)));
        }
        return [...groups].flatMap(([name, list]) => (name ? h('optgroup', { label: name }, list) : list));
    }
    const roleOptions = (field, skip = []) => server.roles.filter(r => fits(field, r) && !skip.includes(r.id)).map(r => h('option', { value: r.id }, `@${r.name}`));

    function dropdown(value, options, empty, set) {
        const el = h('select', { class: 'input', onchange: () => set(el.value || null) }, empty && h('option', { value: '' }, empty), options);
        // was gespeichert ist, aber nicht mehr angeboten wird, trotzdem zeigen
        if (value && ![...el.options].some(o => o.value === value)) {
            const known = server.roles.find(r => r.id === value) || server.channels.find(c => c.id === value);
            el.append(h('option', { value }, known ? known.name : 'Deleted, please choose again'));
        }
        el.value = value ?? '';
        return el;
    }

    // Auswahl mit mehreren Einträgen als Schildchen
    function tags(field, get, set, look, picker) {
        const el = h('div');
        const draw = () => {
            const list = get() || [];
            el.replaceChildren(h('div', { class: 'tags' }, list.map(id => {
                const { name, color } = look(id);
                return h('span', { class: 'tag' }, color && h('span', { class: 'dot', style: `background: ${color}` }), name,
                    h('button', { type: 'button', 'aria-label': `Remove ${name}`, onclick: () => { set(list.filter(x => x !== id)); draw(); } }, '✕'));
            })), picker(list, id => { if (id && !list.includes(id)) set([...list, id]); draw(); }));
        };
        draw();
        return el;
    }
    const choose = (options, text) => (list, add) => dropdown(null, options(list), text, add);
    function typeIn(field) {
        return (list, add) => {
            const input = h('input', { class: 'input', type: 'text', placeholder: field.type === 'users' ? 'User ID' : 'Type and press Add', maxlength: '60', inputmode: field.type === 'users' ? 'numeric' : 'text' });
            const submit = () => {
                const value = input.value.trim();
                if (field.type === 'users' && value && !/^\d{17,20}$/.test(value)) return toast('This is not a user ID. In Discord: long press on a person → Copy User ID.', true);
                return add(field.type === 'users' ? value : value.toLowerCase());
            };
            input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
            return h('div', { class: 'add-row' }, input, h('button', { class: 'btn btn-secondary btn-small', type: 'button', onclick: submit }, 'Add'));
        };
    }

    const CONTROLS = {
        toggle: (field, get, set) => {
            const input = h('input', { type: 'checkbox', 'aria-label': field.label, onchange: () => set(input.checked) });
            input.checked = Boolean(get());
            return h('label', { class: 'switch' }, input, h('span'));
        },
        number: (field, get, set) => {
            const input = h('input', { class: 'input input-number', type: 'number', inputmode: 'numeric', min: String(field.min), max: String(field.max), oninput: () => set(input.value === '' ? null : Number(input.value)) });
            input.value = get() ?? '';
            return input;
        },
        text: (field, get, set) => {
            const input = h(field.long ? 'textarea' : 'input', { class: 'input', maxlength: String(field.max), oninput: () => { set(input.value); if (picker && /^#[0-9a-f]{6}$/i.test(input.value)) picker.value = input.value; } });
            input.value = get() ?? '';
            const picker = field.color && h('input', { type: 'color', 'aria-label': `${field.label}: choose`, oninput: () => { input.value = picker.value; set(picker.value); } });
            if (!picker) return input;
            picker.value = /^#[0-9a-f]{6}$/i.test(input.value) ? input.value : '#5865f2';
            return h('div', { class: 'color-row' }, picker, input);
        },
        select: (field, get, set) => dropdown(get(), field.options.map(o => h('option', { value: o.value }, o.label)), null, set),
        channel: (field, get, set) => dropdown(get(), channelOptions(field), field.required ? 'Choose a channel…' : 'None', set),
        role: (field, get, set) => dropdown(get(), roleOptions(field), field.required ? 'Choose a role…' : 'None', set),
        channels: (field, get, set) => tags(field, get, set, id => ({ name: channelName(server.channels.find(c => c.id === id) || { kind: 'text', name: 'deleted' }) }), choose(list => channelOptions(field, list), 'Add a channel…')),
        roles: (field, get, set) => tags(field, get, set, id => { const r = server.roles.find(x => x.id === id); return { name: r?.name || 'deleted role', color: r?.color || '#64748B' }; }, choose(list => roleOptions(field, list), 'Add a role…')),
        multi: (field, get, set) => tags(field, get, set, id => ({ name: field.options.find(o => o.value === id)?.label || id }),
            choose(list => field.options.filter(o => !list.includes(o.value)).map(o => h('option', { value: o.value }, o.label)), 'Add…')),
        users: (field, get, set) => tags(field, get, set, id => ({ name: id }), typeIn(field)),
        words: (field, get, set) => tags(field, get, set, word => ({ name: word }), typeIn(field)),
        rules: (field, get) => h('div', { class: 'rows' }, field.rows.map(row => {
            const values = get()[row.key];
            const [first, ...rest] = row.fields;
            return h('div', { class: 'row-card' }, h('div', { class: 'row-head' }, row.label, control(first, values)), rest.length ? h('div', { class: 'row-fields' }, rest.map(f => small(f, values))) : null);
        })),
        list: (field, get, set) => {
            const el = h('div', { class: 'rows' });
            const draw = () => {
                const list = get();
                el.replaceChildren(...list.map((values, index) => h('div', { class: 'row-card' },
                    h('div', { class: 'row-head' }, `${index + 1}.`, h('button', { class: 'row-remove', type: 'button', onclick: () => { set(list.filter(v => v !== values)); draw(); } }, 'Remove')),
                    h('div', { class: 'row-fields' }, field.fields.filter(f => !f.hidden).map(f => small(f, values))))),
                list.length < field.max ? h('div', {}, h('button', { class: 'btn btn-secondary btn-small', type: 'button', onclick: () => { set([...list, { ...empty(field.fields), ...field.add }]); draw(); } }, '+ Add')) : '');
            };
            draw();
            return el;
        }
    };
    const EMPTY = { toggle: () => false, number: f => f.min, text: () => '', select: f => f.options[0].value, channel: () => null, role: () => null };
    const empty = fields => Object.fromEntries(fields.map(f => [f.key, EMPTY[f.type] ? EMPTY[f.type](f) : []]));
    const control = (field, values) => CONTROLS[field.type](field, () => values[field.key], value => { values[field.key] = value; changed(); });
    const label = field => h('span', { class: 'field-label' }, field.label, field.hint && h('span', { class: 'field-hint' }, field.hint));
    const small = (field, values) => h('div', { class: field.long || ['words', 'roles', 'channels'].includes(field.type) ? 'wide' : '' }, label(field), control(field, values));
    function fieldCard(field, values) {
        if (!CONTROLS[field.type]) return null; // der Bot ist neuer als die Seite
        if (field.type === 'toggle') return h('div', { class: 'field' }, h('div', { class: 'field-row' }, label(field), control(field, values)));
        return h('div', { class: 'field' }, label(field), h('div', { class: 'control' }, control(field, values)));
    }

    // ===================== SEITEN =====================
    const icon = g => (g.icon ? h('img', { class: 'guild-icon', src: g.icon, alt: '' }) : h('span', { class: 'guild-icon' }, g.name.split(/\s+/).map(w => [...w][0]).join('').slice(0, 2).toUpperCase()));
    const state = s => h('span', { class: `state${s.broken ? ' broken' : s.on ? ' on' : ''}`, title: s.broken ? 'Not available' : s.on === null ? '' : s.on ? 'On' : 'Off', hidden: s.on === null && !s.broken });

    async function showServers() {
        root.replaceChildren(spinner('Loading your servers…'));
        try {
            const { guilds } = await api('/api/auth/guilds');
            const card = g => h('a', { class: `guild-card${g.hasBot ? '' : ' off'}`, href: g.hasBot ? `#${g.id}` : `${INVITE}&guild_id=${g.id}&disable_guild_select=true` }, icon(g),
                h('div', { class: 'guild-text' }, h('strong', {}, g.name), h('span', {}, g.hasBot ? `${g.members?.toLocaleString('en')} members` : '+ Add Akhi')));
            const [ready, others] = [guilds.filter(g => g.hasBot), guilds.filter(g => !g.hasBot)];
            root.replaceChildren(h('h1', { class: 'dash-title' }, 'Your servers'), h('p', { class: 'dash-sub' }, 'Choose the server you want to set up. You see servers where you are an administrator.'),
                ready.length ? h('div', { class: 'guild-grid' }, ready.map(card)) : '',
                others.length ? h('h2', { class: 'group-title' }, 'Akhi is not here yet') : '', others.length ? h('div', { class: 'guild-grid' }, others.map(card)) : '',
                guilds.length ? '' : box('🤷', 'No servers', 'You are not an administrator on any server.', link('Back', '/')));
        } catch (error) {
            showError(root, error, showServers);
        }
    }

    let sections = [];
    let main = null;
    function frame(current) {
        const groups = [...new Set(sections.map(s => s.group))];
        const jump = h('select', { class: 'input side-select', 'aria-label': 'Go to', onchange: () => { const to = jump.value; jump.value = current || ''; location.hash = to ? `${server.id}/${to}` : server.id; } },
            h('option', { value: '' }, '🏠 Overview'), groups.map(g => h('optgroup', { label: g }, sections.filter(s => s.group === g).map(s => h('option', { value: s.id }, `${s.icon} ${s.title}`)))));
        jump.value = current || '';
        main = h('section', { class: 'dash-main' });
        const side = h('aside', { class: 'side' }, h('div', { class: 'side-guild' }, icon(server), h('div', { class: 'guild-text' }, h('strong', {}, server.name), h('a', { href: '#' }, '← All servers'))), jump,
            h('nav', { class: 'side-list' }, h('a', { class: `side-link${current ? '' : ' active'}`, href: `#${server.id}` }, '🏠 Overview'),
                groups.map(g => [h('div', { class: 'group-title' }, g), sections.filter(s => s.group === g).map(s =>
                    h('a', { class: `side-link${s.id === current ? ' active' : ''}`, href: `#${server.id}/${s.id}` }, `${s.icon} ${s.title}`, state(s)))]).flat(2)));
        const top = document.querySelector('.side')?.scrollTop || 0;
        root.replaceChildren(h('div', { class: 'dash-layout' }, side, main));
        side.scrollTop = top;
        // den gewählten Bereich im Menü sichtbar halten
        const link = side.querySelector('.side-link.active');
        if (link.offsetTop + link.offsetHeight > side.scrollTop + side.clientHeight || link.offsetTop < side.scrollTop) side.scrollTop = link.offsetTop - side.clientHeight / 2;
    }

    function showOverview() {
        frame(null);
        main.append(h('h1', { class: 'dash-title' }, server.name), h('p', { class: 'dash-sub' }, `${server.members.toLocaleString('en')} members. Choose what you want to set up.`),
            server.missing.length ? h('div', { class: 'note warn' }, `⚠️ Akhi is missing permissions: ${server.missing.join(', ')}. Some functions will not work.`) : '',
            ...[...new Set(sections.map(s => s.group))].flatMap(g => [h('h2', { class: 'group-title' }, g), h('div', { class: 'tile-grid' }, sections.filter(s => s.group === g).map(s =>
                h('a', { class: 'tile', href: `#${server.id}/${s.id}` }, h('div', { class: 'tile-head' }, h('span', {}, s.icon), s.title, state(s)), h('p', {}, s.about))))]));
    }

    async function showSection(id) {
        frame(id);
        const target = main;
        target.append(spinner('Loading…'));
        try {
            const data = await api(url(server.id, id));
            if (target === main) drawSection(id, data);
        } catch (error) {
            if (target === main) showError(target, error, () => showSection(id));
        }
    }

    function drawSection(id, data) {
        const target = main;
        const fields = data.fields.map(f => ({ ...f }));
        page = { values: clone(data.values), saved: JSON.stringify(data.values) };
        const mine = page;
        const form = h('fieldset', { class: 'form', disabled: Boolean(data.locked) });
        const drawFields = () => form.replaceChildren(...fields.map(f => fieldCard(f, mine.values)).filter(Boolean));
        page.reset = () => { mine.values = JSON.parse(mine.saved); drawFields(); changed(); };

        // Speichern und Knöpfe: sperren, senden, neu zeichnen
        async function submit(action, values) {
            if (target.dataset.busy) return;
            target.dataset.busy = '1';
            const buttons = [...target.querySelectorAll('.actions button'), ...bar.querySelectorAll('button')];
            form.disabled = true;
            buttons.forEach(b => { b.disabled = true; });
            try {
                const result = await api(url(server.id, id, action), values);
                toast(`✓ ${result.note}`);
                if (target !== main) return;
                await refresh();
                if (target !== main) return;
                frame(id);
                drawSection(id, result);
            } catch (error) {
                toast(error.message, true);
                form.disabled = Boolean(data.locked);
            } finally {
                buttons.forEach(b => { b.disabled = false; });
                delete target.dataset.busy;
            }
        }
        page.save = () => submit(null, mine.values);
        drawFields();

        const actions = data.actions.map(a => {
            const values = empty(a.fields);
            const run = () => {
                if (isDirty() && !confirm('You have unsaved changes. They will be lost. Continue?')) return;
                if (a.confirm && !confirm(a.confirm)) return;
                submit(a.id, values);
            };
            return h('div', { class: 'field' }, a.fields.length ? h('div', { class: 'row-fields', style: 'margin: 0 0 1rem' }, a.fields.map(f => small(f, values))) : null,
                h('div', { class: 'action-foot' }, h('p', {}, a.about || ''), h('button', { class: `btn btn-small ${a.danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', disabled: Boolean(data.locked), onclick: run }, a.label)));
        });
        target.replaceChildren(h('h1', { class: 'dash-title' }, `${data.icon} ${data.title}`), h('p', { class: 'dash-sub' }, data.about),
            data.locked ? h('div', { class: 'note bad' }, `🔒 ${data.locked}`) : '', data.hint ? h('div', { class: 'note' }, `💡 ${data.hint}`) : '', form, actions.length ? h('div', { class: 'actions' }, actions) : '');
        changed();
    }

    async function refresh() {
        const data = await api(url(server.id));
        ({ server, sections } = data);
    }

    // ===================== ADRESSE: #server/bereich =====================
    let shown = location.hash;
    async function go() {
        if (isDirty() && location.hash !== shown && !confirm('You have unsaved changes. They will be lost. Continue?')) return history.replaceState(null, '', shown || '#');
        shown = location.hash;
        page = null;
        changed();
        scrollTo(0, 0);
        const [guild, section] = location.hash.slice(1).split('/');
        if (!/^\d{17,20}$/.test(guild)) return showServers();
        if (server?.id !== guild) {
            root.replaceChildren(spinner('Loading…'));
            try {
                const data = await api(url(guild));
                if (shown !== location.hash) return;
                ({ server, sections } = data);
            } catch (error) {
                server = null;
                return showError(root, error, go);
            }
        }
        const own = sections.find(s => s.id === section)?.page; // Bereich mit eigener Seite
        if (/^[a-z]+$/.test(own || '')) return location.replace(`${own}.html#${guild}`);
        return sections.some(s => s.id === section) ? showSection(section) : showOverview();
    }
    addEventListener('hashchange', go);
    go();
})();
