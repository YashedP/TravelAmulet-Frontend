import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'

import {
  browserSessionCsrfToken,
  ensureSessionCsrfToken,
  patchSessionUser,
  invalidateSessionOnUnauthorized,
  sessionCsrfUnavailable,
  sessionQueryKey,
  sessionQueryOptions,
} from './session'
import { ApiProblemError } from './problem'
import type { SessionResponse } from './types'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('session CSRF bootstrap', () => {
  test('uses a short browser-owned freshness window without retries', () => {
    const options = sessionQueryOptions()

    expect(options.initialData).toBeUndefined()
    expect(options.staleTime).toBe(30_000)
    expect(options.retry).toBe(false)
    expect(options.refetchOnWindowFocus).toBe(true)
    expect(options.refetchOnReconnect).toBe(true)
  })

  test('reuses a fresh browser session for CSRF requests', async () => {
    const queryClient = new QueryClient()
    const browserSession = sessionFixture('browser-token')
    const fetchMock = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input
        void init

        return Response.json(browserSession, {
          status: 200,
        })
      },
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    queryClient.setQueryData(sessionQueryKey, sessionFixture(''), {
      updatedAt: 0,
    })

    await expect(ensureSessionCsrfToken(queryClient)).resolves.toBe(
      'browser-token',
    )
    await expect(ensureSessionCsrfToken(queryClient)).resolves.toBe(
      'browser-token',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      credentials: 'include',
      method: 'GET',
    })
  })

  test('does not expose a browser token until hydration is ready', () => {
    const session = sessionFixture('browser-token')

    expect(browserSessionCsrfToken(session, false)).toBeUndefined()
    expect(browserSessionCsrfToken(session, true)).toBe('browser-token')
  })

  test('reports CSRF failure only after browser bootstrap finishes', () => {
    expect(
      sessionCsrfUnavailable(
        {
          isError: false,
          isFetchedAfterMount: false,
          isFetching: true,
        },
        false,
      ),
    ).toBe(false)
    expect(
      sessionCsrfUnavailable(
        {
          isError: false,
          isFetchedAfterMount: true,
          isFetching: true,
        },
        false,
      ),
    ).toBe(false)
    expect(
      sessionCsrfUnavailable(
        {
          isError: false,
          isFetchedAfterMount: true,
          isFetching: false,
        },
        true,
      ),
    ).toBe(false)
    expect(
      sessionCsrfUnavailable(
        {
          isError: false,
          isFetchedAfterMount: true,
          isFetching: false,
        },
        false,
      ),
    ).toBe(true)
    expect(
      sessionCsrfUnavailable(
        {
          isError: true,
          isFetchedAfterMount: true,
          isFetching: false,
        },
        false,
      ),
    ).toBe(true)
    expect(
      sessionCsrfUnavailable(
        {
          isError: true,
          isFetchedAfterMount: true,
          isFetching: false,
        },
        true,
      ),
    ).toBe(false)
  })
})

describe('expired authenticated sessions', () => {
  test('invalidates the session after a protected request returns unauthorized', async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(sessionQueryKey, {
      ...sessionFixture('browser-token'),
      authenticated: true,
    })
    const invalidateQueries = mock(
      queryClient.invalidateQueries.bind(queryClient),
    )
    queryClient.invalidateQueries = invalidateQueries

    expect(
      invalidateSessionOnUnauthorized(
        queryClient,
        new ApiProblemError({
          type: 'about:blank',
          title: 'Unauthorized',
          status: 401,
          code: 'unauthorized',
        }),
      ),
    ).toBe(true)
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: sessionQueryKey,
    })
  })

  test('leaves guest-only unauthorized errors local to their flow', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(sessionQueryKey, sessionFixture('browser-token'))

    expect(
      invalidateSessionOnUnauthorized(
        queryClient,
        new ApiProblemError({
          type: 'about:blank',
          title: 'Invalid code',
          status: 401,
          code: 'invalid_email_code',
        }),
      ),
    ).toBe(false)
  })
})

describe('session user updates', () => {
  test('replaces the cached user after email verification', () => {
    const queryClient = new QueryClient()
    const session = {
      ...sessionFixture('browser-token'),
      authenticated: true,
      user: {
        id: 'user-1',
        email: 'old@example.com',
        pending_email: 'new@example.com',
        created_at: '2026-06-01T12:00:00Z',
        has_password: true,
      },
    } satisfies SessionResponse
    const verifiedUser = {
      ...session.user,
      email: 'new@example.com',
      pending_email: undefined,
    }
    queryClient.setQueryData(sessionQueryKey, session)

    patchSessionUser(queryClient, verifiedUser)

    expect(
      queryClient.getQueryData<SessionResponse>(sessionQueryKey)?.user,
    ).toEqual(verifiedUser)
  })
})

function sessionFixture(csrfToken: string): SessionResponse {
  return {
    authenticated: false,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: csrfToken,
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
