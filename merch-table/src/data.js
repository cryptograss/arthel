// Reads the documentation and the to-do lists from PickiPedia, and the block from Ethereum.
// Nothing here is cached and nothing is written: the wiki is the record, this is a window on it.

import { load as yamlLoad } from 'js-yaml';
import { API, WIKI, DOCS_PAGE, TODO_PAGES, RPCS, PIECES } from './config.js';

const MAGENTA = 'https://magenta.pickipedia.xyz'; // as PickiPediaContent/src/Todo.php has it
const enc = encodeURIComponent;

export function wikiUrl(title, fragment = '') {
    const path = enc(title.trim().replace(/ /g, '_')).replace(/%3A/gi, ':').replace(/%2F/gi, '/');
    return `${WIKI}/wiki/${path}${fragment ? `#${fragment}` : ''}`;
}

export function editUrl(title) {
    return `${WIKI}/index.php?title=${enc(title.replace(/ /g, '_'))}&action=edit`;
}

async function getJSON(url, init) {
    const response = await fetch(url, init);
    if (!response.ok) {
        throw new Error(`${new URL(url).host} answered ${response.status}`);
    }
    return response.json();
}

// ---------------------------------------------------------------- the docs

export const headingKey = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const DROP = 'script, style, link, meta, iframe, object, embed, form, input, button, textarea, select, '
    + '.mw-editsection, .toc, #toc, .mw-empty-elt';

// What a bot wrote and no person has verified, as the wiki marks it: {{Bot_proposes}}, or a <proposed> tag.
const PROPOSED = '.bot-proposal, .pv-proposed';

// The wiki's own HTML, made safe to put in this page: no scripts or styles of
// its own, and every link and picture pointed back at the wiki.
function clean(root) {
    root.querySelectorAll(DROP).forEach(el => el.remove());
    // The wiki marks each paragraph a bot wrote and no person has verified: "[unverified]" after a
    // {{Bot_proposes}} one, and a badge and a byline inside a <proposed> one (the wiki's tools use
    // the tag for a line with "=" or a template in it, such as an address with a query).
    // A card says it once instead (see unverifiedBy), so the marks themselves go.
    for (const proposal of root.querySelectorAll('.bot-proposal')) {
        const mark = proposal.nextElementSibling;
        if (mark && mark.tagName === 'SUP' && /unverified/i.test(mark.textContent)) {
            mark.remove();
        }
    }
    root.querySelectorAll('.pv-proposed__badge, .pv-proposed__byline').forEach(el => el.remove());
    for (const el of root.querySelectorAll('*')) {
        for (const attr of [...el.attributes]) {
            if (/^on/i.test(attr.name) || attr.name === 'style' || attr.name === 'id' || attr.name === 'srcset') {
                el.removeAttribute(attr.name);
            }
        }
        if (el.tagName === 'A' && el.hasAttribute('href')) {
            const href = el.getAttribute('href');
            if (/^\s*javascript:/i.test(href)) {
                el.removeAttribute('href');
                continue;
            }
            if (href.startsWith('#')) {
                // A link to elsewhere on the docs page: there is no "elsewhere" in a card.
                el.setAttribute('href', `${wikiUrl(DOCS_PAGE)}${href}`);
            } else {
                el.setAttribute('href', new URL(href, `${WIKI}/`).href);
            }
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener');
        }
        if (el.tagName === 'IMG' && el.hasAttribute('src')) {
            el.setAttribute('src', new URL(el.getAttribute('src'), `${WIKI}/`).href);
            el.setAttribute('loading', 'lazy');
        }
    }
}

function headingOf(node, level) {
    if (node.nodeType !== 1) {
        return null;
    }
    const tag = `H${level}`;
    const heading = node.tagName === tag ? node
        : (node.classList.contains('mw-heading') ? node.querySelector(tag) : null);
    if (!heading) {
        return null;
    }
    return (heading.querySelector('.mw-headline') || heading).textContent.trim();
}

// [{ title, nodes }] for each heading of this level; what comes before the first is `lead`.
function splitAt(nodes, level) {
    const lead = [];
    const parts = [];
    for (const node of nodes) {
        const title = headingOf(node, level);
        if (title !== null) {
            parts.push({ title, nodes: [] });
        } else if (parts.length) {
            parts[parts.length - 1].nodes.push(node);
        } else {
            lead.push(node);
        }
    }
    return { lead, parts };
}

const hasWords = nodes => nodes.some(node => node.textContent.trim() !== '');

// Who wrote the words in these nodes that no person has verified yet (the wiki's marks, of either kind).
export function unverifiedBy(nodes) {
    const by = new Set();
    for (const node of nodes) {
        if (node.nodeType !== 1) {
            continue;
        }
        const marked = [...node.querySelectorAll(PROPOSED)];
        if (node.matches(PROPOSED)) {
            marked.push(node);
        }
        marked.forEach(el => by.add(el.getAttribute('data-proposed-by') || 'a bot'));
    }
    return [...by].sort();
}

export async function loadDocs() {
    const url = `${API}?action=parse&page=${enc(DOCS_PAGE)}&prop=text%7Crevid&disableeditsection=1`
        + '&disabletoc=1&redirects=1&format=json&formatversion=2&origin=*';
    const answer = await getJSON(url);
    if (answer.error) {
        if (answer.error.code === 'missingtitle') {
            return { missing: true, revid: null, lead: [], sections: new Map(), unmatched: [] };
        }
        throw new Error(`the wiki, about ${DOCS_PAGE}: ${answer.error.info}`);
    }
    const parsed = new DOMParser().parseFromString(answer.parse.text, 'text/html');
    const root = parsed.querySelector('.mw-parser-output') || parsed.body;
    clean(root);
    const { lead, parts } = splitAt([...root.childNodes], 2);
    const wanted = new Map(PIECES.map(piece => [headingKey(piece.section), piece.id]));
    const sections = new Map();
    const unmatched = [];
    for (const part of parts) {
        const id = wanted.get(headingKey(part.title));
        const inner = splitAt(part.nodes, 3);
        const section = {
            title: part.title,
            anchor: part.title.replace(/ /g, '_'),
            summary: inner.lead.filter(node => node.nodeType === 1),
            parts: inner.parts.filter(sub => hasWords(sub.nodes)),
            unverified: unverifiedBy(part.nodes),
        };
        if (id) {
            sections.set(id, section);
        } else {
            unmatched.push(section);
        }
    }
    return {
        missing: false, revid: answer.parse.revid, lead: lead.filter(node => node.nodeType === 1),
        leadUnverified: unverifiedBy(lead), sections, unmatched,
    };
}

// ---------------------------------------------------------------- the lists

const scalar = value => (value == null || typeof value === 'object' ? '' : String(value).trim());
const names = value => (Array.isArray(value) ? value : scalar(value).split(','))
    .map(name => scalar(name)).filter(Boolean);

// Done as the wiki's list has it (Todo.php asks PHP's empty()): false, 0, "", "0", nothing
// and an empty list are not done. Anything else is, "yes" and a sentence saying why included.
function isDone(value) {
    if (value !== null && typeof value === 'object') {
        return Object.keys(value).length > 0;
    }
    return Boolean(value) && value !== '0';
}

// A block height, or nothing. A date written on a due: line is not turned into one:
// the card shows it as written, with a question mark.
function blockOf(value) {
    const block = typeof value === 'number' ? value
        : (typeof value === 'string' && /^[\d,_ ]+$/.test(value.trim()) ? Number(value.replace(/[,_ ]/g, '')) : NaN);
    return Number.isInteger(block) && block > 1e6 && block < 1e9 ? block : null;
}

function asWritten(value) {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
    }
    return scalar(value);
}

// The id the wiki gives an item's line (Todo::anchor), so a card can link to it.
export function anchorOf(task) {
    const slug = task.replace(/[A-Z]/g, letter => letter.toLowerCase()).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return `todo-${slug.slice(0, 60)}`;
}

// Where an item's link goes, as the wiki resolves it (Todo::hrefFrom).
function hrefOf(link, pageTitle) {
    if (!link) {
        return null;
    }
    if (/^https?:\/\/\S+$/i.test(link)) {
        return link;
    }
    const slug = (pageTitle.match(/^VersionControl:Todo\/([^/]+)$/i) || [])[1];
    if (/^#m-[0-9a-f-]{8,36}$/i.test(link)) {
        return slug ? `${MAGENTA}/moods/${enc(slug)}/${link}` : null;
    }
    const mood = link.match(/^#([\w-]+(?:\.[\w-]+)*)$/);
    if (mood) {
        return `${MAGENTA}/moods/${enc(mood[1])}/`;
    }
    return wikiUrl(link);
}

function itemFrom(raw, pageTitle, position) {
    const item = typeof raw === 'string' ? { task: raw } : raw;
    if (!item || typeof item !== 'object' || scalar(item.task) === '') {
        return null;
    }
    const task = scalar(item.task);
    const due = blockOf(item.due);
    const priority = Number(item.priority);
    return {
        task,
        who: names(item.who).map(name => name.toLowerCase()),
        kind: scalar(item.kind).toLowerCase(),
        note: scalar(item.note),
        by: scalar(item.by),
        done: isDone(item.done),
        priority: Number.isFinite(priority) && priority > 0 ? priority : null,
        due,
        dueUnread: due === null ? asWritten(item.due) : '',
        pieces: names(item.piece).map(name => name.toLowerCase()),
        href: hrefOf(scalar(item.link), pageTitle),
        page: pageTitle,
        position,
        where: wikiUrl(pageTitle, anchorOf(task)),
    };
}

// Every <todo> on the page, as the wiki shows it. (magenta's bar reads only the
// first one, so a list page wants exactly one.)
export function itemsOf(wikitext, pageTitle) {
    const items = [];
    const blocks = [...wikitext.matchAll(/<todo>([\s\S]*?)<\/todo>/gi)];
    for (const block of blocks) {
        const parsed = yamlLoad(block[1]);
        if (parsed == null) {
            continue;
        }
        if (!Array.isArray(parsed)) {
            throw new Error('its YAML is not a list, each item starting "- task: ..."');
        }
        for (const raw of parsed) {
            const item = itemFrom(raw, pageTitle, items.length);
            if (item) {
                items.push(item);
            }
        }
    }
    return { items, blocks: blocks.length };
}

export async function loadLists() {
    const url = `${API}?action=query&prop=revisions&rvprop=content%7Cids%7Ctimestamp&rvslots=main`
        + `&titles=${TODO_PAGES.map(enc).join('%7C')}&format=json&formatversion=2&origin=*`;
    const answer = await getJSON(url);
    if (answer.error) {
        throw new Error(`the wiki, about the lists: ${answer.error.info}`);
    }
    const renamed = new Map((answer.query.normalized || []).map(pair => [pair.to, pair.from]));
    const lists = [];
    for (const title of TODO_PAGES) {
        const page = (answer.query.pages || []).find(found => found.title === title || renamed.get(found.title) === title);
        const list = { title, url: wikiUrl(title), missing: !page || Boolean(page.missing), revid: null, items: [], blocks: 0, problem: '' };
        if (!list.missing) {
            const revision = page.revisions[0];
            list.revid = revision.revid;
            list.timestamp = revision.timestamp;
            try {
                Object.assign(list, itemsOf(revision.slots.main.content, title));
            } catch (error) {
                list.problem = String(error.message || error).split('\n')[0];
            }
        }
        lists.push(list);
    }
    return lists;
}

// ---------------------------------------------------------------- the block

export async function loadBlock() {
    let last;
    for (const rpc of RPCS) {
        try {
            const answer = await getJSON(rpc, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
            });
            const block = parseInt(answer.result, 16);
            if (Number.isFinite(block)) {
                return block;
            }
            last = new Error('no block in the answer');
        } catch (error) {
            last = error;
        }
    }
    throw last || new Error('no RPC answered');
}

// ---------------------------------------------------------------- together

// Which items sit on which piece, and what the numbers are.
export function arrange(lists) {
    const known = new Set(PIECES.map(piece => piece.id));
    const byPiece = new Map(PIECES.map(piece => [piece.id, []]));
    const unplaced = [];
    lists.forEach((list, index) => {
        for (const item of list.items) {
            const here = item.pieces.filter(id => known.has(id));
            const strangers = item.pieces.filter(id => !known.has(id));
            here.forEach(id => byPiece.get(id).push(item));
            // On the table's own list, an item with no piece (or one this demo doesn't know)
            // still shows. On the others, only a piece nobody knows is worth a word.
            if ((index === 0 && here.length === 0) || strangers.length) {
                unplaced.push({ ...item, strangers });
            }
        }
    });
    return { byPiece, unplaced };
}

export function tally(items) {
    const done = items.filter(item => item.done).length;
    return { done, total: items.length, open: items.length - done, share: items.length ? done / items.length : 0 };
}
