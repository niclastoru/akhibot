import { randomBytes } from 'node:crypto';
import { cookie, safePath } from '../_lib/session.js';

export default function handler(req, res) {
    const { DISCORD_CLIENT_ID: clientId, DISCORD_REDIRECT_URI: redirectUri } = process.env;
    if (!clientId || !redirectUri) return res.status(500).send('Login is not set up yet.');

    const state = Buffer.from(JSON.stringify({ returnTo: safePath(String(req.query.returnTo || '/').slice(0, 200)), nonce: randomBytes(16).toString('hex') })).toString('base64url');
    res.setHeader('Set-Cookie', cookie('oauth_state', state, 600));
    return res.redirect(302, `https://discord.com/oauth2/authorize?${new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify guilds', state, prompt: 'none'
    })}`);
}
