// Dashboard: leitet Anfragen an den Bot weiter. Der Bot prüft selbst, ob die Person Administrator ist.
import { getSession } from './_lib/session.js';
import { askBot } from './_lib/bot.js';

const sameSite = req => {
    try {
        return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host);
    } catch {
        return false;
    }
};

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in again.', relogin: true });

    const { guild = '', section = '', action = '' } = req.query;
    if (!/^\d{17,20}$/.test(guild) || !/^[a-z]*$/.test(section) || !/^[a-z]*$/.test(action)) return res.status(400).json({ error: 'Invalid request.' });
    const path = ['/api/guild', guild, section, section && action].filter(Boolean).join('/');

    if (req.method === 'GET') {
        const { status, data } = await askBot(path, { userId: session.id });
        return res.status(status).json(data);
    }
    // Änderungen nur von der eigenen Seite aus
    if (req.method !== 'POST' || !section) return res.status(405).json({ error: 'Not allowed.' });
    if (!sameSite(req) || !req.headers['content-type']?.startsWith('application/json')) return res.status(403).json({ error: 'Not allowed.' });
    const { status, data } = await askBot(path, { userId: session.id, body: { values: req.body?.values || {} } });
    return res.status(status).json(data);
}
