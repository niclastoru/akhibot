// Befehlsliste direkt aus dem laufenden Bot: Neue Befehle erscheinen von selbst, spätestens nach einer Minute
import { askBot } from './_lib/bot.js';

export default async function handler(req, res) {
    const { status, data } = await askBot('/api/commands', { timeout: 6000 });
    const ok = status === 200 && Array.isArray(data.categories);
    res.setHeader('Cache-Control', ok ? 'public, s-maxage=60, stale-while-revalidate=86400' : 'no-store');
    return res.status(ok ? 200 : 503).json(ok ? data : { error: 'offline' });
}
