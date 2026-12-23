# TravelAmulet

Ask in plain English where to go. Get a few specific places, with reasons you
can check and sources you can click.

This is the website, served at <https://travelamulet.yashjani.com>. The product pages
run on sample data with real passages, weather and advisories until the API is wired
in; [docs/api-needs.md](docs/api-needs.md) says what they need from it.

## Run it

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 \
SERVER_API_ORIGIN=http://localhost:8090 \
bun run dev
```

| Address                                | Page                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                                    | Home with the question box                                                                                   |
| `/answer?q=climbing`                   | An answer. Also `lakes`, `japan`, `aurora` (one need, no month), `springs` (no month) and `surf` (countries) |
| `/answer?q=climbing&state=streaming`   | The same answer being written                                                                                |
| `/answer?q=climbing&state=search-only` | Without the AI model. Also `limited`, `rate-limited`, `loading` and `error`                                  |
| `/answer?ask=anything`                 | "I don't have good information on that"                                                                      |
| `/place/ton-sai`, `/changes`           | A place, and recently changed places                                                                         |
| `/app/trips`, `/app/settings`          | Saved trips and account. These and sign-in need the API                                                      |

The design is described in [design/round-2/README.md](design/round-2/README.md).

## Container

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

## Check it

```bash
bunx playwright install chromium
bun run verify
```

`verify` audits dependencies, runs unit tests, types, formatting, lint and the
browser security check, builds, and runs the Playwright tests in Chromium.

## Sources

- Travel text: English Wikivoyage contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The excerpts in `src/fixtures/travel/passages.ts` stay under that licence.
- Weather: [Open-Meteo](https://open-meteo.com), daily values for 2021 to 2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Advisories: US Department of State.
