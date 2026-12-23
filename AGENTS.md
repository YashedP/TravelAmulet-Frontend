# AGENTS.md

You are working inside the TravelAmulet website, built from the shared Next.js
frontend boilerplate. A visitor asks in plain English where to travel and gets
3 to 5 specific places, every claim linked to its source passage.

This repo owns frontend routing, UI, client state, browser-side API integration, and frontend documentation. Backend behavior and API contracts live in the Go boilerplate repo and should not be changed from this frontend repo unless the user explicitly asks for backend work.

## Stack

- Next.js App Router with TypeScript.
- Bun for package management and scripts.
- shadcn/ui components, Tailwind CSS, and lucide-react icons.
- TanStack Query for client data fetching and cache management.
- Cookie-based backend sessions. The backend issues a short-lived signed access token and a rotating refresh token, both as HttpOnly cookies it sets and clears. Frontend code never reads, stores, decodes, or sends a token itself: no `Authorization` headers, no token values in JavaScript, and no browser token storage.

## Two Root Layouts

- `src/app/(site)/` is the product: the question box, answers and place pages. It loads only `site.css` and the product's own design system in `design/system/`.
- `src/app/(system)/` holds what came with the boilerplate: sign-in, settings, docs, legal, and the sample goals and billing pages that saved trips will replace. It loads the boilerplate's System styles through `src/app/globals.css`.
- Styles never cross between the two, so a link from one to the other is a full page load.

## Design Round 1

- Three directions share every product route and are chosen with `?v=1`, `?v=2` or `?v=3`. See `design/round-1/README.md`.
- Tokens and component styles live in `design/system/v1|v2|v3/`, markup in `src/components/directions/v1|v2|v3/`. When one is chosen, delete the other two and the direction switch.
- `src/components/directions/components.json` points the class lint rule at `site.css`.
- Sample data is in `src/fixtures/travel/`. Every claim must quote its passage word for word; `fixtures.test.ts` checks it. Never write a claim its passage does not support.
- Motion is triggered once by an action, never tied to scroll position. Never animate rotation or scale of text.

## Specialization Workflow

Before specializing this boilerplate, inventory each existing surface as
**keep**, **replace**, or **remove**:

- Marketing, product documentation, legal, SEO, and public metadata.
- Authentication, recent authentication, onboarding, and session boundaries.
- Authenticated app routes, Settings tabs, loading/error/empty/not-found states.
- API clients, DTOs, query keys, components, tests, and operational docs.

Requirement silence does not authorize deletion. Remove a surface only when the
requirements explicitly replace or remove it. Add compatibility routes,
redirects, aliases, and migrations only when the requirements explicitly
require compatibility.

Before product implementation, write and reconcile:

- A canonical glossary defining each product resource and execution concept.
- User stories and the lifecycle behavior users expect.
- A route map for public, authentication, app, documentation, and API-owned
  routes.
- Canonical API terminology, fields, enum values, and permissions.

Use those artifacts consistently in UI copy, TypeScript, APIs, tests, docs, and
generated contracts. When replacing behavior, trace every caller and remove
superseded routes, types, query keys, components, helpers, tests, and copy.
Keep commits phase-sized and reviewable.

## Spin-Off Git Workflow

- New projects that should receive future boilerplate updates must clone this repository, rename its remote to `boilerplate`, and add the product repository as `origin`. Never copy the files into a new `git init` repository.
- When asked to sync a spin-off, require a clean worktree, fetch `boilerplate/main`, record the original branch and SHA, create a temporary sync branch, and merge with `git merge --no-ff boilerplate/main`. Do not cherry-pick or manually recreate upstream changes.
- Resolve only actual conflicts while preserving product behavior. Prove ancestry with `git merge-base --is-ancestor boilerplate/main HEAD`, review the complete diff, and run `bun run verify` before fast-forwarding and pushing the original branch and deleting only the temporary local branch.
- Use `--allow-unrelated-histories` only for the first repair of a legacy copied repository so the merge permanently records upstream ancestry.

## Route Ownership

- The frontend host owns product UI routes, product documentation at `/docs`, `/robots.txt`, and `/sitemap.xml`.
- The backend API host owns `/v1/*`, backend OAuth routes such as `/auth/google` and `/auth/github`, payment webhooks, and backend Swagger at `/docs`.
- In production, the expected split is frontend UI on `travelamulet.example.com` and backend API/auth/webhooks/Swagger on `travelamulet-api.example.com`.
- Do not route backend Swagger to the frontend host, and do not route frontend product docs to the API host.

## Data Freshness Rules

- Use domain-specific TanStack Query policy. Do not add one broad global `staleTime` to all queries.
- Keep backend API authorization authoritative. Frontend auth boundaries use the browser session query because host-only API cookies are not available to the frontend server.
- Keep authenticated query cache in memory only. Do not persist authenticated user, goals, settings, billing, session, or entitlement data to `localStorage` or `sessionStorage`.
- Use short stale windows for interactive app data. Goals should start with roughly `30_000` ms for dashboard, list, and detail queries unless a measured reason changes that.
- Enable background refresh for stale interactive app data where appropriate, especially focus and reconnect refresh for goals.
- Do not replace usable cached data with full skeleton states during background refetch. Skeletons are for first load when no cached data exists.
- Mutations must patch or invalidate every affected query. Short stale times are only safe when mutation cache effects are explicit.
- Keep global retry conservative. Auth/session queries and mutations should not automatically retry. Add small per-query retry only for safe idempotent app-data GETs.
- Support `AbortSignal` in GET helpers when adding or refactoring API clients so obsolete route-change requests can be cancelled.
- Do not add polling, SSE, WebSockets, BroadcastChannel, or cross-tab cache sync by default. Add realtime behavior only when product semantics require it.

## Goals Query Rules

- Dashboard stats currently use `listAllGoalsForStats()` as a frontend workaround. Treat this as acceptable short-term, not the long-term API contract.
- Prefer a backend summary endpoint for long-term dashboard stats: `GET /v1/goals/summary`.
- Until that endpoint exists, prevent duplicate dashboard/list work with stale times and explicit invalidation.
- Goal mutations should keep detail, list, and dashboard stats correct:
  - Create goal: invalidate goals list and dashboard stats.
  - Update goal metadata: patch detail, invalidate goals list and dashboard stats.
  - Complete or uncomplete a step: patch or refetch detail, invalidate goals list and dashboard stats.
  - Update a goal entry note: patch detail; invalidate broader goals queries only if visible list/dashboard fields can change.
  - Delete goal: invalidate goals list, dashboard stats, and affected detail state.

## Link Prefetch Rules

- Protected `/app/*` links should default to `prefetch={false}` unless a specific route intentionally opts into prefetch. The sidebar's own pages opt in (`src/components/press-link.tsx`): they are static, so warming them reads no session and calls no API. Keep it that way: read a list's query string with `useSearchParams`, not the page's `searchParams`. Other links between signed-in pages use `WarmLink` (`src/components/warm-link.tsx`), which loads a page, and what the page will read, only once a mouse rests on its link.
- Moving around never waits for the server: change a list's query string with `window.history.pushState` or `replaceState`, not `router.push` or `router.replace`, and open sections, view switches and lists of pages with `onPress` (`src/lib/press.ts`). It acts before the release, so controls that change something keep `onClick`.
- Auth boundary links should also avoid prefetch when route warming would trigger hidden session checks or redirects.
- Public marketing/content links may use Next.js default prefetch behavior unless measurement shows a problem.
- Disabling prefetch does not replace browser session boundaries or backend authorization. It only prevents hidden route warming from creating avoidable session/API traffic.

## Security And Auth Rules

- Do not read or write auth tokens from browser storage, `document.cookie`, or JavaScript state. The access and refresh cookies are HttpOnly and backend-owned; `bun run security:check` rejects source that names them.
- Do not add `Authorization: Bearer` browser auth unless the backend contract is intentionally redesigned.
- Access tokens expire every few minutes. Recovery is owned by the API client and session layer (`src/lib/api/session-refresh.ts`, `client.ts`, `session.ts`); do not add a parallel refresh path:
  - `GET /v1/session` returning `refresh_required: true` triggers one `POST /v1/auth/refresh`, then one more session read, inside the session query, so boundaries never see a transient signed-out state.
  - A signed-in request answered with `401` code `unauthorized` triggers a refresh and is retried exactly once. Concurrent failures share one refresh call. Anonymous sessions, `/v1/session`, `/v1/auth/refresh`, `/v1/auth/logout`, and sign-in endpoints never refresh.
  - API resources the browser loads itself (the avatar `<img>`) cannot refresh. After a first load error for a signed-in user, call `recoverSessionForBrowserLoad`, which re-reads the session query (refreshing through the shared coordinator only when the backend reports `refresh_required`), and retry the load once when it resolves `true`. Never retry more than once, and never trigger it for anonymous visitors or local previews.
  - Refresh `401 invalid_refresh_token` means signed out: the session is re-read and authenticated query data is dropped. No further refresh is sent until a session read sent after the rejection reports the user signed in or holding a new refresh cookie, or a sign-in stores an authenticated session.
  - Refresh `403 invalid_csrf_token` means the cached CSRF token went stale: the refresh is sent once more with a token from a plain `/v1/session` read, which also replaces the cached token. A second refusal is final.
  - Refresh `429` is followed by exactly one plain `/v1/session` read (never refreshing, never rate limited). The backend rate-limits refresh only for a token it already rejected and clears both auth cookies in that response, so when the read reports signed out with `refresh_required: false`, the `429` is handled exactly like `invalid_refresh_token`. Do not hard-code "429 means signed out": a proxy can also answer `429`.
  - Network, other `403`, `500`, and `429` refresh failures whose session read still shows the user signed in, still holding a refresh cookie, or cannot be read surface as that request's error, never sign the user out, and are never retried automatically. After such a `429`, refresh is not attempted again until `Retry-After` elapses, or for the backend's 15-minute refresh window when the header is absent or unreadable; the backend must keep `Retry-After` in its CORS exposed headers.
  - A password change ends every other session and replaces the current one with new auth cookies. Invalidate the sessions list and the session query afterwards; identify the current session only by the backend's `current` flag, never by a remembered session ID.
  - Sign out through `signOutBrowserSession`. It blocks refresh and waits for one in flight, never refreshes (logout works with an expired access token), retries once on a stale CSRF token, and signs out locally when logout fails but a session read shows the backend no longer holds a session.
- Keep browser session cookies host-only to the backend API. Frontend route boundaries must query `/v1/session` in the browser and must not treat server-rendered UI as an authorization boundary.
- Use backend-provided CSRF tokens from `/v1/session`; do not read CSRF cookies directly.
- Mutating API calls must send `X-CSRF-Token`.
- Keep OAuth redirects backend-owned. Frontend pages should not consume one-time auth tokens through GET routes unless the backend contract explicitly says so.
- Coordinate every new custom browser header with backend CORS allow-header and preflight coverage before shipping it.
- Authenticated screenshots and browser tests must use Playwright network mocks. Never add a production authentication bypass, test-user environment variable, middleware exception, or hidden route for visual testing.

## UI And Design Rules

- Preserve the current implemented product structure and design language unless the user explicitly asks for a redesign.
- Use shadcn/ui components through local source-owned components. Do not hand-roll controls when an existing local shadcn component fits.
- Keep app surfaces calm and utilitarian. Avoid redesigning product screens during infrastructure or data-fetching work.
- Use stable loading, error, empty, and background-refresh states. Avoid flicker and layout jumps.
- Keep backend-authoritative business defaults out of frontend initial-value logic. The frontend may present returned defaults but must not become their canonical source.
- For contextual forms, define a visibility and payload-normalization matrix before implementation. Hidden controls must not retain behavioral effects in submitted payloads.
- Validate cross-field rules where users can act on them, while preserving backend validation as authoritative.
- Date, time, and datetime fields use the shared temporal input: System's own field and window over a hidden native input that keeps the value. Selects use the shared `Select`. Do not show operating-system pickers or add route-specific browser workarounds.
- The account pages keep the boilerplate's System styles (`src/styles/system/`) until a direction is chosen. The mark is in `src/components/brand-mark.tsx`.
- Authenticated pages use shared width and header primitives so loading, error, and content states retain the same horizontal coordinates.
- Use `data` width for primary product collections and dashboards.
- Use `workspace` width for broad account shells, with `focused` inner content where appropriate. Settings is `focused`, one section at a time; build each setting with `Setting` from `src/components/settings/setting.tsx`.
- Use `focused` width for one item's detail (a goal), standalone forms and narrow account surfaces such as Billing. A route's loading state uses the width of the page it stands for (`src/components/route-state/route-shape.ts`).

## Mutation Contract

Every mutation must define and test:

- Pending protection, including duplicate-submit prevention and the exact UI
  scope disabled while pending.
- Cache effects: direct patches, invalidation, removal, and navigation cleanup.
- Success feedback, including visible state changes and a toast or inline
  confirmation when success would otherwise be ambiguous.
- Failure feedback, including field errors, durable inline errors, or a toast
  appropriate to the action.

Implement interaction tests in the same phase as the flow. Do not defer tests
until after a large specialization pass.

## Validation

`bun run verify` is the single required completion gate:

```bash
bun run verify
```

It runs dependency audit, unit tests, typecheck, formatting, lint,
browser-security/storage checks, a deterministic production build,
authenticated Playwright coverage, and `git diff --check`.
Targeted scripts such as `bun test`, `bun run typecheck`, `bun run lint`, and
`bun run test:e2e` are iteration aids; they do not replace the full gate.

The gate's Playwright run (`bun run test:e2e`, or `bun run test:e2e:built`
after a build) runs every test on desktop Chromium and the tests tagged
`@phone` in their title at an iPhone's size, in parallel. Playwright runs
Chromium only; never add Firefox or WebKit projects. Tag a test `@phone`
only when it covers a phone layout the gate must see (navigation drawer, a
list page, a dialog form, the product pages, no sideways scroll on the main
routes). Before a release, run `bun run test:e2e:matrix` (or
`bun run test:e2e:matrix:built`), which runs every test at every size. Tests must stay independent: mock the API per page and keep no state between tests. Browser tests assert behaviour; do not add tests
that only restate a stylesheet value (a size, colour, radius or duration).

Run `bun run lint` after UI changes and resolve shadcn design-system errors.
The rules and component contracts are documented in `docs/design-lint.md`.
Review additions to theme tokens, component variants, lint contracts, and
`eslint-disable` comments as design-system changes.

For data-fetching or performance changes, also investigate the affected
behavior directly:

- Network check: confirm route navigation does not duplicate avoidable GETs inside the accepted stale window.
- Mutation check: create/update/delete/complete flows update visible UI correctly.
- Background refresh check: cached data remains visible while stale data refreshes.
- React Profiler check: record the affected flow with render reasons enabled when the change is performance-motivated.

Do not commit profiler JSON exports unless the user explicitly asks. They are investigation artifacts.

## Git And Repo Boundary

- The frontend is a nested standalone repo. Run frontend git commands from `frontend/`.
- Do not modify backend code, backend Swagger, backend migrations, or backend docs from frontend tasks unless explicitly requested.
- Keep diffs narrow and reviewable. Avoid broad refactors while implementing a phase or follow-up fix.
