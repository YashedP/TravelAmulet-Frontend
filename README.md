# Frontend Boilerplate

Nested Next.js frontend repository for the Go boilerplate backend.

This app is the faithful Next.js port of the old HTMX/templ Law of 100 product
surface. It includes public marketing/content routes, auth flows, protected app
routes, dashboard/goals, settings, billing, shared API infrastructure, and
cross-origin frontend/API configuration.

## Getting Started

Install dependencies and run the development server:

```bash
bun install
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
NEXT_PUBLIC_API_BASE_URL=http://localhost:8090 \
SERVER_API_ORIGIN=http://localhost:8090 \
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

Use `.env.example` as the local split frontend/API template. Browser API calls
use `NEXT_PUBLIC_API_BASE_URL`; server-rendered public content requests use
`SERVER_API_ORIGIN`.

Authentication cookies remain host-only to the backend API. The backend sets a
short-lived access-token cookie and a rotating refresh-token cookie, both
HttpOnly; frontend code never reads, stores, or sends either token. The
frontend checks `/v1/session` in the browser for route UX, while every
protected API endpoint remains the authoritative authorization boundary. No
browser token storage or shared-domain cookie is required.

When the access token expires, the API client calls `POST /v1/auth/refresh`
once (shared by every request that hit the expiry) and retries the failed
request once. `/v1/session` reports `refresh_required` so the first page load
after time away refreshes before any route boundary decides the user is signed
out. In development the backend generates a new signing key on every restart,
so access tokens issued before a restart are refreshed the same way.

A refresh the backend rejects (`invalid_refresh_token`) signs the browser out,
drops cached account data, and blocks further refreshes until the user is
signed in again. A refresh refused for a stale CSRF token is sent once more
with a freshly read token. The backend rate-limits refresh only for a token it
has already rejected, clearing both auth cookies as it does, so a `429` is
followed by one plain `/v1/session` read: when that read reports the browser
signed out with no refresh cookie, the `429` is handled exactly like a rejected
refresh. Network errors, server errors, and a `429` the session read does not
explain (for example one from a proxy) keep the user signed in and surface as
the request's error; after such a `429` the client waits for `Retry-After`, or
the backend's 15-minute window when that header is not readable, before
refreshing again. The avatar image, which the browser loads without the API
client, re-reads the session once after a failed load (refreshing only when
the backend reports `refresh_required`) and retries the image once. Logging out
never refreshes and still signs the browser out locally when the logout
response is lost after the backend ended the session.

Production should use the same split-host model:

- Frontend UI: `https://travelamulet.example.com`
- Backend API/auth/webhooks/Swagger: `https://travelamulet-api.example.com`

Product documentation belongs to the frontend host at
`https://travelamulet.example.com/docs`. Backend Swagger belongs to the API host at
`https://travelamulet-api.example.com/docs`. The frontend host also owns
`/robots.txt` and `/sitemap.xml` for the public product site.

## Commands

Run the complete release gate before committing or publishing:

```bash
bun run verify
```

The gate audits dependencies, runs unit tests, typechecks, checks formatting and
lint, verifies browser storage/security rules, builds with deterministic local
origins, runs mocked-auth Playwright coverage in Chromium and WebKit, and checks
the Git diff.

Install the Playwright browsers once for local verification:

```bash
bunx playwright install chromium webkit
```

Targeted scripts such as `bun test`, `bun run typecheck`, `bun run lint`, and
`bun run test:e2e` are useful while iterating, but do not replace
`bun run verify`. Use `bun run visual:capture` for deterministic authenticated
screenshots stored as ignored Playwright artifacts. The Husky pre-commit hook
runs `bunx lint-staged`.

## Planning Docs

Living frontend references live in `.docs/`:

- `backend-goals-summary-endpoint-proposal.md`

## Stack

- Next.js App Router
- React and TypeScript
- Tailwind CSS v4
- shadcn/ui with Radix primitives and lucide icons
- Bun
- Prettier, ESLint, Husky, lint-staged
