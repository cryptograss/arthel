// Media embeds that tell nobody anything until the listener asks.
//
// YouTube is asked through youtube-nocookie.com, which sets no cookie until a video plays.
// Spotify through its embed address. Either way, the parameters a share button adds
// (si=, feature=, pp=, utm_*) are dropped: si= ties a link to the account that copied it.
// The page shows a button in the player's place; the iframe is made when it is pressed
// (js/index.js), never as the page loads.

const TRACKING_PARAMS = new Set(['si', 'feature', 'pp', 'fbclid', 'gclid', 'igshid', 'ab_channel']);

function dropTracking(params) {
    for (const key of [...params.keys()]) {
        if (TRACKING_PARAMS.has(key) || key.startsWith('utm_')) {
            params.delete(key);
        }
    }
}

function youtubeId(url) {
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    if (host === 'youtu.be') {
        return url.pathname.slice(1).split('/')[0] || null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const embed = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
        if (embed) {
            return embed[1];
        }
        if (url.pathname === '/watch') {
            return url.searchParams.get('v');
        }
    }
    return null;
}

// "1h2m3s", "797s" or "797" as seconds; null if it isn't a time.
function seconds(t) {
    if (!t) {
        return null;
    }
    if (/^\d+s?$/.test(t)) {
        return parseInt(t, 10);
    }
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    if (!m || !(m[1] || m[2] || m[3])) {
        return null;
    }
    return (parseInt(m[1] || 0, 10) * 3600) + (parseInt(m[2] || 0, 10) * 60) + parseInt(m[3] || 0, 10);
}

export function quietEmbed(address) {
    if (!address) {
        return address;
    }
    let url;
    try {
        url = new URL(String(address).trim());
    } catch (e) {
        return address;
    }

    const id = youtubeId(url);
    if (id) {
        const out = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
        const params = new URLSearchParams(url.search);
        params.delete('v');
        const t = params.get('t');
        params.delete('t');
        dropTracking(params);
        const start = seconds(t);
        if (start !== null && !params.has('start')) {
            params.set('start', String(start));
        }
        out.search = params.toString();
        return out.toString();
    }

    if (url.hostname === 'open.spotify.com') {
        if (!url.pathname.startsWith('/embed/')) {
            url.pathname = `/embed${url.pathname.replace(/^\/intl-[a-z]+/, '')}`;
        }
        dropTracking(url.searchParams);
        return url.toString();
    }

    dropTracking(url.searchParams);
    return url.toString();
}
