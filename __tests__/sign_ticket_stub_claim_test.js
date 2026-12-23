import { describe, test, expect } from '@jest/globals';
import { recoverMessageAddress, encodeAbiParameters, keccak256 } from 'viem';
import { claimAddress, signClaim } from '../src/build_logic/ticket_stubs.js';

const secret = 'ab'.repeat(32);
const claim = { contract: '0x5FbDB2315678afecb367f032d93F642f64180aa3', chainId: 1, stub: 173n, to: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' };

describe('A ticket stub claim', () => {
    // blox-office's TicketStubsTests.sol has the same secret and address. If this fails, printed paper stops working.
    test('a secret always makes the same address', () => {
        expect(claimAddress(secret)).toBe('0x0d619A4Dc7718B13B20c5B74Dac80d8187A36F14');
    });

    test("is signed by the stub's own address, for one contract, chain, stub and wallet", async () => {
        const signature = await signClaim(secret, claim);
        const said = keccak256(encodeAbiParameters(
            [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'address' }],
            [claim.contract, 1n, claim.stub, claim.to]));
        expect(await recoverMessageAddress({ message: { raw: said }, signature })).toBe(claimAddress(secret));

        for (const change of [{ stub: 174n }, { chainId: 10 }, { to: claim.contract }, { contract: claim.to }]) {
            expect(await signClaim(secret, { ...claim, ...change })).not.toBe(signature);
        }
        expect(signature).not.toContain(secret);
    });
});
