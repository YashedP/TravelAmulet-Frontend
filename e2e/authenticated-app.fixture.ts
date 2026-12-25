import { expect, test as base, type Route } from '@playwright/test'

import { apiTrip, apiTrips } from '../src/fixtures/travel/api-example'

const apiOrigin = 'http://127.0.0.1:8090'
const now = '2026-07-25T20:00:00Z'

export const authenticatedSession = {
  authenticated: true,
  requires_onboarding: false,
  refresh_required: false,
  csrf_token: 'playwright-csrf',
  user: {
    id: 'user-playwright',
    email: 'robin.park@example.com',
    created_at: now,
    has_password: true,
  },
  profile: {
    id: 'profile-playwright',
    user_id: 'user-playwright',
    name: 'Robin Park',
    onboarded_at: now,
    created_at: now,
    updated_at: now,
  },
  public_config: {
    app_name: 'TravelAmulet',
    app_env: 'test',
    app_url: 'http://127.0.0.1:3100',
    support_email: 'support@example.com',
    google_oauth_enabled: false,
    github_oauth_enabled: false,
    email_enabled: true,
  },
  recent_auth: {
    verified: true,
    expires_at: '2099-07-25T21:00:00Z',
  },
}

export const apiKeys = [
  {
    id: 'api-key-worker',
    name: 'Nightly sync worker',
    key_id: 'ak_worker',
    key_prefix: 'gbp_ak2777da68b73633ec1e',
    actions: ['account:read', 'trips:read'],
    status: 'active',
    availability: 'active',
    last_used_at: '2026-07-25T19:45:00Z',
    ip_allowlist: ['192.0.2.0/24'],
    created_at: '2026-07-20T14:00:00Z',
    updated_at: '2026-07-20T14:00:00Z',
  },
  {
    id: 'api-key-reporting',
    name: 'Reporting integration',
    key_id: 'ak_reporting',
    key_prefix: 'example_reporting_c5a2',
    actions: ['account:read', 'trips:write'],
    status: 'active',
    availability: 'active',
    expires_at: '2026-12-31T23:59:00Z',
    ip_allowlist: [],
    created_at: '2026-07-18T16:30:00Z',
    updated_at: '2026-07-18T16:30:00Z',
  },
]

const jsonHeaders = {
  'access-control-allow-credentials': 'true',
  'access-control-allow-origin': 'http://127.0.0.1:3100',
  'content-type': 'application/json',
}

export const appOrigin = 'http://127.0.0.1:3100'
export const guestSession = {
  ...authenticatedSession,
  authenticated: false,
  user: undefined,
  profile: undefined,
}

const failedResourcePattern =
  /^Failed to load resource: the server responded with a status of (\d{3})\b/

type AuthenticatedAppFixtures = {
  /**
   * Declares HTTP error statuses a test mocks on purpose, so the browser's
   * own "Failed to load resource" console entries for them are not failures.
   */
  allowResponseStatuses: (...statuses: number[]) => void
  allowedResponseStatuses: Set<number>
  authenticatedApp: void
  expected_http_errors: string[]
  expected_browser_errors: string[]
}

export const test = base.extend<AuthenticatedAppFixtures>({
  expected_http_errors: [[], { option: true }],
  expected_browser_errors: [[], { option: true }],
  allowedResponseStatuses: async ({}, provide) => {
    await provide(new Set<number>())
  },
  allowResponseStatuses: async ({ allowedResponseStatuses }, provide) => {
    await provide((...statuses) => {
      statuses.forEach((status) => allowedResponseStatuses.add(status))
    })
  },
  authenticatedApp: [
    async (
      {
        allowedResponseStatuses,
        page,
        expected_http_errors,
        expected_browser_errors,
      },
      use,
      testInfo,
    ) => {
      const browserErrors: string[] = []
      const unhandledRequests: string[] = []

      page.on('console', (message) => {
        if (
          message.type() !== 'error' ||
          expected_http_errors.includes(message.location().url) ||
          expected_browser_errors.includes(
            message.text().replace(/^Error: /, ''),
          )
        ) {
          return
        }

        const failedStatus = failedResourcePattern.exec(message.text())?.[1]

        if (failedStatus && allowedResponseStatuses.has(Number(failedStatus))) {
          return
        }

        browserErrors.push(message.text())
      })
      page.on('pageerror', (error) => {
        if (
          !expected_browser_errors.includes(
            error.message.replace(/^Error: /, ''),
          )
        )
          browserErrors.push(error.message)
      })

      await page.route(`${apiOrigin}/v1/**`, async (route) => {
        const handled = await fulfillAPIRequest(route)

        if (!handled) {
          unhandledRequests.push(
            `${route.request().method()} ${route.request().url()}`,
          )
          await route.abort('failed')
        }
      })

      await use()

      if (process.env.PLAYWRIGHT_CAPTURE === '1') {
        await testInfo.attach('authenticated-surface', {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        })
      }

      expect(unhandledRequests, 'Unhandled mocked API requests').toEqual([])
      expect(browserErrors, 'Browser console or page errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export async function fulfillAPIRequest(route: Route) {
  const request = route.request()
  const url = new URL(request.url())

  // the product's public routes are answered by e2e/travel-api.ts
  if (/^\/v1\/(answers|places|changes)(\/|$)/.test(url.pathname)) {
    await route.continue()
    return true
  }

  if (request.method() !== 'GET') {
    return false
  }

  // a sample trip, for tests that only open the page
  const trip = apiTrip(url.pathname.replace('/v1/trips/', ''))
  if (trip) return fulfill(route, trip)

  switch (url.pathname) {
    case '/v1/session':
      return fulfill(route, authenticatedSession)
    case '/v1/trips':
      return fulfill(route, { items: apiTrips(), next_cursor: null })
    case '/v1/account/sign-in-methods':
      return fulfill(route, {
        password: { enabled: true },
        email_code: { email: authenticatedSession.user.email },
        oauth_identities: [],
      })
    case '/v1/account/sessions':
      return fulfill(route, {
        items: [
          {
            id: 'session-playwright',
            current: true,
            status: 'active',
            user_agent: 'Playwright browser',
            ip_address: '198.51.100.23',
            created_at: now,
            last_seen_at: now,
            expires_at: '2026-08-01T20:00:00Z',
          },
        ],
      })
    case '/v1/account/api-keys':
      const search = (url.searchParams.get('search') ?? '').toLowerCase()
      const availability = url.searchParams.get('availability') ?? 'active'
      const filteredAPIKeys = apiKeys.filter(
        (apiKey) =>
          (availability === 'all' || apiKey.availability === availability) &&
          [apiKey.name, apiKey.key_id, apiKey.key_prefix].some((value) =>
            value.toLowerCase().includes(search),
          ),
      )
      if (url.searchParams.get('sort') === 'name') {
        filteredAPIKeys.sort(
          (left, right) =>
            left.name.localeCompare(right.name) *
            (url.searchParams.get('direction') === 'asc' ? 1 : -1),
        )
      }

      return fulfill(route, {
        items: filteredAPIKeys,
        limit: Number(url.searchParams.get('limit') ?? 25),
        total_count: filteredAPIKeys.length,
        page_start: 0,
      })
    case '/v1/account/avatar':
      await route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"/>',
      })
      return true
    default:
      return false
  }
}

async function fulfill(route: Route, body: unknown) {
  await route.fulfill({
    status: 200,
    headers: jsonHeaders,
    body: JSON.stringify(body),
  })

  return true
}
