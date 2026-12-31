import { askBot } from './_lib/bot.js';

const SHOW_FROM = 100; // Server und Mitglieder erst ab so vielen Servern zeigen

export default async function handler(req, res) {
    const { status, data } = await askBot('/api/status', { timeout: 6000 });
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    if (!(data.servers >= SHOW_FROM)) {
        delete data.servers;
        delete data.users;
    }
    return res.status(200).json(status === 200 ? data : { online: false });
}
