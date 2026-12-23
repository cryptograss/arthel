/**
 * Claiming a paper ticket stub, on the page its QR code opens (templates/pages/claim-ticket-stub.njk).
 *
 * The code on the paper makes a key, here in the fan's browser, and the key signs which wallet the token goes to.
 * The code itself never leaves this page. Our server gets the signature and pays the gas (maybelle-config,
 * delivery-kid/pinning-service/app/routes/ticket_stubs.py); it can't change where the token goes.
 */
import { createPublicClient, fallback, http, getAddress, isAddress } from 'viem';
import { mainnet } from 'viem/chains';
import { normalize } from 'viem/ens';
import { claimAddress, signClaim, ticketStubsABI } from '../../../build_logic/ticket_stubs.js';

const NOBODY = '0x0000000000000000000000000000000000000000';
// The server offers more for a payment once it has waited 15 minutes (GIVE_UP_SECONDS there), so not before then.
const STUCK_AFTER = 16 * 60 * 1000;
const plot = document.getElementById('stub-claim');
const { contract, payer, rpcs } = plot.dataset;
const stub = BigInt(plot.dataset.stub);
const code = window.stubCode;

const chain = createPublicClient({ chain: mainnet, transport: fallback(rpcs.split(' ').map(url => http(url))) });
const read = (functionName, args = [stub]) => chain.readContract({ address: contract, abi: ticketStubsABI, functionName, args });

/** Shows one step of the plot, and fills in its blanks. Text only: names come from the chain, where anybody can write them. */
function show(step, blanks = {}) {
    for (const element of plot.querySelectorAll('[data-step]')) {
        element.hidden = element.dataset.step !== step;
    }
    const shown = plot.querySelector(`[data-step="${step}"]`);
    for (const [name, text] of Object.entries(blanks)) {
        shown.querySelector(`[data-blank="${name}"]`).textContent = text;
    }
    return shown;
}

function complain(shown, words) {
    const complaint = shown.querySelector('.stub-complaint');
    complaint.textContent = words;
    complaint.hidden = !words;
}

async function showOwner() {
    const owner = await read('ownerOf');
    show('claimed', { owner }).querySelector('a').href = `https://etherscan.io/address/${owner}`;
}

/** The wallet somebody typed, as { address, name }. Throws, in words for a fan, if it isn't one. */
async function walletFrom(typed) {
    if (isAddress(typed, { strict: false })) {
        // An address in mixed case carries its own check for typos. One in a single case doesn't.
        const isMixed = typed.slice(2) !== typed.slice(2).toLowerCase() && typed.slice(2) !== typed.slice(2).toUpperCase();
        if (isMixed && !isAddress(typed)) {
            throw new Error("That address has a typo in it. Copy it from your wallet again.");
        }
        return { address: getAddress(typed), name: '' };
    }
    if (!typed.includes('.')) {
        throw new Error("That isn't a wallet address. It starts with 0x and has 42 characters, or it's a name like yours.eth.");
    }
    let name;
    try {
        name = normalize(typed);
    } catch {
        throw new Error(`${typed} isn't a name a wallet can have.`);
    }
    const address = await chain.getEnsAddress({ name });
    if (!address || address === NOBODY) {
        throw new Error(`${name} doesn't point at a wallet.`);
    }
    return { address, name };
}

function askWhere() {
    const shown = show('where');
    const field = shown.querySelector('input');
    const next = shown.querySelector('[type=submit]');
    const useMine = shown.querySelector('.stub-use-mine');
    complain(shown, '');

    useMine.hidden = !window.ethereum;
    useMine.onclick = async () => {
        try {
            [field.value] = await window.ethereum.request({ method: 'eth_requestAccounts' });
        } catch {
            complain(shown, "Your wallet didn't share its address. You can paste it instead.");
        }
    };
    shown.onsubmit = async event => {
        event.preventDefault();
        complain(shown, '');
        next.disabled = true;
        try {
            const wallet = await walletFrom(field.value.trim());
            if ([NOBODY, getAddress(contract)].includes(wallet.address)) {
                throw new Error("Nobody can use a token sent there. Put in your own wallet's address.");
            }
            confirm(wallet);
        } catch (error) {
            // viem's own errors have a shortMessage, and aren't written for a fan.
            complain(shown, error.shortMessage ? "We couldn't look that up. Check your signal and try again." : error.message);
        } finally {
            next.disabled = false;
        }
    };
}

function confirm({ address, name }) {
    const shown = show('confirm', { address, name });
    const yes = shown.querySelector('.stub-yes');
    complain(shown, '');
    yes.disabled = false;
    shown.querySelector('.stub-back').onclick = askWhere;
    yes.onclick = async () => {
        yes.disabled = true;
        complain(shown, '');
        try {
            const signature = await signClaim(code, { contract, chainId: mainnet.id, stub, to: address });
            const response = await fetch(payer, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ stub: Number(stub), to: address, signature }),
            });
            const answer = await response.json();
            if (!response.ok) {
                throw new Error(typeof answer.detail === 'string' ? answer.detail : "That claim didn't work.");
            }
            await watch(answer.transaction);
        } catch (error) {
            const isOurs = error.constructor === Error;
            complain(shown, isOurs ? error.message : "We couldn't send it. Your stub is safe: check your signal and try again.");
            yes.disabled = false;
        }
    };
}

/** Waits for the token to exist, whoever sent it. A lost signal here loses nothing: the claim is already sent. */
async function watch(transaction) {
    show('sent').querySelector('a').href = `https://etherscan.io/tx/${transaction}`;
    const sentAt = Date.now();
    for (;;) {
        await new Promise(resolve => setTimeout(resolve, 4000));
        if (await read('isClaimed').catch(() => false)) {
            return showOwner();
        }
        if (Date.now() - sentAt > STUCK_AFTER) {
            show('stuck');
        }
    }
}

async function start() {
    show('looking');
    try {
        const [registered, isClaimed] = await Promise.all([read('codeOf'), read('isClaimed')]);
        if (isClaimed) {
            await showOwner();
        } else if (registered === NOBODY) {
            show('unregistered');
        } else if (!code) {
            show('scan');
        } else if (claimAddress(code) !== registered) {
            show('wrong-code');
        } else {
            askWhere();
        }
    } catch {
        show('no-signal').querySelector('button').onclick = start;
    }
}

start();
