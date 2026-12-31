// Befehlsliste (Startseite und Commands-Seite). Kommt live vom Bot, commands.json ist nur der Ersatz, falls er offline ist.
'use strict';
(async () => {
    const [grid, cats, search] = ['cmdGrid', 'cmdCats', 'cmdSearch'].map($);
    const limit = Number(grid.dataset.limit) || Infinity;
    const load = url => fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const data = await load('/api/commands') || await load('commands.json');
    if (!data) return grid.append(h('div', { class: 'palette-empty' }, 'The commands could not be loaded. Please try again.'));
    setLive('commands', data.total);
    setLive('categories', data.categories.length);

    const fromLink = decodeURIComponent(location.hash.slice(1));
    let active = data.categories.some(c => c.name === fromLink) ? fromLink : 'All';

    async function copy(text) {
        try {
            await navigator.clipboard.writeText(text);
            toast(`Copied ${text}`);
        } catch {
            toast(text); // Kopieren ist gesperrt, dann wenigstens zeigen
        }
    }
    const chip = c => h('button', { class: 'cmd-chip', type: 'button', title: 'Copy', onclick: () => copy(`!${c.name}`) },
        h('span', { class: 'cmd-chip-name' }, c.name), h('span', { class: 'cmd-chip-desc' }, c.description),
        limit === Infinity && c.aliases.length ? h('span', { class: 'cmd-chip-alias' }, `also: ${c.aliases.join(', ')}`) : null,
        c.permissions ? h('span', { class: 'cmd-chip-perm' }, c.permissions) : null);

    function render() {
        const term = search.value.trim().toLowerCase().replace(/^[!/,]/, '');
        const found = data.categories.filter(c => active === 'All' || c.name === active).map(c => ({
            ...c, commands: c.commands.filter(cmd => [cmd.name, cmd.description, ...cmd.aliases].some(t => t.toLowerCase().includes(term)))
                .sort((a, b) => b.name.startsWith(term) - a.name.startsWith(term))
        })).filter(c => c.commands.length);
        grid.replaceChildren();
        if (!found.length) return grid.append(h('div', { class: 'palette-empty' }, 'Nothing found. Try another word.'));
        if (limit === Infinity) return found.forEach(c => grid.append(h('h2', { class: 'cmd-group' }, `${c.icon} ${c.name}`, h('span', {}, String(c.commands.length))), ...c.commands.map(chip)));
        // Startseite: aus jeder Kategorie etwas zeigen
        const mixed = [];
        for (let i = 0; mixed.length < limit && found.some(c => c.commands[i]); i++) for (const c of found) if (c.commands[i] && mixed.length < limit) mixed.push(c.commands[i]);
        return grid.append(...mixed.map(chip));
    }
    function renderCats() {
        cats.replaceChildren(...[{ name: 'All' }, ...data.categories].map(c => h('button', {
            class: `palette-cat${c.name === active ? ' active' : ''}`, type: 'button', onclick: () => { active = c.name; renderCats(); render(); }
        }, c.icon ? `${c.icon} ${c.name}` : c.name)));
    }
    search.addEventListener('input', render);
    renderCats();
    render();
})();
