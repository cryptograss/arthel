/**
 * Prints a show's paper ticket stubs. Run it on your own computer: never on a server, never in a build, and never
 * by an emergent. It writes two files into a new folder:
 *
 *     stubs.html      THE SECRETS. Open it, print it, then delete it.
 *     register.json   for the claim contract: each stub's number and the address it is claimed with. No secret.
 *
 *     npm run print-ticket-stubs -- --show 0-26983638 --out ~/dees-stubs
 *
 * The secrets are made once, here, so what is on the paper is what register.json was made from.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomBytes } from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';
import nunjucks from 'nunjucks';
import QRCode from 'qrcode';
import yaml from 'js-yaml';
import { keccak256, toBytes } from 'viem';
import { checkTicketStubRuns, claimAddress, ticketStubRun, unclaimedTicketStubs } from './ticket_stubs.js';

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(srcDir, 'sites/cryptograss.live');

function readShows() {
    const showsDir = path.join(srcDir, 'data/shows');
    const files = fs.readdirSync(showsDir).filter(file => file.endsWith('.yaml'));
    return Object.fromEntries(files.map(file => {
        const showId = file.replace('.yaml', '');
        const show = yaml.load(fs.readFileSync(path.join(showsDir, file), 'utf8'));
        return [showId, { ...show, blockheight: Number(showId.split('-')[1]) }];
    }));
}

/** What a stub's QR code opens. The secret is after a #, which a browser never sends to the server. */
export function claimLink(tokenId, secret) {
    return `https://cryptograss.live/blox-office/ticketstubs/claim/${tokenId}#secret=${secret}`;
}

/** A show's stubs, each with a new secret and the two QR codes that go on its back. */
export async function stubsWithSecrets(run) {
    const drawQr = (text, dark) => QRCode.toString(text, { type: 'svg', margin: 0, color: { dark, light: '#0000' } })
        .then(svg => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);

    return Promise.all(unclaimedTicketStubs(run).map(async stub => {
        const secret = randomBytes(32).toString('hex');
        return {
            ...stub,
            secret,
            rabbitHash: keccak256(toBytes(secret)).slice(0, 12),
            secretQr: await drawQr(secret, '#023712'),
            claimQr: await drawQr(claimLink(stub.tokenId, secret), '#370e02'),
        };
    }));
}

/** The whole print run as one page that asks the network for nothing: a sheet of fronts, its backs, and so on. */
export function stubsPage(show, ticketStubs) {
    const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(siteDir, 'templates')), { autoescape: false });
    env.addGlobal('get_image', file => `data:image/png;base64,${fs.readFileSync(path.join(srcDir, 'images', file)).toString('base64')}`);

    // Only the stubs' own rules: the rest of the sheet asks for fonts and pictures by address.
    const styles = fs.readFileSync(path.join(siteDir, 'styles/styles-common.css'), 'utf8');
    const stubStyles = styles.slice(styles.indexOf('/* Ticket stub things */'));
    return env.render('reuse/ticket-stubs-to-print.njk', { show, ticketStubs, stubStyles });
}

function isInARepository(folder) {
    if (fs.existsSync(path.join(folder, '.git'))) {
        return true;
    }
    return folder !== path.dirname(folder) && isInARepository(path.dirname(folder));
}

/** The folder with any links in it followed, whether or not it is there yet. */
function realFolder(folder) {
    return fs.existsSync(folder) ? fs.realpathSync(folder) : path.join(realFolder(path.dirname(folder)), path.basename(folder));
}

export async function printTicketStubs({ show: showId, out }) {
    const shows = readShows();
    checkTicketStubRuns(shows);
    const show = shows[showId];
    if (!show) {
        throw new Error(`--show needs a show's file name in src/data/shows, like 0-26983638. There is no ${showId}.`);
    }
    const run = ticketStubRun(show);
    if (run === null) {
        throw new Error(`${show.title} has no ticket_stubs in its file.`);
    }
    if (!out) {
        throw new Error('--out needs a new folder to write into, like ~/dees-stubs');
    }
    const folder = realFolder(path.resolve(out.replace(/^~(?=\/|$)/, os.homedir())));
    if (fs.existsSync(folder)) {
        throw new Error(`${folder} is already there, and may hold a print run: name a new folder.`);
    }
    if (isInARepository(folder)) {
        throw new Error(`${folder} is inside a git repository, where the secrets could be committed: name a folder outside it.`);
    }

    const stubs = await stubsWithSecrets(run);
    const page = stubsPage({ ...show, ticketStubRange: `${run.first}-${run.last}` }, stubs);
    const register = stubs.map(stub => ({ tokenId: stub.tokenId, claimAddress: claimAddress(stub.secret) }));
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(folder, 'stubs.html'), page, { mode: 0o600, flag: 'wx' });
    fs.writeFileSync(path.join(folder, 'register.json'), JSON.stringify(register, null, 2) + '\n', { flag: 'wx' });
    return { folder, show, run };
}

const isTheCommand = process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
if (isTheCommand) {
    const options = {};
    for (let i = 2; i < process.argv.length; i += 2) {
        options[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
    }
    try {
        const { folder, show, run } = await printTicketStubs(options);
        console.log(`${show.title}: stubs ${run.first} to ${run.last}`);
        console.log(`  ${folder}/stubs.html      SECRET: print it, then delete it`);
        console.log(`  ${folder}/register.json   for the claim contract: keep it`);
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}
