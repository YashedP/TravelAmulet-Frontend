# TravelAmulet

Ask in plain English where to go. Get a few specific places, with reasons you
can check and sources you can click.

This is the website. It is at the first design round: the product pages run on
sample data, with real passages, weather and advisories, in three design
directions.

## Run it

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 \
SERVER_API_ORIGIN=http://localhost:8090 \
bun run dev
```

| Address                                    | Page                                    |
| ------------------------------------------ | --------------------------------------- |
| `/?v=1`                                    | Home with the question box              |
| `/answer?q=climbing&v=1`                   | An answer. Also `q=lakes` and `q=japan` |
| `/answer?q=climbing&state=streaming&v=1`   | The same answer being written           |
| `/answer?q=climbing&state=search-only&v=1` | When the AI model is unavailable        |
| `/answer?ask=anything&v=1`                 | "I don't have good information on that" |
| `/place/ton-sai?v=1`                       | A place                                 |

Change `v` to 2 or 3 for the other directions. The rounds are described in
[design/round-1/README.md](design/round-1/README.md), the references in
[design/references/README.md](design/references/README.md).

Sign-in, settings, docs and legal pages come from the shared boilerplate and
need its Go API on the address above. The product pages do not.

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
- Map: [Natural Earth](https://www.naturalearthdata.com), public domain.
