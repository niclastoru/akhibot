// Login-Cookie: verschlüsselt, damit niemand es lesen oder sich als jemand anderes ausgeben kann
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const DAYS = 7; // so lange gilt auch der Zugang von Discord
const key = () => createHash('sha256').update(`akhi-session:${process.env.DISCORD_CLIENT_SECRET}`).digest();

export function seal(data) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key(), iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function open(value) {
    try {
        const raw = Buffer.from(value, 'base64url');
        const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12), { authTagLength: 16 });
        decipher.setAuthTag(raw.subarray(12, 28));
        return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString());
    } catch {
        return null; // verändert, alt oder leer
    }
}

export function getCookie(req, name) {
    for (const part of (req.headers.cookie || '').split(';')) {
        const index = part.indexOf('=');
        if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
    }
    return null;
}

export const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
export const sessionCookie = user => cookie('session', seal({ ...user, until: Date.now() + DAYS * 864e5 }), DAYS * 86400);

// { id, username, name, avatar, token } oder null
export function getSession(req) {
    if (!process.env.DISCORD_CLIENT_SECRET) return null;
    const session = open(getCookie(req, 'session') || '');
    return session?.id && session.until > Date.now() ? session : null;
}

// Nur Seiten dieser Webseite, keine fremden Adressen
export const safePath = path => (/^\/(?![/\\])[\w\-./?=&#%]*$/.test(path || '') ? path : '/');
