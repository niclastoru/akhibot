// Neuigkeiten. Neue Einträge kommen oben in updates.json dazu.
'use strict';
fetch('updates.json').then(r => r.json()).then(list => {
    const KINDS = { new: '✨ New', better: '⚡ Better', fixed: '🔧 Fixed' };
    $('updates').replaceChildren(...list.map(u => h('article', { class: 'legal-card update' },
        h('time', { datetime: u.date }, new Date(`${u.date}T12:00:00Z`).toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' })), h('h2', {}, u.title),
        Object.entries(KINDS).filter(([kind]) => u[kind]).map(([kind, name]) => [h('span', { class: `update-kind ${kind}` }, name), h('ul', {}, u[kind].map(text => h('li', {}, text)))]).flat())));
}).catch(() => { $('updates').textContent = 'The updates could not be loaded. Please try again.'; });
