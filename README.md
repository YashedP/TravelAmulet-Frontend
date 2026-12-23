# TravelAmulet

Ask in plain English where to go. Get a few specific places, with reasons you
can check and sources you can click.

This is the website, served at <https://travelamulet.yashjani.com>. It asks the Go API in
[YashedP/TravelAmulet](https://github.com/YashedP/TravelAmulet);
[docs/api-needs.md](docs/api-needs.md) says how. Until a model is connected there, every
answer is search only: places with the passages that match, their climate and their US
travel advisory.

## Run it

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 \
SERVER_API_ORIGIN=http://localhost:8090 \
bun run dev
```

| Address                       | Page                                                                      |
| ----------------------------- | ------------------------------------------------------------------------- |
| `/`                           | Home with the question box                                                |
| `/answer?q=…`                 | Asks the question. When the answer is finished its `id` joins the address |
| `/answer?q=…&id=…`            | Reads that answer again, or asks again when it is no longer kept          |
| `/place/lisbon`, `/changes`   | A place, and recently changed places                                      |
| `/app/trips`, `/app/settings` | Saved trips and account, for signed-in visitors                           |

**Without a backend:** `bun e2e/content-server.ts` answers on port 8090 with sample data. Its
questions choose the state: `live search`, `daily limit`, `still writing` and the others listed
in [e2e/travel-api.ts](e2e/travel-api.ts); any other question gets a written answer.

The design is described in [design/round-2/README.md](design/round-2/README.md), and what is live in
[design/live-2026-12-23/README.md](design/live-2026-12-23/README.md).

## Container

```bash
docker buildx build --platform linux/amd64 -t travelamulet-frontend .
docker run -p 3000:3000 travelamulet-frontend
```

About 66 MB compressed, runs as user 1000, and works with a read-only file system if
`/app/.next/cache` is writable. `GET /healthz` answers 200 without asking the API.

| Setting                    | When                                                    | Default                                 |
| -------------------------- | ------------------------------------------------------- | --------------------------------------- |
| `NEXT_PUBLIC_APP_URL`      | build argument                                          | `https://travelamulet.yashjani.com`     |
| `NEXT_PUBLIC_API_BASE_URL` | build argument: the API as the browser reaches it       | `https://travelamulet-api.yashjani.com` |
| `SERVER_API_ORIGIN`        | run time: the API as this server reaches it             | the public API address                  |
| `EMAIL_SIGN_IN`            | run time: `off` while the API cannot send sign-in codes | on                                      |
| `PORT`                     | run time                                                | `3000`                                  |

## Deployment

Every push to `main` that passes `verify` is built as
`ghcr.io/yashedp/travelamulet-web:<commit>`, and the workflow writes that tag into
[deploy/kustomization.yaml](deploy/kustomization.yaml). Argo CD, set up in the backend
repository, follows that folder. To go back, revert the commit that changed the tag.

**When the API gets a mail key,** remove `EMAIL_SIGN_IN` from `deploy/web.yaml`.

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
