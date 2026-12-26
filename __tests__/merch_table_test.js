// The merch table demo (merch-table/): how it reads a to-do list from PickiPedia,
// and which piece of the table each item lands on. No browser and no network here:
// merch-table/tools/check.cjs is the one that opens the page against the live wiki.

import { itemsOf, arrange, tally, anchorOf, headingKey, wikiUrl } from '../merch-table/src/data.js';
import { PIECES, TODO_PAGES, DOCS_PAGE, SHOW } from '../merch-table/src/config.js';

const [TABLE_LIST, MERCH_LIST] = TODO_PAGES;

const page = `Words above the list, which are not items.

<todo>
- task: "Print one sheet of Dee's stubs on real paper and scan both codes"
  who: justin
  by: re
  kind: hands
  piece: ticket-stubs
  due: 26910000
- task: "Set the price of a ticket stub at Dee's"
  who: justin, skyler
  kind: decide
  piece: ticket-stubs, price-sign
  priority: 2
  link: https://pickipedia.xyz/wiki/Cryptograss:Merch_table#Ticket_stubs
  note: "The door is $10."
- task: Bring a cloth for the table
  who: [Justin, skyler]
  piece: Table
  done: true
- task: Nobody's piece
  kind: Decide
- task: A piece nobody knows
  piece: banjo, table
</todo>`;

describe('the merch table reads a to-do list', () => {
    const { items, blocks } = itemsOf(page, TABLE_LIST);

    test('every item, in order, from the one block', () => {
        expect(blocks).toBe(1);
        expect(items.map(item => item.task)).toEqual([
            "Print one sheet of Dee's stubs on real paper and scan both codes",
            "Set the price of a ticket stub at Dee's",
            'Bring a cloth for the table',
            "Nobody's piece",
            'A piece nobody knows',
        ]);
        expect(items.map(item => item.position)).toEqual([0, 1, 2, 3, 4]);
    });

    test('piece: names one piece or several, in any case', () => {
        expect(items.map(item => item.pieces)).toEqual([
            ['ticket-stubs'], ['ticket-stubs', 'price-sign'], ['table'], [], ['banjo', 'table'],
        ]);
    });

    test('who is a list, however it was written', () => {
        expect(items[0].who).toEqual(['justin']);
        expect(items[1].who).toEqual(['justin', 'skyler']);
        expect(items[2].who).toEqual(['justin', 'skyler']);
        expect(items[3].who).toEqual([]);
    });

    test('due is a block height, priority a number, and both may be absent', () => {
        expect(items[0].due).toBe(26910000);
        expect(items[0].priority).toBeNull();
        expect(items[1].due).toBeNull();
        expect(items[1].priority).toBe(2);
    });

    test('a block height may be written with commas', () => {
        const [item] = itemsOf('<todo>\n- task: x\n  due: 26,910,000\n</todo>', TABLE_LIST).items;
        expect(item.due).toBe(26910000);
        expect(item.dueUnread).toBe('');
    });

    test("a date on a due line isn't a block height, and nothing guesses one from it", () => {
        const dated = itemsOf('<todo>\n- task: x\n  due: 2027-01-22\n- task: y\n  due: soon\n- task: z\n  due: 12\n</todo>', TABLE_LIST).items;
        expect(dated.map(item => item.due)).toEqual([null, null, null]);
        expect(dated.map(item => item.dueUnread)).toEqual(['2027-01-22', 'soon', '12']);
    });

    test('kind is read in any case', () => {
        expect(items[3].kind).toBe('decide');
    });

    test('an item links to its own line on the wiki', () => {
        expect(items[1].where).toBe('https://pickipedia.xyz/wiki/VersionControl:Todo/merch.table#todo-set-the-price-of-a-ticket-stub-at-dee-s');
        expect(items[1].page).toBe(TABLE_LIST);
    });

    test('a list in two blocks is read whole, and says it is in two', () => {
        const two = itemsOf('<todo>\n- task: one\n</todo>\nwords\n<todo>\n- task: two\n</todo>', TABLE_LIST);
        expect(two.blocks).toBe(2);
        expect(two.items.map(item => item.task)).toEqual(['one', 'two']);
    });

    test('a list that is not a list says so', () => {
        expect(() => itemsOf('<todo>\ntask: not a list\n</todo>', TABLE_LIST)).toThrow(/not a list/);
        expect(itemsOf('<todo>\n</todo>', TABLE_LIST).items).toEqual([]);
        expect(itemsOf('no list here', TABLE_LIST)).toEqual({ items: [], blocks: 0 });
    });

    test('an item with no task is left out, as the wiki leaves it out', () => {
        const some = itemsOf('<todo>\n- note: no task\n- task: ""\n- just words\n- task: [a, b]\n</todo>', TABLE_LIST);
        expect(some.items.map(item => item.task)).toEqual(['just words']);
    });
});

describe('done is what the wiki calls done', () => {
    // PickiPediaContent/src/Todo.php asks PHP's empty(): these are the cases that differ from JavaScript's own idea.
    const done = value => itemsOf(`<todo>\n- task: x\n  done: ${value}\n</todo>`, TABLE_LIST).items[0].done;

    test.each([['true'], ['yes'], ['1'], ['"Dropped. Justin, 12 Dec: you can nix it."'], ['no'], ['[x]']])('done: %s is done', value => {
        expect(done(value)).toBe(true);
    });

    test.each([['false'], ['0'], ['"0"'], ['""'], ['~'], ['[]'], ['{}']])('done: %s is not', value => {
        expect(done(value)).toBe(false);
    });

    test('no done line is not done', () => {
        expect(itemsOf('<todo>\n- task: x\n</todo>', TABLE_LIST).items[0].done).toBe(false);
    });
});

describe("an item's link goes where the wiki sends it", () => {
    const href = link => itemsOf(`<todo>\n- task: x\n  link: "${link}"\n</todo>`, MERCH_LIST).items[0].href;

    test('a web address, as it is', () => {
        expect(href('https://deeslounge.com/shows-events/')).toBe('https://deeslounge.com/shows-events/');
    });
    test('a message in the Mood the list belongs to', () => {
        expect(href('#m-7f9975d6')).toBe('https://magenta.pickipedia.xyz/moods/merch/#m-7f9975d6');
    });
    test('a Mood, and a thread of one', () => {
        expect(href('#ramp')).toBe('https://magenta.pickipedia.xyz/moods/ramp/');
        expect(href('#merch.table')).toBe('https://magenta.pickipedia.xyz/moods/merch.table/');
    });
    test('anything else is a page on the wiki', () => {
        expect(href("Cryptograss:Dee's, Feb 1st 2027")).toBe("https://pickipedia.xyz/wiki/Cryptograss:Dee's%2C_Feb_1st_2027");
    });
    test('no link is no link', () => {
        expect(itemsOf('<todo>\n- task: x\n</todo>', MERCH_LIST).items[0].href).toBeNull();
    });
});

describe("an item's anchor is the one the wiki gives its line", () => {
    // Todo::anchor in PickiPediaContent/src/Todo.php. These three are as the wiki rendered them
    // (VersionControl:Todo/merch.table, r25537): the first two are cut at sixty characters.
    test.each([
        ["Ask Dee's about the merch spot: a table and its size, an outlet, the light, phone signal, where posters can go",
            'todo-ask-dee-s-about-the-merch-spot-a-table-and-its-size-an-outle'],
        ['Pick the printer: a Canon SELPHY CP1500 fits (4x6 cards, prints from a phone or a laptop, about $160-180)',
            'todo-pick-the-printer-a-canon-selphy-cp1500-fits-4x6-cards-prints'],
        ['Buy the lights', 'todo-buy-the-lights'],
    ])('%s', (task, anchor) => {
        expect(anchorOf(task)).toBe(anchor);
    });

    test('letters outside a to z count as gaps, as they do there', () => {
        expect(anchorOf('Señor — “quoted” ¿qué?')).toBe('todo-se-or-quoted-qu');
    });
});

describe('items land on pieces', () => {
    const table = { title: TABLE_LIST, items: itemsOf(page, TABLE_LIST).items };
    const merch = {
        title: MERCH_LIST,
        items: itemsOf(`<todo>
- task: Renew cryptograss.live
  piece: ticket-stubs, set-stones
- task: Something about the record, not the table
- task: Merged long ago
  piece: ticket-stubs
  done: true
</todo>`, MERCH_LIST).items,
    };
    const { byPiece, unplaced } = arrange([table, merch]);
    const tasks = id => byPiece.get(id).map(item => item.task);

    test('each item is on every piece it names, from either list', () => {
        expect(tasks('ticket-stubs')).toEqual([
            "Print one sheet of Dee's stubs on real paper and scan both codes",
            "Set the price of a ticket stub at Dee's",
            'Renew cryptograss.live',
            'Merged long ago',
        ]);
        expect(tasks('price-sign')).toEqual(["Set the price of a ticket stub at Dee's"]);
        expect(tasks('set-stones')).toEqual(['Renew cryptograss.live']);
        expect(tasks('table')).toEqual(['Bring a cloth for the table', 'A piece nobody knows']);
    });

    test('every piece has a list, even an empty one', () => {
        expect([...byPiece.keys()]).toEqual(PIECES.map(piece => piece.id));
        expect(tasks('hats')).toEqual([]);
    });

    test("the table's own list hides nothing: an item with no piece still shows", () => {
        expect(unplaced.map(item => item.task)).toEqual(["Nobody's piece", 'A piece nobody knows']);
    });

    test('a piece nobody knows is said, by name', () => {
        expect(unplaced[1].strangers).toEqual(['banjo']);
    });

    test("another list's items with no piece are that list's business", () => {
        expect(unplaced.map(item => item.task)).not.toContain('Something about the record, not the table');
    });

    test('a piece is as done as its items', () => {
        expect(tally(byPiece.get('ticket-stubs'))).toEqual({ done: 1, total: 4, open: 3, share: 0.25 });
        expect(tally(byPiece.get('table'))).toEqual({ done: 1, total: 2, open: 1, share: 0.5 });
        expect(tally([])).toEqual({ done: 0, total: 0, open: 0, share: 0 });
    });
});

describe('what is on the table', () => {
    test('each piece has an id of its own, a name, a section of the docs and a way to fill', () => {
        expect(new Set(PIECES.map(piece => piece.id)).size).toBe(PIECES.length);
        expect(new Set(PIECES.map(piece => headingKey(piece.section))).size).toBe(PIECES.length);
        for (const piece of PIECES) {
            expect(piece.id).toMatch(/^[a-z][a-z0-9-]*$/);
            expect(piece.name).toBeTruthy();
            expect(piece.short).toBeTruthy();
            expect(['x', 'y', 'z']).toContain(piece.fill);
        }
    });

    test('what Justin asked for on 26 Dec 2026 is each a piece', () => {
        const ids = PIECES.map(piece => piece.id);
        for (const id of ['ticket-stubs', 'tip-bucket', 'tap-to-pay', 'set-stones', 'stone-printer', 'chartifacts',
            'poster-projects', 'poster-merch', 'lights', 'hats', 'shirts', 'stickers']) {
            expect(ids).toContain(id);
        }
    });

    test('a heading matches its piece whatever its case and punctuation', () => {
        expect(headingKey('Poster: what each thing is')).toBe(headingKey('poster — What each thing is'));
    });

    test('the show is the one in the show file', async () => {
        const { readFileSync } = await import('fs');
        const { load } = await import('js-yaml');
        const show = load(readFileSync(new URL('../src/data/shows/0-26983638.yaml', import.meta.url), 'utf8'));
        expect(SHOW.block).toBe(26983638);
        expect(SHOW.label).toContain(show.venue);
    });

    test("the stub on the table is the stub we print: the demo's copy of the picture is the same file", async () => {
        const { readFileSync } = await import('fs');
        const copy = readFileSync(new URL('../merch-table/assets/ticket-stub.png', import.meta.url));
        const printed = readFileSync(new URL('../src/images/ticket-stub-gridremoved.png', import.meta.url));
        // If the stub's art has changed, copy it over again.
        expect(copy.equals(printed)).toBe(true);
    });

    test('pages are addressed as the wiki addresses them', () => {
        expect(wikiUrl(DOCS_PAGE)).toBe('https://pickipedia.xyz/wiki/Cryptograss:Merch_table');
        expect(wikiUrl(DOCS_PAGE, 'Ticket_stubs')).toBe('https://pickipedia.xyz/wiki/Cryptograss:Merch_table#Ticket_stubs');
    });
});
