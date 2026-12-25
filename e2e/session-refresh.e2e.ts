import type { Page, Route } from '@playwright/test'

import { authenticatedSession, expect, test } from './authenticated-app.fixture'

const apiOrigin = 'http://127.0.0.1:8090'
const corsHeaders = {
  'access-control-allow-credentials': 'true',
  'access-control-allow-origin': 'http://127.0.0.1:3100',
}
const signedOutSession = {
  ...authenticatedSession,
  authenticated: false,
  user: undefined,
  profile: undefined,
  recent_auth: { verified: false, expires_at: null },
}

test('refreshes an expired access token on first load without leaving the app', async ({
  page,
}) => {
  const visitedPaths: string[] = []
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) {
      visitedPaths.push(new URL(frame.url()).pathname)
    }
  })
  let sessionReads = 0
  await page.route(`${apiOrigin}/v1/session`, (route) => {
    sessionReads += 1
    return json(
      route,
      sessionReads === 1
        ? { ...signedOutSession, refresh_required: true }
        : authenticatedSession,
    )
  })
  const refreshes = await mockRefresh(page, () => ({ status: 204 }))

  await page.goto('/app/trips')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Saved trips' }),
  ).toBeVisible()
  await expect(page.getByText('Old temples and autumn leaves')).toBeVisible()
  expect(refreshes.calls).toBe(1)
  expect(refreshes.csrfHeaders).toEqual([authenticatedSession.csrf_token])
  expect(visitedPaths).not.toContain('/auth')
})

test('shares one refresh across concurrent expired requests and retries each once', async ({
  allowResponseStatuses,
  page,
}) => {
  allowResponseStatuses(401)
  const attempts = new Map<string, number>()
  await page.route(
    (url) =>
      url.origin === apiOrigin &&
      [
        '/v1/account/sign-in-methods',
        '/v1/account/sessions',
        '/v1/account/api-keys',
      ].includes(url.pathname),
    async (route) => {
      const path = new URL(route.request().url()).pathname
      const attempt = (attempts.get(path) ?? 0) + 1
      attempts.set(path, attempt)

      if (attempt === 1) {
        return problem(route, 401, 'unauthorized')
      }

      return route.fallback()
    },
  )
  const refreshes = await mockRefresh(page, () => ({ status: 204 }))

  await page.goto('/app/settings?tab=sessions')

  await expect(page.getByText('Playwright browser')).toBeVisible()
  expect(refreshes.calls).toBe(1)
  expect(attempts.size).toBeGreaterThanOrEqual(2)
  for (const count of attempts.values()) {
    expect(count).toBe(2)
  }
})

test('treats a rejected refresh as signed out', async ({
  allowResponseStatuses,
  page,
}) => {
  allowResponseStatuses(401)
  let refreshRejected = false
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    json(route, {
      ...signedOutSession,
      refresh_required: !refreshRejected,
    }),
  )
  const refreshes = await mockRefresh(page, () => {
    refreshRejected = true
    return { status: 401, code: 'invalid_refresh_token' }
  })

  await page.goto('/app/trips')

  await expect(page).toHaveURL(/\/auth(\?for=trips)?$/)
  expect(refreshes.calls).toBe(1)
})

test('treats a rate-limited refresh as signed out when the session has ended', async ({
  allowResponseStatuses,
  page,
}) => {
  allowResponseStatuses(429)
  // The backend rate-limits only a refresh token it already rejected, and
  // clears both auth cookies in that response.
  let refreshLimited = false
  let sessionReads = 0
  await page.route(`${apiOrigin}/v1/session`, (route) => {
    sessionReads += 1
    return json(route, {
      ...signedOutSession,
      refresh_required: !refreshLimited,
    })
  })
  const refreshes = await mockRefresh(page, () => {
    refreshLimited = true
    return {
      status: 429,
      code: 'rate_limited',
      headers: {
        'retry-after': '900',
        'access-control-expose-headers': 'Retry-After',
      },
    }
  })

  await page.goto('/app/trips')

  await expect(page).toHaveURL(/\/auth(\?for=trips)?$/)
  await expect(
    page.getByText('Your saved trips could not be loaded'),
  ).toHaveCount(0)
  expect(refreshes.calls).toBe(1)
  expect(sessionReads).toBeLessThanOrEqual(3)
})

test('keeps the user signed in when a refresh fails transiently', async ({
  allowResponseStatuses,
  page,
}) => {
  allowResponseStatuses(500)
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    json(route, { ...signedOutSession, refresh_required: true }),
  )
  const refreshes = await mockRefresh(page, () => ({
    status: 500,
    code: 'internal_error',
  }))

  await page.goto('/app/trips')

  await expect(
    page.getByText('Your saved trips could not be loaded'),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/app\/trips$/)
  expect(refreshes.calls).toBe(1)
})

test('signs out when a refresh is rejected on an ordinary request', async ({
  allowResponseStatuses,
  page,
}) => {
  allowResponseStatuses(401)
  let refreshRejected = false
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    json(route, refreshRejected ? signedOutSession : authenticatedSession),
  )
  await page.route(
    (url) =>
      url.origin === apiOrigin && url.pathname === '/v1/account/sessions',
    (route) => problem(route, 401, 'unauthorized'),
  )
  const refreshes = await mockRefresh(page, () => {
    refreshRejected = true
    return { status: 401, code: 'invalid_refresh_token' }
  })

  await page.goto('/app/settings?tab=sessions')

  await expect(page).toHaveURL(/\/auth(\?for=trips)?$/)
  expect(refreshes.calls).toBe(1)
})

test('sends no further refresh after a rejection while the session cannot be re-read', async ({
  allowResponseStatuses,
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.endsWith('-desktop'))
  allowResponseStatuses(401, 500)
  let refreshRejected = false
  let sessionsRequests = 0
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    refreshRejected
      ? problem(route, 500, 'internal_error')
      : json(route, authenticatedSession),
  )
  await page.route(
    (url) =>
      url.origin === apiOrigin && url.pathname === '/v1/account/sessions',
    (route) => {
      sessionsRequests += 1
      return problem(route, 401, 'unauthorized')
    },
  )
  const refreshes = await mockRefresh(page, () => {
    refreshRejected = true
    return { status: 401, code: 'invalid_refresh_token' }
  })

  await page.goto('/app/settings?tab=sessions')
  await expect.poll(() => sessionsRequests).toBeGreaterThan(0)

  // Opening the section again asks for the list again and fails with 401 while
  // the session still cannot be re-read.
  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  for (let turn = 0; turn < 2; turn++) {
    const before = sessionsRequests
    await sections.getByRole('link', { name: 'API keys', exact: true }).click()
    await sections.getByRole('link', { name: 'Sessions', exact: true }).click()
    await expect.poll(() => sessionsRequests).toBeGreaterThan(before)
  }

  expect(refreshes.calls).toBe(1)
})

for (const scenario of [
  {
    name: 'honours an exposed Retry-After',
    exposeRetryAfter: true,
    stillCoolingAfter: '00:59',
    retriesAfter: '00:02',
  },
  {
    name: 'backs off for the backend window when Retry-After is not exposed',
    exposeRetryAfter: false,
    stillCoolingAfter: '14:59',
    retriesAfter: '00:02',
  },
]) {
  test(`after a rate-limited refresh ${scenario.name}`, async ({
    allowResponseStatuses,
    page,
  }) => {
    allowResponseStatuses(401, 429)
    await page.clock.install()
    await expiredSessionsTabRequests(page)
    const refreshes = await mockRefresh(page, () => ({
      status: 429,
      code: 'rate_limited',
      headers: {
        'retry-after': '60',
        ...(scenario.exposeRetryAfter
          ? { 'access-control-expose-headers': 'Retry-After' }
          : {}),
      },
    }))

    await page.goto('/app/settings?tab=sessions')
    const retry = sessionsRetryButton(page)
    await expect(retry).toBeVisible()
    expect(refreshes.calls).toBe(1)

    await page.clock.fastForward(scenario.stillCoolingAfter)
    await retry.click()
    await expect(retry).toBeEnabled()
    expect(refreshes.calls).toBe(1)

    await page.clock.fastForward(scenario.retriesAfter)
    await retry.click()
    await expect.poll(() => refreshes.calls).toBe(2)
  })
}

test('signs out without a refresh or error toast when the logout response is lost', async ({
  allowResponseStatuses,
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.endsWith('-desktop'))
  allowResponseStatuses(502)
  let loggedOut = false
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    json(route, loggedOut ? signedOutSession : authenticatedSession),
  )
  await page.route(`${apiOrigin}/v1/auth/logout`, (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback()
    }

    // The backend cleared the cookies, but a proxy lost the response.
    loggedOut = true
    return problem(route, 502, 'bad_gateway')
  })
  const refreshes = await mockRefresh(page, () => ({
    status: 401,
    code: 'invalid_refresh_token',
  }))

  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page).toHaveURL(/\/auth(\?for=trips)?$/)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  expect(refreshes.calls).toBe(0)
})

test('recovers the avatar image after its access token expired', async ({
  allowResponseStatuses,
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.endsWith('-desktop'))
  allowResponseStatuses(401)
  // The page loads signed in; the access token has expired by the time the
  // avatar image is requested, and only a refresh brings it back.
  let refreshed = false
  let sessionReads = 0
  let avatarRequests = 0
  await page.route(`${apiOrigin}/v1/session`, (route) => {
    sessionReads += 1
    return json(
      route,
      sessionReads === 1 || refreshed
        ? authenticatedSession
        : { ...signedOutSession, refresh_required: true },
    )
  })
  await page.route(
    (url) => url.origin === apiOrigin && url.pathname === '/v1/account/avatar',
    (route) => {
      avatarRequests += 1
      return refreshed ? route.fallback() : problem(route, 401, 'unauthorized')
    },
  )
  const refreshes = await mockRefresh(page, () => {
    refreshed = true
    return { status: 204 }
  })

  await page.goto('/app/settings')

  await expect(
    page.locator('main').getByRole('img', { name: 'Robin Park' }),
  ).toBeVisible()
  expect(refreshes.calls).toBe(1)
  expect(avatarRequests).toBe(2)
})

test('shows initials for a missing avatar without refreshing or looping', async ({
  allowResponseStatuses,
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.endsWith('-desktop'))
  allowResponseStatuses(404)
  let avatarRequests = 0
  await page.route(
    (url) => url.origin === apiOrigin && url.pathname === '/v1/account/avatar',
    (route) => {
      avatarRequests += 1
      return problem(route, 404, 'not_found')
    },
  )
  const refreshes = await mockRefresh(page, () => ({ status: 204 }))

  await page.goto('/app/settings')

  const account = page.locator('#avatar')
  await expect(account.getByText('RP', { exact: true })).toBeVisible()
  await expect.poll(() => avatarRequests).toBe(2)
  await page.waitForTimeout(500)
  expect(avatarRequests).toBe(2)
  expect(refreshes.calls).toBe(0)
  await expect(account.getByRole('img')).toHaveCount(0)
})

test('re-reads the sessions list and browser session after a password change', async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.endsWith('-desktop'))
  // The backend ends every other session and replaces the current one, with
  // new auth cookies, on a successful password change.
  let passwordChanged = false
  let sessionReads = 0
  const sessionRow = (id: string, userAgent: string, current: boolean) => ({
    id,
    current,
    status: 'active',
    user_agent: userAgent,
    ip_address: '127.0.0.1',
    created_at: '2026-07-25T20:00:00Z',
    last_seen_at: '2026-07-25T20:00:00Z',
    expires_at: '2026-08-01T20:00:00Z',
  })
  await page.route(`${apiOrigin}/v1/session`, (route) => {
    sessionReads += 1
    return json(route, authenticatedSession)
  })
  await page.route(
    (url) =>
      url.origin === apiOrigin && url.pathname === '/v1/account/sessions',
    (route) =>
      json(route, {
        items: passwordChanged
          ? [sessionRow('session-replaced', 'Playwright browser', true)]
          : [
              sessionRow('session-original', 'Playwright browser', true),
              sessionRow('session-other', 'Other laptop', false),
            ],
      }),
  )
  await page.route(`${apiOrigin}/v1/account/password`, (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback()
    }

    passwordChanged = true
    return route.fulfill({ status: 204, headers: corsHeaders })
  })
  const refreshes = await mockRefresh(page, () => ({ status: 204 }))

  await page.goto('/app/settings?tab=sessions')
  await expect(page.getByText('Other laptop')).toBeVisible()
  const readsBeforeChange = sessionReads

  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  await sections.getByRole('link', { name: 'Account' }).click()
  await page.getByRole('button', { name: 'Change password' }).click()
  const dialog = page.getByRole('dialog', { name: 'Change password' })
  await dialog.getByLabel('Current password').fill('old-password-123')
  await dialog
    .getByLabel('New password', { exact: true })
    .fill('new-password-456')
  await dialog.getByLabel('Confirm new password').fill('new-password-456')
  await dialog.getByRole('button', { name: 'Change password' }).click()
  await expect(dialog).toHaveCount(0)

  await expect(page.getByText('Password updated')).toBeVisible()
  await sections.getByRole('link', { name: 'Sessions' }).click()
  await expect(page.getByText('Other laptop')).toHaveCount(0)
  await expect(page.getByText('Current session')).toHaveCount(1)
  await expect.poll(() => sessionReads).toBeGreaterThan(readsBeforeChange)
  expect(refreshes.calls).toBe(0)
})

/** Every request of the Sessions section fails as if its access token expired. */
async function expiredSessionsTabRequests(page: Page) {
  await page.route(
    (url) =>
      url.origin === apiOrigin &&
      [
        '/v1/account/sign-in-methods',
        '/v1/account/sessions',
        '/v1/account/api-keys',
      ].includes(url.pathname),
    (route) => problem(route, 401, 'unauthorized'),
  )
}

function sessionsRetryButton(page: Page) {
  return page
    .getByRole('alert')
    .filter({ hasText: 'Sessions could not load' })
    .getByRole('button', { name: 'Try again' })
}

async function mockRefresh(
  page: Page,
  respond: () => {
    status: number
    code?: string
    headers?: Record<string, string>
  },
) {
  const state = { calls: 0, csrfHeaders: [] as (string | null)[] }

  await page.route(`${apiOrigin}/v1/auth/refresh`, async (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback()
    }

    state.calls += 1
    state.csrfHeaders.push(
      (await route.request().headerValue('x-csrf-token')) ?? null,
    )
    const result = respond()

    if (result.code) {
      return problem(route, result.status, result.code, result.headers)
    }

    return route.fulfill({ status: result.status, headers: corsHeaders })
  })

  return state
}

function json(route: Route, body: unknown) {
  return route.fulfill({
    status: 200,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function problem(
  route: Route,
  status: number,
  code: string,
  headers: Record<string, string> = {},
) {
  return route.fulfill({
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/problem+json',
      ...headers,
    },
    body: JSON.stringify({ type: 'about:blank', title: code, status, code }),
  })
}
