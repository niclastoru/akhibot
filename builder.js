// Message Builder: Embeds und Container bauen. Heraus kommt dasselbe Format wie bei den Befehlen !embed und !ce.
'use strict';
(async () => {
    const [form, preview, sendBox, tabs, note] = ['form', 'preview', 'sendBox', 'tabs', 'note'].map($);
    const user = (await me).user || null;
    const VARIABLES = {
        '{user.mention}': '@Alex', '{user}': 'alex', '{user.display_name}': 'Alex', '{user.avatar}': user?.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png',
        '{user.join_position_suffix}': '1285th', '{guild.name}': 'Your Server', '{guild.count}': '1285', '{guild.icon}': 'https://cdn.discordapp.com/embed/avatars/1.png'
    };
    if (user) Object.assign(VARIABLES, { '{user.mention}': `@${user.name}`, '{user}': user.username, '{user.display_name}': user.name });
    const fill = text => text.replace(/\{[a-z_.]+\}/g, all => VARIABLES[all] ?? all);

    // ===================== VORLAGEN =====================
    const EMBED = { content: '', color: '#7c3aed', author: '', authorIcon: '', title: '', url: '', description: '', thumbnail: '', image: '', fields: [], footer: '', footerIcon: '', timestamp: false, buttons: [] };
    const BOX = { above: '', color: '#7c3aed', blocks: [] };
    const TEMPLATES = {
        embed: {
            Welcome: { title: 'Welcome to {guild.name}!', description: 'Hey {user.mention}, you are our **{user.join_position_suffix}** member.\nHave fun and read the rules! 💜', thumbnail: '{user.avatar}', footer: '{guild.count} members', timestamp: true },
            Rules: { title: '📜 Rules', description: 'Please follow these rules so everyone has a good time.', fields: [{ name: '1. Be kind', value: 'No insults, no hate.', inline: false }, { name: '2. No spam', value: 'No advertising and no mass pings.', inline: false }, { name: '3. Listen to the team', value: 'Problems? Open a ticket.', inline: false }] },
            Announcement: { title: '📢 News', description: '**What is new?**\n- First point\n- Second point', footer: 'Your team' }
        },
        ce: {
            Welcome: { above: '{user.mention}', blocks: [{ type: 'text', text: '## Welcome to {guild.name}!\nHey {user.display_name}, you are our **{user.join_position_suffix}** member.', image: '{user.avatar}' }, { type: 'line' }, { type: 'footer', text: '{guild.count} members' }] },
            Rules: { blocks: [{ type: 'title', text: '📜 Rules' }, { type: 'text', text: '**1.** Be kind\n**2.** No spam\n**3.** Listen to the team', image: '' }, { type: 'line' }, { type: 'footer', text: 'Problems? Open a ticket.' }] },
            Announcement: { blocks: [{ type: 'title', text: '📢 News' }, { type: 'text', text: '- First point\n- Second point', image: '' }] }
        }
    };
    const fresh = type => ({ type, ...structuredClone(type === 'embed' ? EMBED : BOX) });
    const template = (type, name) => ({ ...fresh(type), ...structuredClone(TEMPLATES[type][name]) });

    // ===================== ENTWURF (bleibt im Browser gespeichert) =====================
    const KEY = 'akhi_builder';
    let drafts = { embed: template('embed', 'Welcome'), ce: template('ce', 'Welcome') };
    let type = 'embed';
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (saved?.drafts) {
            drafts = { embed: { ...fresh('embed'), ...saved.drafts.embed }, ce: { ...fresh('ce'), ...saved.drafts.ce } };
            if (saved.type === 'ce') type = 'ce';
        }
    } catch { /* kein oder alter Entwurf */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ drafts, type })); } catch { /* Speicher ist gesperrt */ } };

    // ===================== CODE ERZEUGEN UND LESEN =====================
    // $v und && trennen die Teile. Stehen sie im Text, kommt ein unsichtbares Zeichen dazwischen.
    const safe = text => text.trim().replace(/\$v/g, '$\u200bv').replace(/&&/g, '&\u200b&');
    const unsafe = text => text.replace(/\$\u200bv/g, '$v').replace(/&\u200b&/g, '&&');
    const line = (key, ...parts) => `{${key}: ${parts.map(safe).join(' && ')}}`;
    const buttonLine = b => line('button', 'link', b.label, b.url);

    function toCode(d) {
        const out = [];
        if (d.type === 'embed') {
            const icon = (key, text, link) => text.trim() && out.push(link.trim() ? line(key, text, link) : line(key, text));
            const simple = key => d[key].trim() && out.push(line(key, d[key]));
            out.push('{embed}');
            ['content', 'color'].forEach(simple);
            icon('author', d.author, d.authorIcon);
            ['title', 'url', 'description', 'thumbnail'].forEach(simple);
            for (const f of d.fields) out.push(f.inline ? line('field', f.name, f.value, 'inline') : line('field', f.name, f.value));
            simple('image');
            icon('footer', d.footer, d.footerIcon);
            if (d.timestamp) out.push('{timestamp}');
            out.push(...d.buttons.map(buttonLine));
        } else {
            out.push('{components}');
            if (d.above.trim()) out.push(line('text', d.above));
            out.push(d.color ? line('container', d.color) : '{container}');
            for (const b of d.blocks) {
                if (b.type === 'line') out.push('{separator}');
                else if (b.type === 'button') out.push(buttonLine(b));
                else if (b.type === 'image') out.push(line('image', b.url));
                else if (b.type === 'text' && b.image.trim()) out.push(line('section', b.text), line('accessory', 'thumbnail', b.image));
                else out.push(line(b.type, b.text));
            }
        }
        return [...out, '{end}'].join('$v');
    }

    function fromCode(code) {
        const clean = code.trim().replace(/^```\w*\n?|\n?```$/g, '').replace(/^\S*?(embed|eb|embedbuilder|ce|container)\s+(<#\d+>\s*)?(?=\{)/i, '').trim();
        const parts = clean.split('$v').map(p => p.trim()).filter(Boolean);
        const kind = { '{embed}': 'embed', '{components}': 'ce' }[parts.shift()?.toLowerCase()];
        if (!kind) throw new Error('This is not a code from Akhi. It starts with {embed} or {components}.');
        const d = { ...fresh(kind), color: '' };
        let inside = false;
        for (const part of parts) {
            if (!part.startsWith('{') || !part.endsWith('}')) throw new Error(`This part is broken: ${part.slice(0, 40)}`);
            const [, key, raw = ''] = /^\{\s*(\w+)\s*(?::([\s\S]*))?\}$/.exec(part) || [];
            const value = unsafe(raw.trim());
            const args = raw.split('&&').map(a => unsafe(a.trim()));
            const kindAt = args.length > 2 ? args.findIndex(a => a.toLowerCase() === 'link') : -1;
            const link = args.filter((a, i) => i !== kindAt);
            const name = key?.toLowerCase();
            if (name === 'end') break;
            if (name === 'button') (kind === 'embed' ? d.buttons : d.blocks).push({ ...(kind === 'ce' && { type: 'button' }), label: link[0] || '', url: link[1] || '' });
            else if (kind === 'embed') {
                if (name === 'field') d.fields.push({ name: args[0], value: args[1] || '', inline: args[2]?.toLowerCase() === 'inline' });
                else if (name === 'author' || name === 'footer') { d[name] = args[0]; d[`${name}Icon`] = args[1] || ''; }
                else if (name === 'timestamp') d.timestamp = value.toLowerCase() !== 'no';
                else if (typeof d[name] === 'string' && name !== 'type') d[name] = value;
                else throw new Error(`Unknown part: ${key || part.slice(0, 40)}`);
            } else if (name === 'container') { d.color = value; inside = true; }
            else if (name === 'text' && !inside && parts.some(p => /^\{container/i.test(p))) d.above += (d.above ? '\n' : '') + value;
            else if (name === 'color') d.color = value;
            else if (name === 'separator') d.blocks.push({ type: 'line' });
            else if (name === 'image' || name === 'media') d.blocks.push({ type: 'image', url: value });
            else if (name === 'text' || name === 'section') d.blocks.push({ type: 'text', text: value, image: '' });
            else if (name === 'title' || name === 'footer') d.blocks.push({ type: name, text: value });
            else if (name === 'accessory' && d.blocks.at(-1)?.type === 'text') d.blocks.at(-1).image = args[1] || '';
            else throw new Error(`Unknown part: ${key || part.slice(0, 40)}`);
        }
        if (d.color && !/^#/.test(d.color)) d.color = `#${d.color}`;
        return d;
    }

    // ===================== PRÜFEN (Grenzen von Discord) =====================
    const isLink = value => /^https?:\/\/[^\s]+\.[^\s]+$/.test(fill(value.trim()));
    function check(d) {
        const errors = [];
        const text = (name, value, max, needed) => {
            const size = fill(value.trim()).length;
            if (needed && !size) errors.push(`${name} is empty.`);
            if (size > max) errors.push(`${name} is too long (${size} of ${max} characters).`);
            return size;
        };
        const link = (name, value, needed) => { if ((needed || value.trim()) && !isLink(value)) errors.push(`${name} must be a link that starts with https://`); };
        const buttons = list => list.forEach((b, i) => { text(`Button ${i + 1}: text`, b.label, 80, true); link(`Button ${i + 1}`, b.url, true); });
        if (d.color && !/^#[0-9a-f]{6}$/i.test(d.color)) errors.push('The color must look like #7C3AED.');
        let total = 0;
        if (d.type === 'embed') {
            text('Text above the embed', d.content, 2000);
            total = text('Author', d.author, 256) + text('Title', d.title, 256) + text('Text', d.description, 4096) + text('Footer', d.footer, 2048);
            d.fields.forEach((f, i) => { total += text(`Field ${i + 1}: title`, f.name, 256, true) + text(`Field ${i + 1}: text`, f.value, 1024, true); });
            for (const [name, key] of [['Author picture', 'authorIcon'], ['Title link', 'url'], ['Small picture', 'thumbnail'], ['Big picture', 'image'], ['Footer picture', 'footerIcon']]) link(name, d[key]);
            if (d.url.trim() && !d.title.trim()) errors.push('A title link needs a title.');
            if (!total && !d.thumbnail.trim() && !d.image.trim()) errors.push('The embed is empty. Write a title or a text.');
            if (total > 6000) errors.push(`The embed is too long (${total} of 6000 characters).`);
            buttons(d.buttons);
        } else {
            total = text('Text above the box', d.above, 4000);
            const count = d.blocks.reduce((sum, b) => sum + (b.type === 'text' && b.image.trim() ? 3 : 1), 1 + Boolean(d.above.trim())) + d.blocks.filter(b => b.type === 'button' || b.type === 'image').length;
            d.blocks.forEach((b, i) => {
                const name = `Block ${i + 1}`;
                if (b.type === 'image') link(`${name} (picture)`, b.url, true);
                else if (b.type === 'button') { text(`${name} (button text)`, b.label, 80, true); link(`${name} (button)`, b.url, true); }
                else if (b.type !== 'line') total += text(name, b.text, 4000, true);
                if (b.type === 'text') link(`${name} (picture)`, b.image);
            });
            if (!d.blocks.length) errors.push('The container is empty. Add a block.');
            if (total > 4000) errors.push(`The container is too long (${total} of 4000 characters).`);
            if (count > 40) errors.push('Too many blocks for one message. Please remove some.');
        }
        return { errors, total, max: d.type === 'embed' ? 6000 : 4000 };
    }

    // ===================== VORSCHAU =====================
    const INLINE = /(`[^`\n]+`)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|\|\|([\s\S]+?)\|\||\*([^*\n]+)\*|(?<!\w)_([^_\n]+)_(?!\w)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)|<(a?):(\w+):(\d+)>|<(@&|@!?|#)(\d+)>|(@everyone|@here)|<t:(\d+)(?::\w)?>/;
    const nameOf = (sign, id) => (sign === '#' ? `#${server?.channels.find(c => c.id === id)?.name || 'channel'}` : sign === '@&' ? `@${server?.roles.find(r => r.id === id)?.name || 'role'}` : '@user');
    const mention = text => h('span', { class: 'dc-mention' }, text);
    const outside = (href, ...text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...text);
    function inline(text) {
        const out = [];
        for (let m; (m = INLINE.exec(text)); text = text.slice(m.index + m[0].length)) {
            out.push(text.slice(0, m.index));
            if (m[1]) out.push(h('code', {}, m[1].slice(1, -1)));
            else if (m[2]) out.push(h('strong', {}, inline(m[2])));
            else if (m[3]) out.push(h('u', {}, inline(m[3])));
            else if (m[4]) out.push(h('s', {}, inline(m[4])));
            else if (m[5]) out.push(h('span', { class: 'dc-spoiler' }, inline(m[5])));
            else if (m[6] || m[7]) out.push(h('em', {}, inline(m[6] || m[7])));
            else if (m[8]) out.push(outside(m[9], inline(m[8])));
            else if (m[10]) out.push(outside(m[10], m[10]));
            else if (m[12]) out.push(h('img', { class: 'dc-emoji', src: `https://cdn.discordapp.com/emojis/${m[13]}.${m[11] ? 'gif' : 'png'}`, alt: `:${m[12]}:` }));
            else if (m[14]) out.push(mention(nameOf(m[14].replace('!', ''), m[15])));
            else if (m[16]) out.push(mention(m[16]));
            else out.push(mention(new Date(m[17] * 1000).toLocaleString()));
        }
        return [...out, text].filter(Boolean);
    }
    // plain: Titel und Feldnamen kennen keine Überschriften und Listen
    function markdown(source, plain) {
        const names = ['{user.mention}', VARIABLES['{user.mention}']];
        const rich = text => text.split(names[0]).flatMap((part, i) => [i ? mention(names[1]) : null, ...inline(fill(part))]);
        if (plain) return rich(source);
        return source.split(/(```[\s\S]*?```)/).flatMap(part => {
            if (/^```[\s\S]*```$/.test(part) && part.length > 6) return h('pre', {}, part.slice(3, -3).replace(/^\w*\n/, ''));
            const out = [];
            let normal = [];
            const flush = () => { if (normal.length) out.push(h('div', { class: 'dc-text' }, rich(normal.join('\n')))); normal = []; };
            for (const row of part.replace(/^\n|\n$/g, '').split('\n')) {
                const m = /^(#{1,3}|-#|>|[-*]) +(.+)$/.exec(row);
                if (!m) { normal.push(row); continue; }
                flush();
                const kind = { '#': 'h1', '##': 'h2', '###': 'h3', '-#': 'small', '>': 'quote' }[m[1]] || 'item';
                out.push(h('div', { class: `dc-${kind}` }, rich(m[2])));
            }
            flush();
            return out;
        });
    }
    const picture = (link, className) => (isLink(link) ? h('img', { class: className, src: fill(link.trim()).replace(/^http:/, 'https:'), alt: '', onerror: event => event.target.classList.add('dc-broken') }) : null);
    const buttonRow = list => (list.length ? h('div', { class: 'dc-buttons' }, list.map(b => h('span', { class: 'dc-button' }, fill(b.label) || 'Button', ' ↗'))) : null);

    function drawEmbed(d) {
        const fields = d.fields.map(f => h('div', { class: f.inline ? 'dc-field inline' : 'dc-field' }, h('strong', {}, markdown(f.name, true)), markdown(f.value)));
        const footer = [fill(d.footer), d.timestamp && 'Today at 12:00'].filter(Boolean).join(' • ');
        return [d.content.trim() && h('div', {}, markdown(d.content)), h('div', { class: 'dc-embed', style: `border-color: ${d.color || '#1E1F22'}` },
            h('div', { class: 'dc-embed-main' }, h('div', { class: 'dc-embed-text' },
                d.author.trim() && h('div', { class: 'dc-author' }, picture(d.authorIcon, 'dc-icon'), fill(d.author)),
                d.title.trim() && h('div', { class: `dc-title${d.url.trim() ? ' link' : ''}` }, markdown(d.title, true)),
                d.description.trim() && h('div', {}, markdown(d.description)),
                fields.length ? h('div', { class: 'dc-fields' }, fields) : null), picture(d.thumbnail, 'dc-thumb')),
            picture(d.image, 'dc-image'), footer && h('div', { class: 'dc-footer' }, picture(d.footerIcon, 'dc-icon'), footer)), buttonRow(d.buttons)];
    }
    function drawContainer(d) {
        const out = [];
        let group = null; // Bilder und Knöpfe nebeneinander, wie bei Discord
        for (const b of d.blocks) {
            if (group && group.type !== b.type) group = null;
            if (b.type === 'image' || b.type === 'button') {
                if (!group) out.push(group = { type: b.type, list: [] });
                group.list.push(b);
            } else out.push(b);
        }
        const text = b => h('div', { class: 'dc-block' }, markdown(b.type === 'title' ? `## ${b.text}` : b.type === 'footer' ? `-# ${b.text}` : b.text));
        return [d.above.trim() && h('div', {}, markdown(d.above)), h('div', { class: 'dc-container', style: d.color ? `border-left-color: ${d.color}` : 'border-left-width: 1px' }, out.map(b => {
            if (b.type === 'line') return h('hr');
            if (b.type === 'button') return buttonRow(b.list);
            if (b.type === 'image') return h('div', { class: b.list.length > 1 ? 'dc-gallery many' : 'dc-gallery' }, b.list.map(x => picture(x.url, 'dc-image')));
            return b.image ? h('div', { class: 'dc-embed-main' }, text(b), picture(b.image, 'dc-thumb')) : text(b);
        }))];
    }

    let problems = [];
    function changed() {
        const d = drafts[type];
        preview.replaceChildren(...(type === 'embed' ? drawEmbed(d) : drawContainer(d)).filter(Boolean));
        const { errors, total, max } = check(d);
        problems = errors;
        $('counter').textContent = `${total} / ${max}`;
        note.hidden = !errors.length;
        note.textContent = errors.length ? `⚠️ ${errors[0]}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}` : '';
        save();
    }

    // ===================== FORMULAR =====================
    let focused = null; // hier landen die Platzhalter
    form.addEventListener('focusin', event => { if (event.target.matches('[data-text]')) focused = event.target; });
    const label = (text, hint) => h('span', { class: 'field-label' }, text, hint && h('span', { class: 'field-hint' }, hint));
    function input(target, key, name, { long, hint, placeholder, wide } = {}) {
        const el = h(long ? 'textarea' : 'input', { class: 'input', placeholder, 'data-text': '', 'aria-label': name, oninput: () => { target[key] = el.value; changed(); } });
        el.value = target[key];
        return h('label', { class: long || wide ? 'wide' : '' }, label(name, hint), el);
    }
    const LINK = { placeholder: 'https://…' };
    function toggle(target, key, name) {
        const el = h('input', { type: 'checkbox', 'aria-label': name, onchange: () => { target[key] = el.checked; changed(); } });
        el.checked = target[key];
        return h('div', { class: 'field-row' }, label(name), h('span', { class: 'switch' }, el, h('span')));
    }
    function colorField(d) {
        const text = h('input', { class: 'input', maxlength: '7', placeholder: 'No color', 'aria-label': 'Color code', oninput: () => { d.color = text.value.trim(); if (/^#[0-9a-f]{6}$/i.test(d.color)) picker.value = d.color; changed(); } });
        const picker = h('input', { type: 'color', 'aria-label': 'Choose a color', oninput: () => { d.color = text.value = picker.value; changed(); } });
        text.value = d.color;
        picker.value = /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#7c3aed';
        return h('div', {}, label('Color'), h('div', { class: 'color-row' }, picker, text));
    }
    const card = (title, ...rows) => h('div', { class: 'field' }, title && h('span', { class: 'field-label' }, title), h('div', { class: 'row-fields' }, rows));
    // Liste mit Hoch, Runter und Entfernen
    const small = (text, name, onclick, disabled) => h('button', { class: 'icon-btn', type: 'button', 'aria-label': name, title: name, disabled: Boolean(disabled), onclick }, text);
    function rows(list, draw) {
        const swap = (i, j) => { [list[i], list[j]] = [list[j], list[i]]; render(); };
        return list.map((item, i) => {
            const [title, ...fields] = draw(item, i);
            return h('div', { class: 'row-card' }, h('div', { class: 'row-head' }, title, h('span', { class: 'icon-row' },
                small('↑', 'Move up', () => swap(i, i - 1), !i), small('↓', 'Move down', () => swap(i, i + 1), i === list.length - 1),
                small('✕', 'Remove', () => { list.splice(i, 1); render(); }))), fields.length ? h('div', { class: 'row-fields' }, fields) : null);
        });
    }
    const add = (text, list, max, item) => h('button', { class: 'btn btn-secondary btn-small', type: 'button', disabled: list.length >= max, onclick: () => { list.push(item()); render(); } }, text);

    function embedForm(d) {
        return [
            card(null, colorField(d), input(d, 'content', 'Text above the embed', { hint: 'Optional, for example a mention', wide: true })),
            card('Top', input(d, 'author', 'Author'), input(d, 'authorIcon', 'Author picture', LINK), input(d, 'title', 'Title'), input(d, 'url', 'Title link', LINK), input(d, 'description', 'Text', { long: true })),
            card('Pictures', input(d, 'thumbnail', 'Small picture (right)', LINK), input(d, 'image', 'Big picture (bottom)', LINK)),
            h('div', { class: 'field' }, label('Fields', 'Small blocks with a title and text'), h('div', { class: 'rows control' },
                rows(d.fields, (f, i) => [`Field ${i + 1}`, input(f, 'name', 'Title', { wide: true }), input(f, 'value', 'Text', { long: true }), toggle(f, 'inline', 'Next to each other')]),
                h('div', {}, add('+ Field', d.fields, 25, () => ({ name: '', value: '', inline: false }))))),
            card('Bottom', input(d, 'footer', 'Footer'), input(d, 'footerIcon', 'Footer picture', LINK), toggle(d, 'timestamp', 'Show the time')),
            h('div', { class: 'field' }, label('Buttons', 'They open a website'), h('div', { class: 'rows control' },
                rows(d.buttons, (b, i) => [`Button ${i + 1}`, input(b, 'label', 'Text'), input(b, 'url', 'Link', LINK)]),
                h('div', {}, add('+ Button', d.buttons, 25, () => ({ label: '', url: '' })))))];
    }
    const BLOCKS = {
        title: ['🔠 Title', () => ({ text: '' }), b => [input(b, 'text', 'Title', { wide: true })]],
        text: ['📝 Text', () => ({ text: '', image: '' }), b => [input(b, 'text', 'Text', { long: true }), input(b, 'image', 'Small picture (right)', { ...LINK, wide: true })]],
        image: ['🖼️ Picture', () => ({ url: '' }), b => [input(b, 'url', 'Link to the picture', { ...LINK, wide: true })]],
        button: ['🔗 Button', () => ({ label: '', url: '' }), b => [input(b, 'label', 'Text'), input(b, 'url', 'Link', LINK)]],
        line: ['➖ Line', () => ({}), () => []],
        footer: ['🔻 Small text', () => ({ text: '' }), b => [input(b, 'text', 'Small text', { wide: true })]]
    };
    function containerForm(d) {
        return [
            card(null, colorField(d), input(d, 'above', 'Text above the box', { hint: 'Optional, for example a mention', wide: true })),
            h('div', { class: 'field' }, label('Blocks', 'Pictures or buttons one after another are shown together'), h('div', { class: 'rows control' },
                rows(d.blocks, b => [BLOCKS[b.type][0], ...BLOCKS[b.type][2](b)]),
                h('div', { class: 'add-blocks' }, Object.entries(BLOCKS).map(([key, [name, make]]) => add(`+ ${name}`, d.blocks, 40, () => ({ type: key, ...make() }))))))];
    }
    function render() {
        focused = null;
        form.replaceChildren(...(type === 'embed' ? embedForm : containerForm)(drafts[type]));
        for (const button of tabs.children) {
            button.classList.toggle('active', button.dataset.type === type);
            button.setAttribute('aria-pressed', button.dataset.type === type);
        }
        changed();
    }
    for (const button of tabs.children) button.addEventListener('click', () => { type = button.dataset.type; render(); });

    // ===================== WERKZEUGE =====================
    const pick = $('template');
    pick.addEventListener('change', () => {
        const name = pick.value;
        pick.value = '';
        if (!confirm('This replaces what you have written here. Continue?')) return;
        drafts[type] = name === 'empty' ? fresh(type) : template(type, name);
        render();
    });
    $('import').addEventListener('click', () => {
        const code = prompt('Paste a code that starts with {embed} or {components}:');
        if (code) load(() => fromCode(code));
    });
    function load(read) {
        try {
            const d = read();
            drafts[d.type] = d;
            type = d.type;
            render();
            toast('✓ Loaded.');
        } catch (error) {
            toast(error.message, true);
        }
    }
    $('copy').addEventListener('click', async () => {
        if (problems.length) return toast(problems[0], true);
        const command = `!${type} ${toCode(drafts[type])}`;
        try {
            await navigator.clipboard.writeText(command);
            toast(command.length > 2000 ? 'Copied, but it is too long for a Discord message. Please use Send here.' : '✓ Copied. Paste it in Discord.', command.length > 2000);
        } catch {
            prompt('Copy this command:', command);
        }
    });
    $('variables').append(...Object.keys(VARIABLES).map(name => h('button', {
        class: 'var-chip', type: 'button', title: `Example: ${VARIABLES[name]}`,
        onmousedown: event => event.preventDefault(), // Cursor im Textfeld behalten
        onclick: () => {
            if (!focused?.isConnected) return toast('Tap into a text first.', true);
            focused.setRangeText(name, focused.selectionStart, focused.selectionEnd, 'end');
            focused.dispatchEvent(new Event('input'));
            focused.focus();
        }
    }, name)));

    // ===================== SENDEN =====================
    let server = null;
    render();
    if (!user) return sendBox.append(h('p', { class: 'dash-sub' }, 'Log in to send the message directly to your server. Your text stays here.'), h('a', { class: 'btn btn-primary btn-small', href: loginUrl('/builder.html') }, 'Login with Discord'));

    async function api(url, values) {
        const response = await fetch(url, values && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) }).catch(() => null);
        const data = await response?.json().catch(() => null);
        if (response?.ok && data) return data;
        throw new Error(data?.error || 'No connection. Please try again.');
    }
    const url = (guild, action) => `/api/dashboard?${new URLSearchParams({ guild, ...(action !== undefined && { section: 'builder' }), ...(action && { action }) })}`;
    const select = (name, options, empty) => h('select', { class: 'input', 'aria-label': name }, empty && h('option', { value: '' }, empty), options);
    const row = (name, el, hint) => h('label', { class: 'send-row' }, label(name, hint), el);

    const MODES = { send: ['Send as a new message', 'Send'], welcome: ['Use as welcome message', 'Save'], edit: ['Change a message of Akhi', 'Change'] };
    const guild = select('Server', [], 'Loading…');
    const mode = select('What to do', Object.entries(MODES).map(([value, [text]]) => h('option', { value }, text)));
    let channel = select('Channel', [], 'Choose a server first');
    const channelRow = row('Channel', channel);
    const message = h('input', { class: 'input', placeholder: 'https://discord.com/channels/…', 'aria-label': 'Message link' });
    const messageRow = row('Message link', message, 'In Discord: long press on the message → Copy Message Link');
    const ping = h('input', { type: 'checkbox', 'aria-label': 'Allow pings' });
    const pingRow = h('div', { class: 'field-row' }, label('Allow pings', 'Mentions like @everyone or roles really ping'), h('span', { class: 'switch' }, ping, h('span')));
    const button = h('button', { class: 'btn btn-primary', type: 'button' });
    const welcome = h('div', { class: 'rows' });
    sendBox.append(row('Server', guild), row('What do you want to do?', mode), channelRow, messageRow, pingRow, button, welcome);

    function drawMode() {
        const chosen = mode.value;
        channelRow.hidden = chosen === 'edit';
        messageRow.hidden = chosen !== 'edit';
        pingRow.hidden = chosen !== 'send';
        button.textContent = MODES[chosen][1];
        button.disabled = !server;
    }
    function drawWelcome(list) {
        const name = id => `#${server.channels.find(c => c.id === id)?.name || 'deleted'}`;
        welcome.replaceChildren(...(list.length ? [label('Your welcome messages')] : []), ...list.map(w => h('div', { class: 'row-card row-head' }, name(w.channel), h('span', { class: 'icon-row' },
            h('button', {
                class: 'row-remove plain', type: 'button', onclick: () => {
                    if (!confirm('This replaces what you have written here. Continue?')) return;
                    load(() => fromCode(w.script));
                    mode.value = 'welcome';
                    channel.value = w.channel;
                    drawMode();
                }
            }, 'Edit'),
            h('button', { class: 'row-remove', type: 'button', onclick: () => confirm(`Remove the welcome message in ${name(w.channel)}?`) && run('welcomeoff', { channel: w.channel }) }, 'Remove')))));
    }
    async function chooseServer() {
        const id = guild.value;
        server = null;
        welcome.replaceChildren();
        const list = select('Channel', [], id ? 'Loading…' : 'Choose a server first');
        channel.replaceWith(list);
        channel = list;
        drawMode();
        if (!id) return;
        try {
            const [info, builder] = await Promise.all([api(url(id)), api(url(id, ''))]);
            if (guild.value !== id) return;
            server = info.server;
            const groups = Map.groupBy ? Map.groupBy(server.channels.filter(c => c.kind === 'text'), c => c.parent) : new Map([[null, server.channels.filter(c => c.kind === 'text')]]);
            channel.replaceChildren(h('option', { value: '' }, 'Choose a channel…'), ...[...groups].flatMap(([parent, channels]) => {
                const options = channels.map(c => h('option', { value: c.id }, `# ${c.name}`));
                return parent ? h('optgroup', { label: parent }, options) : options;
            }));
            VARIABLES['{guild.name}'] = server.name;
            VARIABLES['{guild.count}'] = String(server.members);
            if (server.icon) VARIABLES['{guild.icon}'] = server.icon;
            history.replaceState(null, '', `#${id}`);
            drawWelcome(builder.values.welcome);
            changed();
        } catch (error) {
            if (guild.value !== id) return;
            channel.replaceChildren(h('option', { value: '' }, 'Not available'));
            toast(error.message, true);
        }
        drawMode();
    }
    async function run(action, values) {
        const id = guild.value;
        button.disabled = true;
        try {
            const result = await api(url(id, action), values);
            toast(`✓ ${result.note}`);
            if (guild.value === id) drawWelcome(result.values.welcome);
        } catch (error) {
            toast(error.message, true);
        }
        drawMode();
    }
    button.addEventListener('click', () => {
        if (problems.length) return toast(problems[0], true);
        const action = mode.value;
        if (action === 'edit' ? !message.value.trim() : !channel.value) return toast(action === 'edit' ? 'Please paste the message link.' : 'Please choose a channel.', true);
        if (action === 'send' && ping.checked && !confirm('Mentions in this message will really ping people. Send it?')) return;
        const values = { type, script: toCode(drafts[type]) };
        run(action, action === 'edit' ? { ...values, link: message.value.trim() } : { ...values, channel: channel.value, ...(action === 'send' && { ping: ping.checked }) });
    });
    mode.addEventListener('change', drawMode);
    guild.addEventListener('change', chooseServer);
    drawMode();
    try {
        const list = (await api('/api/auth/guilds')).guilds.filter(g => g.hasBot);
        guild.replaceChildren(h('option', { value: '' }, list.length ? 'Choose a server…' : 'Akhi is not on your servers yet'), ...list.map(g => h('option', { value: g.id }, g.name)));
        const wanted = location.hash.slice(1);
        if (list.some(g => g.id === wanted)) guild.value = wanted;
        else if (list.length === 1) guild.value = list[0].id;
        if (guild.value) chooseServer();
    } catch (error) {
        guild.replaceChildren(h('option', { value: '' }, 'Not available'));
        toast(error.message, true);
    }
})();
