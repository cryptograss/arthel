// The words around the table: the checklist of pieces, and the card that says
// how a piece works, where it stands and what is left to do on it.

import { PIECES, SHOW, DOCS_PAGE, TODO_PAGES, KIND_GLYPH, KIND_WORD, SECONDS_PER_BLOCK } from './config.js';
import { wikiUrl, editUrl, tally } from './data.js';

const $ = id => document.getElementById(id);

function h(tag, props = {}, ...children) {
    const made = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value == null || value === false) {
            continue;
        }
        if (key === 'class') {
            made.className = value;
        } else if (key === 'on') {
            Object.entries(value).forEach(([name, handler]) => made.addEventListener(name, handler));
        } else if (key === 'data') {
            Object.assign(made.dataset, value);
        } else {
            made.setAttribute(key, value === true ? '' : value);
        }
    }
    children.flat().forEach(child => {
        if (child != null && child !== false) {
            made.append(child);
        }
    });
    return made;
}

const out = (href, ...children) => h('a', { href, target: '_blank', rel: 'noopener' }, ...children);
const count = n => n.toLocaleString('en-US');

export function span(blocks) {
    const hours = Math.abs(blocks) * SECONDS_PER_BLOCK / 3600;
    if (hours >= 48) {
        return `about ${Math.round(hours / 24)} days`;
    }
    return hours >= 2 ? `about ${Math.round(hours)} hours` : `about ${Math.max(1, Math.round(hours * 60))} minutes`;
}

function shortAddress(url) {
    try {
        const { host, pathname } = new URL(url);
        const path = decodeURIComponent(pathname).replace(/\/$/, '');
        return host.replace(/^www\./, '') + (path.length > 34 ? `${path.slice(0, 32)}…` : path);
    } catch {
        return url;
    }
}

// An item's words as the wiki shows them: `code`, [[Page]] and [[Page|label]] as links; a bare address too.
function words(text) {
    const parts = document.createDocumentFragment();
    const pattern = /`([^`\n]+)`|\[\[([^[\]|]+?)(?:\|([^[\]]+?))?\]\]|(https?:\/\/[^\s<>"]*[^\s<>".,;:)'])/g;
    let from = 0;
    for (const match of text.matchAll(pattern)) {
        parts.append(text.slice(from, match.index));
        if (match[1] !== undefined) {
            parts.append(h('code', {}, match[1]));
        } else if (match[2] !== undefined) {
            parts.append(out(wikiUrl(match[2]), (match[3] || match[2]).trim()));
        } else {
            parts.append(out(match[4], shortAddress(match[4])));
        }
        from = match.index + match[0].length;
    }
    parts.append(text.slice(from));
    return parts;
}

const stateOf = numbers => (numbers.total === 0 ? 'none' : numbers.done === 0 ? 'todo' : numbers.open === 0 ? 'done' : 'partial');
const stateWords = { none: 'nothing listed', todo: 'not started', partial: 'under way', done: 'ready' };

function meter(numbers) {
    return h('span', { class: `meter state-${stateOf(numbers)}`, role: 'img', 'aria-label': `${numbers.done} of ${numbers.total} done` },
        h('span', { style: `width:${(numbers.share * 100).toFixed(1)}%` }));
}

function due(item, block) {
    if (item.done) {
        return null;
    }
    if (!item.due) {
        return item.dueUnread ? h('span', { class: 'due late', title: 'due: wants a block height' }, `due ${item.dueUnread}?`) : null;
    }
    if (!block) {
        return h('span', { class: 'due' }, `by block ${count(item.due)}`);
    }
    const left = item.due - block;
    return left >= 0
        ? h('span', { class: `due${left < 50400 ? ' soon' : ''}`, title: `block ${count(item.due)}` }, `due in ${count(left)} blocks (${span(left)})`)
        : h('span', { class: 'due late', title: `block ${count(item.due)}` }, `due ${count(-left)} blocks ago (${span(left)})`);
}

function itemRow(item, state, { showPieces = false, onPiece = null } = {}) {
    const kind = item.kind && KIND_GLYPH[item.kind] ? item.kind : '';
    const meta = [];
    item.who.forEach(name => meta.push(h('span', { class: `who${state.who === name ? ' me' : ''}` }, name)));
    if (kind) {
        meta.push(h('span', { class: 'kind' }, KIND_WORD[kind]));
    }
    const when = due(item, state.block);
    if (when) {
        meta.push(when);
    }
    if (showPieces) {
        item.pieces.forEach(id => {
            const piece = PIECES.find(known => known.id === id);
            if (piece) {
                meta.push(h('button', { class: 'chip', type: 'button', on: { click: () => onPiece(id) } }, piece.name));
            }
        });
        (item.strangers || []).forEach(id => meta.push(h('span', { class: 'chip stranger', title: 'No piece has this name' }, `piece: ${id}?`)));
    }
    const links = [];
    if (item.href) {
        links.push(out(item.href, 'open ↗'));
    }
    links.push(out(item.where, 'on the list ↗'));
    const note = item.note
        ? h('p', { class: 'note', on: { click: event => { if (event.target.tagName !== 'A') { event.currentTarget.classList.toggle('open'); } } } }, words(item.note))
        : null;
    return h('li', { class: `item${item.done ? ' is-done' : ''}` },
        h('span', { class: 'glyph', title: kind ? KIND_WORD[kind] : 'to do' }, item.done ? '☑' : (KIND_GLYPH[kind] || '☐')),
        h('div', {},
            h('p', { class: 'task' }, words(item.task)),
            h('p', { class: 'meta' }, meta, h('span', { class: 'links' }, links)),
            note));
}

function itemList(items, state, options) {
    return h('ul', { class: 'items' }, items.map(item => itemRow(item, state, options)));
}

// Soonest due first, then most needed (1) first, then as the list has them.
function byUrgency(a, b) {
    return (a.due || Infinity) - (b.due || Infinity)
        || (a.priority || 9) - (b.priority || 9)
        || TODO_PAGES.indexOf(a.page) - TODO_PAGES.indexOf(b.page)
        || a.position - b.position;
}

function docNodes(nodes) {
    return nodes.map(node => document.importNode(node, true));
}

// The wiki's own caution, once per card instead of after every paragraph.
function unverifiedNote(names, href) {
    if (!names || !names.length) {
        return null;
    }
    return h('p', { class: 'unverified' }, `Written by ${names.join(' and ')}. No person has verified it yet: `, out(href, 'read it on the wiki'), '.');
}

export function makeUI(actions) {
    const card = $('card');
    let drawn = '';

    $('where').textContent = SHOW.label;
    $('lamp').addEventListener('click', () => actions.lamp());
    $('names').addEventListener('click', () => actions.names());
    $('finished').addEventListener('click', () => actions.finished());
    $('home').addEventListener('click', () => actions.home());
    $('list').addEventListener('click', () => actions.pin(null, { list: true }));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            actions.pin(null);
        }
    });

    function clock(state) {
        if (!state.block) {
            $('blocks-left').textContent = '…';
            $('clock-detail').textContent = `showtime is block ${count(SHOW.block)}`;
            return;
        }
        const left = SHOW.block - state.block;
        $('blocks-left').textContent = count(Math.abs(left));
        $('clock-words').textContent = left >= 0 ? 'blocks to showtime' : 'blocks since showtime';
        $('clock-detail').textContent = `${span(left)} · now ${count(state.block)} · showtime ${count(SHOW.block)}`;
    }

    function everyItem(state) {
        const seen = new Set();
        const all = [];
        for (const items of state.arranged.byPiece.values()) {
            for (const item of items) {
                if (!seen.has(item)) {
                    seen.add(item);
                    all.push(item);
                }
            }
        }
        return all;
    }

    function sidebar(state) {
        const all = everyItem(state);
        const numbers = tally(all);
        $('overall').replaceChildren(
            h('p', { class: 'big' }, h('b', {}, String(numbers.done)), ` of ${numbers.total} done`),
            meter(numbers),
            h('p', { class: 'hint' }, numbers.total
                ? 'Each piece is as solid as its list is done. Hover one; click to keep it open.'
                : 'No items read yet.'));

        const open = all.filter(item => !item.done);
        const people = new Map();
        open.forEach(item => item.who.forEach(name => people.set(name, (people.get(name) || 0) + 1)));
        const chips = [h('button', { type: 'button', class: `chip${state.who ? '' : ' on'}`, on: { click: () => actions.who(null) } }, `everyone ${open.length}`)];
        [...people].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([name, n]) => {
            chips.push(h('button', { type: 'button', class: `chip${state.who === name ? ' on' : ''}`, on: { click: () => actions.who(state.who === name ? null : name) } }, `${name} ${n}`));
        });
        $('who').replaceChildren(h('span', { class: 'label' }, 'Whose move'), ...chips);

        $('piece-list').replaceChildren(...PIECES.map(piece => {
            const items = state.arranged.byPiece.get(piece.id) || [];
            const t = tally(items);
            const mine = state.who ? items.filter(item => !item.done && item.who.includes(state.who)).length : null;
            const selected = state.pinned === piece.id;
            return h('li', {},
                h('button', {
                    type: 'button',
                    class: `row state-${stateOf(t)}${selected ? ' on' : ''}${state.hover === piece.id ? ' hover' : ''}${mine === 0 ? ' dim' : ''}`,
                    data: { piece: piece.id },
                    'aria-pressed': String(selected),
                    on: {
                        click: () => actions.pin(selected ? null : piece.id, { fly: true }),
                        pointerenter: () => actions.hover(piece.id),
                        pointerleave: () => actions.hover(null),
                    },
                },
                h('span', { class: 'name' }, piece.name),
                h('span', { class: 'num' }, mine === null ? (t.total ? `${t.done}/${t.total}` : '–') : `${mine} open`),
                meter(t)));
        }));

        const sources = [];
        const docs = state.docs;
        sources.push(h('p', {}, 'How it works: ', out(wikiUrl(DOCS_PAGE), DOCS_PAGE), docs && docs.revid ? ` r${docs.revid}` : (docs && docs.missing ? ' (not written yet)' : '')));
        (state.lists || []).forEach((list, index) => {
            const tagged = list.items.filter(item => item.pieces.length).length;
            sources.push(h('p', {}, index === 0 ? 'The list: ' : 'Also, items with a piece: on ', out(list.url, list.title),
                list.missing ? ' (not written yet)' : ` r${list.revid}, ${index === 0 ? list.items.length : tagged} items`,
                list.problem ? h('span', { class: 'bad' }, ` — can't be read: ${list.problem}`) : '',
                list.blocks > 1 ? h('span', { class: 'bad' }, ` — has ${list.blocks} <todo> blocks; magenta's bar reads only the first`) : ''));
        });
        sources.push(h('p', {}, h('button', { type: 'button', class: 'chip', on: { click: () => actions.refresh() } }, '↻ read the wiki again'),
            state.readAt ? ` read ${new Date(state.readAt).toLocaleTimeString()}` : ''));
        $('sources').replaceChildren(...sources);
    }

    function pieceCard(piece, state) {
        const items = state.arranged.byPiece.get(piece.id) || [];
        const t = tally(items);
        const open = items.filter(item => !item.done).sort(byUrgency);
        const done = items.filter(item => item.done);
        const section = state.docs ? state.docs.sections.get(piece.id) : null;
        const pinned = state.pinned === piece.id;

        const parts = [];
        parts.push(h('header', {},
            h('p', { class: 'eyebrow' }, stateWords[stateOf(t)],
                pinned ? h('button', { type: 'button', class: 'close', title: 'Close (Esc)', on: { click: () => actions.pin(null) } }, '×')
                    : h('span', { class: 'hint' }, 'click to keep open')),
            h('h2', {}, piece.name),
            meter(t),
            h('p', { class: 'count' }, t.total ? [h('b', {}, String(t.done)), ` of ${t.total} done`] : 'Nothing on the list for this piece yet.')));

        const stands = [];
        const rest = [];
        if (section) {
            if (section.summary.length) {
                parts.push(h('section', { class: 'doc summary' }, docNodes(section.summary)));
            }
            section.parts.forEach(part => {
                const made = h('section', { class: 'doc' }, h('h3', {}, part.title), docNodes(part.nodes));
                (/^(where it stands|state|status)\b/i.test(part.title) ? stands : rest).push(made);
            });
        } else if (state.docs) {
            parts.push(h('section', { class: 'doc missing' }, h('p', {},
                state.docs.missing ? 'The documentation page isn’t written yet: ' : `No section headed “${piece.section}” on `,
                out(state.docs.missing ? editUrl(DOCS_PAGE) : wikiUrl(DOCS_PAGE), DOCS_PAGE), '.')));
        }
        parts.push(...stands);
        if (section && (section.summary.length || stands.length)) {
            parts.push(unverifiedNote(section.unverified, wikiUrl(DOCS_PAGE, section.anchor)));
        }

        const todo = h('section', { class: 'todo' }, h('h3', {}, 'Left to do', h('span', { class: 'n' }, String(open.length))));
        if (state.who) {
            const mine = open.filter(item => item.who.includes(state.who));
            const others = open.filter(item => !item.who.includes(state.who));
            todo.append(mine.length ? itemList(mine, state) : h('p', { class: 'hint' }, `Nothing here is ${state.who}'s move.`));
            if (others.length) {
                todo.append(h('details', {}, h('summary', {}, `${others.length} for others`), itemList(others, state)));
            }
        } else if (open.length) {
            todo.append(itemList(open, state));
        } else {
            todo.append(h('p', { class: 'hint' }, t.total ? 'Nothing: every item is done.' : 'No items yet.'));
        }
        if (done.length) {
            todo.append(h('details', {}, h('summary', {}, `${done.length} done`), itemList(done, state)));
        }
        parts.push(todo, ...rest);
        parts.push(h('footer', {},
            out(section ? wikiUrl(DOCS_PAGE, section.anchor) : wikiUrl(DOCS_PAGE), 'the docs for this piece ↗'),
            out(wikiUrl(TODO_PAGES[0]), 'the list ↗'),
            h('span', { class: 'hint' }, `an item lands here with  piece: ${piece.id}`)));
        return h('article', { class: `piece state-${stateOf(t)}` }, parts);
    }

    function overviewCard(state) {
        const all = everyItem(state);
        const open = all.filter(item => !item.done && (!state.who || item.who.includes(state.who))).sort(byUrgency);
        const parts = [];
        parts.push(h('header', {},
            h('p', { class: 'eyebrow' }, state.who ? `${state.who}'s move` : 'what is left',
                h('button', { type: 'button', class: 'close only-sheet', title: 'Close', on: { click: () => actions.pin(null) } }, '×')),
            h('h2', {}, state.who ? `${open.length} for ${state.who}` : `${open.length} things to do`)));
        const docs = state.docs;
        if (docs && docs.lead.length && !state.who) {
            parts.push(h('section', { class: 'doc summary' }, docNodes(docs.lead)), unverifiedNote(docs.leadUnverified, wikiUrl(DOCS_PAGE)));
        }
        if (docs && docs.missing) {
            parts.push(h('section', { class: 'doc missing' }, h('p', {}, 'The documentation page isn’t written yet: ', out(editUrl(DOCS_PAGE), DOCS_PAGE), '.')));
        }
        state.problems.forEach(problem => parts.push(h('section', { class: 'doc missing' }, h('p', {}, problem))));
        const pick = id => actions.pin(id, { fly: true });
        if (open.length) {
            const first = open.slice(0, 12);
            parts.push(h('section', { class: 'todo' }, h('h3', {}, 'Next'), itemList(first, state, { showPieces: true, onPiece: pick }),
                open.length > first.length ? h('details', {}, h('summary', {}, `${open.length - first.length} more`), itemList(open.slice(first.length), state, { showPieces: true, onPiece: pick })) : null));
        }
        const loose = state.arranged.unplaced.filter(item => !item.done);
        if (loose.length) {
            parts.push(h('section', { class: 'todo' }, h('h3', {}, 'Not on a piece yet', h('span', { class: 'n' }, String(loose.length))),
                itemList(loose, state, { showPieces: true, onPiece: pick })));
        }
        if (docs && docs.unmatched.length) {
            parts.push(h('section', { class: 'doc' }, h('h3', {}, 'Also on the docs page'),
                h('ul', {}, docs.unmatched.map(section => h('li', {}, out(wikiUrl(DOCS_PAGE, section.anchor), section.title))))));
        }
        parts.push(h('footer', {}, out(wikiUrl(DOCS_PAGE), 'the docs ↗'), out(wikiUrl(TODO_PAGES[0]), 'the list ↗'), out(wikiUrl(SHOW.page), 'the show ↗')));
        return h('article', { class: 'overview' }, parts);
    }

    function render(state) {
        clock(state);
        sidebar(state);
        const showing = state.pinned || state.hover;
        const stamp = [showing, state.pinned, state.who, state.block ? Math.floor(state.block / 25) : 0, state.version].join('|');
        if (stamp !== drawn) {
            drawn = stamp;
            const piece = PIECES.find(known => known.id === showing);
            card.replaceChildren(piece ? pieceCard(piece, state) : overviewCard(state));
            card.scrollTop = 0;
        }
        document.body.classList.toggle('has-pin', Boolean(state.pinned) || state.sheet);
        $('lamp').setAttribute('aria-pressed', String(state.lampsOn));
        $('names').setAttribute('aria-pressed', String(state.labels));
        $('finished').setAttribute('aria-pressed', String(state.finished));
    }

    return { render };
}

// The tags that float over the pieces.
export function makeTags(container, actions) {
    const tags = new Map();
    for (const piece of PIECES) {
        const tag = h('button', {
            type: 'button', class: 'tag', data: { piece: piece.id }, tabindex: '-1',
            on: {
                click: () => actions.pin(piece.id),
                pointerenter: () => actions.hover(piece.id),
                pointerleave: () => actions.hover(null),
            },
        }, h('i', {}), h('span', {}, piece.short), h('b', {}, ''));
        container.append(tag);
        tags.set(piece.id, tag);
    }
    function update(state) {
        for (const piece of PIECES) {
            const tag = tags.get(piece.id);
            const items = state.arranged.byPiece.get(piece.id) || [];
            const t = tally(items);
            const mine = state.who ? items.filter(item => !item.done && item.who.includes(state.who)).length : null;
            tag.className = `tag state-${stateOf(t)}${state.pinned === piece.id ? ' on' : ''}${state.hover === piece.id ? ' hover' : ''}${mine === 0 ? ' dim' : ''}${mine ? ' mine' : ''}`;
            tag.lastChild.textContent = t.total ? `${t.done}/${t.total}` : '';
        }
        container.hidden = !state.labels;
    }
    return { tags, update };
}
