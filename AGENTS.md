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

## Where Things Are

- `src/app/(site)/`: home, `/answer`, `/place/[slug]`, `/changes`, `/how-it-works`, `/credits`. Open to everyone.
- `src/app/(app)/app/`: `/app/trips`, `/app/trips/[id]` and `/app/settings` (titled Account), behind the session boundary.
- `src/app/(auth)`, `(legal)`: from the shared boilerplate. `(docs)` stands in the site's own frame; its list of pages appears only when there is more than one. `/healthz` answers without asking the API.
- The words of `/docs` and `/legal` are Markdown in the backend repository, under `content/`.
- `src/components/travel/`: the product's components. `Shell` is the one frame around every page.
- `src/lib/travel/`: routes, formatting, passages. `src/lib/api/travel.ts`: asking, saved trips.
- `deploy/`: what Argo CD runs. The workflow writes the image tag there.

## Product Design

- One design system. Tokens are in `design/system/tokens.css`, component styles in `design/system/components.css`. The account pages keep the boilerplate's structure in `src/styles/system/`, whose own tokens point at the product's.
- The site is light only, on purpose: a dark one needs a second temperature ramp and marker.
- Sizes, weights, corners, spaces and colours are tokens, chosen by role; `bun run lint` fails on a raw one. Text sizes are in rem. Space is 8 inside a group, 16 between related blocks, 32 before the result, 64 between sections. Reading text is at most 80 characters wide (`--ta-measure`), and a control at least `--ta-target` tall. `bun design/look.ts` captures every page and state at three widths and counts what is drawn, `compare` puts two runs side by side, `bun design/check.ts` runs axe on all of them and looks for sideways scroll at 320 px, with doubled text and with WCAG's text spacing, and `bun design/motion.ts` records motion and measures layout shift. A visible change comes with before-and-after pictures in `design/ux-pass-2026-12-24/` or a folder of its own.
- Colour has two jobs and no others: temperature, always with its number printed, and the yellow marker, only on an opened sentence and the exact source words that support it. At rest a sentence with a source has a thin grey underline (`--ta-line`); pressing it draws the marker once.
- An answer is a table of places against needs, with the year last. The source panel opens over the year, so it never covers or moves a sentence; for a sentence about the weather, which stands in the year's column, it opens beside it. Under 1280 px one need is shown at a time for all places, and the source is a sheet.
- Every state has a page: written, being written, search only, daily limit, rate limited, cut off, loading, error, no information. The questions in `e2e/travel-api.ts` show each on sample data.
- With a model the places of search stand there first, without ranks (`order.ts`). They move to the model's order once, and never for a reader who has scrolled, pressed or focused anything in the list. Nothing else on a page may move what can be read already: reserve room instead.
- **Search only is what the live site shows until a model is connected.** It is a list of places beside the guide's own passages, not a table with one column.
- **Every number on `/how-it-works` comes from the backend's `docs/`, with its caveat.** Change both together. `siteConfig.writtenAnswers` says whether a model is live.
- One voice. The words are **place** (never destination or result), **answer** (written), **matches** (search only), **passage** (the guide's words), **source** (the link) and **the guide** (Wikivoyage, after its first mention). Somebody who has to prove an account is theirs is asked to "confirm that it is you", in these words everywhere.
- While no way to sign in is on, no link leads to a page that needs it (`signInOpen`). The pages and the code stay, and the links come back by themselves.
- Messages say what happened, whose fault it is, and what to do next, in that order and in few words. The visitor's connection is blamed only when the request itself failed, and nothing is promised that the site cannot keep. No dots for waiting: `Saving`, not `Saving...`.
- Motion is triggered once by an action, never tied to scroll position. Never animate rotation or scale of text. Its times and curves are tokens by role (`--ta-d-…`, `--ta-e-…`; `src/lib/motion.ts` for scripts). What closes gives its focus back at once, not when it has faded, and the page behind it is no longer hidden from a screen reader then. Under reduced motion nothing plays at all, so nothing may wait for the end of an animation.
- Rounds and their screenshots are in `design/round-1/` and `design/round-2/`, references in `design/references/`. Round 1's other two directions run on the branch `design/round-1`.

## The API And Sample Data

- `docs/speed.md` holds the speed budget and how to measure it.
- `docs/api-needs.md` says how the website uses the API, with types in `src/lib/api/travel-types.ts`, browser calls in `src/lib/api/travel.ts` and server calls in `src/lib/api/travel-server.ts`. Components take the API's own shapes.
- Public pages (home, a place, changes, one line of How it works, a finished answer opened by its id) are read by the website's server. An answer is in the page before its script, so nothing in it may depend on the window or the visitor's clock before `useHydrated`; where the year stands on a narrow window is CSS until then. A place page has no `loading.tsx`, so an unknown place is a real 404. Its title comes through `metadataOf`, or a page whose words could not be read would have none.
- **A question is never asked twice on its own.** It costs part of the visitor's allowance, and repeats make a slow service slower: no retry, no refetch. A search that took too long is given back by the API, so its page offers a button. The finished answer's id joins the address, and a reload reads it. A link to an answer that is no longer kept shows its question in the box and asks nothing before Ask is pressed.
- Show the climate's source with its link wherever its numbers stand (`ClimateSource`), and the advisory with its date.
- `src/fixtures/travel/` holds sample data for tests only; nothing in `src/app` or `src/components` imports it. Passages, climate, advisories and edits are real; rankings and written answers are samples. Every claim must quote its passage word for word (`fixtures.test.ts`). Never write a claim its passage does not support.
- After changing the sample data run `bun scripts/api-examples.ts`; a test fails when the document is out of date.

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
- The backend API host owns `/v1/*`, backend OAuth routes such as `/auth/google` and `/auth/github`, and backend Swagger at `/docs`.
- In production, the expected split is frontend UI on `travelamulet.yashjani.com` and backend API/auth/Swagger on `travelamulet-api.yashjani.com`.
- Do not route backend Swagger to the frontend host, and do not route frontend product docs to the API host.

## Data Freshness Rules

- Use domain-specific TanStack Query policy. Do not add one broad global `staleTime` to all queries.
- Keep backend API authorization authoritative. Frontend auth boundaries use the browser session query because host-only API cookies are not available to the frontend server.
- Keep authenticated query cache in memory only. Do not persist authenticated user, trips, settings or session data to `localStorage` or `sessionStorage`.
- Use short stale windows for interactive app data. Saved trips start with roughly `30_000` ms unless a measured reason changes that.
- Enable background refresh for stale interactive app data where appropriate, especially focus and reconnect refresh for saved trips.
- Do not replace usable cached data with full skeleton states during background refetch. Skeletons are for first load when no cached data exists.
- Mutations must patch or invalidate every affected query. Short stale times are only safe when mutation cache effects are explicit.
- Keep global retry conservative. Auth/session queries and mutations should not automatically retry. Add small per-query retry only for safe idempotent app-data GETs.
- Support `AbortSignal` in GET helpers when adding or refactoring API clients so obsolete route-change requests can be cancelled.
- Do not add polling, SSE, WebSockets, BroadcastChannel, or cross-tab cache sync by default. Add realtime behavior only when product semantics require it.

## Link Prefetch Rules

- Protected `/app/*` links should default to `prefetch={false}` unless a specific route intentionally opts into prefetch. Use `SessionBoundaryLink` for them. Lists of static public pages (docs, policies) use `PressLink`.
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
- "Sign in to save" carries the answer's id, and nothing else, as `?save=` through every sign-in page (`src/components/auth/saving.tsx`; links between them use `useAuthPath`). It is saved once, on the answer's page, and only when the sign-in page saw the visitor signed out first: opening an address while signed in never writes to an account. Google and GitHub bring the visitor back signed in already, and a new account is signed in while it gives its name, so there the proof is a marker in `sessionStorage` (`src/lib/auth/save-marker.ts`): it is written when the provider's button is pressed or the sign-in page sees the new account, holds the answer's id and a time, and counts once, in that tab, for that answer, for ten minutes. Without it the answer opens with "Save trip" still to press. One exception stands on purpose: a page titled "Sign in to save this trip" that waits while its visitor signs in in another tab saves it. `?for=trips` only changes the title, for somebody who wanted their saved trips.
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
- Authenticated pages use shared width and header primitives so loading, error, and content states retain the same horizontal coordinates.
- Use `data` width for primary product collections and dashboards.
- Use `workspace` width for broad account shells, with `focused` inner content where appropriate. Settings is `focused`, one section at a time; build each setting with `Setting` from `src/components/settings/setting.tsx`.
- Use `focused` width for standalone forms and narrow account surfaces. A route's loading state uses the width of the page it stands for (`src/components/route-state/route-shape.ts`).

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

- Do not modify backend code, backend Swagger, backend migrations, or backend docs from frontend tasks unless explicitly requested.
- Keep diffs narrow and reviewable. Avoid broad refactors while implementing a phase or follow-up fix.
