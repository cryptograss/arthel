// How far behind the chain is /bacon/?
//
// The screen on the table shows pickipedia.xyz/bacon, and somebody who has just bought a Set
// Stone wants to see it there before they walk away. The page draws from one file, graph.json,
// made when the wiki is built: a stone is on the screen only once a build has read it off
// Arbitrum, the build has been deployed, and the page has been opened again. This reads the
// contract and that file, and says how far apart they are.
//
//   node tools/bacon-lag.cjs                one reading; exit code 0 when all three checks pass
//   node tools/bacon-lag.cjs --limit 120    ...with the stones read under two minutes ago (half a minute if not said)
//   node tools/bacon-lag.cjs --watch        keeps reading: a line when the chain gets a stone, and a line
//                                           for each new graph saying how long it took to be live
//   node tools/bacon-lag.cjs --watch --for 1800     ...for half an hour, then the tally
//
// It reads only the file. If the page comes to read the chain itself, a stone can be on the
// screen before it is in the file, and the stopwatch that counts then is one that looks at the page.
//
// No packages: Node 18 or later.

const path = require('path');
const { pathToFileURL } = require('url');

const GRAPH = 'https://pickipedia.xyz/assets/connectome/graph.json';
const ARBITRUM = ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'];
const TOTAL_SUPPLY = '0x18160ddd'; // totalSupply(), as pickipedia's tools/set_stones.py asks it
const AGENT = { 'user-agent': 'merch-table-bacon-lag' };

// ---------------------------------------------------------------- what the graph says

// Tonight's show as the graph names it. Justin's shows are artist 0 in arthel (src/data/shows/0-<block>.yaml).
//
// A stone hangs on one name, arthel:show:0-<block> (pickipedia's tools/set_stones.py attach), and it is the name
// the table's screen opens. So it is the one the check wants. What puts a night under it depends on which
// pickipedia is live:
//   up to e2318f2 (27 Dec 2026)     only the show's file here, once it names a band. The show's page on the
//                                   wiki, once a person has verified who was on stage, is a second night under
//                                   a name of its own, wiki:Show:JustinHolmes-<block>: it says "Nothing of
//                                   this plays here. Shown as a last resort.", and holds no stones.
//   with one_night (fbad87f, on     the file naming a band, or the page's lineup verified. Either is enough,
//   pickipedia:blu/one-night)       and both make one night, under arthel's name. The page's name is no entry
//                                   of its own then: graph.json's `aka` points it at the night.
const showKey = show => `arthel:show:0-${show.block}`;
const pageKey = show => `wiki:Show:JustinHolmes-${show.block}`;

// What graph.json holds of the stones: which the page can draw, and when they were read off the chain.
// `page` is the night's other name, where it has one: whether the graph has it is said, and nothing more.
function stonesIn(graph, key, page) {
    const music = graph.music || [];
    const at = music.findIndex(entry => Array.isArray(entry) && entry[0] === key);
    const placed = Object.values(graph.stones || {}).flat();
    const read = graph.stones_read || {};
    return {
        show: at >= 0,
        page: page && music.some(entry => Array.isArray(entry) && entry[0] === page) ? page : null,
        tonight: at >= 0 ? (graph.stones || {})[String(at)] || [] : [],
        tokens: placed.map(stone => stone[0]).sort((a, b) => a - b),
        contract: read.contract || null,
        block: Number.isInteger(read.block) ? read.block : null,
        total: Number.isInteger(read.total) ? read.total : null,
    };
}

// The three things a fan at the table needs to be true. Each: [what, whether, how it is].
function judge({ key, graph, chainTotal, age, limit }) {
    const missing = chainTotal - graph.tokens.length;
    return [
        ["tonight's show is on the graph", graph.show,
            graph.show ? `${key}, with ${graph.tonight.length} of its stones`
                : graph.page ? `${key} isn't in it. Its page is, as ${graph.page}: a night of its own, and no stone hangs on that name`
                    : `${key} isn't in it, so a stone of tonight's has nowhere to hang`],
        ['every Set Stone on the chain is on the graph', chainTotal !== null && missing === 0,
            chainTotal === null ? "the chain didn't answer" : `${graph.tokens.length} of ${chainTotal}${missing > 0 ? `: ${missing} the page can't draw yet` : ''}`],
        [`the graph's stones were read off the chain under ${limit} seconds ago`, age !== null && age < limit,
            age === null ? "the graph doesn't say when" : `${age} seconds ago, at Arbitrum block ${graph.block.toLocaleString('en-US')}`],
    ];
}

// ---------------------------------------------------------------- asking

async function rpc(method, params) {
    let last;
    for (const url of ARBITRUM) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...AGENT },
                body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
            });
            const answer = await response.json();
            if (answer.error) {
                throw new Error(answer.error.message || JSON.stringify(answer.error));
            }
            return answer.result;
        } catch (error) {
            last = error;
        }
    }
    throw last;
}

const blockTime = async block => parseInt((await rpc('eth_getBlockByNumber', [block === 'latest' ? block : `0x${block.toString(16)}`, false])).timestamp, 16);
const supply = async contract => parseInt(await rpc('eth_call', [{ to: contract, data: TOTAL_SUPPLY }, 'latest']), 16);

async function fileDate() {
    const response = await fetch(GRAPH, { method: 'HEAD', headers: AGENT });
    if (!response.ok) {
        throw new Error(`pickipedia.xyz answered ${response.status} for graph.json`);
    }
    return response.headers.get('last-modified') || '';
}

async function readGraph(key, page) {
    const response = await fetch(GRAPH, { headers: AGENT });
    if (!response.ok) {
        throw new Error(`pickipedia.xyz answered ${response.status} for graph.json`);
    }
    return { modified: response.headers.get('last-modified') || '', ...stonesIn(await response.json(), key, page) };
}

// ---------------------------------------------------------------- saying

const clock = seconds => new Date(seconds * 1000).toISOString().slice(11, 19) + 'Z';
const now = () => Math.round(Date.now() / 1000);

async function once(key, limit, page) {
    const graph = await readGraph(key, page);
    const [chainTotal, read, head] = await Promise.all([
        graph.contract ? supply(graph.contract).catch(() => null) : null,
        graph.block ? blockTime(graph.block).catch(() => null) : null,
        blockTime('latest').catch(() => null),
    ]);
    const age = read && head ? head - read : null;
    let failed = 0;
    for (const [what, ok, how] of judge({ key, graph, chainTotal, age, limit })) {
        failed += ok ? 0 : 1;
        console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}: ${how}`);
    }
    console.log(`      the file was made ${graph.modified}; the contract is ${graph.contract} on Arbitrum One`);
    return failed;
}

async function watch(key, seconds, page) {
    const until = seconds ? Date.now() + seconds * 1000 : Infinity;
    const waits = []; // seconds from a build's reading of the chain to its graph being live
    const gaps = []; // seconds between one reading and the next
    let modified = null;
    let contract = null;
    let chainTotal = null;
    let lastRead = null;
    const minted = new Map(); // a total the chain reached -> when this saw it
    const tally = () => {
        const range = list => (list.length ? `${Math.min(...list)} to ${Math.max(...list)} seconds (${list.length} seen)` : 'none seen');
        console.log(`\nfrom a build reading the chain to its graph being live: ${range(waits)}`);
        console.log(`from one reading to the next: ${range(gaps)}`);
    };
    process.on('SIGINT', () => {
        tally();
        process.exit(0);
    });
    console.log(`watching ${GRAPH} and the Set Stone contract; Ctrl-C for the tally`);
    while (Date.now() < until) {
        try {
            const date = await fileDate();
            if (date !== modified) {
                const first = modified === null;
                const seen = now();
                const graph = await readGraph(key, page);
                modified = graph.modified;
                contract = graph.contract;
                const read = graph.block ? await blockTime(graph.block) : null;
                if (read && lastRead && read > lastRead) {
                    gaps.push(read - lastRead);
                }
                // The first graph was there before this started watching: when it went live isn't known.
                const wait = read && !first ? seen - read : null;
                if (wait !== null) {
                    waits.push(wait);
                }
                lastRead = read || lastRead;
                console.log(`${clock(seen)}  graph  ${graph.tokens.length} stones, read off the chain at ${read ? clock(read) : '?'}`
                    + (wait !== null ? `, live ${wait} seconds later` : ' (already live when this began)')
                    + (graph.show ? '' : graph.page ? "; tonight's show is in it by its page's name only" : "; tonight's show isn't in it"));
                for (const [total, at] of minted) {
                    if (graph.tokens.length >= total) {
                        console.log(`${clock(seen)}  stone ${total} is in the graph, ${seen - at} seconds after the chain had it. An open page still has to be opened again.`);
                        minted.delete(total);
                    }
                }
            }
            if (contract) {
                const total = await supply(contract);
                if (chainTotal !== null && total > chainTotal) {
                    console.log(`${clock(now())}  chain  ${total} stones (it was ${chainTotal}): the clock is running`);
                    minted.set(total, now());
                }
                chainTotal = total;
            }
        } catch (error) {
            console.log(`${clock(now())}  couldn't read: ${error.message}`);
        }
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
    tally();
}

async function main(args) {
    const { SHOW } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'config.js')).href);
    const flag = name => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : NaN);
    const key = showKey(SHOW);
    if (args.includes('--watch')) {
        await watch(key, flag('--for') || 0, pageKey(SHOW));
        return 0;
    }
    return once(key, flag('--limit') || 30, pageKey(SHOW));
}

module.exports = { showKey, pageKey, stonesIn, judge };

if (require.main === module) {
    main(process.argv.slice(2)).then(failed => process.exit(failed ? 1 : 0)).catch(error => {
        console.error('FAIL', error.message);
        process.exit(1);
    });
}
