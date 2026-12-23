import { describe, test, expect, beforeAll } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import { DateTime } from 'luxon';
import { checkTicketStubRuns, ticketStubRun, unclaimedTicketStubs } from '../src/build_logic/ticket_stubs.js';
import { AVERAGE_BLOCK_TIME } from '../src/build_logic/constants.js';

const showsDir = path.resolve('src/data/shows');
const showFiles = fs.readdirSync(showsDir).filter(file => file.endsWith('.yaml'));
const shows = Object.fromEntries(showFiles.map(file => [
    file.replace('.yaml', ''),
    yaml.load(fs.readFileSync(path.join(showsDir, file), 'utf8')),
]));

// Every run that is on paper, by venue and not by show id: ids move when a block is corrected.
const PRINTED = {
    'Burza #4': [0, 49],
    'Bike Jesus': [50, 99],
    'North Country Camp': [100, 139],
    'The Bundy Museum': [140, 159],
};

describe('Paper ticket stubs', () => {
    test('every printed stub still belongs to its show, whatever block the show is filed under', () => {
        for (const [venue, [first, last]] of Object.entries(PRINTED)) {
            const owners = Object.values(shows).filter(show => {
                const run = show.venue === venue ? ticketStubRun(show) : null;
                return run !== null && run.first === first && run.last === last;
            });
            expect({ venue, owners: owners.length }).toEqual({ venue, owners: 1 });
        }
    });

    test('the runs in the show files have no overlap and no gap', () => {
        const runs = checkTicketStubRuns(shows);
        let next = 0;
        for (const { run } of runs) {
            expect(run.first).toBe(next);
            next = run.last + 1;
        }
    });

    test('two shows with the same stub stop the build, by name', () => {
        const clash = {
            '0-1': { title: 'One', ticket_stubs: { first: 0, count: 10 } },
            '0-2': { title: 'Two', ticket_stubs: { first: 9, count: 10 } },
        };
        expect(() => checkTicketStubRuns(clash)).toThrow('Ticket stub 9 is in two shows: One (0-9) and Two (9-18).');
    });

    test('a run without a proper first number and count stops the build', () => {
        const badRuns = [null, {}, { first: 5 }, { count: 5 }, { first: '5', count: 5 }, { first: -1, count: 5 }, { first: 5, count: 0 }];
        for (const ticket_stubs of badRuns) {
            expect(() => ticketStubRun({ title: 'Typo', ticket_stubs })).toThrow('Typo: ticket_stubs needs');
        }
    });

    test('a show that says nothing of stubs has none', () => {
        expect(ticketStubRun({ title: 'No stubs' })).toBeNull();
    });

    test('a run becomes that many unclaimed stubs, numbered on from the first', () => {
        const stubs = unclaimedTicketStubs(ticketStubRun({ title: 'Three', ticket_stubs: { first: 7, count: 3 } }));
        expect(stubs.map(stub => stub.tokenId)).toEqual([7, 8, 9]);
        expect(stubs.every(stub => stub.claimed === false && stub.owner === null)).toBe(true);
    });
});

describe('Claim pages, drawn by the real generator', () => {
    let generate, claimDir;

    beforeAll(async () => {
        const { initProjectDirs, getProjectDirs } = await import('../src/build_logic/locations.js');
        initProjectDirs('cryptograss.live');
        const { getNunjucksEnv } = await import('../src/build_logic/utils/template_helpers.js');
        getNunjucksEnv('cryptograss.live').addGlobal('get_image', file => `/assets/images/${file}`); // the image index is made by the full build
        const { generateSetStonePages } = await import('../src/build_logic/setstone_utils.js');
        const root = getProjectDirs().outputPrimaryRootDir;
        claimDir = path.join(root, 'cryptograss.live/blox-office/ticketstubs/claim');
        generate = (shows, ...rest) => generateSetStonePages(shows, path.join(root, 'cryptograss.live/setstones'), ...rest);
    });

    test('the pages are the same after a show is renamed to the block it began at', () => {
        const bundy = Object.values(shows).find(show => show.venue === 'The Bundy Museum');
        for (const showId of ['0-25247741', '0-25254342', '0-99999999']) { // projected, corrected, and corrected again
            fs.rmSync(claimDir, { recursive: true, force: true });
            const blockheight = Number(showId.split('-')[1]);
            generate({ [showId]: { ...bundy, sets: {}, blockheight, local_date: 'June 5, 2026' } });

            const pages = fs.readdirSync(claimDir).map(file => parseInt(file)).sort((a, b) => a - b);
            expect(pages).toEqual(Array.from({ length: 20 }, (_, i) => 140 + i));
            const page = fs.readFileSync(path.join(claimDir, '140.html'), 'utf8');
            expect(page).toContain("You've got stub #140");
            expect(page).toContain('140 / {140-159}');
        }
    });

    test("the band's name is today's, except on a stub already printed under the old one", () => {
        const nameOn = venue => {
            const [showId, show] = Object.entries(shows).find(([, s]) => s.venue === venue && s.ticket_stubs);
            fs.rmSync(claimDir, { recursive: true, force: true });
            generate({ [showId]: { ...show, sets: {}, blockheight: 1, local_date: 'D' } });
            const page = fs.readFileSync(path.join(claimDir, `${show.ticket_stubs.first}.html`), 'utf8');
            return page.match(/class="band-names">\s*(.*?)\s*<\/div>/)[1].replace('&#39;', "'");
        };
        for (const venue of Object.keys(PRINTED)) {
            expect(nameOn(venue)).toBe('Justin Holmes and The Immutable String Band');
        }
        expect(nameOn("Dee's Country Cocktail Lounge")).toBe("Justin Holmes' immutable strings");
    });

    test('the public build makes no secret and publishes none', async () => {
        const { getProjectDirs } = await import('../src/build_logic/locations.js');
        const site = path.join(getProjectDirs().outputPrimaryRootDir, 'cryptograss.live');
        fs.rmSync(path.join(site, 'artifacts'), { recursive: true, force: true });
        const show = { title: 'Public', venue: 'V', locality: 'L', region1: 'R', blockheight: 1, local_date: 'D', sets: {}, ticket_stubs: { first: 900, count: 2 } };
        generate({ '0-1': show });

        expect(show.ticketStubs.some(stub => 'secret' in stub)).toBe(false);
        expect(fs.readdirSync(path.join(site, 'artifacts'))).toEqual(['ticket-stubs']);
        for (const page of [path.join(claimDir, '900.html'), path.join(site, 'artifacts/ticket-stubs/0-1-900.html')]) {
            expect(fs.readFileSync(page, 'utf8')).not.toMatch(/Rabbit hash|\b[0-9a-f]{64}\b/);
        }
    });

    test('a claim page reads the code from after the # and, for the stubs already sold, after the ?, then hides it', () => {
        const script = fs.readFileSync(path.join(claimDir, '900.html'), 'utf8')
            .split('<script>').find(part => part.includes('function readCode')).split('</script>')[0];
        const open = (hash, search) => {
            const elements = {};
            const document = { getElementById: id => (elements[id] ??= { hidden: null }) };
            const addresses = [];
            const window = { location: { hash, search, pathname: '/claim/900' }, history: { replaceState: (state, title, to) => addresses.push(to) } };
            const code = new Function('window', 'document', script.replace(/window\.stubCode = readCode\(\);\s*$/, 'return readCode();'))(window, document);
            return { code, addresses, stayed: elements['code-stayed']?.hidden === false };
        };
        expect(open('#secret=abc123', '')).toEqual({ code: 'abc123', addresses: ['/claim/900'], stayed: true });
        expect(open('', '?secret=abc123')).toEqual({ code: 'abc123', addresses: ['/claim/900'], stayed: false }); // it went to the server
        expect(open('', '')).toEqual({ code: null, addresses: [], stayed: false });
    });

    test('a claim page warns against the advice on the back of the stubs already sold', () => {
        // Their paper says you can write "directly to the chain" with the secret, which lets anybody watching claim first.
        const page = fs.readFileSync(path.join(claimDir, '900.html'), 'utf8');
        expect(page).toContain('Never put the code on the blockchain yourself');
    });

    test('once there is a claim contract, a claim page offers to claim and never says it is closed', () => {
        const contract = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
        const show = { title: 'Open', venue: 'V', locality: 'L', region1: 'R', blockheight: 1, local_date: 'D', sets: {}, ticket_stubs: { first: 910, count: 1 } };
        generate({ '0-1': show }, contract);
        const page = fs.readFileSync(path.join(claimDir, '910.html'), 'utf8');
        expect(page).toContain(`data-stub="910" data-contract="${contract}"`);
        expect(page).toContain('Yes, claim it');
        expect(page).toContain('Never put the code on the blockchain yourself');
        expect(page).not.toMatch(/isn't open yet|When claiming opens/);
    });

    test('a claim page offers no claim button while there is no claim contract', () => {
        const page = fs.readFileSync(path.join(claimDir, '900.html'), 'utf8');
        expect(page).toContain("Claiming isn't open yet");
        expect(page).not.toMatch(/claimForm|0x1234567890/);
    });
});

test("Dee's is dated 1 February 2027 where it is played, from block 26,687,614", () => {
    const [showId, show] = Object.entries(shows).find(([, s]) => s.venue === "Dee's Country Cocktail Lounge");
    const projected = 1797962651 + (Number(showId.split('-')[1]) - 26687614) * AVERAGE_BLOCK_TIME;
    const local = DateTime.fromSeconds(projected, { zone: show.timezone });
    expect(local.toFormat('d LLLL yyyy')).toBe('1 February 2027');
    expect(local.hour).toBeGreaterThanOrEqual(17);
    expect(local.hour).toBeLessThanOrEqual(19);
});
