import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as navigation from 'next/navigation'
import type { ReactNode } from 'react'

import { TooltipProvider } from '@/components/ui/tooltip'
import { accountQueryKeys } from '@/lib/api/account'
import { sessionQueryKey } from '@/lib/api/session'
import type {
  APIKey,
  SessionResponse,
  SignInMethodsResponse,
} from '@/lib/api/types'
import {
  readRecentAuthReturnIntent,
  writeRecentAuthReturnIntent,
} from '@/lib/auth/recent-auth-return-intent'

import { APICredentialsCard } from './api-credentials-card'
import * as recentAuthDialog from './recent-auth-dialog'
import { SettingsView } from './settings-view'
import { SignInMethodsCard } from './sign-in-methods-card'

const originalFetch = globalThis.fetch
const originalScrollIntoView = Element.prototype.scrollIntoView
const originalMatchMedia = window.matchMedia
let params = new URLSearchParams()
const scrollIntoView = mock(() => undefined)

beforeEach(() => {
  params = new URLSearchParams()
  window.history.replaceState(null, '', '/app/settings')
  window.sessionStorage.clear()
  scrollIntoView.mockClear()
  Element.prototype.scrollIntoView = scrollIntoView
  window.matchMedia = mock(() => ({ matches: true }) as MediaQueryList)
  // The test DOM cannot load the avatar image, so UserAvatar re-reads the
  // session once to recover it. Answer that read with the cached session.
  globalThis.fetch = mock(async (input: RequestInfo | URL) => {
    if (new URL(String(input)).pathname === '/v1/session') {
      return Response.json(session)
    }
    throw new Error(`unexpected request ${String(input)}`)
  }) as unknown as typeof fetch
  spyOn(navigation, 'usePathname').mockReturnValue('/app/settings')
  spyOn(navigation, 'useSearchParams').mockImplementation(
    () => params as ReturnType<typeof navigation.useSearchParams>,
  )
  spyOn(navigation, 'useRouter').mockReturnValue({
    replace: mock(),
    push: mock(),
    refresh: mock(),
    back: mock(),
    forward: mock(),
    prefetch: mock(),
    bfcacheId: 'test',
  } as ReturnType<typeof navigation.useRouter>)
})

afterEach(() => {
  mock.restore()
  globalThis.fetch = originalFetch
  Element.prototype.scrollIntoView = originalScrollIntoView
  window.matchMedia = originalMatchMedia
})

test('choosing Change also selects Read, removing Read removes Change, and removing Change keeps Read', async () => {
  const user = userEvent.setup()
  renderWithCache(<APICredentialsCard {...credentialProps} />)
  await user.click(screen.getByRole('button', { name: 'Create API key' }))
  const read = screen.getByRole<HTMLInputElement>('checkbox', {
    name: 'Goals read',
  })
  const write = screen.getByRole<HTMLInputElement>('checkbox', {
    name: 'Goals change',
  })
  await user.click(write)
  expect(read.checked).toBe(true)
  expect(write.checked).toBe(true)
  await user.click(read)
  expect(read.checked).toBe(false)
  expect(write.checked).toBe(false)
  await user.click(write)
  await user.click(write)
  expect(read.checked).toBe(true)
  expect(write.checked).toBe(false)
})

test.each([true, false])(
  'password dialog cannot close or submit twice while pending (password enabled: %s)',
  async (enabled) => {
    const pending = Promise.withResolvers<Response>()
    const fetchMock = mock((_input: RequestInfo | URL, init?: RequestInit) =>
      !init?.method || init.method === 'GET'
        ? Promise.resolve(Response.json(methods()))
        : pending.promise,
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const user = userEvent.setup()
    renderWithCache(<SignInMethodsCard {...methodProps} />, enabled)
    await user.click(
      screen.getByRole('button', {
        name: enabled ? 'Change password' : 'Set password',
      }),
    )
    const dialog = screen.getByRole('dialog')
    if (enabled)
      fireEvent.change(screen.getByLabelText('Current password'), {
        target: { value: 'current-password' },
      })
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'new-example-password' },
    })
    fireEvent.change(
      screen.getByLabelText(
        enabled ? 'Confirm new password' : 'Confirm password',
      ),
      { target: { value: 'new-example-password' } },
    )
    await user.click(
      within(dialog).getByRole('button', {
        name: enabled ? 'Change password' : 'Set password',
      }),
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Cancel' })
        .disabled,
    ).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await user.click(
      within(dialog).getByRole('button', {
        name: enabled ? 'Changing...' : 'Setting...',
      }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
    pending.resolve(new Response(null, { status: 204 }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog') === null).toBe(true),
    )
  },
)

test.each(['password', 'oauth'] as const)(
  '%s removal dialog cannot close while pending',
  async (kind) => {
    const pending = Promise.withResolvers<Response>()
    const fetchMock = mock((_input: RequestInfo | URL, init?: RequestInit) =>
      !init?.method || init.method === 'GET'
        ? Promise.resolve(Response.json(methods()))
        : pending.promise,
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const user = userEvent.setup()
    renderWithCache(<SignInMethodsCard {...methodProps} />)
    const action = kind === 'password' ? 'Remove password' : 'Disconnect'
    await user.click(screen.getByRole('button', { name: action }))
    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: action }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Cancel' })
        .disabled,
    ).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBe(dialog)
    pending.resolve(new Response(null, { status: 204 }))
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog') === null).toBe(true),
    )
  },
)

test('recent auth captures the current section and keeps that return destination while open', async () => {
  const user = userEvent.setup()
  spyOn(recentAuthDialog, 'RecentAuthDialog').mockImplementation((props) => {
    if (!props.open) return <></>
    writeRecentAuthReturnIntent({
      userId: 'user-1',
      returnPath: props.returnPath,
      surface: props.returnSurface,
    })
    return <output>{props.returnPath}</output>
  })
  params = new URLSearchParams('tab=api-credentials')
  const { rerenderWithCache } = renderWithCache(<SettingsView />)
  await user.click(
    within(document.getElementById('api')!).getByRole('button', {
      name: 'Confirm identity',
    }),
  )
  expect(readRecentAuthReturnIntent('user-1')).toMatchObject({
    surface: 'api_credentials',
    return_path: '/app/settings?tab=api-credentials',
  })
  params = new URLSearchParams('tab=sessions')
  rerenderWithCache(<SettingsView />)
  expect(readRecentAuthReturnIntent('user-1')).toMatchObject({
    surface: 'api_credentials',
    return_path: '/app/settings?tab=api-credentials',
  })
})

test.each([
  ['', 'Change password', '/app/settings', 'security'],
  ['', 'Change email', '/app/settings', 'security'],
  ['', 'Delete account', '/app/settings', 'security'],
  ['', 'Disconnect', '/app/settings', 'security'],
  ['tab=sessions', /^Sign out/, '/app/settings?tab=sessions', 'security'],
] as const)(
  'at ?%s, %s asks for a recent sign-in before anything opens',
  async (query, name, return_path, surface) => {
    const user = userEvent.setup()
    params = new URLSearchParams(query)
    let complete = () => {}
    spyOn(recentAuthDialog, 'RecentAuthDialog').mockImplementation((props) => {
      if (!props.open) return <></>
      complete = props.onComplete
      writeRecentAuthReturnIntent({
        userId: 'user-1',
        returnPath: props.returnPath,
        surface: props.returnSurface,
      })
      return <></>
    })
    const { client, rerenderWithCache } = renderWithCache(<SettingsView />)
    await user.click(screen.getByRole('button', { name }))
    expect(readRecentAuthReturnIntent('user-1')).toMatchObject({
      surface,
      return_path,
    })
    expect(screen.queryByRole('dialog') === null).toBe(true)
    expect(screen.queryByRole('alertdialog') === null).toBe(true)
    // once confirmed, what was asked for opens by itself
    act(() => {
      client.setQueryData(sessionQueryKey, {
        ...session,
        recent_auth: { verified: true, expires_at: '2099-07-01T12:00:00Z' },
      })
      complete()
    })
    rerenderWithCache(<SettingsView />)
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog') ?? screen.queryByRole('alertdialog'),
      ).not.toBe(null),
    )
  },
)

// Hypothesis: a failed background session re-read (such as the avatar's
// recovery read during a network blip) replaces usable Settings with an error.
test('a failed background session re-read keeps Settings on screen', async () => {
  globalThis.fetch = mock(async () => {
    throw new TypeError('Failed to fetch')
  }) as unknown as typeof fetch
  const { client } = renderWithCache(<SettingsView />)

  await act(async () => {
    await client.refetchQueries({ queryKey: sessionQueryKey })
    // Let TanStack Query's batched notification reach the component.
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(client.getQueryState(sessionQueryKey)?.status).toBe('error')
  expect(screen.queryByText('Settings could not load')).toBeNull()
  expect(document.getElementById('methods')).not.toBeNull()
})

test('shows one section at a time, by its address', () => {
  params = new URLSearchParams('tab=api-credentials')
  const { rerenderWithCache } = renderWithCache(<SettingsView />)
  const current = () =>
    within(screen.getByRole('navigation', { name: 'Settings sections' }))
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current'))
      .map((link) => link.textContent)
  expect(current()).toEqual(['API keys'])
  expect(document.getElementById('methods') === null).toBe(true)
  // the name of a tab Settings had before
  params = new URLSearchParams('tab=security')
  rerenderWithCache(<SettingsView />)
  expect(current()).toEqual(['Account'])
  expect(document.getElementById('api') === null).toBe(true)
  expect(document.getElementById('methods') === null).toBe(false)
})

test('a revoked key says so, with what it could do and its last use, and has no menu', () => {
  renderWithCache(<APICredentialsCard {...credentialProps} />)
  const row = screen.getByText('Example worker').closest('tr')!
  expect(row.textContent).toContain('Revoked')
  expect(row.textContent).toContain('ReadGoals')
  expect(row.textContent).toContain('ChangeGoals')
  expect(row.querySelector('time')!.dateTime).toBe(apiKey.last_used_at!)
  expect(
    screen.queryByRole('button', { name: 'Actions for Example worker' }) ===
      null,
  ).toBe(true)
})

const credentialProps = {
  userId: 'user-1',
  csrfToken: () => 'csrf-token',
  hasCsrfToken: true,
  recentAuthVerified: true,
  requestRecentAuth: mock(),
}
const session: SessionResponse = {
  authenticated: true,
  requires_onboarding: false,
  refresh_required: false,
  csrf_token: 'csrf-token',
  user: {
    id: 'user-1',
    email: 'person@example.com',
    created_at: '2026-07-01T12:00:00Z',
    has_password: true,
  },
  entitlements: { goal_limit: 10, can_export: false, priority_support: false },
  public_config: {
    app_name: 'Example',
    app_env: 'test',
    app_url: 'https://example.com',
    support_email: 'support@example.com',
    billing_enabled: false,
    google_oauth_enabled: true,
    github_oauth_enabled: false,
  },
}
const methodProps = { ...credentialProps, session }
const apiKey: APIKey = {
  id: 'key-1',
  name: 'Example worker',
  key_id: 'example',
  key_prefix: 'example',
  actions: ['goals:read', 'goals:write'],
  status: 'revoked',
  availability: 'revoked',
  last_used_at: '2026-07-02T12:00:00Z',
  created_at: '2026-07-01T12:00:00Z',
  updated_at: '2026-07-01T12:00:00Z',
}

function renderWithCache(content: ReactNode, passwordEnabled = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  client.setQueryData(sessionQueryKey, session)
  client.setQueryData(
    accountQueryKeys.signInMethods('user-1'),
    methods(passwordEnabled),
  )
  client.setQueryData(accountQueryKeys.sessions('user-1'), {
    items: [
      {
        id: 'session-1',
        current: false,
        status: 'active',
        user_agent: 'Example agent',
        ip_address: '192.0.2.1',
        created_at: '2026-07-01T12:00:00Z',
        last_seen_at: '2026-07-01T12:00:00Z',
        expires_at: '2026-08-01T12:00:00Z',
      },
    ],
  })
  client.setQueryData(
    accountQueryKeys.apiKeysList('user-1', {
      availability: 'active',
      search: '',
      sort: params.get('sort') === 'name' ? 'name' : 'created_at',
      direction: params.get('direction') === 'asc' ? 'asc' : 'desc',
      limit: 25,
      cursor: params.get('cursor') ?? '',
    }),
    { items: [apiKey], limit: 25, total_count: 1, page_start: 0 },
  )
  const result = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{content}</TooltipProvider>
    </QueryClientProvider>,
  )
  return {
    ...result,
    client,
    rerenderWithCache: (next: ReactNode) =>
      result.rerender(
        <QueryClientProvider client={client}>
          <TooltipProvider>{next}</TooltipProvider>
        </QueryClientProvider>,
      ),
  }
}

function methods(enabled = true): SignInMethodsResponse {
  return {
    password: { enabled },
    email_code: { email: 'person@example.com' },
    oauth_identities: [
      {
        id: 'identity-1',
        provider: 'google',
        provider_email: 'person@example.com',
        connected_at: '2026-07-01T12:00:00Z',
      },
    ],
  }
}
