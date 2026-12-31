import { getSession } from '../_lib/session.js';

export default function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSession(req);
    if (!session) return res.status(200).json({ loggedIn: false });
    const avatar = session.avatar
        ? `https://cdn.discordapp.com/avatars/${session.id}/${session.avatar}.${session.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128`
        : `https://cdn.discordapp.com/embed/avatars/${(BigInt(session.id) >> 22n) % 6n}.png`;
    return res.status(200).json({ loggedIn: true, user: { id: session.id, username: session.username, name: session.name, avatar } });
}
