import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import type { SessionResponse, SignInMethodsResponse } from '@/lib/api/types'

import { RecentAuthDialog } from './recent-auth-dialog'

const originalFetch = globalThis.fetch

beforeEach(() => {
  window.sessionStorage.clear()
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('recent-auth dialog lifecycle', () => {
  test('ignores a challenge response that resolves after the dialog closes', async () => {
    const request = deferred<Response>()
    let requestSignal: AbortSignal | undefined
    globalThis.fetch = mock(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestSignal = init?.signal ?? undefined
        return request.promise
      },
    ) as unknown as typeof fetch

    const user = userEvent.setup()
    render(<RecentAuthDialogHarness />)

    await user.click(
      screen.getByRole('button', { name: 'Continue with Email' }),
    )
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(requestSignal?.aborted).toBe(true)

    request.resolve(challengeResponse())
    await user.click(screen.getByRole('button', { name: 'Open recent auth' }))

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Continue with Email' }),
      ).toBeTruthy()
    })
    expect(screen.queryByText('Check your email')).toBeNull()
  })

  test('completes an in-page password confirmation', async () => {
    const confirmedSession = sessionFixture({
      recent_auth: {
        verified: true,
        expires_at: '2026-07-23T18:00:00Z',
      },
    })
    const fetchMock = mock()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json(confirmedSession))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const onComplete = mock()
    const user = userEvent.setup()

    render(
      <RecentAuthDialogHarness
        signInMethods={{
          password: { enabled: true },
          email_code: { email: '' },
          oauth_identities: [],
        }}
        onComplete={onComplete}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Use password instead' }),
    )
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1)
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('puts the cursor in the password when it is chosen', async () => {
    const user = userEvent.setup()
    render(
      <RecentAuthDialogHarness
        signInMethods={{
          password: { enabled: true },
          email_code: { email: 'person@example.com' },
          oauth_identities: [],
        }}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Use password instead' }),
    )
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText('Password'))
    })
  })

  test('completes an in-page email-code confirmation', async () => {
    const confirmedSession = sessionFixture({
      recent_auth: {
        verified: true,
        expires_at: '2026-07-23T18:00:00Z',
      },
    })
    const fetchMock = mock()
      .mockResolvedValueOnce(challengeResponse())
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json(confirmedSession))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const onComplete = mock()
    const user = userEvent.setup()

    render(<RecentAuthDialogHarness onComplete={onComplete} />)

    await user.click(
      screen.getByRole('button', { name: 'Continue with Email' }),
    )
    await user.type(await screen.findByLabelText('Email code'), 'ABCDEFGH')

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1)
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  test('ignores verification that finishes after the dialog closes', async () => {
    const verification = deferred<Response>()
    const fetchMock = mock()
      .mockResolvedValueOnce(challengeResponse())
      .mockImplementationOnce(
        async (_input: RequestInfo | URL, init?: RequestInit) => {
          expect(init?.signal?.aborted).toBe(false)
          return verification.promise
        },
      )
      .mockResolvedValueOnce(Response.json(sessionFixture()))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const onComplete = mock()
    const user = userEvent.setup()

    render(<RecentAuthDialogHarness onComplete={onComplete} />)

    await user.click(
      screen.getByRole('button', { name: 'Continue with Email' }),
    )
    await user.type(await screen.findByLabelText('Email code'), 'ABCDEFGH')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    verification.resolve(new Response(null, { status: 204 }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3)
    })
    await flushAsyncWork()
    expect(onComplete).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Open recent auth' }))
    expect(
      screen.getByRole('button', { name: 'Continue with Email' }),
    ).toBeTruthy()
    expect(screen.queryByText('Check your email')).toBeNull()
  })

  test('ignores password confirmation that finishes after close', async () => {
    const confirmation = deferred<Response>()
    const fetchMock = mock()
      .mockImplementationOnce(
        async (_input: RequestInfo | URL, init?: RequestInit) => {
          expect(init?.signal?.aborted).toBe(false)
          return confirmation.promise
        },
      )
      .mockResolvedValueOnce(Response.json(sessionFixture()))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const onComplete = mock()
    const user = userEvent.setup()

    render(
      <RecentAuthDialogHarness
        signInMethods={{
          password: { enabled: true },
          email_code: { email: '' },
          oauth_identities: [],
        }}
        onComplete={onComplete}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Use password instead' }),
    )
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    confirmation.resolve(new Response(null, { status: 204 }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    await flushAsyncWork()
    expect(onComplete).not.toHaveBeenCalled()
  })

  test('ignores an OAuth start response that finishes after close', async () => {
    const oauthStart = deferred<Response>()
    globalThis.fetch = mock(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.signal?.aborted).toBe(false)
        return oauthStart.promise
      },
    ) as unknown as typeof fetch
    const user = userEvent.setup()

    render(
      <RecentAuthDialogHarness
        signInMethods={{
          password: { enabled: false },
          email_code: { email: '' },
          oauth_identities: [
            {
              id: 'identity-1',
              provider: 'google',
              provider_email: 'person@example.com',
              connected_at: '2026-07-01T12:00:00Z',
            },
          ],
        }}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Continue with Google' }),
    )
    await user.click(screen.getByRole('button', { name: 'Close' }))
    oauthStart.resolve(
      Response.json({
        authorization_url: '/auth/google?state=oauth-state',
      }),
    )

    await flushAsyncWork()
    expect(window.sessionStorage.length).toBe(0)
  })
})

function RecentAuthDialogHarness({
  signInMethods = emailCodeMethods,
  onComplete = () => undefined,
}: {
  signInMethods?: SignInMethodsResponse
  onComplete?: () => void
}) {
  const [open, setOpen] = useState(true)
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <button type="button" onClick={() => setOpen(true)}>
        Open recent auth
      </button>
      <RecentAuthDialog
        open={open}
        session={sessionFixture()}
        signInMethods={signInMethods}
        signInMethodsError={undefined}
        signInMethodsLoading={false}
        signInMethodsFetching={false}
        refetchSignInMethods={() => undefined}
        csrfToken={() => 'csrf-token'}
        hasCsrfToken
        returnPath="/app/settings?tab=security"
        returnSurface="security"
        onOpenChange={setOpen}
        onComplete={onComplete}
      />
    </QueryClientProvider>
  )
}

const emailCodeMethods: SignInMethodsResponse = {
  password: { enabled: false },
  email_code: { email: 'person@example.com' },
  oauth_identities: [],
}

function challengeResponse() {
  return Response.json(
    {
      status: 'accepted',
      challenge_id: 'challenge-1',
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    },
    { status: 202 },
  )
}

function sessionFixture(
  overrides: Partial<SessionResponse> = {},
): SessionResponse {
  return {
    authenticated: true,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: 'csrf-token',
    user: {
      id: 'user-1',
      email: 'person@example.com',
      created_at: '2026-06-01T12:00:00Z',
      has_password: true,
    },
    entitlements: {
      goal_limit: 0,
      can_export: false,
      priority_support: false,
    },
    public_config: {
      app_name: 'Example App',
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
    ...overrides,
  }
}

function deferred<T>() {
  let resolvePromise!: (value: T) => void
  let rejectPromise!: (reason?: unknown) => void
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })

  return {
    promise,
    resolve: resolvePromise,
    reject: rejectPromise,
  }
}

function flushAsyncWork() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}
