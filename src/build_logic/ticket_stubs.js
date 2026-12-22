/**
 * Which paper ticket stubs belong to which show.
 *
 * A show with paper stubs says so in its own file, src/data/shows/<show id>.yaml:
 *
 *     ticket_stubs:
 *       first: 140
 *       count: 20
 *
 * The numbers are printed on paper and in each stub's QR code, so once a run is
 * printed they never change. The show's id does change: it is the block the show
 * is expected at, and the file is renamed to the block it really began at. The
 * run lives in the file, so it goes along. (It used to be looked up by show id in
 * setstone_utils.js, and every Bundy stub's QR code was a 404 from the day that
 * show's block was corrected.)
 */

/** The show's run of stubs, as { first, last, count }, or null if it has none. */
export function ticketStubRun(show) {
    if (show.ticket_stubs === undefined) {
        return null;
    }
    const { first, count } = show.ticket_stubs ?? {};
    const firstIsATokenId = Number.isInteger(first) && first >= 0;
    const countIsSome = Number.isInteger(count) && count > 0;
    if (!firstIsATokenId || !countIsSome) {
        throw new Error(`${show.title}: ticket_stubs needs a first number and a count, like { first: 140, count: 20 }.`);
    }
    return { first, last: first + count - 1, count };
}

/** Stops the build if two shows claim the same stub: only one could have its claim page. */
export function checkTicketStubRuns(shows) {
    const runs = Object.values(shows)
        .map(show => ({ title: show.title, run: ticketStubRun(show) }))
        .filter(({ run }) => run !== null)
        .sort((a, b) => a.run.first - b.run.first);

    for (let i = 1; i < runs.length; i++) {
        const before = runs[i - 1];
        const after = runs[i];
        if (after.run.first <= before.run.last) {
            throw new Error(`Ticket stub ${after.run.first} is in two shows: ${before.title} (${before.run.first}-${before.run.last}) and ${after.title} (${after.run.first}-${after.run.last}).`);
        }
    }
    return runs;
}

/** The show's stubs, unclaimed. Their secrets are made in generateSetStonePages. */
export function unclaimedTicketStubs(run) {
    return Array.from({ length: run.count }, (_, i) => ({
        tokenId: run.first + i,
        claimed: false,
        owner: null,
        rabbitHash: '',
        rabbitHashFull: '',
        secret: '',
    }));
}
