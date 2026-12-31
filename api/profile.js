// Eigenes Profil auf einem Server. Der Bot bekommt nur die eingeloggte ID, fremde Profile kann man nicht abfragen.
import { getSession } from './_lib/session.js';
import { askBot } from './_lib/bot.js';

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in again.', relogin: true });
    const { guild } = req.query;
    if (typeof guild !== 'string' || !/^\d{17,20}$/.test(guild)) return res.status(400).json({ error: 'Invalid request.' });
    const { status, data } = await askBot(`/api/me/${guild}`, { userId: session.id });
    return res.status(status).json(data);
}
