import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

import { installSessionRefresh, sessionQueryKey } from '@/lib/api/session'
import { resetSessionRefreshState } from '@/lib/api/session-refresh'
import type { SessionResponse } from '@/lib/api/types'

import { UserAvatar } from './user-avatar'

type Handler = (request: Request) => Response | Promise<Response>

const originalFetch = globalThis.fetch
const originalImage = window.Image
let imageRequests: string[] = []
let uninstall: (() => void) | undefined

beforeEach(() => {
  resetSessionRefreshState()
  imageRequests = []
})

afterEach(() => {
  uninstall?.()
  uninstall = undefined
  globalThis.fetch = originalFetch
  window.Image = originalImage
  resetSessionRefreshState()
})

describe('avatar image after the access token expired', () => {
  test('refreshes through the shared coordinator and retries the image once', async () => {
    let refreshed = false
    let sessionReads = 0
    const calls = installRouter({
      'GET /v1/session': () => {
        sessionReads += 1
        return Response.json(
          refreshed
            ? signedInSession()
            : { ...signedOutSession(), refresh_required: true },
        )
      },
      'POST /v1/auth/refresh': () => {
        refreshed = true
        return new Response(null, { status: 204 })
      },
    })
    installImages(() => refreshed)
    const queryClient = signedInClient()

    renderWithClient(queryClient, <UserAvatar session={signedInSession()} />)

    const image = await screen.findByRole('img', { name: 'Robin Park' })
    expect(image.getAttribute('src')).toContain('/v1/account/avatar')
    expect(calls('POST /v1/auth/refresh')).toBe(1)
    expect(sessionReads).toBe(2)
    expect(imageRequests).toHaveLength(2)
    expect(imageRequests[0]).not.toBe(imageRequests[1])
  })

  test('two avatars that fail together share one refresh', async () => {
    let refreshed = false
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json(
          refreshed
            ? signedInSession()
            : { ...signedOutSession(), refresh_required: true },
        ),
      'POST /v1/auth/refresh': () => {
        refreshed = true
        return new Response(null, { status: 204 })
      },
    })
    installImages(() => refreshed)

    renderWithClient(
      signedInClient(),
      <>
        <UserAvatar session={signedInSession()} />
        <UserAvatar session={signedInSession()} />
      </>,
    )

    await waitFor(() =>
      expect(screen.getAllByRole('img', { name: 'Robin Park' })).toHaveLength(
        2,
      ),
    )
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('a missing avatar sends no refresh and is requested at most twice', async () => {
    const calls = installRouter({
      'GET /v1/session': () => Response.json(signedInSession()),
    })
    installImages(() => false)

    renderWithClient(
      signedInClient(),
      <UserAvatar session={signedInSession()} />,
    )

    await waitFor(() => expect(imageRequests).toHaveLength(2))
    await settle()
    expect(screen.getByText('RP')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
    expect(imageRequests).toHaveLength(2)
    expect(calls('GET /v1/session')).toBe(1)
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })

  test('a rejected refresh does not retry the image', async () => {
    let refreshRejected = false
    const calls = installRouter({
      'GET /v1/session': () =>
        Response.json({
          ...signedOutSession(),
          refresh_required: !refreshRejected,
        }),
      'POST /v1/auth/refresh': () => {
        refreshRejected = true
        return problem(401, 'invalid_refresh_token')
      },
    })
    installImages(() => false)
    const queryClient = signedInClient()

    renderWithClient(queryClient, <UserAvatar session={signedInSession()} />)

    await waitFor(() =>
      expect(
        queryClient.getQueryData<SessionResponse>(sessionQueryKey)
          ?.authenticated,
      ).toBe(false),
    )
    await settle()
    expect(imageRequests).toHaveLength(1)
    expect(calls('POST /v1/auth/refresh')).toBe(1)
  })

  test('anonymous visitors never read the session or refresh', async () => {
    const calls = installRouter({})
    installImages(() => false)
    const queryClient = new QueryClient()
    queryClient.setQueryData(sessionQueryKey, signedOutSession())
    uninstall = installSessionRefresh(queryClient)

    renderWithClient(queryClient, <UserAvatar session={signedOutSession()} />)

    await waitFor(() => expect(imageRequests).toHaveLength(1))
    await settle()
    expect(imageRequests).toHaveLength(1)
    expect(calls('GET /v1/session')).toBe(0)
    expect(calls('POST /v1/auth/refresh')).toBe(0)
  })

  test('a local preview is never retried', async () => {
    const calls = installRouter({})
    installImages(() => false)

    renderWithClient(
      signedInClient(),
      <UserAvatar session={signedInSession()} src="blob:preview" />,
    )

    await waitFor(() => expect(imageRequests).toEqual(['blob:preview']))
    await settle()
    expect(imageRequests).toEqual(['blob:preview'])
    expect(calls('GET /v1/session')).toBe(0)
  })
})

/**
 * Stands in for the browser image loader Radix uses: the request carries the
 * cookies, so `loads` decides whether the backend served the avatar.
 */
function installImages(loads: () => boolean) {
  class FakeImage extends EventTarget {
    complete = false
    naturalWidth = 0
    referrerPolicy = ''
    crossOrigin: string | null = null
    #src = ''

    get src() {
      return this.#src
    }

    set src(value: string) {
      this.#src = value
      imageRequests.push(value)
      const ok = value.startsWith('http') && loads()
      setTimeout(() => {
        this.complete = true
        this.naturalWidth = ok ? 80 : 0
        this.dispatchEvent(new Event(ok ? 'load' : 'error'))
      }, 0)
    }
  }

  window.Image = FakeImage as unknown as typeof window.Image
}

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

function renderWithClient(queryClient: QueryClient, children: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  )
}

function signedInClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  queryClient.setQueryData(sessionQueryKey, signedInSession())
  uninstall = installSessionRefresh(queryClient)

  return queryClient
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20))
}

function problem(status: number, code: string) {
  return Response.json(
    { type: 'about:blank', title: code, status, code },
    {
      status,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  )
}

function signedInSession(): SessionResponse {
  return {
    ...signedOutSession(),
    authenticated: true,
    user: {
      id: 'user-1',
      email: 'robin@example.com',
      created_at: '2026-06-01T12:00:00Z',
      has_password: true,
    },
    profile: {
      id: 'profile-1',
      user_id: 'user-1',
      name: 'Robin Park',
      onboarded_at: '2026-07-01T12:00:00Z',
      created_at: '2026-06-01T12:00:00Z',
      updated_at: '2026-06-01T12:00:00Z',
    },
  }
}

function signedOutSession(): SessionResponse {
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
