# The merch table

The cryptograss merch table in three dimensions, for the show at Dee's on
1 February 2027 (block 26,983,638). Point at a piece and a card says how it
works, where it stands and what is left to do on it. Each piece is drawn as
solid as its to-do items are done: a piece nobody has started is a drawing of
itself, and one that is ready is all there.

Justin asked for it in #merch.table on 26 Dec 2026, as "a powerful and
palpable todo list for our Dee's show", and on 27 Dec for a way to browse
/bacon/ at the table: the screen.

It is a static page: no build, no server of its own, nothing to install. It is
not part of either site's build.

## Where its words come from

Nothing it says is kept here. Each time the page opens (and every 90 seconds
after) the reader's browser asks PickiPedia for:

| What | Where | How it is matched |
| --- | --- | --- |
| How each piece works, and where it stands | [Cryptograss:Merch table](https://pickipedia.xyz/wiki/Cryptograss:Merch_table) | One `== section ==` per piece, by its heading (`section` in `src/config.js`). A `=== Where it stands ===` inside it is shown above the list. |
| What is left to do | [VersionControl:Todo/merch.table](https://pickipedia.xyz/wiki/VersionControl:Todo/merch.table), and the items of [VersionControl:Todo/merch](https://pickipedia.xyz/wiki/VersionControl:Todo/merch) that name a piece | An item's `piece:` line |
| The block | An Ethereum RPC (`RPCS` in `src/config.js`) | |

So to change what a card says, edit the wiki. To move the table along, tick an
item on the list.

### Two keys on a to-do item

The lists are the ordinary Mood lists (YAML between `<todo>` tags). The demo
reads two keys that the wiki and magenta ignore:

```yaml
- task: "Set the price of a ticket stub at Dee's"
  who: justin, skyler
  kind: decide
  piece: ticket-stubs, price-sign    # which piece, or pieces, it is on
  due: 26781000                      # a block height
```

- `piece:` is one or more of the ids in `src/config.js`: `table`,
  `ticket-stubs`, `tip-bucket`, `tap-to-pay`, `set-stones`, `stone-printer`,
  `bacon-screen`, `chartifacts`, `poster-projects`, `poster-merch`, `lights`,
  `hats`, `shirts`, `stickers`, `price-sign`, `seller`, `travel-case`.
- An item of the table's own list with no `piece:` is still shown, under "On no
  piece": a merge of this page, say, or a page to verify. It isn't counted in
  the number at the top. An item of another list with none is that list's
  business and is left out.
- A `piece:` that names no piece is shown there too, with the name and a
  question mark, and `check.cjs` fails on it.
- `due:` is a block height. A date there is shown as written, with a question
  mark: nothing guesses a block from it.
- Done is what the wiki calls done (`done: true`, `yes`, or a sentence saying
  why).
- Keep a list in one `<todo>` block. The wiki reads every block on a page;
  magenta's bar reads only the first. The page says so if a list has two.

## What is a stand-in

The table is drawn from what is known on 26 Dec 2026, and most of it isn't
decided. Sizes are real where there is a real thing to measure: a 6 ft table,
a 4 by 6 print, an 18 by 24 board, a carry-on bag. The rest is there to be
pointed at:

- Both posters say SKETCH across them, and their codes are not codes.
- The framed charts name no tune and nobody's part.
- The price sign has question marks for prices.
- Whoever runs the table is a figure with an empty name badge.
- The screen is a tablet of the 11 inch kind on a folding stand, because
  nobody has said which screen it is. What it shows is a sketch of
  pickipedia.xyz/bacon with nobody named: tonight's show, and a Set Stone and
  a ticket stub marked "just now". /bacon/ draws stones today, and not stubs.
- "Our lights" turns the lamps we bring on and off, whatever the list says
  about them. "Finished" draws every piece whole: where this is going.

## Files

```
index.html, styles.css
src/config.js      which wiki pages, which block, and the pieces
src/data.js        reads the wiki; which item is on which piece
src/pieces.js      the things on the table, built from boxes and painted canvases
src/textures.js    what is painted on them
src/fill.js        a piece as solid as its items are done
src/scene.js       the room, the camera
src/ui.js          the list of pieces, and the card
src/main.js        puts it together
assets/            two pictures (below)
vendor/            three and js-yaml, each as one file, with its licence
tools/             look.cjs takes pictures of it; check.cjs checks it; put.sh puts it where it is served;
                   bacon-lag.cjs says how far /bacon/ is behind the chain
```

To add a piece: give it an id in `src/config.js`, a builder of the same id in
`src/pieces.js`, and a section on the docs page. Then name it on an item.

## Running it

Any static file server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory merch-table
```

- `#ticket-stubs` (any piece id) on the address opens that piece.
- `?see=finished` opens with every piece whole.

On hunter it is served from a copy in the Mood's folder, `/moods/merch/table/`,
at https://merch4.hunter.pickipedia.xyz/ (maybelle-config, `mood_servers`). To
put a change there:

```sh
sh merch-table/tools/put.sh /moods/merch/table
```

## Checking it

```sh
npm test                                              # __tests__/merch_table_test.js, with the rest of arthel's
node merch-table/tools/check.cjs http://127.0.0.1:8000/   # the page itself, against the live wiki
node merch-table/tools/look.cjs http://127.0.0.1:8000/ /tmp desk=1440x900 phone=390x844 fin=1440x900?see=finished
node merch-table/tools/bacon-lag.cjs                  # how far /bacon/ is behind the chain, now
node merch-table/tools/bacon-lag.cjs --watch          # ...and each time either changes
```

`npm test` covers how a list is read and which piece an item lands on, with no
browser and no network. `check.cjs` opens the page in a headless Chromium,
counts the lists its own way, and asks the page for the same numbers, the same
solidity, a card with its docs for every piece under the pointer (saying once
who wrote what no person has verified, with none of the wiki's own marks left
in it), and a phone-sized look. Both tools need `playwright-core` and a
Chromium (`CHROME`, `PLAYWRIGHT_CORE`).

### The screen: how far /bacon/ is behind the chain

Justin, #merch.table, 27 Dec 2026: "The merch table needs a way for people to
browse /bacon/, and they need to see their newly purchased merch appear on it
while they're still standing there."

`bacon-lag.cjs` is the check for the second half, as far as a file can say.
/bacon/ draws from one file, `graph.json`, made when the wiki is built. A Set
Stone is on the screen once a build has read it off Arbitrum, the build is
deployed, and the page has been opened again. The tool reads the contract and
that file and checks three things: tonight's show is on the graph, every stone
on the chain is on the graph, and the stones were read under half a minute ago
(`--limit` seconds). With `--watch` it keeps reading, and times each new graph
from the moment its build read the chain to the moment it was live. It needs
Node 18 and nothing else; the judging is covered by `npm test`.

On 27 Dec 2026 it fails the first and the third. Dee's isn't on the graph: its
show file names no band. Watched for 25 minutes, the build read the chain
every 221 to 376 seconds, and its file was live 82 to 185 seconds after each
reading: a stone is in the file between a minute and a half and nine or ten
minutes after it is struck, and a page that is already open never shows it.

The first check wants the night under one name, `arthel:show:0-26983638`: a
stone hangs on no other, and it is the address the table's screen opens. What
puts the night there depends on which pickipedia is live.

| pickipedia | What puts the night under `arthel:show:0-26983638` | The show's wiki page, its lineup verified |
| --- | --- | --- |
| up to `e2318f2` (live on 27 Dec 2026) | the show's file here, `src/data/shows/0-26983638.yaml`, once it has an `ensemble:` | a second night, `wiki:Show:JustinHolmes-26983638`: "Nothing of this plays here. Shown as a last resort." No stone hangs on it. |
| with `one_night` (`fbad87f`, on `pickipedia:blu/one-night`) | the file naming its band, or the page's lineup verified: either is enough | the same night. The page's name is no entry of its own: `aka` in graph.json points it at the night, and the night takes the page's day, time and poster. |

Up to `e2318f2` a verified lineup on the wiki page doesn't pass the check, and
the tool says so when it finds the night by its page's name only; with both,
one night is there twice (the Bundy show and the first ETHPrague show are, on
27 Dec). Tried on `fbad87f` with the real page and the real file: the lineup
verified is enough, and with the band in the file as well it is still one
night.

Whatever /bacon/ does, the show's file needs its band before its setlist. The
site's build stops on a set with a cover in it while the show has no ensemble
(`show_and_set_data.js`: "Show ensemble for this show is undefined, so we
can't check whether this song is an original or cover."), and the strike form
fills its set and its song of note from that file. Tried on `6768df5`: with a
set that has Loser in it and no band the loader throws, and with the five
names it loads.

It times the file, and the file is the only way a stone reaches the page today.
If the page comes to ask the chain itself (re's proposal on the docs page: the
public Arbitrum servers answer a page on pickipedia.xyz, the count in 0.2
seconds), a stone is on the screen before it is in the file, the third check
has done its work, and the test that counts is one of the page, in pickipedia.

## What came from where

- `assets/ticket-stub.png`: a copy of `src/images/ticket-stub-gridremoved.png`
  in this repository, so that the folder can be served on its own. A test
  fails when the two differ.
- `assets/pickipedia-logo.png`: `assets/logo-2x.png` in the pickipedia
  repository (72908b6), 540 pixels square. That is the biggest copy there is,
  and it is too small to print on a shirt.
- The diamond on a Set Stone print follows `setstone_drawing.js`, and its
  colours are from `palettes.js`.
- `vendor/`: three 0.188.0 and js-yaml at the version in `package-lock.json`,
  both MIT. `sh merch-table/vendor/make.sh` makes them again.

Checked at block 26,719,101 (27 Dec 2026) against arthel `6768df5`, pickipedia
`6f48556`, the docs page at revision 25597 and the lists at 25602 and 25538.
The names a night goes by were checked at block 26,719,377 against the same
two commits, the graph made at 04:41Z that day, and the live /bacon/; and at
block 26,719,514 against pickipedia `e2318f2` and `fbad87f`. The tests of
`fbad87f` were run: 1,020 pass in Python and 221 in node.
