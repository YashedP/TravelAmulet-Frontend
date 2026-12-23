import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from '@tanstack/react-query'

import { uploadAvatar } from './account'

import { signInWithPassword } from './auth'
import { apiEmpty, apiGet, apiJson, canRecoverUnauthorized } from './client'
import { ApiProblemError } from './problem'
import { createQueryClient } from './query-client'
import {
  getSession,
  installSessionRefresh,
  invalidateSessionOnUnauthorized,
  sessionQueryKey,
  sessionQueryOptions,
  setSession,
  signOutBrowserSession,
} from './session'
import {
  rateLimitFallbackCooldownMs,
  refreshSessionCredentials,
  resetSessionRefreshState,
  sessionRefreshGeneration,
} from './session-refresh'
import type { SessionResponse } from './types'

type Handler = (request: Request) => Response | Promise<Response>

const originalFetch = globalThis.fetch
const originalDateNow = Date.now
let uninstall: (() => void) | undefined

beforeEach(() => {
  resetSessionRefreshState()
})

afterEach(() => {
  uninstall?.()
  uninstall = undefined
  globalThis.fetch = originalFetch
  Date.now = originalDateNow
  resetSessionRefreshState()
})

describe('refresh-exempt requests', () => {
  test('never refreshes for session bootstrap, the refresh call, or sign-in', () => {
    expect(canRecoverUnauthorized('/v1/session')).toBe(false)
    expect(canRecoverUnauthorized('/v1/auth/refresh')).toBe(false)
    expect(canRecoverUnauthorized('/v1/auth/password')).toBe(false)
    expect(canRecoverUnauthorized('/v1/auth/reset-password')).toBe(false)
    expect(canRecoverUnauthorized('/v1/auth/email-challenges')).toBe(false)
    expect(
      canRecoverUnauthorized('/v1/auth/email-challenges/challenge-1/verify'),
    ).toBe(false)
    expect(
      canRecoverUnauthorized(
        '/v1/auth/password-reset/email-challenges/challenge-1/verify',
      ),
    ).toBe(false)
    expect(canRecoverUnauthorized('https://example.com/v1/goals')).toBe(false)
  })

  test('never refreshes for logout, which works with an expired access token', () => {
    expect(canRecoverUnauthorized('/v1/auth/logout')).toBe(false)
  })

  test('refreshes for signed-in API routes, including recent auth', () => {
    expect(canRecoverUnauthorized('/v1/goals?limit=25')).toBe(true)
    expect(canRecoverUnauthorized('/v1/auth/recent/password')).toBe(true)
    expect(canRecoverUnauthorized('/v1/account/sessions/session-1')).toBe(true)
  })

  test('a 401 from password sign-in is returned without a refresh', async () => {
    const calls = installRouter({
      'POST /v1/auth/password': () => unauthorized(),
    })
    signedIn()

    await expect(
      signInWithPassword({ email: 'a@example.com', password: 'x' }, 'csrf'),
    ).rejects.toMatchObject({ code: 'unauthorized' })
    expect(calls('POST /v1/auth/refresh')).toBe(0)
    expect(calls('POST /v1/auth/password')).toBe(1)
  })
})

describe('expired access token on a signed-in request', () => {
  test('a burst of concurrent 401s shares one refresh and each request retries once', async () => {
    const refresh = deferred<Response>()
    const attempts = new Map<string, number>()
    const calls = installRouter({
      'POST /v1/auth/refresh': () => refresh.promise,
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
      'GET /v1/billing/subscription': (request) =>
        expiredOnce(request, attempts),
      'GET /v1/account/sessions': (request) => expiredOnce(request, attempts),
    })
    signedIn()

    const results = Promise.all([
      apiGet('/v1/goals'),
      apiGet('/v1/billing/subscription'),
      apiGet('/v1/account/sessions'),
    ])

    await waitFor(() => calls('POST /v1/auth/refresh') === 1)
    refresh.resolve(new Response(null, { status: 204 }))

    await expect(results).resolves.toEqual([
      { ok: true },
      { ok: true },
      { ok: true },
    ])
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/goals')).toBe(2)
    expect(calls('GET /v1/billing/subscription')).toBe(2)
    expect(calls('GET /v1/account/sessions')).toBe(2)
  })

  test('the refresh sends the cached CSRF token and no body', async () => {
    const attempts = new Map<string, number>()
    let refreshRequest: Request | undefined
    installRouter({
      'POST /v1/auth/refresh': (request) => {
        refreshRequest = request
        return new Response(null, { status: 204 })
      },
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
    })
    signedIn()

    await apiGet('/v1/goals')

    expect(refreshRequest?.headers.get('X-CSRF-Token')).toBe('csrf-token')
    expect(refreshRequest?.credentials).toBe('include')
    expect(await refreshRequest?.text()).toBe('')
  })

  test('a request that still fails after a refresh is not retried again', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      'DELETE /v1/goals/goal-1': () => unauthorized(),
    })
    signedIn()

    await expect(
      apiEmpty('/v1/goals/goal-1', {
        method: 'DELETE',
        csrfToken: 'csrf-token',
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'unauthorized',
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('DELETE /v1/goals/goal-1')).toBe(2)
  })

  test('mutations are replayed with the same body after a refresh', async () => {
    const bodies: string[] = []
    const attempts = new Map<string, number>()
    installRouter({
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      'POST /v1/goals': async (request) => {
        bodies.push(await request.text())
        return expiredOnce(request, attempts)
      },
    })
    signedIn()

    await apiJson('/v1/goals', {
      method: 'POST',
      body: { title: 'Run', description: '' },
      csrfToken: 'csrf-token',
    })

    expect(bodies).toEqual([
      '{"title":"Run","description":""}',
      '{"title":"Run","description":""}',
    ])
  })

  test('a multipart upload is replayed with the same form data after a refresh', async () => {
    const uploads: {
      contentType: string | null
      name: string
      body: string
    }[] = []
    const attempts = new Map<string, number>()
    installRouter({
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      'POST /v1/account/avatar': async (request) => {
        const contentType = request.headers.get('Content-Type')
        const file = (await request.formData()).get('avatar') as File
        uploads.push({ contentType, name: file.name, body: await file.text() })
        return expiredOnce(request, attempts)
      },
    })
    signedIn()

    await uploadAvatar(
      new File(['avatar-bytes'], 'me.png', { type: 'image/png' }),
      'csrf-token',
    )

    expect(uploads).toHaveLength(2)
    for (const upload of uploads) {
      expect(upload.contentType).toStartWith('multipart/form-data; boundary=')
      expect(upload).toMatchObject({ name: 'me.png', body: 'avatar-bytes' })
    }
  })

  test('a 401 that arrives after another refresh finished retries without refreshing again', async () => {
    const goals = deferred<Response>()
    let goalsCalls = 0
    const calls = installRouter({
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      'GET /v1/goals': () => {
        goalsCalls += 1
        return goalsCalls === 1 ? goals.promise : ok()
      },
    })
    signedIn()

    const pendingGoals = apiGet('/v1/goals')
    await waitFor(() => goalsCalls === 1)
    await expect(
      refreshSessionCredentials(
        () => 'csrf-token',
        async () => signedInSession(),
      ),
    ).resolves.toBe('refreshed')
    goals.resolve(unauthorized())

    await expect(pendingGoals).resolves.toEqual({ ok: true })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(sessionRefreshGeneration()).toBe(1)
  })

  test('other 401 problem codes are returned without a refresh', async () => {
    const calls = installRouter({
      'POST /v1/account/password': () =>
        problem(401, 'invalid_credentials', 'Invalid credentials'),
    })
    signedIn()

    await expect(
      apiJson('/v1/account/password', {
        method: 'POST',
        body: {},
        csrfToken: 'csrf-token',
      }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' })
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })

  test('anonymous visitors never trigger a refresh', async () => {
    const calls = installRouter({
      'GET /v1/goals': () => unauthorized(),
    })
    const queryClient = new QueryClient()
    queryClient.setQueryData(sessionQueryKey, sessionFixture())
    uninstall = installSessionRefresh(queryClient)

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    expect(calls('POST /v1/auth/refresh')).toBe(0)
    expect(calls('GET /v1/session')).toBe(0)
  })
})

describe('refresh rejected for a real reason', () => {
  test('keeps the original 401 so the session is re-read as signed out', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
      'GET /v1/goals': () => unauthorized(),
    })
    const queryClient = signedIn()
    const invalidateQueries = mock(
      queryClient.invalidateQueries.bind(queryClient),
    )
    queryClient.invalidateQueries = invalidateQueries

    const error = await apiGet('/v1/goals').catch((caught) => caught)

    expect(error).toMatchObject({ status: 401, code: 'unauthorized' })
    expect(calls('GET /v1/goals')).toBe(1)
    expect(invalidateSessionOnUnauthorized(queryClient, error)).toBe(true)
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: sessionQueryKey,
    })
  })

  test.each([
    [
      'query',
      (queryClient: QueryClient) =>
        queryClient.fetchQuery({
          queryKey: ['goals', 'list'],
          queryFn: ({ signal }) => apiGet('/v1/goals', { signal }),
        }),
    ],
    [
      'mutation',
      (queryClient: QueryClient) =>
        new MutationObserver(queryClient, {
          mutationFn: () =>
            apiJson('/v1/goals', {
              method: 'POST',
              body: { title: 'Run' },
              csrfToken: 'csrf-token',
            }),
        }).mutate(),
    ],
  ])(
    'a %s 401 whose refresh is rejected ends signed out with cached data dropped',
    async (_, run) => {
      const calls = installRouter({
        'GET /v1/goals': () => unauthorized(),
        'POST /v1/goals': () => unauthorized(),
        'POST /v1/auth/refresh': () =>
          problem(401, 'invalid_refresh_token', 'Sign in again'),
        'GET /v1/session': () => Response.json(sessionFixture()),
      })
      const queryClient = createQueryClient()
      queryClient.setQueryData(sessionQueryKey, signedInSession())
      queryClient.setQueryData(['account', 'sessions'], { items: [] })
      uninstall = installSessionRefresh(queryClient)
      // The session boundary keeps the session query observed in the app.
      const unsubscribe = new QueryObserver(
        queryClient,
        sessionQueryOptions(),
      ).subscribe(() => undefined)

      try {
        await expect(run(queryClient)).rejects.toMatchObject({
          status: 401,
          code: 'unauthorized',
        })
        await waitFor(
          () =>
            queryClient.getQueryData<SessionResponse>(sessionQueryKey)
              ?.authenticated === false,
        )
      } finally {
        unsubscribe()
      }

      expect(queryClient.getQueryData(['account', 'sessions'])).toBeUndefined()
      expect(queryClient.getQueryData(['goals', 'list'])).toBeUndefined()
      expect(calls('POST /v1/auth/refresh')).toBe(1)
      expect(calls('GET /v1/session')).toBe(1)
    },
  )

  test('the session query drops authenticated data once it reads signed out', async () => {
    installRouter({
      'GET /v1/session': () => Response.json(sessionFixture()),
    })
    const queryClient = signedIn()
    queryClient.setQueryData(['goals', 'list'], { items: [] })
    queryClient.setQueryData(['account', 'sessions'], { items: [] })

    const session = await queryClient.fetchQuery({
      ...sessionQueryOptions(),
      staleTime: 0,
    })

    expect(session.authenticated).toBe(false)
    expect(queryClient.getQueryData(['goals', 'list'])).toBeUndefined()
    expect(queryClient.getQueryData(['account', 'sessions'])).toBeUndefined()
    expect(queryClient.getQueryData<SessionResponse>(sessionQueryKey)).toEqual(
      session,
    )
  })
})

describe('refresh refused for a stale CSRF token', () => {
  test('reads a fresh token, refreshes once more, and retries the request', async () => {
    const refreshTokens: (string | null)[] = []
    const attempts = new Map<string, number>()
    const calls = installRouter({
      'POST /v1/auth/refresh': (request) => {
        const token = request.headers.get('X-CSRF-Token')
        refreshTokens.push(token)
        return token === 'fresh-csrf'
          ? new Response(null, { status: 204 })
          : problem(403, 'invalid_csrf_token', 'Invalid CSRF token')
      },
      'GET /v1/session': () =>
        Response.json({
          ...signedInSession(),
          refresh_required: true,
          authenticated: false,
          csrf_token: 'fresh-csrf',
        }),
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
    })
    const queryClient = signedIn()

    await expect(apiGet('/v1/goals')).resolves.toEqual({ ok: true })

    expect(refreshTokens).toEqual(['csrf-token', 'fresh-csrf'])
    expect(calls('GET /v1/session')).toBe(1)
    expect(calls('GET /v1/goals')).toBe(2)
    expect(
      queryClient.getQueryData<SessionResponse>(sessionQueryKey)?.csrf_token,
    ).toBe('fresh-csrf')
  })

  test('a second CSRF refusal is final and does not sign the user out', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(403, 'invalid_csrf_token', 'Invalid CSRF token'),
      'GET /v1/session': () =>
        Response.json({ ...signedInSession(), csrf_token: 'fresh-csrf' }),
      'GET /v1/goals': () => unauthorized(),
    })
    const queryClient = signedIn()

    const error = await apiGet('/v1/goals').catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 403, code: 'invalid_csrf_token' })
    expect(invalidateSessionOnUnauthorized(queryClient, error)).toBe(false)
    expect(calls('POST /v1/auth/refresh')).toBe(2)
    expect(calls('GET /v1/session')).toBe(1)
    expect(calls('GET /v1/goals')).toBe(1)
  })

  test('other 403s are not retried', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () => problem(403, 'forbidden', 'Forbidden'),
      'GET /v1/goals': () => unauthorized(),
    })
    signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 403 })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('the session-read refresh also recovers from a stale CSRF token', async () => {
    let sessionCalls = 0
    const refreshTokens: (string | null)[] = []
    installRouter({
      'GET /v1/session': () => {
        sessionCalls += 1
        if (sessionCalls === 1) {
          return Response.json({
            ...sessionFixture(),
            refresh_required: true,
            csrf_token: 'stale-csrf',
          })
        }
        return Response.json(
          sessionCalls === 2
            ? {
                ...sessionFixture(),
                refresh_required: true,
                csrf_token: 'fresh-csrf',
              }
            : signedInSession(),
        )
      },
      'POST /v1/auth/refresh': (request) => {
        const token = request.headers.get('X-CSRF-Token')
        refreshTokens.push(token)
        return token === 'fresh-csrf'
          ? new Response(null, { status: 204 })
          : problem(403, 'invalid_csrf_token', 'Invalid CSRF token')
      },
    })

    await expect(getSession()).resolves.toMatchObject({ authenticated: true })
    expect(refreshTokens).toEqual(['stale-csrf', 'fresh-csrf'])
    expect(sessionCalls).toBe(3)
  })
})

describe('after a rejected refresh', () => {
  test('sequential 401s send no further refresh while the session read is pending or failing', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/billing/subscription': () => unauthorized(),
    })
    signedIn()

    for (const path of ['/v1/goals', '/v1/billing/subscription', '/v1/goals']) {
      await expect(apiGet(path)).rejects.toMatchObject({
        status: 401,
        code: 'unauthorized',
      })
    }

    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/goals')).toBe(2)
  })

  test('a session read that fails keeps refresh blocked', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/session': () => problem(500, 'internal_error', 'Server error'),
    })
    signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    await expect(getSession()).rejects.toMatchObject({ status: 500 })
    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })

    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('a session read sent after the rejection that shows the user signed in lifts the block', async () => {
    let refreshCalls = 0
    installRouter({
      'POST /v1/auth/refresh': () => {
        refreshCalls += 1
        return refreshCalls === 1
          ? problem(401, 'invalid_refresh_token', 'Sign in again')
          : new Response(null, { status: 204 })
      },
      'GET /v1/goals': () => (refreshCalls < 2 ? unauthorized() : ok()),
      'GET /v1/session': () => Response.json(signedInSession()),
    })
    signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    await expect(getSession()).resolves.toMatchObject({ authenticated: true })
    await expect(apiGet('/v1/goals')).resolves.toEqual({ ok: true })

    expect(refreshCalls).toBe(2)
  })

  test('a session read sent before the rejection cannot lift it', async () => {
    const session = deferred<Response>()
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/session': () => session.promise,
    })
    signedIn()

    const staleRead = getSession()
    await waitFor(() => calls('GET /v1/session') === 1)
    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    session.resolve(Response.json(signedInSession()))
    await expect(staleRead).resolves.toMatchObject({ authenticated: true })
    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })

    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('a session read reporting a new refresh cookie may refresh once more', async () => {
    let refreshCalls = 0
    let sessionCalls = 0
    installRouter({
      'POST /v1/auth/refresh': () => {
        refreshCalls += 1
        return refreshCalls === 1
          ? problem(401, 'invalid_refresh_token', 'Sign in again')
          : new Response(null, { status: 204 })
      },
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/session': () => {
        sessionCalls += 1
        return Response.json(
          sessionCalls === 1
            ? { ...sessionFixture(), refresh_required: true }
            : signedInSession(),
        )
      },
    })
    signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    await expect(getSession()).resolves.toMatchObject({ authenticated: true })

    expect(refreshCalls).toBe(2)
  })

  test('signing in again lifts the block', async () => {
    let refreshCalls = 0
    installRouter({
      'POST /v1/auth/refresh': () => {
        refreshCalls += 1
        return refreshCalls === 1
          ? problem(401, 'invalid_refresh_token', 'Sign in again')
          : new Response(null, { status: 204 })
      },
      'GET /v1/goals': () => (refreshCalls < 2 ? unauthorized() : ok()),
    })
    const queryClient = signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    setSession(queryClient, signedInSession())
    await expect(apiGet('/v1/goals')).resolves.toEqual({ ok: true })

    expect(refreshCalls).toBe(2)
  })

  test('signing in again lifts a rate-limit cooldown', async () => {
    fakeClock()
    const refresh = rateLimitedRefresh(() => ({ 'Retry-After': '900' }))
    const queryClient = signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 429 })
    setSession(queryClient, signedInSession())
    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })

    expect(refresh.calls()).toBe(2)
  })
})

describe('refresh failing for a transient reason', () => {
  test.each([
    ['server error', () => problem(500, 'internal_error', 'Server error'), 500],
    ['network error', () => Promise.reject(new TypeError('offline')), 0],
  ])(
    '%s surfaces the refresh failure instead of a 401 and keeps the session',
    async (_, refreshResponse, status) => {
      const calls = installRouter({
        'POST /v1/auth/refresh': refreshResponse,
        'GET /v1/goals': () => unauthorized(),
      })
      const queryClient = signedIn()

      const error: unknown = await apiGet('/v1/goals').catch(
        (caught: unknown) => caught,
      )

      expect(error).toBeInstanceOf(ApiProblemError)
      expect((error as ApiProblemError).status).toBe(status)
      expect(invalidateSessionOnUnauthorized(queryClient, error)).toBe(false)
      expect(
        queryClient.getQueryData<SessionResponse>(sessionQueryKey)
          ?.authenticated,
      ).toBe(true)
      expect(calls('GET /v1/goals')).toBe(1)
      expect(calls('POST /v1/auth/refresh')).toBe(1)
    },
  )

  test.each([
    ['delta seconds', () => ({ 'Retry-After': '60' })],
    [
      'an HTTP date',
      () => ({ 'Retry-After': new Date(Date.now() + 60_000).toUTCString() }),
    ],
  ])(
    'a rate-limited refresh honours Retry-After given as %s',
    async (_, retryAfter) => {
      const clock = fakeClock()
      const refresh = rateLimitedRefresh(retryAfter)
      signedIn()

      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 429 })
      clock.advance(59_000)
      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 429 })
      expect(refresh.calls()).toBe(1)

      clock.advance(2_000)
      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
      expect(refresh.calls()).toBe(2)
    },
  )

  // A cross-origin response hides Retry-After unless the backend exposes it
  // through CORS, so the header-absent path is the one a browser sees when the
  // header is not exposed. It must back off for the backend's whole window.
  test.each([
    ['absent', () => ({})],
    ['unparseable', () => ({ 'Retry-After': 'soon' })],
  ])(
    'a rate-limited refresh with Retry-After %s backs off for the backend window',
    async (_, retryAfter) => {
      const clock = fakeClock()
      const refresh = rateLimitedRefresh(retryAfter)
      signedIn()

      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 429 })
      for (const step of [31_000, 5 * 60_000, 9 * 60_000]) {
        clock.advance(step)
        await expect(apiGet('/v1/goals')).rejects.toMatchObject({
          status: 429,
        })
      }
      expect(refresh.calls()).toBe(1)

      clock.advance(rateLimitFallbackCooldownMs)
      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
      expect(refresh.calls()).toBe(2)
    },
  )

  test('the rate-limit fallback matches the backend refresh window', () => {
    expect(rateLimitFallbackCooldownMs).toBe(15 * 60_000)
  })

  test.each([
    [
      'still holds a refresh cookie',
      () => Response.json({ ...sessionFixture(), refresh_required: true }),
    ],
    ['is still signed in', () => Response.json(signedInSession())],
    ['cannot be read', () => problem(500, 'internal_error', 'Server error')],
  ])(
    'a 429 keeps the session and its cooldown when the session %s',
    async (_, session) => {
      const clock = fakeClock()
      const refresh = rateLimitedRefresh(
        () => ({ 'Retry-After': '60' }),
        session,
      )
      const queryClient = signedIn()

      const error = await apiGet('/v1/goals').catch((caught: unknown) => caught)

      expect(error).toMatchObject({ status: 429 })
      expect(invalidateSessionOnUnauthorized(queryClient, error)).toBe(false)
      expect(refresh.sessionReads()).toBe(1)

      // The cooldown stands: no refresh and no further session read.
      clock.advance(59_000)
      await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 429 })
      expect(refresh.calls()).toBe(1)
      expect(refresh.sessionReads()).toBe(1)
    },
  )
})

describe('refresh rate limited after the backend ended the session', () => {
  test('a request 401 ends signed out with cached data dropped and no further refresh', async () => {
    const calls = installRouter({
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/billing/subscription': () => unauthorized(),
      'POST /v1/auth/refresh': () =>
        problem(429, 'rate_limited', 'Slow down', { 'Retry-After': '900' }),
      'GET /v1/session': () => Response.json(sessionFixture()),
    })
    const queryClient = createQueryClient()
    queryClient.setQueryData(sessionQueryKey, signedInSession())
    queryClient.setQueryData(['account', 'sessions'], { items: [] })
    uninstall = installSessionRefresh(queryClient)
    const unsubscribe = new QueryObserver(
      queryClient,
      sessionQueryOptions(),
    ).subscribe(() => undefined)

    try {
      await expect(
        queryClient.fetchQuery({
          queryKey: ['goals', 'list'],
          queryFn: ({ signal }) => apiGet('/v1/goals', { signal }),
        }),
      ).rejects.toMatchObject({ status: 401, code: 'unauthorized' })
      await waitFor(
        () =>
          queryClient.getQueryData<SessionResponse>(sessionQueryKey)
            ?.authenticated === false,
      )
    } finally {
      unsubscribe()
    }

    expect(queryClient.getQueryData(['account', 'sessions'])).toBeUndefined()
    // One read decided the 429; one more is the session query re-read.
    expect(calls('GET /v1/session')).toBe(2)

    await expect(apiGet('/v1/billing/subscription')).rejects.toMatchObject({
      status: 401,
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(2)
  })

  test('concurrent 401s share the refresh and its single session read', async () => {
    const refresh = deferred<Response>()
    const calls = installRouter({
      'GET /v1/goals': () => unauthorized(),
      'GET /v1/billing/subscription': () => unauthorized(),
      'POST /v1/auth/refresh': () => refresh.promise,
      'GET /v1/session': () => Response.json(sessionFixture()),
    })
    signedIn()

    const results = Promise.allSettled([
      apiGet('/v1/goals'),
      apiGet('/v1/billing/subscription'),
    ])
    await waitFor(() => calls('POST /v1/auth/refresh') === 1)
    refresh.resolve(problem(429, 'rate_limited', 'Slow down'))

    for (const result of await results) {
      expect(result).toMatchObject({
        status: 'rejected',
        reason: { status: 401, code: 'unauthorized' },
      })
    }
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(1)
  })

  test('the session query reports signed out instead of failing', async () => {
    let sessionCalls = 0
    const calls = installRouter({
      'GET /v1/session': () => {
        sessionCalls += 1
        return Response.json(
          sessionCalls === 1
            ? { ...sessionFixture(), refresh_required: true }
            : sessionFixture(),
        )
      },
      'POST /v1/auth/refresh': () =>
        problem(429, 'rate_limited', 'Slow down', { 'Retry-After': '900' }),
    })

    await expect(getSession()).resolves.toMatchObject({
      authenticated: false,
      refresh_required: false,
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(2)

    // Refresh stays blocked until a read reports new credentials.
    await expect(
      refreshSessionCredentials(
        () => 'csrf-token',
        async () => sessionFixture(),
      ),
    ).resolves.toBe('signed_out')
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('a session query whose 429 the session read does not explain still fails', async () => {
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json({ ...sessionFixture(), refresh_required: true }),
      'POST /v1/auth/refresh': () =>
        problem(429, 'rate_limited', 'Slow down', { 'Retry-After': '60' }),
    })

    await expect(getSession()).rejects.toMatchObject({ status: 429 })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(2)
  })
})

describe('signing out', () => {
  test('sends logout with the cached CSRF token and never refreshes', async () => {
    const logoutTokens: (string | null)[] = []
    const calls = installRouter({
      'POST /v1/auth/logout': (request) => {
        logoutTokens.push(request.headers.get('X-CSRF-Token'))
        return new Response(null, { status: 204 })
      },
    })
    const queryClient = signedIn()

    await expect(signOutBrowserSession(queryClient)).resolves.toBe(undefined)
    expect(logoutTokens).toEqual(['csrf-token'])
    expect(calls('POST /v1/auth/logout')).toBe(1)
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })

  test('a stale session cache whose refresh fails does not stop the sign-out', async () => {
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json({ ...sessionFixture(), refresh_required: true }),
      'POST /v1/auth/refresh': () =>
        problem(500, 'internal_error', 'Server error'),
      'POST /v1/auth/logout': () => new Response(null, { status: 204 }),
    })
    const queryClient = new QueryClient()
    queryClient.setQueryData(sessionQueryKey, signedInSession(), {
      updatedAt: 0,
    })
    uninstall = installSessionRefresh(queryClient)

    await expect(signOutBrowserSession(queryClient)).resolves.toBe(undefined)
    expect(calls('POST /v1/auth/logout')).toBe(1)
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })

  test('still signs out after a refresh was rejected', async () => {
    const calls = installRouter({
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
      'GET /v1/goals': () => unauthorized(),
      'POST /v1/auth/logout': () => new Response(null, { status: 204 }),
    })
    const queryClient = signedIn()

    await expect(apiGet('/v1/goals')).rejects.toMatchObject({ status: 401 })
    await expect(signOutBrowserSession(queryClient)).resolves.toBe(undefined)
    expect(calls('POST /v1/auth/logout')).toBe(1)
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test.each([
    ['a lost response', () => Promise.reject(new TypeError('network'))],
    ['a gateway error', () => problem(502, 'bad_gateway', 'Bad gateway')],
    ['an unexpected 401', () => unauthorized()],
  ])(
    'resolves after %s when the backend reports the session gone',
    async (_, logoutResponse) => {
      const calls = installRouter({
        'POST /v1/auth/logout': logoutResponse,
        'GET /v1/session': () => Response.json(sessionFixture()),
        'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      })
      const queryClient = signedIn()

      await expect(signOutBrowserSession(queryClient)).resolves.toBe(undefined)
      expect(calls('POST /v1/auth/refresh')).toBe(0)
      expect(calls('POST /v1/auth/logout')).toBe(1)
    },
  )

  test('rejects while the session is still live, and lets refresh resume', async () => {
    const attempts = new Map<string, number>()
    const calls = installRouter({
      'POST /v1/auth/logout': () =>
        problem(500, 'internal_error', 'Server error'),
      'GET /v1/session': () => Response.json(signedInSession()),
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
    })
    const queryClient = signedIn()

    await expect(signOutBrowserSession(queryClient)).rejects.toMatchObject({
      status: 500,
    })
    await expect(apiGet('/v1/goals')).resolves.toEqual({ ok: true })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('rejects when neither logout nor the session read can be completed', async () => {
    installRouter({
      'POST /v1/auth/logout': () => Promise.reject(new TypeError('network')),
      'GET /v1/session': () => Promise.reject(new TypeError('network')),
    })

    await expect(signOutBrowserSession(signedInClient())).rejects.toMatchObject(
      { code: 'network_error' },
    )
  })

  test('retries logout once with a fresh CSRF token', async () => {
    const logoutTokens: (string | null)[] = []
    installRouter({
      'POST /v1/auth/logout': (request) => {
        const token = request.headers.get('X-CSRF-Token')
        logoutTokens.push(token)
        return token === 'fresh-csrf'
          ? new Response(null, { status: 204 })
          : problem(403, 'invalid_csrf_token', 'Invalid CSRF token')
      },
      'GET /v1/session': () =>
        Response.json({ ...signedInSession(), csrf_token: 'fresh-csrf' }),
    })

    await expect(signOutBrowserSession(signedInClient())).resolves.toBe(
      undefined,
    )
    expect(logoutTokens).toEqual(['csrf-token', 'fresh-csrf'])
  })

  test('waits for an in-flight refresh so its cookies cannot land after logout', async () => {
    const refresh = deferred<Response>()
    const order: string[] = []
    const attempts = new Map<string, number>()
    const calls = installRouter({
      'POST /v1/auth/refresh': async () => {
        const response = await refresh.promise
        order.push('refresh settled')
        return response
      },
      'POST /v1/auth/logout': () => {
        order.push('logout sent')
        return new Response(null, { status: 204 })
      },
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
      'GET /v1/billing/subscription': () => unauthorized(),
    })
    const queryClient = signedIn()

    const goals = apiGet('/v1/goals')
    await waitFor(() => calls('POST /v1/auth/refresh') === 1)
    const signOut = signOutBrowserSession(queryClient)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(calls('POST /v1/auth/logout')).toBe(0)
    refresh.resolve(new Response(null, { status: 204 }))

    await expect(signOut).resolves.toBe(undefined)
    await goals
    expect(order).toEqual(['refresh settled', 'logout sent'])

    // Once signing out has begun, later 401s do not start a refresh.
    await expect(apiGet('/v1/billing/subscription')).rejects.toMatchObject({
      status: 401,
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })
})

describe('session reads that require a refresh', () => {
  test('refreshes once and returns the refreshed session', async () => {
    const authenticated = signedInSession()
    let sessionCalls = 0
    const calls = installRouter({
      'GET /v1/session': () => {
        sessionCalls += 1
        return Response.json(
          sessionCalls === 1
            ? { ...sessionFixture(), refresh_required: true }
            : authenticated,
        )
      },
      'POST /v1/auth/refresh': () => new Response(null, { status: 204 }),
    })

    await expect(getSession()).resolves.toEqual(authenticated)
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(2)
  })

  test('the session query and concurrent 401s share one refresh', async () => {
    const refresh = deferred<Response>()
    const attempts = new Map<string, number>()
    let sessionCalls = 0
    const calls = installRouter({
      'GET /v1/session': () => {
        sessionCalls += 1
        return Response.json(
          sessionCalls === 1
            ? { ...sessionFixture(), refresh_required: true }
            : signedInSession(),
        )
      },
      'POST /v1/auth/refresh': () => refresh.promise,
      'GET /v1/goals': (request) => expiredOnce(request, attempts),
    })
    const queryClient = signedIn()

    const session = queryClient.fetchQuery({
      ...sessionQueryOptions(),
      staleTime: 0,
    })
    const goals = apiGet('/v1/goals')

    await waitFor(
      () =>
        calls('POST /v1/auth/refresh') === 1 && calls('GET /v1/goals') === 1,
    )
    refresh.resolve(new Response(null, { status: 204 }))

    await expect(session).resolves.toMatchObject({ authenticated: true })
    await expect(goals).resolves.toEqual({ ok: true })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('reports signed out without looping when the refresh is rejected', async () => {
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json({ ...sessionFixture(), refresh_required: true }),
      'POST /v1/auth/refresh': () =>
        problem(401, 'invalid_refresh_token', 'Sign in again'),
    })

    await expect(getSession()).resolves.toMatchObject({
      authenticated: false,
      refresh_required: false,
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(calls('GET /v1/session')).toBe(1)
  })

  test('rejects on a transient failure instead of reporting signed out', async () => {
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json({ ...sessionFixture(), refresh_required: true }),
      'POST /v1/auth/refresh': () =>
        problem(500, 'internal_error', 'Server error'),
    })

    await expect(getSession()).rejects.toMatchObject({
      status: 500,
      code: 'internal_error',
    })
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('anonymous session reads never refresh', async () => {
    const calls = installRouter({
      'GET /v1/session': () => Response.json(sessionFixture()),
    })

    await expect(getSession()).resolves.toMatchObject({
      authenticated: false,
    })
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })
})

function installRouter(routes: Record<string, Handler>) {
  const counts = new Map<string, number>()

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const key = `${request.method} ${new URL(request.url).pathname}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
    const handler = routes[key]

    if (!handler) {
      throw new Error(`Unexpected request: ${key}`)
    }

    return handler(request)
  }) as typeof fetch

  return (key: string) => counts.get(key) ?? 0
}

function fakeClock() {
  let now = 1_000_000
  Date.now = () => now

  return {
    advance: (ms: number) => {
      now += ms
    },
  }
}

/**
 * First refresh is rate limited; later ones succeed; goals always 401. The
 * session read after the 429 reports `session` (by default still holding a
 * refresh cookie, as when a proxy rather than the backend limited the call).
 */
function rateLimitedRefresh(
  headers: () => Record<string, string>,
  session: () => Response | Promise<Response> = () =>
    Response.json({ ...sessionFixture(), refresh_required: true }),
) {
  let refreshCalls = 0
  const calls = installRouter({
    'POST /v1/auth/refresh': () => {
      refreshCalls += 1
      return refreshCalls === 1
        ? problem(429, 'rate_limited', 'Slow down', headers())
        : new Response(null, { status: 204 })
    },
    'GET /v1/goals': () => unauthorized(),
    'GET /v1/session': session,
  })

  return {
    calls: () => refreshCalls,
    sessionReads: () => calls('GET /v1/session'),
  }
}

/** A signed-in cache without the refresh hook, as on the onboarding page. */
function signedInClient() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQueryKey, signedInSession())

  return queryClient
}

function signedIn() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQueryKey, signedInSession())
  uninstall = installSessionRefresh(queryClient)

  return queryClient
}

function expiredOnce(request: Request, attempts: Map<string, number>) {
  const key = `${request.method} ${new URL(request.url).pathname}`
  const attempt = (attempts.get(key) ?? 0) + 1
  attempts.set(key, attempt)

  return attempt === 1 ? unauthorized() : ok()
}

function ok() {
  return Response.json({ ok: true })
}

function unauthorized() {
  return problem(401, 'unauthorized', 'Unauthorized')
}

function problem(
  status: number,
  code: string,
  title: string,
  headers: Record<string, string> = {},
) {
  return Response.json(
    { type: 'about:blank', title, status, code },
    {
      status,
      headers: { 'Content-Type': 'application/problem+json', ...headers },
    },
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })

  return { promise, resolve }
}

async function waitFor(condition: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (condition()) {
      return
    }

    await new Promise((resolve) => setTimeout(resolve, 1))
  }

  throw new Error('Condition not met')
}

function signedInSession(): SessionResponse {
  return {
    ...sessionFixture(),
    authenticated: true,
    user: {
      id: 'user-1',
      email: 'person@example.com',
      created_at: '2026-06-01T12:00:00Z',
      has_password: true,
    },
  }
}

function sessionFixture(): SessionResponse {
  return {
    authenticated: false,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: 'csrf-token',
    entitlements: {
      goal_limit: 0,
      can_export: false,
      priority_support: false,
    },
    public_config: {
      app_name: 'Law of 100',
      app_env: 'test',
      app_url: 'http://localhost:8090',
      support_email: 'hello@example.com',
      billing_enabled: true,
      google_oauth_enabled: true,
      github_oauth_enabled: false,
    },
    recent_auth: {
      verified: false,
      expires_at: null,
    },
  }
}
