// What the demo reads, and what's on the table.
//
// The documentation and the to-do items are not in this repository: they are
// read from PickiPedia each time the page loads, so the demo can't drift from
// them. This file only says where to look and which piece is which.

export const WIKI = 'https://pickipedia.xyz';
export const API = `${WIKI}/api.php`;

// One section per piece, headed with the piece's `section` below.
export const DOCS_PAGE = 'Cryptograss:Merch table';

// To-do lists. An item is shown on a piece when it carries `piece: <id>`
// (several ids, comma-separated, put it on each). Items of the first list
// that carry no piece are shown under "On no piece", so nothing on the
// table's own list goes unseen (a merge of this page, a page to verify);
// untagged items of the other lists are theirs and are left out.
export const TODO_PAGES = ['VersionControl:Todo/merch.table', 'VersionControl:Todo/merch'];

export const SHOW = {
    label: "Dee's Country Cocktail Lounge, Madison, Tennessee",
    // arthel:src/data/shows/0-26983638.yaml — a projection for 6:00 PM Central, 1 Feb 2027.
    block: 26983638,
    page: "Cryptograss:Dee's, Feb 1st 2027",
};

export const SECONDS_PER_BLOCK = 12;
export const RPCS = ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org'];

// How often to read the wiki again while the page is open and visible.
export const REFRESH_SECONDS = 90;

// id: what a to-do item's `piece:` names. section: the == heading == on DOCS_PAGE.
// short: what its tag says over the table. fill: the direction a piece fills in as its items get done.
export const PIECES = [
    { id: 'table', short: 'Table', name: 'The table', section: 'The table', fill: 'y' },
    { id: 'ticket-stubs', short: 'Stubs', name: 'Ticket stubs', section: 'Ticket stubs', fill: 'y' },
    { id: 'tip-bucket', short: 'Bucket', name: 'Tip bucket', section: 'Tip bucket', fill: 'y' },
    { id: 'tap-to-pay', short: 'Tap-to-pay', name: 'Tap-to-pay', section: 'Tap-to-pay', fill: 'x' },
    { id: 'set-stones', short: 'Stones', name: 'Set Stones', section: 'Set Stones', fill: 'y' },
    { id: 'stone-printer', short: 'Printer', name: 'Stone printer', section: 'Stone printer', fill: 'y' },
    { id: 'bacon-screen', short: 'Bacon', name: 'Bacon screen', section: 'Bacon screen', fill: 'y' },
    { id: 'chartifacts', short: 'Chartifacts', name: 'Framed Chartifacts', section: 'Framed Chartifacts', fill: 'y' },
    { id: 'poster-projects', short: 'QR poster', name: 'Poster: the projects', section: 'Poster: the projects', fill: 'y' },
    { id: 'poster-merch', short: 'Merch poster', name: 'Poster: what each thing is', section: 'Poster: what each thing is', fill: 'y' },
    { id: 'lights', short: 'Lights', name: 'Lights', section: 'Lights', fill: 'y' },
    { id: 'hats', short: 'Hats', name: 'Hats', section: 'Hats', fill: 'y' },
    { id: 'shirts', short: 'Shirts', name: 'Shirts', section: 'Shirts', fill: 'x' },
    { id: 'stickers', short: 'Stickers', name: 'Stickers', section: 'Stickers', fill: 'x' },
    { id: 'price-sign', short: 'Prices', name: 'Price sign', section: 'Price sign', fill: 'y' },
    { id: 'seller', short: 'Seller', name: 'Who runs the table', section: 'Who runs the table', fill: 'y' },
    { id: 'travel-case', short: 'Travel', name: 'Getting it there', section: 'Getting it there', fill: 'y' },
];

// The glyph magenta's bar gives each kind of item (memory-lane/conversations/services/todo.py).
export const KIND_GLYPH = {
    merge: '🪢', deploy: '🖥️', verify: '✅', decide: '🤔', review: '👀', hands: '🔧', make: '🎻', work: '🤖',
};
export const KIND_WORD = {
    merge: 'merge', deploy: 'redeploy', verify: 'verify', decide: 'decide', review: 'review',
    hands: 'hands-on', make: 'make', work: 'work',
};
