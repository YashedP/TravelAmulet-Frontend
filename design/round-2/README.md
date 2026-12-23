# Design round 2: the product

Direction 3 from [round 1](../round-1/README.md), "Twelve months", with direction 1's
marker and source panel. Every final screen is here at 1440 x 900 and 390 x 844.

## What to look at first

1. `answer-source-open`: press a sentence and its passage opens with the exact words
   marked. On a desktop the panel covers the year, never a sentence, so the next one can
   be pressed at once. On a phone it is a sheet.
2. `answer-phone-full` and `answer-other-criterion-phone`: one need at a time, for all
   five places. The buttons stay at the top while you scroll, and the phrases in the
   question do the same job. In round 1 this page was a stack of full cards.
3. `home`: press or drag along the year and the places re-order, warmest first.

## Files

`<screen>-<desktop|phone>.png` is the first screen. `-full` is the whole page, when it
is longer.

| Screen | File |
| --- | --- |
| Home | `home` |
| Answer; source open; other need; other month | `answer`, `answer-source-open`, `answer-other-criterion`, `answer-other-month` |
| Being written | `answer-streaming` |
| No AI model; daily limit reached | `answer-search-only`, `answer-daily-limit` |
| Loading; failed; asked too often | `answer-loading`, `answer-error`, `answer-rate-limited` |
| One need and no month; no month; countries | `shape-one-criterion-no-month`, `shape-no-month`, `shape-countries` |
| No good information | `no-information` |
| Place; place in the United States | `place`, `place-no-advisory` |
| Recently changed places | `changes` |
| Saved trips; one trip; none | `trips`, `trip`, `trips-empty` |
| Sign-in; with a password | `sign-in`, `sign-in-password` |
| Account; sessions; API keys | `account`, `account-sessions`, `account-api-keys` |
| Missing page | `not-found` |

`capture.ts` takes them again from a running build. Signed-in screens use made-up
replies and a made-up person.

## Choices made here

- **No month in the question:** nothing is framed, and the line gives the year's range
  ("Days from 26°F in December to 64°F in July"). Choosing a month is one press. The
  current month would have been a guess dressed up as an answer.
- **One need:** its column takes the free width and larger text. On a phone the row of
  buttons goes away.
- **Countries:** the climate is read at a named place ("July at La Libertad"), because a
  country has no single temperature.
- **The daily limit is not an error page.** It is the search-only page with one sentence
  on top that says when written answers return.
- **Search only has one column, "What the guide says".** Without the model nobody has
  read the needs out of the question.
- **Places in the United States** say that there is no US advisory for them.

## Not finished

- Docs and policy pages wear the new colours and type, but keep the boilerplate's layout
  and its own top bar.
- Rankings and written answers are still samples written by hand. Saved trips are kept in
  memory and forgotten on reload.
- Checked in Chromium only. Please try the panel, the sheet and the month drag in Zen.
