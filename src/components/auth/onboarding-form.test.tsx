import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { sessionQueryKey } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import {
  clearPurchaseIntent,
  readPurchaseIntent,
  writePurchaseIntent,
} from '@/lib/auth/purchase-intent'

const router = {
  push: mock(),
}

mock.module('next/navigation', () => ({
  usePathname: () => '/auth/onboarding',
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}))

const { OnboardingForm } = await import('./onboarding-form')
const originalFetch = globalThis.fetch
const originalLocation = window.location.href
type FetchRequest = (input: string, init: RequestInit) => Promise<Response>

beforeEach(() => {
  router.push.mockClear()
  window.location.href = 'https://example.com/auth/onboarding'
  clearPurchaseIntent()
})

afterEach(() => {
  globalThis.fetch = originalFetch
  clearPurchaseIntent()
  window.location.href = originalLocation
})

test('requires a name before submitting onboarding', async () => {
  const fetchMock = mock<FetchRequest>()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  renderOnboarding()

  await user.click(screen.getByRole('button', { name: 'Continue' }))

  expect(await screen.findByText('Enter your name.')).toBeTruthy()
  expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe(
    'true',
  )
  expect(fetchMock).not.toHaveBeenCalled()
  expect(router.push).not.toHaveBeenCalled()
})

test('prevents duplicate submissions and sign out while onboarding is pending', async () => {
  const request = deferred<Response>()
  const session = sessionFixture(false)
  const fetchMock = mock<FetchRequest>()
    .mockImplementationOnce(() => request.promise)
    .mockResolvedValueOnce(Response.json(session))
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  renderOnboarding()

  await user.type(screen.getByLabelText('Name'), 'Casey Example')
  await user.click(screen.getByRole('button', { name: 'Continue' }))

  const submit = screen.getByRole('button', { name: 'Saving...' })
  const signOut = screen.getByRole('button', { name: 'Not you? Sign out' })
  expect(submit.hasAttribute('disabled')).toBe(true)
  expect(signOut.hasAttribute('disabled')).toBe(true)
  expect(screen.getByLabelText('Name').hasAttribute('disabled')).toBe(false)
  await user.click(submit)
  await user.click(signOut)
  const form = submit.closest('form')!
  fireEvent.submit(form)
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  expect(router.push).not.toHaveBeenCalled()

  request.resolve(new Response(null, { status: 204 }))
  await waitFor(() => expect(submit.getAttribute('data-status')).toBe('done'))
  expect(submit.hasAttribute('disabled')).toBe(true)
  fireEvent.submit(form)
  await waitFor(
    () => expect(router.push).toHaveBeenCalledWith('/app/dashboard'),
    { timeout: 3000 },
  )
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('stores the refreshed session when the success display is interrupted', async () => {
  const session = sessionFixture(false)
  globalThis.fetch = mock<FetchRequest>()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json(session)) as unknown as typeof fetch
  const user = userEvent.setup()
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQueryKey, sessionFixture(true))
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <OnboardingForm />
    </QueryClientProvider>,
  )

  await user.type(screen.getByLabelText('Name'), 'Casey Example')
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: 'Continue' })
        .getAttribute('data-status'),
    ).toBe('done'),
  )
  expect(router.push).not.toHaveBeenCalled()
  unmount()

  await waitFor(() => {
    expect(queryClient.getQueryData<SessionResponse>(sessionQueryKey)).toEqual(
      session,
    )
    expect(router.push).not.toHaveBeenCalled()
  })
})

test.each([
  { billingEnabled: true, purchaseIntent: false, path: '/app/dashboard' },
  {
    billingEnabled: true,
    purchaseIntent: true,
    path: '/app/billing?plan=pro&interval=yearly',
  },
  { billingEnabled: false, purchaseIntent: true, path: '/app/dashboard' },
])(
  'saves the name and refreshed session, then routes to $path (billing: $billingEnabled, purchase: $purchaseIntent)',
  async ({ billingEnabled, purchaseIntent, path }) => {
    const session = sessionFixture(false)
    session.public_config.billing_enabled = billingEnabled
    const fetchMock = mock<FetchRequest>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json(session))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    if (purchaseIntent) {
      writePurchaseIntent({ plan: 'pro', interval: 'yearly' })
      expect(readPurchaseIntent()).toMatchObject({
        plan: 'pro',
        interval: 'yearly',
      })
    }
    const user = userEvent.setup()
    const queryClient = renderOnboarding()

    await user.type(screen.getByLabelText('Name'), '  Casey Example  ')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => expect(router.push).toHaveBeenCalledWith(path), {
      timeout: 3000,
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [onboardingUrl, onboardingInit] = fetchMock.mock.calls[0]!
    expect(onboardingUrl).toMatch(/\/v1\/auth\/onboarding$/)
    expect(onboardingInit.method).toBe('POST')
    expect(JSON.parse(String(onboardingInit.body))).toEqual({
      name: 'Casey Example',
    })
    expect(new Headers(onboardingInit.headers).get('X-CSRF-Token')).toBe(
      'csrf-token',
    )
    expect(fetchMock.mock.calls[1]).toEqual([
      expect.stringMatching(/\/v1\/session$/),
      expect.objectContaining({ method: 'GET' }),
    ])
    expect(queryClient.getQueryData<SessionResponse>(sessionQueryKey)).toEqual(
      session,
    )
    expect(readPurchaseIntent()).toBeUndefined()
  },
)

test('shows problem field errors on the name without navigating', async () => {
  const fetchMock = mock(async () =>
    Response.json(
      {
        type: 'about:blank',
        title: 'Validation failed',
        status: 400,
        code: 'validation_failed',
        fields: { name: 'Name must be at most 100 characters.' },
      },
      {
        status: 400,
        headers: { 'Content-Type': 'application/problem+json' },
      },
    ),
  )
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  const queryClient = renderOnboarding()

  await user.type(screen.getByLabelText('Name'), 'Casey Example')
  await user.click(screen.getByRole('button', { name: 'Continue' }))

  expect(
    await screen.findByText('Name must be at most 100 characters.'),
  ).toBeTruthy()
  expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe(
    'true',
  )
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(queryClient.getQueryData<SessionResponse>(sessionQueryKey)).toEqual(
    sessionFixture(true),
  )
  expect(router.push).not.toHaveBeenCalled()
})

test('shows a generic failure and allows retrying onboarding', async () => {
  const fetchMock = mock(async () => new Response(null, { status: 500 }))
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  renderOnboarding()

  await user.type(screen.getByLabelText('Name'), 'Casey Example')
  await user.click(screen.getByRole('button', { name: 'Continue' }))

  expect(
    await screen.findByText('The request failed. Please try again.'),
  ).toBeTruthy()
  const retry = screen.getByRole('button', { name: 'Try again' })
  expect(retry.hasAttribute('disabled')).toBe(false)
  expect(
    screen
      .getByRole('button', { name: 'Not you? Sign out' })
      .hasAttribute('disabled'),
  ).toBe(false)
  await user.click(retry)
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  expect(router.push).not.toHaveBeenCalled()
})

test('signs out, clears authenticated cache, and routes back to sign in', async () => {
  const request = deferred<Response>()
  const fetchMock = mock<FetchRequest>()
    .mockImplementationOnce(() => request.promise)
    // The mounted session observer may refresh after the cache is cleared.
    .mockImplementation(() => new Promise<Response>(() => undefined))
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  const queryClient = renderOnboarding()
  queryClient.setQueryData(['goals'], { items: [] })

  const signOut = screen.getByRole('button', { name: 'Not you? Sign out' })
  await user.click(signOut)

  expect(signOut.hasAttribute('disabled')).toBe(true)
  expect(
    screen.getByRole('button', { name: 'Continue' }).hasAttribute('disabled'),
  ).toBe(true)
  await user.click(signOut)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]!
  expect(url).toMatch(/\/v1\/auth\/logout$/)
  expect(init.method).toBe('POST')
  expect(new Headers(init.headers).get('X-CSRF-Token')).toBe('csrf-token')

  request.resolve(new Response(null, { status: 204 }))

  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/auth'))
  expect(
    queryClient.getQueryData<SessionResponse>(sessionQueryKey),
  ).toBeUndefined()
  expect(queryClient.getQueryData(['goals'])).toBeUndefined()
})

function renderOnboarding() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQueryKey, sessionFixture(true))
  render(
    <QueryClientProvider client={queryClient}>
      <OnboardingForm />
    </QueryClientProvider>,
  )
  return queryClient
}

function sessionFixture(requiresOnboarding: boolean): SessionResponse {
  return {
    authenticated: true,
    requires_onboarding: requiresOnboarding,
    refresh_required: false,
    csrf_token: 'csrf-token',
    user: {
      id: 'user-1',
      email: 'person@example.com',
      created_at: '2026-07-25T15:00:00Z',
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
  }
}

function deferred<T>() {
  let resolvePromise!: (value: T) => void
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve
  })
  return { promise, resolve: resolvePromise }
}
