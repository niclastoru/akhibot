import { askBot } from './_lib/bot.js';

export default async function handler(req, res) {
    const { status, data } = await askBot('/api/status', { timeout: 6000 });
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    return res.status(200).json(status === 200 ? data : { online: false });
}
