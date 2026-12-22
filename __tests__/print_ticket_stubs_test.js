import { describe, test, expect } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { claimLink, printTicketStubs, stubsPage, stubsWithSecrets } from '../src/build_logic/print_ticket_stubs.js';
import { claimAddress } from '../src/build_logic/ticket_stubs.js';

const freshFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'stubs-'));
const deesFile = fs.readdirSync('src/data/shows').find(file => fs.readFileSync(path.join('src/data/shows', file), 'utf8').includes("Dee's Country"));
const dees = deesFile.replace('.yaml', '');

describe('Printing ticket stubs', () => {
    test('the register has every stub of the show, each with its own address', async () => {
        const { folder } = await printTicketStubs({ show: dees, out: path.join(freshFolder(), 'run') });
        const register = JSON.parse(fs.readFileSync(path.join(folder, 'register.json'), 'utf8'));
        expect(register.map(stub => stub.tokenId)).toEqual(Array.from({ length: 40 }, (_, i) => 160 + i));
        expect(new Set(register.map(stub => stub.claimAddress)).size).toBe(40);
        expect(fs.statSync(path.join(folder, 'stubs.html')).mode & 0o077).toBe(0);
    });

    test('three stubs to a sheet, each sheet of fronts followed by its backs, and nothing fetched', async () => {
        const stubs = await stubsWithSecrets({ first: 5, count: 4, last: 8 });
        const page = stubsPage({ venue: 'V', locality: 'L', region1: 'R', blockheight: 1, ticketStubRange: '5-8' }, stubs);
        const order = [...page.matchAll(/id="ticket-stub-(front|back)-(\d+)"/g)].map(match => `${match[1]} ${match[2]}`);
        expect(order).toEqual(['front 5', 'front 6', 'front 7', 'back 5', 'back 6', 'back 7', 'front 8', 'back 8']);
        expect(page.match(/<script|<link|https?:\/\//g)).toBeNull();
        expect(page.match(/src="(?!data:)/g)).toBeNull();
        for (const stub of stubs) {
            expect(page).toContain(stub.secretQr);
            expect(page).toContain(stub.claimQr);
        }
    });

    test('the secret is after the #, so scanning a stub does not send it to the server', () => {
        const url = new URL(claimLink(160, 'abc'));
        expect(url.pathname).toBe('/blox-office/ticketstubs/claim/160');
        expect(url.search).toBe('');
        expect(url.hash).toBe('#secret=abc');
    });

    test('a secret always makes the same address: the paper cannot change', () => {
        expect(claimAddress('00'.repeat(32))).toBe('0xa7721494F9de029010f0752cA41f794B6B4E55Cc');
    });

    test('the command says nothing secret, and refuses to print twice into one folder', () => {
        const out = path.join(freshFolder(), 'run');
        const command = ['src/build_logic/print_ticket_stubs.js', '--show', dees, '--out', out];
        const said = execFileSync(process.execPath, command, { encoding: 'utf8' });
        expect(said).toContain('stubs 160 to 199');
        expect(said).not.toMatch(/[0-9a-f]{64}/);
        expect(() => execFileSync(process.execPath, command, { stdio: 'pipe' })).toThrow('already there');
    });

    test('it will not write inside a repository, even through a link, or print a show without stubs', async () => {
        const folder = freshFolder();
        fs.mkdirSync(path.join(folder, 'repo/.git'), { recursive: true });
        fs.symlinkSync(path.join(folder, 'repo'), path.join(folder, 'link'));
        await expect(printTicketStubs({ show: dees, out: path.join(folder, 'link/a/run') })).rejects.toThrow('git repository');
        await expect(printTicketStubs({ show: '0-25519700', out: path.join(folder, 'run') })).rejects.toThrow('has no ticket_stubs');
        await expect(printTicketStubs({ show: '0-1', out: path.join(folder, 'run') })).rejects.toThrow('There is no 0-1');
        await expect(printTicketStubs({ show: dees })).rejects.toThrow('--out needs');
    });
});
