# TravelAmulet: the website

Ask in plain English where to go, and get a few specific places with sources you can
check. Live at <https://travelamulet.yashjani.com>.

![The home page: a question box beside one real answer, and the year of fourteen places below](design/ux-pass-2026-12-24/6.1/home-1440.png)

**Today every answer is search only:** up to five places with the passages of the travel guide that
match, their usual weather, and their US travel advisory. Written answers are built and tested
here on sample data, and appear when a language model is connected to the API.

The site explains itself on [How it works](https://travelamulet.yashjani.com/how-it-works). The
search, the live updates and the cluster are in [YashedP/TravelAmulet](https://github.com/YashedP/TravelAmulet).

## How it fits together

```mermaid
flowchart LR
  visitor([Visitor]) --> cloudflare[Cloudflare]
  cloudflare --> web["Website<br>this repository"]
  cloudflare --> api["Go API"]
  web -- "places, changes, texts" --> api
  api --> ai["Search and answers<br>Python"]
```

The website's server reads the public pages from the API. The visitor's browser asks questions and
handles accounts directly, so the website's server never sees a session.

| Part                         | What it is for, and why                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Next.js                      | Place pages are rendered on the server, so they are readable without JavaScript and an unknown place is a real 404              |
| TanStack Query               | Keeps answers and trips in memory. A question is never asked twice on its own, because it costs part of the visitor's allowance |
| Server-sent events           | The places appear before the written text is done                                                                               |
| One design system            | Colour means temperature, always with its number, or marks the exact words of a source. Nothing else is coloured                |
| Playwright, in Chromium      | Every state has a page and a test: writing, search only, limits, cut off, no information                                        |
| One container in the cluster | Runs on the laptop, and on the other machine when the laptop is away. A merge to `main` is live without a manual step           |

## Measured

On 23 December 2026, with Lighthouse in Chromium, on its slow phone. Pages: home, a place, recent changes.

|                         | Result                        | Keep in mind                                                                                                               |
| ----------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Main content visible    | 0.9 to 1.0 s                  | The built image on a developer's Mac, with the live API                                                                    |
| Everything a page sends | 351 to 362 KB                 |                                                                                                                            |
| Main thread blocked     | 30 to 40 ms                   | **About 1.1 s on the live address,** which breaks the budget of 150 ms. The difference is a bot check that Cloudflare adds |
| Accessibility           | Automated checks find nothing | Nobody has tried it with a real screen reader                                                                              |

**When the laptop that runs the website is lost,** it returns on the cluster's virtual machine in about a minute and a half,
with slower answers, and nothing moves back by itself. That time is an estimate: the drill measured 38 seconds, but the
laptop's network stayed up in it
([drill](https://github.com/YashedP/TravelAmulet/blob/main/docs/failure-drills.md#5-the-laptop-goes-away), 24 December 2026).
It does not survive the loss of the virtual machine.

How good the search is, how much it carries, and what happens when parts fail is in
[the backend's README](https://github.com/YashedP/TravelAmulet#measured).
[docs/speed.md](docs/speed.md) holds the whole budget.

## How it was built

Designed and directed by the owner, with a written plan, gates between its phases, and measured
acceptance tests. AI coding agents wrote the code, as the commit history shows.

## Run it

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 \
SERVER_API_ORIGIN=http://localhost:8090 \
bun run dev
```

**Without a backend:** `bun e2e/content-server.ts` answers on port 8090 with sample data. Its
questions choose the state: `live search`, `daily limit`, `still writing` and the others listed
in [e2e/travel-api.ts](e2e/travel-api.ts); any other question gets a written answer.

| Address                       | Page                                                                      |
| ----------------------------- | ------------------------------------------------------------------------- |
| `/`                           | Home with the question box                                                |
| `/answer?q=…`                 | Asks the question. When the answer is finished its `id` joins the address |
| `/answer?q=…&id=…`            | Reads that answer again, or asks again when it is no longer kept          |
| `/place/lisbon`, `/changes`   | A place, and recently changed places                                      |
| `/how-it-works`, `/credits`   | What happens to a question, and whose work it stands on                   |
| `/docs`, `/legal/privacy`     | Texts that the API serves from its repository                             |
| `/app/trips`, `/app/settings` | Saved trips and account, for signed-in visitors                           |

### Check it

```bash
bunx playwright install chromium
bun run verify
```

`verify` audits dependencies, runs unit tests, types, formatting, lint and the
browser security check, builds, and runs the Playwright tests in Chromium.

### Container

```bash
docker buildx build --platform linux/amd64 -t travelamulet-frontend .
docker run -p 3000:3000 travelamulet-frontend
```

About 66 MB compressed, runs as user 1000, and works with a read-only file system if
`/app/.next/cache` is writable. `GET /healthz` answers 200 without asking the API.

| Setting                    | When                                              | Default                                 |
| -------------------------- | ------------------------------------------------- | --------------------------------------- |
| `NEXT_PUBLIC_APP_URL`      | build argument                                    | `https://travelamulet.yashjani.com`     |
| `NEXT_PUBLIC_API_BASE_URL` | build argument: the API as the browser reaches it | `https://travelamulet-api.yashjani.com` |
| `SERVER_API_ORIGIN`        | run time: the API as this server reaches it       | the public API address                  |
| `PORT`                     | run time                                          | `3000`                                  |

### Deployment

Every push to `main` that passes `verify` is built as
`ghcr.io/yashedp/travelamulet-web:<commit>`, and the workflow writes that tag into
[deploy/kustomization.yaml](deploy/kustomization.yaml). Argo CD, set up in the backend
repository, follows that folder. To go back, revert the commit that changed the tag.

**When the API gets a mail key,** sign-in by email opens by itself: the API says so in
`public_config.email_enabled`. **When it gets a model,** set `writtenAnswers` in
[src/config/site.ts](src/config/site.ts) and change the text of `/how-it-works`.

## More

- [docs/api-needs.md](docs/api-needs.md): how the website uses the API
- [design/round-2/README.md](design/round-2/README.md): the design and its reasons
- [design/ux-pass-2026-12-24](design/ux-pass-2026-12-24): what a review of every page changed, slice by slice, with pictures before and after
- [design/content-pages-2026-12-24/README.md](design/content-pages-2026-12-24/README.md): the explaining pages
- [design/live-2026-12-23/README.md](design/live-2026-12-23/README.md): the first day live

## Credits

- Travel text: English Wikivoyage contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The excerpts in `src/fixtures/travel/passages.ts` stay under that licence.
- Weather: [Open-Meteo](https://open-meteo.com), daily values for 2021 to 2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Advisories: US Department of State.
- Typefaces: Bricolage Grotesque and Public Sans, SIL Open Font License. Icons: Lucide, ISC.
- The original TravelAmulet was a 2024 hackathon project by a team including Joseph Helfenbein:
  [josephHelfenbein/travel-amulet](https://github.com/josephHelfenbein/travel-amulet). This is a new build of the idea.
