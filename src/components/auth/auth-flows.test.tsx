import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'

import { TooltipProvider } from '@/components/ui/tooltip'
import { sessionQueryKey } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import { writeRecentAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'

const router = {
  push: mock(),
  replace: mock(),
  refresh: mock(),
}

mock.module('next/navigation', () => ({
  usePathname: () => '/auth',
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}))

const { PasswordLoginForm } = await import('./password-login-form')
const { EmailCodeAuthForm } = await import('./email-code-auth-form')
const { EmailCodeEntry } = await import('./email-code-entry')
const { SignInClosed } = await import('./sign-in-closed')
const { EmailSignIn } = await import('./email-sign-in')
const { NewAccounts } = await import('./new-accounts')
const { AuthPageView } = await import('./auth-page-view')
const { AuthCompleteState } = await import('./auth-complete-state')
const { ForgotPasswordPageView } = await import('./forgot-password-page-view')
const { RecentAuthCompleteState } = await import('./recent-auth-complete-state')
const { SessionBoundary, sessionBoundaryRedirect } =
  await import('./session-boundary')

const originalFetch = globalThis.fetch

beforeEach(() => {
  router.push.mockClear()
  router.replace.mockClear()
  router.refresh.mockClear()
  window.sessionStorage.clear()
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('sign-in while the API cannot send email', () => {
  test('offers nothing that cannot work', () => {
    const off = sessionFixture()
    off.public_config.google_oauth_enabled = false
    off.public_config.github_oauth_enabled = false
    renderWithQueryClient(queryClientWithSession(off), <SignInClosed />)
    expect(
      screen.getByRole('heading', { name: 'Sign-in is not open yet' }),
    ).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  test('the session decides whether the form is shown', () => {
    for (const enabled of [true, false]) {
      const session = sessionFixture()
      session.public_config.email_enabled = enabled
      const { unmount } = renderWithQueryClient(
        queryClientWithSession(session),
        <EmailSignIn>form</EmailSignIn>,
      )
      expect(screen.queryByText('form') !== null).toBe(enabled)
      unmount()
    }
  })

  test('offers a provider as soon as one is on', () => {
    const google = sessionFixture()
    google.public_config.google_oauth_enabled = true
    renderWithQueryClient(queryClientWithSession(google), <SignInClosed />)
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeTruthy()
    expect(
      screen.getByText('Sign-in by email is not available yet.'),
    ).toBeTruthy()
  })
})

describe('email-code auth flow', () => {
  test('keeps the challenge active until the fifth rejected code', async () => {
    const queryClient = queryClientWithSession(sessionFixture())
    let verificationAttempts = 0
    globalThis.fetch = mock(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = String(input)

        if (path.endsWith('/v1/auth/email-challenges')) {
          return challengeResponse()
        }

        if (path.includes('/v1/auth/email-challenges/challenge-1/verify')) {
          verificationAttempts += 1
          return invalidEmailCodeResponse()
        }

        throw new Error(`Unexpected request: ${init?.method} ${path}`)
      },
    ) as unknown as typeof fetch

    const user = userEvent.setup()
    renderWithQueryClient(queryClient, <EmailCodeAuthForm />)

    await user.type(screen.getByLabelText('Email'), 'person@example.com')
    await user.click(
      screen.getByRole('button', { name: 'Continue with Email' }),
    )
    expect(
      (await screen.findByLabelText('Email code')).getAttribute(
        'data-bwignore',
      ),
    ).toBe('true')
    expect(screen.queryByRole('button', { name: 'Verify code' })).toBeNull()

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const input = screen.getByLabelText('Email code')
      await user.type(input, 'ABCDEFGH')

      if (attempt < 5) {
        expect(await screen.findByText(/invalid or expired/i)).toBeTruthy()
      }
    }

    expect(await screen.findByText(/too many incorrect attempts/i)).toBeTruthy()
    expect(verificationAttempts).toBe(5)
    expect(router.replace).not.toHaveBeenCalled()
  })

  test.each([{ interrupted: false }, { interrupted: true }])(
    'stores the verified session when the success display is interrupted: $interrupted',
    async ({ interrupted }) => {
      const queryClient = queryClientWithSession(sessionFixture())
      const authenticatedSession = sessionFixture({
        authenticated: true,
        requires_onboarding: true,
        user: {
          id: 'user-1',
          email: 'person@example.com',
          created_at: '2026-06-01T12:00:00Z',
          has_password: false,
        },
      })
      globalThis.fetch = mock(async (input: RequestInfo | URL) => {
        const path = String(input)

        if (path.endsWith('/v1/auth/email-challenges')) {
          return challengeResponse()
        }

        if (path.includes('/v1/auth/email-challenges/challenge-1/verify')) {
          return Response.json(authenticatedSession)
        }

        throw new Error(`Unexpected request: ${path}`)
      }) as unknown as typeof fetch

      const user = userEvent.setup()
      const { unmount } = renderWithQueryClient(
        queryClient,
        <EmailCodeAuthForm />,
      )

      await user.type(screen.getByLabelText('Email'), 'person@example.com')
      await user.click(
        screen.getByRole('button', { name: 'Continue with Email' }),
      )
      await user.click(await screen.findByLabelText('Email code'))
      await user.paste('abcd-efgh')

      await waitFor(() =>
        expect(
          screen
            .getByRole('button', { name: 'Continue' })
            .getAttribute('data-status'),
        ).toBe('done'),
      )
      expect(router.replace).not.toHaveBeenCalled()

      if (interrupted) unmount()

      await waitFor(
        () => {
          expect(
            queryClient.getQueryData<SessionResponse>(sessionQueryKey),
          ).toEqual(authenticatedSession)
          if (interrupted) {
            expect(router.replace).not.toHaveBeenCalled()
          } else {
            expect(router.replace).toHaveBeenCalledWith('/auth/onboarding')
          }
        },
        { timeout: 3000 },
      )
    },
  )

  test('shows a focused challenge state and restores sign-in methods on back', async () => {
    const queryClient = queryClientWithSession(sessionFixture())
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const path = String(input)

      if (path.endsWith('/v1/auth/email-challenges')) {
        return challengeResponse()
      }

      throw new Error(`Unexpected request: ${path}`)
    }) as unknown as typeof fetch

    const user = userEvent.setup()
    renderWithQueryClient(queryClient, <AuthPageView />)

    await user.type(screen.getByLabelText('Email'), 'person@example.com')
    await user.click(
      screen.getByRole('button', { name: 'Continue with Email' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Enter your code' }),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'We sent an eight-character code to person@example.com.',
      ),
    ).toBeTruthy()
    expect(
      screen.queryByRole('link', { name: 'Continue with Google' }),
    ).toBeNull()
    expect(screen.queryByText('Sign in with password instead')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
    expect(screen.getByDisplayValue('person@example.com')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeTruthy()
  })

  test('shows a focused password-reset challenge and restores navigation on back', async () => {
    const queryClient = queryClientWithSession(sessionFixture())
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const path = String(input)

      if (path.endsWith('/v1/auth/password-reset/email-challenges')) {
        return challengeResponse()
      }

      throw new Error(`Unexpected request: ${path}`)
    }) as unknown as typeof fetch

    const user = userEvent.setup()
    renderWithQueryClient(queryClient, <ForgotPasswordPageView />)

    await user.type(screen.getByLabelText('Email'), 'person@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset code' }))

    expect(
      await screen.findByRole('heading', { name: 'Enter your reset code' }),
    ).toBeTruthy()
    expect(screen.queryByText('Back to password sign in')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(
      await screen.findByRole('heading', { name: 'Forgot password?' }),
    ).toBeTruthy()
    expect(screen.getByDisplayValue('person@example.com')).toBeTruthy()
    expect(screen.getByText('Back to password sign in')).toBeTruthy()
  })
})

describe('password auth flow', () => {
  test.each([{ interrupted: false }, { interrupted: true }])(
    'stores the signed-in session when the success display is interrupted: $interrupted',
    async ({ interrupted }) => {
      const queryClient = queryClientWithSession(sessionFixture())
      const authenticatedSession = sessionFixture({
        authenticated: true,
        user: {
          id: 'user-1',
          email: 'person@example.com',
          created_at: '2026-06-01T12:00:00Z',
          has_password: true,
        },
      })
      globalThis.fetch = mock(async () =>
        Response.json(authenticatedSession),
      ) as unknown as typeof fetch
      const user = userEvent.setup()
      const { unmount } = renderWithQueryClient(
        queryClient,
        <PasswordLoginForm />,
      )

      await user.type(screen.getByLabelText('Email'), 'person@example.com')
      await user.type(screen.getByLabelText('Password'), 'example-password')
      await user.click(screen.getByRole('button', { name: 'Sign in' }))
      await waitFor(() =>
        expect(
          screen
            .getByRole('button', { name: 'Continue' })
            .getAttribute('data-status'),
        ).toBe('done'),
      )
      expect(router.replace).not.toHaveBeenCalled()

      if (interrupted) unmount()

      await waitFor(
        () => {
          expect(
            queryClient.getQueryData<SessionResponse>(sessionQueryKey),
          ).toEqual(authenticatedSession)
          if (interrupted) {
            expect(router.replace).not.toHaveBeenCalled()
          } else {
            expect(router.replace).toHaveBeenCalledWith('/app/trips')
          }
        },
        { timeout: 3000 },
      )
    },
  )
})

describe('OAuth completion', () => {
  test('stores the API-host session and routes a new user to onboarding', async () => {
    const queryClient = new QueryClient()
    const authenticatedSession = sessionFixture({
      authenticated: true,
      requires_onboarding: true,
      user: {
        id: 'user-1',
        email: 'person@example.com',
        created_at: '2026-06-01T12:00:00Z',
        has_password: false,
      },
    })
    globalThis.fetch = mock(async () =>
      Response.json(authenticatedSession),
    ) as unknown as typeof fetch

    renderWithQueryClient(queryClient, <AuthCompleteState auth="oauth" />)

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/auth/onboarding')
    })
    expect(queryClient.getQueryData<SessionResponse>(sessionQueryKey)).toEqual(
      authenticatedSession,
    )
  })
})

describe('browser session boundaries', () => {
  test('maps every boundary mode to the correct destination', () => {
    const guest = sessionFixture()
    const onboarding = sessionFixture({
      authenticated: true,
      requires_onboarding: true,
    })
    const protectedSession = sessionFixture({
      authenticated: true,
      requires_onboarding: false,
    })

    expect(sessionBoundaryRedirect('guest', guest)).toBeNull()
    expect(sessionBoundaryRedirect('guest', onboarding)).toBe(
      '/auth/onboarding',
    )
    expect(sessionBoundaryRedirect('guest', protectedSession)).toBe(
      '/app/trips',
    )
    expect(sessionBoundaryRedirect('onboarding', guest)).toBe('/auth')
    expect(sessionBoundaryRedirect('onboarding', onboarding)).toBeNull()
    expect(sessionBoundaryRedirect('onboarding', protectedSession)).toBe(
      '/app/trips',
    )
    expect(sessionBoundaryRedirect('protected', guest)).toBe('/auth')
    expect(sessionBoundaryRedirect('protected', onboarding)).toBe(
      '/auth/onboarding',
    )
    expect(sessionBoundaryRedirect('protected', protectedSession)).toBeNull()
  })

  test('does not render protected content before the browser session resolves', () => {
    const queryClient = new QueryClient()
    globalThis.fetch = mock(
      () => new Promise<Response>(() => undefined),
    ) as unknown as typeof fetch

    renderWithQueryClient(
      queryClient,
      <SessionBoundary mode="protected" loadingLabel="Loading app">
        <p>Protected content</p>
      </SessionBoundary>,
    )

    expect(screen.getByLabelText('Loading app')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
  })

  test('renders protected content for an authenticated browser session', () => {
    const queryClient = queryClientWithSession(
      sessionFixture({
        authenticated: true,
        requires_onboarding: false,
      }),
    )

    renderWithQueryClient(
      queryClient,
      <SessionBoundary mode="protected" loadingLabel="Loading app">
        <p>Protected content</p>
      </SessionBoundary>,
    )

    expect(screen.getByText('Protected content')).toBeTruthy()
    expect(router.replace).not.toHaveBeenCalled()
  })

  test('shows a retryable error when the browser session check fails', async () => {
    const queryClient = new QueryClient()
    let requests = 0
    globalThis.fetch = mock(async () => {
      requests += 1

      if (requests === 1) {
        return Response.json(
          {
            type: 'about:blank',
            title: 'Session unavailable',
            status: 503,
            detail: 'Try again.',
            code: 'session_unavailable',
          },
          {
            status: 503,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        )
      }

      return Response.json(
        sessionFixture({
          authenticated: true,
          requires_onboarding: false,
        }),
      )
    }) as unknown as typeof fetch

    const user = userEvent.setup()
    renderWithQueryClient(
      queryClient,
      <SessionBoundary mode="protected" loadingLabel="Loading app">
        <p>Protected content</p>
      </SessionBoundary>,
    )

    expect(
      await screen.findByText('Your account could not be loaded'),
    ).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Protected content')).toBeTruthy()
    expect(requests).toBe(2)
  })
})

describe('recent-auth OAuth completion', () => {
  test('returns to the original tab with an explicit resubmission marker', async () => {
    const session = sessionFixture({
      authenticated: true,
      user: {
        id: 'user-1',
        email: 'person@example.com',
        created_at: '2026-06-01T12:00:00Z',
        has_password: true,
      },
      recent_auth: {
        verified: true,
        expires_at: '2026-07-23T18:00:00Z',
      },
    })
    const queryClient = new QueryClient()
    writeRecentAuthReturnIntent({
      userId: 'user-1',
      provider: 'google',
      returnPath: '/app/settings?tab=security',
      surface: 'security',
    })
    globalThis.fetch = mock(async () =>
      Response.json(session),
    ) as unknown as typeof fetch

    renderWithQueryClient(
      queryClient,
      <RecentAuthCompleteState recentAuth="oauth" />,
    )

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith(
        '/app/settings?tab=security&recent_auth=oauth',
      )
    })
    expect(window.sessionStorage.length).toBe(0)
  })
})

describe('shared email-code entry', () => {
  test('enables resend after the cooldown', async () => {
    const onResend = mock()
    const user = userEvent.setup()
    render(
      <EmailCodeEntry
        code=""
        codeError={undefined}
        expiresAt={new Date(Date.now() + 10 * 60_000).toISOString()}
        failedAttempts={0}
        formError={undefined}
        hasCsrfToken
        inputId="resend-code"
        isSending={false}
        isVerifying={false}
        sentAt={Date.now() - 61_000}
        onCodeChange={() => undefined}
        onResend={onResend}
        onSecondaryAction={() => undefined}
        onVerify={() => undefined}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Send another code' }))
    expect(onResend).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/^Expires in/)).toBeTruthy()
  })

  test('shows the expiry countdown during an active challenge', () => {
    render(
      <EmailCodeEntry
        code=""
        codeError={undefined}
        expiresAt={new Date(Date.now() + 4 * 60_000).toISOString()}
        failedAttempts={0}
        formError={undefined}
        hasCsrfToken
        inputId="expiring-code"
        isSending={false}
        isVerifying={false}
        sentAt={Date.now() - 61_000}
        onCodeChange={() => undefined}
        onResend={() => undefined}
        onSecondaryAction={() => undefined}
        onVerify={() => undefined}
      />,
    )

    expect(screen.getByText(/^Expires in 4:/)).toBeTruthy()
  })

  test('prevents verification after local expiry', () => {
    render(
      <EmailCodeEntry
        code="ABCDEFGH"
        codeError={undefined}
        expiresAt={new Date(Date.now() - 1_000).toISOString()}
        failedAttempts={0}
        formError={undefined}
        hasCsrfToken
        inputId="expired-code"
        isSending={false}
        isVerifying={false}
        sentAt={Date.now() - 61_000}
        onCodeChange={() => undefined}
        onResend={() => undefined}
        onSecondaryAction={() => undefined}
        onVerify={() => undefined}
      />,
    )

    expect(screen.getByText('This email code has expired.')).toBeTruthy()
    expect(screen.getByLabelText('Email code').hasAttribute('disabled')).toBe(
      true,
    )
    expect(screen.queryByRole('button', { name: 'Verify code' })).toBeNull()
  })
})

test('returns focus to the code wells after a resend finishes', async () => {
  const props = {
    code: '',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    failedAttempts: 0,
    hasCsrfToken: true,
    inputId: 'resent-code',
    isVerifying: false,
    sentAt: Date.now(),
    onCodeChange: () => undefined,
    onResend: () => undefined,
    onSecondaryAction: () => undefined,
    onVerify: () => undefined,
  }
  const { rerender } = render(<EmailCodeEntry {...props} isSending />)
  expect(screen.getByLabelText('Email code').hasAttribute('disabled')).toBe(
    true,
  )
  rerender(<EmailCodeEntry {...props} isSending={false} />)
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText('Email code')),
  )
})

test('stacks the expiry over a full-width resend in the dialog layout', () => {
  const props = {
    code: '',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    failedAttempts: 0,
    hasCsrfToken: true,
    inputId: 'dialog-code',
    isSending: false,
    isVerifying: false,
    sentAt: Date.now(),
    onCodeChange: () => undefined,
    onResend: () => undefined,
    onSecondaryAction: () => undefined,
    onVerify: () => undefined,
  }
  const { rerender } = render(<EmailCodeEntry {...props} />)
  const panelResend = screen.getByRole('button', { name: /Send again in/ })
  expect(panelResend.classList.contains('btn-sm')).toBe(true)
  expect(panelResend.parentElement?.classList.contains('meta')).toBe(true)
  rerender(<EmailCodeEntry {...props} variant="dialog" />)
  const resend = screen.getByRole('button', { name: /Send again in/ })
  expect(resend.classList.contains('btn-sm')).toBe(false)
  expect(resend.classList.contains('w-full')).toBe(true)
  expect(resend.parentElement?.className).toContain('justify-items-center')
  expect(resend.parentElement?.firstElementChild?.textContent).toMatch(
    /^Expires in /,
  )
})

test.each([
  [false, false, true, 'New here? The code also creates your account.'],
  [true, false, true, 'New here? Each of these also creates your account.'],
  [
    true,
    false,
    false,
    'New here? Continuing with Google also creates your account.',
  ],
  [
    true,
    true,
    false,
    'New here? Continuing with Google or GitHub also creates your account.',
  ],
])(
  'says how an account begins (Google %s, GitHub %s, email %s)',
  (google, github, email, words) => {
    render(
      <NewAccounts
        publicConfig={{
          ...sessionFixture().public_config,
          google_oauth_enabled: google,
          github_oauth_enabled: github,
          email_enabled: email,
        }}
      />,
    )
    expect(screen.getByText(words)).toBeTruthy()
  },
)

function renderWithQueryClient(queryClient: QueryClient, children: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>,
  )
}

function queryClientWithSession(session: SessionResponse) {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQueryKey, session)

  return queryClient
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

function invalidEmailCodeResponse() {
  return Response.json(
    {
      type: 'about:blank',
      title: 'Invalid email code',
      status: 400,
      detail: 'The email code is invalid or expired.',
      code: 'invalid_email_code',
    },
    {
      status: 400,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  )
}

function sessionFixture(
  overrides: Partial<SessionResponse> = {},
): SessionResponse {
  return {
    authenticated: false,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: 'csrf-token',
    public_config: {
      app_name: 'Example App',
      app_env: 'test',
      app_url: 'http://localhost:8090',
      support_email: 'hello@example.com',
      google_oauth_enabled: true,
      github_oauth_enabled: false,
      email_enabled: true,
    },
    recent_auth: {
      verified: false,
      expires_at: null,
    },
    ...overrides,
  }
}
