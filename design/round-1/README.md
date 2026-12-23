# Design round 1

**Decided on 2026-12-23: direction 3, with direction 1's marker and source panel.**
What came of it is in [round 2](../round-2/README.md). All three directions still
run on the branch `design/round-1`; on `main` only these screenshots remain, so
check that branch out before you follow the steps below.

Three directions for TravelAmulet, on the same routes with the same real content.
Add `?v=1`, `?v=2` or `?v=3` to any page, or use the Direction links in the footer.

To look at them live:

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 bun run dev
```

Then open <http://localhost:3000/?v=1>. The interactions matter more than the
pictures, so please try them in Zen.

## The three directions

### 1. Passage

The answer on the left, the guide's own page on the right. The site speaks in one
typeface (Hanken Grotesk) and the source in another (Literata), so you always know
who is talking. White page, one colour: a yellow marker that only ever means
"these words support that sentence".

**Crafted interaction:** press a sentence and the source turns to the right
paragraph while a marker is drawn along the exact quoted words. On a phone the
passage unfolds under the sentence.

### 2. Map

A reading panel beside a map that never scrolls. Colours are a map's: water, land,
a border line, one red for places. Pins carry the temperature for the month you
asked about. Set in Schibsted Grotesk.

**Crafted interaction:** choose a place and the camera pulls out, crosses the
world and comes down on its real coastline, lakes and towns. It works from the
list, from the pins, and from the recently changed places on the home page.

### 3. Twelve months

Your question becomes the head of a table: each phrase in it is a column, each
place a row, and a missing source is a visible gap. Colour is temperature and
nothing else. Bricolage Grotesque over Public Sans.

**Crafted interaction:** press or drag along the year. The month frame glides
through every row at once, the word in your question changes with it, and on the
home page the places slide into a new order, warmest first.

## My ranking

1. **Direction 3.** The fastest to read: five places compared on four needs without
   scrolling back and forth. Its movement comes from the data and does something
   useful, and it looks like no other AI answer page. Weak points: weather gets the
   most visual weight although sources are the heart of the product, the table is
   dense, and on a phone it becomes a long stack of cards.
2. **Direction 1.** The best match for "reasons you can check", and the calmest to
   read. Weak point: at first glance it is the plainest of the three, and its
   charm only shows once you press a sentence.
3. **Direction 2.** The most striking first impression and the best answer to "where
   is that?". Weak points: a map answers a question the visitor did not ask, it
   takes over half the desktop, and on a phone it covers a third of the screen while
   you read. It is also the closest to what travel sites already do.

If you like 3, I would bring direction 1's marker into its source passages in
round 2. If you like 1, direction 3's year strip would fit its place page.

## Screenshots

`v<direction>-<screen>-<desktop|phone>.png` is the first screen at 1440 x 900 or
390 x 844. Files ending in `-full` show the whole page.

| Screen | Name |
| --- | --- |
| Home, with recently changed places | `home` |
| Answer | `answer`, and `answer-lakes`, `answer-japan` for the other two questions |
| Answer while it is being written | `answer-streaming` |
| Search-only, when the AI model is unavailable | `answer-search-only` |
| "I don't have good information on that" | `no-information` |
| Place page | `place` |
| The crafted interaction | `interaction-desktop-during`, `-after`, and the same for phone |

In direction 2's full-page desktop files the lower right is white. That is the
capture: on the live page the map stays in view.

`capture.ts`, on that branch, takes them all again from a running build.

## What is real and what is sample

- Passages are word for word from English Wikivoyage, fetched 2026-12-23, with
  their section, address and revision number.
- Weather is computed from Open-Meteo's daily values for 2021 to 2025. It is a
  model grid, so small places share numbers with their surroundings.
- Advisory levels, reasons and dates are from the State Department feed.
- The recent changes are real edits from that morning.
- **The rankings and written answers are samples, written by hand.** Each sentence
  points at the words that support it, and a test checks that those words are in
  the passage. No model was called.
- Typing one of the three sample questions plays its answer. Anything else shows
  the "no good information" page, whether or not the guide could answer it.
- No source gives flight prices, so the answers say the $1,500 limit is not checked.

## Not in this round

Saved trips, and sign-in in the new style: both wait for a chosen direction.
Sign-in still wears the boilerplate's look. Smoothness was checked in Chromium
only.
