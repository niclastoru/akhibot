// KI-Chat der Webseite, mit Limit pro Besucher
import { askBot } from './_lib/bot.js';

export const config = { maxDuration: 30 };

const LIMIT = 10;
const WINDOW = 60000;
const BLOCK = 5 * 60000;
const visitors = new Map(); // IP -> { count, since, blocked }

function tooFast(req) {
    const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    const now = Date.now();
    for (const [key, v] of visitors) if (now - v.since > WINDOW && v.blocked < now) visitors.delete(key);
    const visitor = visitors.get(ip) || { count: 0, since: now, blocked: 0 };
    visitors.set(ip, visitor);
    if (visitor.blocked > now) return true;
    if (++visitor.count > LIMIT) visitor.blocked = now + BLOCK;
    return visitor.blocked > now;
}

// nur Befehle mitschicken, die zur Frage passen
async function knowledge(question) {
    const { status, data } = await askBot('/api/commands', { timeout: 3000 });
    if (status !== 200) return 'Akhi is not answering right now, so say that the live status is on the status page.';
    const words = question.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
    const all = data.categories.flatMap(c => c.commands.map(cmd => ({ ...cmd, category: c.name })));
    const score = c => words.reduce((sum, w) => {
        if ([c.name, ...c.aliases].includes(w)) return sum + 10;
        if (c.name.includes(w) || c.category.toLowerCase() === w) return sum + 4;
        return sum + (c.description.toLowerCase().includes(w) ? 1 : 0);
    }, 0);
    const match = all.map(c => ({ ...c, score: score(c) })).filter(c => c.score).sort((a, b) => b.score - a.score).slice(0, 25);
    return `Akhi is online with ${data.total} commands in these categories: ${data.categories.map(c => `${c.name} (${c.commands.length})`).join(', ')}.\n` +
        (match.length ? `Commands that may fit the question:\n${match.map(c => `!${c.name} - ${c.description}`).join('\n')}` : '');
}

const RULES = `You are the friendly assistant on the website of Akhi, a Discord bot (akhibot.com).
- The default prefix is "!" and every server can change it. There are no slash commands yet.
- Everything can be set up in the browser on the dashboard page (log in with Discord), or in Discord with !setup.
- Other pages: message builder (embeds and containers), statistics of a server, your own profile (level, coins, activity) and updates.
- Akhi is free to use. Owner and developer: Barış Al Kurdi.
- Answer in the language of the user, short (max 3 sentences unless asked for details) and casual.
- Never invent commands or features. If you do not know something, point to the commands page or the support server discord.gg/akhibot.
- Politely steer other topics back to Akhi.`;

async function ask(messages) {
    const groq = process.env.GROQ_API_KEY;
    const endpoint = groq ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    for (const model of groq ? ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'] : ['gpt-4o-mini']) {
        const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groq || process.env.OPENAI_API_KEY}` },
            body: JSON.stringify({ model, messages, max_tokens: 600, temperature: 0.6 }), signal: AbortSignal.timeout(12000)
        });
        const reply = response.ok && (await response.json()).choices?.[0]?.message?.content?.trim();
        if (reply) return reply;
        if (!response.ok) console.error('KI:', response.status, (await response.text()).slice(0, 300));
    }
    return null;
}

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed.' });
    if (tooFast(req)) return res.status(429).json({ error: 'You are writing too fast. Please wait a few minutes.' });
    const { message, history } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.length > 500) return res.status(400).json({ error: 'Please write a message with up to 500 characters.' });
    if (!process.env.GROQ_API_KEY && !process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'The assistant is not available right now.' });
    try {
        const past = (Array.isArray(history) ? history : []).slice(-6).filter(h => typeof h?.content === 'string')
            .map(h => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.content.slice(0, 500) }));
        const reply = await ask([{ role: 'system', content: `${RULES}\n\n${await knowledge(message)}` }, ...past, { role: 'user', content: message }]);
        return reply ? res.status(200).json({ reply }) : res.status(503).json({ error: 'The assistant is not available right now.' });
    } catch (error) {
        console.error('Chat:', error.message);
        return res.status(503).json({ error: 'The assistant is not available right now.' });
    }
}
