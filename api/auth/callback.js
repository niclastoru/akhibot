// Discord schickt die Person nach dem Login hierher zurück
import { cookie, getCookie, safePath, sessionCookie } from '../_lib/session.js';

const API = 'https://discord.com/api/v10';

export default async function handler(req, res) {
    const { code, state, error } = req.query;
    const fail = reason => res.redirect(302, `/?auth_error=${encodeURIComponent(reason)}`);
    if (error) return fail(String(error));
    if (!code || !state) return fail('missing_params');

    const { DISCORD_CLIENT_ID: clientId, DISCORD_CLIENT_SECRET: clientSecret, DISCORD_REDIRECT_URI: redirectUri } = process.env;
    if (!clientId || !clientSecret || !redirectUri) return fail('not_configured');
    if (getCookie(req, 'oauth_state') !== state) return fail('invalid_state');

    try {
        const tokenResponse = await fetch(`${API}/oauth2/token`, {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'authorization_code', code: String(code), redirect_uri: redirectUri })
        });
        const { access_token: token } = tokenResponse.ok ? await tokenResponse.json() : {};
        if (!token) return fail('token_failed');
        const userResponse = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });
        if (!userResponse.ok) return fail('user_fetch_failed');
        const user = await userResponse.json();

        const { returnTo } = JSON.parse(Buffer.from(String(state), 'base64url').toString());
        res.setHeader('Set-Cookie', [
            sessionCookie({ id: user.id, username: user.username, name: user.global_name || user.username, avatar: user.avatar, token }),
            cookie('oauth_state', '', 0), cookie('user_token', '', 0) // altes Cookie aufräumen
        ]);
        return res.redirect(302, safePath(returnTo));
    } catch (err) {
        console.error('Login:', err.message);
        return fail('server_error');
    }
}
