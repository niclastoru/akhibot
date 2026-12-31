// Verbindung zum Bot auf Railway (Variablen BOT_API_URL und DASHBOARD_SECRET)
export async function askBot(path, { userId, body, timeout = 12000 } = {}) {
    const base = (process.env.BOT_API_URL || '').trim().replace(/\/+$/, '');
    if (!base) return { status: 503, data: { error: 'The website is not connected to Akhi yet.' } };
    try {
        const response = await fetch((/^https?:\/\//.test(base) ? base : `https://${base}`) + path, {
            method: body ? 'POST' : 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(userId && { Authorization: `Bearer ${(process.env.DASHBOARD_SECRET || '').trim()}`, 'X-User-Id': userId })
            },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(timeout)
        });
        return { status: response.status, data: await response.json() };
    } catch (error) {
        console.error('Bot:', error.message);
        return { status: 503, data: { error: 'Akhi is not answering right now. Please try again in a moment.' } };
    }
}
