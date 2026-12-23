# The live site on 23 December 2026

<https://travelamulet.yashjani.com>, captured with Chromium at 1440 x 900 and 390 x 844.
`-full` is the whole page. Nothing here is mocked.

| File | What it shows |
| --- | --- |
| `home` | Featured places with real climate, and the newest edits in the API's copy of the guide |
| `ask-climbing-february` | The plan's example question |
| `ask-2` | "Learning to surf in Central America in July": climate for one place, missing for the others |
| `ask-3` | "Small towns in Japan with hot springs": no month, and no climate for any place |
| `rate-limited` | The limit of ten questions, with the time from the API's `Retry-After` |
| `place-lisbon`, `place-without-climate` | A place with and without climate |
| `place-region-without-country` | Scandinavia: no country, climate or advisory of its own |
| `place-unknown` | A real 404 |
| `changes`, `sign-in` | Recent changes; sign-in while it is closed |

## Real now

Search over the whole guide, the passages, links to their sources, US advisories, climate where
it has been read, limits, and shareable answer addresses.

## Waiting

| What | For |
| --- | --- |
| The written paragraph, the table of needs, marked words, saving an answer | A model behind the API. They are built and tested on sample streams; see [round 2](../round-2/README.md) for how they look |
| Accounts and saved trips | A mail key, or Google or GitHub sign-in, in the API |
| Climate for most places | The daily limit of the free weather source |
| What an edit changed, and edits after 1 December | The live pipeline (phase 4 of the plan) |

The search is not a judge. For the climbing question it finds climbing places that are neither
warm nor cheap, and the page says that it cannot check a budget, a date or safety.

Take them again with `bun design/capture.ts live <folder>`; its first lines say how. Each run
uses three or more of the ten questions.
