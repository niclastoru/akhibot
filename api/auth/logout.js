import { cookie } from '../_lib/session.js';

export default function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed.' });
    res.setHeader('Set-Cookie', [cookie('session', '', 0), cookie('user_token', '', 0)]);
    return res.status(200).json({ ok: true });
}
