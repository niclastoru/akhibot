// Server der eingeloggten Person: verwalten, nur Mitglied (für das Profil) oder Akhi einladen
import { getSession } from '../_lib/session.js';
import { askBot } from '../_lib/bot.js';

const ADMIN = 0x8n;
const MANAGE = 0x20n;

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in.', relogin: true });
    try {
        const response = await fetch('https://discord.com/api/v10/users/@me/guilds', { headers: { Authorization: `Bearer ${session.token}` } });
        if (response.status === 401) return res.status(401).json({ error: 'Please log in again.', relogin: true });
        if (!response.ok) return res.status(502).json({ error: response.status === 429 ? 'Too fast. Please wait a few seconds.' : 'Discord is not answering. Please try again.' });

        const guilds = (await response.json()).map(g => {
            const permissions = BigInt(g.permissions || 0);
            return { ...g, admin: g.owner || (permissions & ADMIN) !== 0n, invite: g.owner || (permissions & (ADMIN | MANAGE)) !== 0n };
        });
        const { status, data } = guilds.length ? await askBot(`/api/guilds?ids=${guilds.map(g => g.id).join(',')}`, { userId: session.id }) : { status: 200, data: { guilds: {} } };
        if (status !== 200) return res.status(503).json({ error: data.error });

        // access sagt der Bot: 'admin', 'team' (Rolle mit Dashboard-Zugang) oder null
        const list = guilds.filter(g => g.invite || data.guilds[g.id]).map(g => ({
            id: g.id, name: g.name, owner: g.owner, hasBot: Boolean(data.guilds[g.id]), members: data.guilds[g.id]?.members ?? null,
            icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : null, manage: g.admin || Boolean(data.guilds[g.id]?.access)
        })).sort((a, b) => b.hasBot - a.hasBot || a.name.localeCompare(b.name));
        return res.status(200).json({ guilds: list });
    } catch (error) {
        console.error('Server laden:', error.message);
        return res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
}
