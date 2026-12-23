export const setStoneContractAddress = "0x39269b3FddFc9bf0626e5CFe4424aa51A77f7678";
export const blueRailroadContractAddress = "0xCe09A2d0d0BDE635722D8EF31901b430E651dB52";
export const blueRailroadV2ContractAddress = "0x7C3aEBcD477C591EbCde3bC247B3A9531814B4B7";
export const revealerContractAddress = '0xa812137EFf2B368d0B2880A39B609fB60c426850';
export const ticketStubClaimerContractAddress = "0x1234567890123456789012345678901234567890"; // TODO: Deploy and update with actual address

// Paper ticket stubs are claimed on this contract, on Ethereum (blox-office, contracts/TicketStubs.sol). While it is
// null, the claim pages say claiming isn't open yet.
export const ticketStubsContractAddress = null;
// Sends a fan's signed claim and pays its gas (maybelle-config, delivery-kid/pinning-service).
export const ticketStubsPayer = 'https://delivery-kid.pickipedia.xyz/ticket-stubs/claim';
// Public nodes that answer a browser, tried in turn.
export const ethereumRpcs = ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://cloudflare-eth.com'];

// Ethereum block timing
// Seconds per block, measured: 12.039 over the last 430,000 blocks and 12.044 over the last 1,433,000, at block
// 26,687,614. It dates shows still to come, so a hundredth too many is an hour's error 300,000 blocks out.
export const AVERAGE_BLOCK_TIME = 12.04;
