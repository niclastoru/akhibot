// KI-Chat unten rechts
'use strict';
(() => {
    const past = [];
    const messages = h('div', { class: 'chat-messages', 'aria-live': 'polite' });
    const input = h('input', { class: 'chat-input', type: 'text', placeholder: 'Ask me anything…', maxlength: '500', autocomplete: 'off', 'aria-label': 'Message' });
    const send = h('button', { class: 'chat-send', type: 'submit', 'aria-label': 'Send' }, '➤');
    const form = h('form', { class: 'chat-input-form' }, input, send);
    const close = h('button', { class: 'chat-widget-close', type: 'button', 'aria-label': 'Close' }, '✕');
    const overlay = h('div', { class: 'chat-widget-overlay' }, h('div', { class: 'chat-widget', role: 'dialog', 'aria-label': 'Chat' },
        h('div', { class: 'chat-widget-header' }, h('div', { class: 'chat-header-left' }, h('div', { class: 'chat-avatar' }, '🤖'),
            h('div', {}, h('div', { class: 'chat-name' }, 'Akhi AI'), h('div', { class: 'chat-status' }, 'Answers can be wrong'))), close), messages, form));
    const fab = h('button', { class: 'chat-fab', type: 'button', 'aria-label': 'Open chat' }, h('span', { class: 'chat-fab-icon' }, '💬'));
    document.body.append(fab, overlay);

    // **fett** und `Code` anzeigen, alles andere bleibt reiner Text
    const format = text => text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map(part =>
        (/^\*\*.+\*\*$/s.test(part) ? h('strong', {}, part.slice(2, -2)) : /^`.+`$/s.test(part) ? h('code', {}, part.slice(1, -1)) : part));
    function add(role, content) {
        const text = h('div', { class: 'msg-text', style: 'white-space: pre-wrap' }, content);
        const own = role === 'user';
        const el = h('div', { class: `chat-msg ${own ? 'user' : 'bot'}` }, h('div', { class: 'msg-avatar' }, own ? 'Y' : '🤖'),
            h('div', { class: 'msg-content' }, h('span', { class: `msg-author${own ? '' : ' bot'}` }, own ? 'You' : 'Akhi AI'), text));
        messages.append(el);
        messages.scrollTop = messages.scrollHeight;
        return el;
    }
    const toggle = open => {
        overlay.classList.toggle('active', open);
        fab.style.visibility = open ? 'hidden' : '';
        document.body.style.overflow = open ? 'hidden' : '';
        if (open) input.focus();
    };
    fab.addEventListener('click', () => toggle(true));
    close.addEventListener('click', () => toggle(false));
    overlay.addEventListener('click', event => { if (event.target === overlay) toggle(false); });
    addEventListener('keydown', event => { if (event.key === 'Escape') toggle(false); });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const message = input.value.trim();
        if (!message || send.disabled) return;
        input.value = '';
        send.disabled = true;
        add('user', message);
        const typing = add('bot', h('div', { class: 'typing-indicator' }, h('span'), h('span'), h('span')));
        let answer;
        try {
            const response = await fetch('/api/chat', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, history: past.slice(-6) })
            });
            const data = await response.json();
            answer = data.reply || data.error;
            if (data.reply) past.push({ role: 'user', content: message }, { role: 'assistant', content: data.reply });
        } catch {
            answer = 'That did not work. Please try again.';
        }
        typing.remove();
        add('bot', format(answer));
        send.disabled = false;
        input.focus();
    });
    add('bot', 'Hey! 👋 Ask me anything about Akhi: commands, functions or the setup.');
})();
