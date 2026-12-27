// Checks the demo against the wiki it reads, in a headless Chromium.
//
//   node tools/check.cjs <url>
//
// It reads the to-do lists from PickiPedia itself and counts each piece's items
// its own way. Then it asks the page: the same numbers? each piece as solid as
// that? the piece's own section in the card when the pointer is over it? It
// ends with a phone-sized look. Exit code 0 when every check passes.
//
// Needs playwright-core and a Chromium; CHROME and PLAYWRIGHT_CORE say where.

const path = require('path');
const { pathToFileURL } = require('url');

const core = process.env.PLAYWRIGHT_CORE || '/usr/local/lib/node_modules/playwright/node_modules/playwright-core';
const chrome = process.env.CHROME || '/opt/ms-playwright/chromium-1247/chrome-linux64/chrome';
const { chromium } = require(core);

const url = process.argv[2];
if (!url) {
    console.error('usage: node tools/check.cjs <url>');
    process.exit(2);
}

let failed = 0;
function check(name, ok, detail = '') {
    failed += ok ? 0 : 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const here = file => pathToFileURL(path.join(__dirname, '..', file)).href;

// What the lists say, counted here and not by the page's own code.
async function fromTheWiki(config) {
    const { load } = await import(here('vendor/js-yaml.min.js'));
    const known = new Set(config.PIECES.map(piece => piece.id));
    const counts = new Map(config.PIECES.map(piece => [piece.id, { done: 0, total: 0 }]));
    const overall = { done: 0, total: 0 }; // an item counts once here, however many pieces it is on
    const lists = [];
    const answer = await (await fetch(`${config.API}?action=query&prop=revisions&rvprop=content%7Cids&rvslots=main`
        + `&titles=${config.TODO_PAGES.map(encodeURIComponent).join('%7C')}&format=json&formatversion=2`)).json();
    for (const title of config.TODO_PAGES) {
        const page = answer.query.pages.find(found => found.title === title);
        if (!page || page.missing) {
            lists.push({ title, missing: true });
            continue;
        }
        const text = page.revisions[0].slots.main.content;
        const blocks = text.split('<todo>').slice(1).map(rest => rest.split('</todo>')[0]);
        let items = 0;
        for (const block of blocks) {
            for (const item of load(block) || []) {
                items += 1;
                const pieces = String(item.piece ?? '').split(',').map(id => id.trim().toLowerCase()).filter(id => known.has(id));
                for (const id of new Set(pieces)) {
                    counts.get(id).total += 1;
                    counts.get(id).done += item.done ? 1 : 0;
                }
                if (pieces.length) {
                    overall.total += 1;
                    overall.done += item.done ? 1 : 0;
                }
            }
        }
        lists.push({ title, revid: page.revisions[0].revid, blocks: blocks.length, items });
    }
    return { counts, overall, lists };
}

async function open(browser, address, viewport, hasTouch = false) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, hasTouch });
    const errors = [];
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
    page.on('requestfailed', request => errors.push(`failed: ${request.url()}`));
    await page.goto(address);
    await page.waitForFunction('window.merchTable && window.merchTable.state.readAt', null, { timeout: 60000 });
    await page.waitForFunction('window.merchTable.probe && window.merchTable.probe.settled()', null, { timeout: 60000 });
    return { page, errors };
}

(async () => {
    const config = await import(here('src/config.js'));
    const wiki = await fromTheWiki(config);
    for (const list of wiki.lists) {
        check(`${list.title} is there, in one <todo> block`, !list.missing && list.blocks === 1,
            list.missing ? 'missing' : `r${list.revid}, ${list.items} items, ${list.blocks} block(s)`);
    }

    const browser = await chromium.launch({
        executablePath: chrome,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });

    // ---- a desk
    const { page, errors } = await open(browser, url, { width: 1440, height: 900 });
    const seen = await page.evaluate(pieces => {
        const { state, probe } = window.merchTable;
        const rows = {};
        for (const id of pieces) {
            const row = document.querySelector(`.row[data-piece="${id}"]`);
            rows[id] = {
                number: row ? row.querySelector('.num').textContent : null,
                share: probe.fills.get(id).share,
                section: state.docs.sections.has(id),
                tag: getComputedStyle(document.querySelector(`.tag[data-piece="${id}"]`)).display !== 'none',
            };
        }
        return {
            rows,
            overall: document.querySelector('#overall .big').textContent,
            docs: { missing: state.docs.missing, revid: state.docs.revid, unmatched: state.docs.unmatched.map(section => section.title) },
            problems: state.problems,
            unplaced: state.arranged.unplaced.filter(item => !item.done).length,
            strangers: state.arranged.unplaced.filter(item => item.strangers.length).map(item => `${item.strangers.join(', ')} ("${item.task}")`),
            block: state.block,
        };
    }, config.PIECES.map(piece => piece.id));

    check('the page reads the wiki with no trouble', seen.problems.length === 0, seen.problems.join('; '));
    check(`${config.DOCS_PAGE} is there`, !seen.docs.missing, `r${seen.docs.revid}`);
    check('the block comes from Ethereum', Number.isInteger(seen.block) && seen.block > 26e6, String(seen.block));

    const wrong = [];
    const unsolid = [];
    const undocumented = [];
    const untagged = [];
    for (const piece of config.PIECES) {
        const want = wiki.counts.get(piece.id);
        const got = seen.rows[piece.id];
        if (got.number !== (want.total ? `${want.done}/${want.total}` : '–')) {
            wrong.push(`${piece.id}: the page says ${got.number}, the lists say ${want.done}/${want.total}`);
        }
        if (Math.abs(got.share - (want.total ? want.done / want.total : 0)) > 1e-9) {
            unsolid.push(`${piece.id}: drawn ${got.share}, wants ${want.done}/${want.total}`);
        }
        if (!got.section) {
            undocumented.push(piece.id);
        }
        if (!got.tag) {
            untagged.push(piece.id);
        }
    }
    check("each piece's numbers are the lists' numbers", wrong.length === 0, wrong.join('; '));
    check('each piece is as solid as its items are done', unsolid.length === 0, unsolid.join('; '));
    check('each piece has its section of the docs', undocumented.length === 0, undocumented.join(', '));
    check('each piece has its tag in view', untagged.length === 0, untagged.join(', '));
    check("no item names a piece that isn't there", seen.strangers.length === 0, seen.strangers.join(' | '));
    console.log(`      ${seen.unplaced} open item(s) on the table's own list are on no piece`);

    check("the number at the top is the lists' number", seen.overall === `${wiki.overall.done} of ${wiki.overall.total} done`,
        `page "${seen.overall}", lists ${wiki.overall.done} of ${wiki.overall.total}`);

    // Point at each piece: its card comes up, with its name and its docs.
    const unreachable = [];
    const deaf = [];
    const marked = [];
    for (const piece of config.PIECES) {
        const spot = await page.evaluate(id => {
            const { probe } = window.merchTable;
            for (const at of probe.screen(id)) {
                const under = document.elementFromPoint(at.x, at.y);
                if (under && under.id === 'stage' && probe.pieceAt(at.x, at.y) === id) {
                    return at;
                }
            }
            return null;
        }, piece.id);
        if (!spot) {
            unreachable.push(piece.id);
            continue;
        }
        await page.mouse.move(spot.x, spot.y);
        try {
            await page.waitForFunction(([id, name]) => window.merchTable.state.hover === id
                && document.querySelector('#card h2') && document.querySelector('#card h2').textContent === name
                && document.querySelector('#card .doc.summary'), [piece.id, piece.name], { timeout: 8000 });
        } catch {
            deaf.push(piece.id);
            continue;
        }
        // The wiki marks what a bot wrote and nobody has verified, in two ways. The card says so once.
        const marks = await page.evaluate(() => {
            const card = document.querySelector('#card');
            return {
                stray: card.querySelectorAll('.pv-proposed__badge, .pv-proposed__byline').length
                    + [...card.querySelectorAll('sup')].filter(el => /unverified/i.test(el.textContent)).length,
                unsaid: Boolean(card.querySelector('[data-proposed-by]')) && !card.querySelector('.unverified'),
            };
        });
        if (marks.stray) {
            marked.push(`${piece.id}: ${marks.stray} of the wiki's own marks`);
        } else if (marks.unsaid) {
            marked.push(`${piece.id}: nothing says who wrote it`);
        }
    }
    check('each piece can be pointed at from where the page opens', unreachable.length === 0, unreachable.join(', '));
    check('pointing at a piece brings up its card and its docs', deaf.length === 0, deaf.join(', '));
    check("a card says once who wrote what nobody has verified, and carries none of the wiki's marks", marked.length === 0, marked.join(', '));

    // Click keeps it; Escape lets go.
    {
        const id = 'tip-bucket';
        const spot = await page.evaluate(wanted => {
            const { probe } = window.merchTable;
            return probe.screen(wanted).find(at => document.elementFromPoint(at.x, at.y).id === 'stage' && probe.pieceAt(at.x, at.y) === wanted) || null;
        }, id);
        await page.mouse.click(spot.x, spot.y);
        const pinned = await page.evaluate(() => [window.merchTable.state.pinned, location.hash]);
        check('a click keeps a piece open, and puts it in the address', pinned[0] === id && pinned[1] === `#${id}`, pinned.join(' '));
        await page.keyboard.press('Escape');
        const after = await page.evaluate(() => [window.merchTable.state.pinned, location.hash]);
        check('Escape lets it go', after[0] === null && after[1] === '', JSON.stringify(after));
    }
    check('a desk: no errors from the page', errors.length === 0, errors.join(' | '));
    await page.close();

    // ---- a phone, opened at a piece's own address
    const phone = await open(browser, `${url}#set-stones`, { width: 390, height: 844 }, true);
    const small = await phone.page.evaluate(() => {
        const card = document.getElementById('card').getBoundingClientRect();
        const tag = document.querySelector('.tag[data-piece="set-stones"]').getBoundingClientRect();
        return {
            pinned: window.merchTable.state.pinned,
            title: document.querySelector('#card h2').textContent,
            sideways: document.documentElement.scrollWidth - window.innerWidth,
            cardTop: card.top,
            tagBottom: tag.bottom,
            height: window.innerHeight,
        };
    });
    check('a phone: a piece\'s address opens its card', small.pinned === 'set-stones' && small.title === 'Set Stones', `${small.pinned}, "${small.title}"`);
    check('a phone: nothing runs off the side', small.sideways <= 0, `${small.sideways}px`);
    check('a phone: the piece shows above its card', small.cardTop < small.height && small.tagBottom < small.cardTop, `tag ends at ${Math.round(small.tagBottom)}, card starts at ${Math.round(small.cardTop)}`);
    check('a phone: no errors from the page', phone.errors.length === 0, phone.errors.join(' | '));
    await phone.page.close();

    await browser.close();
    console.log(failed ? `\n${failed} failed` : '\nall passed');
    process.exit(failed ? 1 : 0);
})().catch(error => {
    console.error('FAIL', error);
    process.exit(1);
});
