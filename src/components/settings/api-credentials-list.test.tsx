import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as navigation from 'next/navigation'

import { TooltipProvider } from '@/components/ui/tooltip'
import type { APIKey, APIKeyListResponse } from '@/lib/api/types'

import { APICredentialsCard } from './api-credentials-card'

const originalFetch = globalThis.fetch
let params = new URLSearchParams()
let sent: { method: string; body: unknown }[] = []
let refusal: Record<string, string> | undefined

beforeEach(() => {
  params = new URLSearchParams('tab=api-credentials')
  sent = []
  refusal = undefined
  window.history.replaceState(null, '', '/app/settings')
  spyOn(navigation, 'usePathname').mockReturnValue('/app/settings')
  spyOn(navigation, 'useSearchParams').mockImplementation(
    () => params as ReturnType<typeof navigation.useSearchParams>,
  )
})

afterEach(() => {
  mock.restore()
  globalThis.fetch = originalFetch
})

test('a few keys have no tools or paging, and the rest are a click away', async () => {
  const user = userEvent.setup()
  await list([makeKey()])
  expect(screen.queryAllByRole('combobox').length).toBe(0)
  expect(screen.queryAllByLabelText('Search API keys').length).toBe(0)
  expect(screen.queryAllByRole('button', { name: 'Next' }).length).toBe(0)
  expect(screen.getByText('1 active key')).toBeTruthy()
  const replace = spyOn(window.history, 'replaceState')
  await user.click(
    screen.getByRole('button', { name: 'Show revoked and expired' }),
  )
  expect(String(replace.mock.calls.at(-1)?.[2])).toContain('availability=all')
})

test('more than ten keys can be found, filtered and ordered', async () => {
  await list(
    Array.from({ length: 11 }, (_, i) =>
      makeKey({ id: `key-${i}`, name: `Worker ${i}` }),
    ),
  )
  expect(screen.getByLabelText('Search API keys')).toBeTruthy()
  expect(screen.getByLabelText('Credential availability')).toBeTruthy()
  expect(screen.getByLabelText('Sort API keys')).toBeTruthy()
  expect(
    screen.getByRole('button', {
      name: 'Sorted descending, switch to ascending',
    }),
  ).toBeTruthy()
})

test('tools set in the address show for any number of keys, and Clear resets them all', async () => {
  params = new URLSearchParams(
    'tab=api-credentials&sort=name&direction=asc&cursor=next',
  )
  const user = userEvent.setup()
  await list([makeKey()])
  const replace = spyOn(window.history, 'replaceState')
  const url = () =>
    new URL(String(replace.mock.calls.at(-1)?.[2]), 'https://example.com')
  await user.click(
    screen.getByRole('button', {
      name: 'Sorted ascending, switch to descending',
    }),
  )
  expect(url().search).toBe('?tab=api-credentials&sort=name')
  await user.click(screen.getByRole('button', { name: 'Clear' }))
  expect(url().search).toBe('?tab=api-credentials')
})

test('the size of a page and its neighbours show once there is another page', async () => {
  await list([makeKey()], { total_count: 40, next_cursor: 'next' })
  expect(screen.getByLabelText('API keys per page')).toBeTruthy()
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled,
  ).toBe(false)
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' })
      .disabled,
  ).toBe(true)
  expect(screen.getByText('1–1 of 40')).toBeTruthy()
})

test('a key that changes goals reads them too', async () => {
  await list([makeKey({ actions: ['account:read', 'goals:write'] })])
  const row = within(screen.getByText('Example worker').closest('tr')!)
  expect(row.getAllByRole('term').map((term) => term.textContent)).toEqual([
    'Read',
    'Change',
  ])
  expect(row.getAllByRole('definition').map((d) => d.textContent)).toEqual([
    'Account, goals',
    'Goals',
  ])
})

test('creating a key sends what was ticked, in order, with read under change', async () => {
  const user = userEvent.setup()
  await list([])
  await user.click(screen.getByRole('button', { name: 'Create API key' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Create API key' }))
  await user.type(dialog.getByLabelText('Name'), 'Agent')
  await user.click(dialog.getByRole('button', { name: 'Create API key' }))
  expect(
    await dialog.findByText('Choose at least one permission.'),
  ).toBeTruthy()
  expect(sent).toEqual([])
  // nothing in Account or Billing can be changed
  expect(dialog.queryAllByRole('checkbox', { name: /change$/ }).length).toBe(1)
  await user.click(dialog.getByRole('checkbox', { name: 'Goals change' }))
  await user.click(dialog.getByRole('checkbox', { name: 'Account read' }))
  await user.click(dialog.getByRole('button', { name: 'Create API key' }))
  await waitFor(() => expect(sent.length).toBe(1))
  expect(sent[0]).toEqual({
    method: 'POST',
    body: {
      name: 'Agent',
      actions: ['account:read', 'goals:read', 'goals:write'],
      not_before: null,
      expires_at: null,
      ip_allowlist: [],
    },
  })
  expect(await screen.findByText('example_secret_value')).toBeTruthy()
})

test('rare options wait to be asked for, unless the key has them or one is refused', async () => {
  const user = userEvent.setup()
  await list([
    makeKey(),
    makeKey({ id: 'key-2', name: 'Fenced', ip_allowlist: ['192.0.2.0/24'] }),
  ])
  const edit = async (name: string) => {
    await user.click(
      screen.getByRole('button', { name: `Actions for ${name}` }),
    )
    await user.click(await screen.findByRole('menuitem', { name: /^Edit/ }))
    return within(await screen.findByRole('dialog', { name: 'Edit API key' }))
  }
  const fenced = await edit('Fenced')
  expect(fenced.getByLabelText<HTMLInputElement>('IP allowlist').value).toBe(
    '192.0.2.0/24',
  )
  expect(fenced.getByText(/This cannot be changed/)).toBeTruthy()
  expect(fenced.queryAllByRole('checkbox').length).toBe(0)
  await user.click(fenced.getByRole('button', { name: 'Cancel' }))

  const plain = await edit('Example worker')
  expect(plain.queryAllByLabelText('IP allowlist').length).toBe(0)
  refusal = { ip_allowlist: 'Not a range.' }
  await user.click(plain.getByRole('button', { name: 'Save changes' }))
  expect(await plain.findByText('Not a range.')).toBeTruthy()
  // correcting it does not take the field away
  await user.type(plain.getByLabelText('IP allowlist'), '192.0.2.1/32')
  expect(plain.getByLabelText('IP allowlist')).toBeTruthy()
})

async function list(items: APIKey[], more: Partial<APIKeyListResponse> = {}) {
  globalThis.fetch = mock(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (method === 'GET')
        return Response.json({
          items,
          limit: 25,
          total_count: items.length,
          page_start: 0,
          ...more,
        })
      sent.push({ method, body: JSON.parse(String(init?.body)) })
      if (refusal)
        return Response.json(
          {
            type: 'about:blank',
            title: 'Invalid',
            status: 422,
            code: 'validation_failed',
            fields: refusal,
          },
          {
            status: 422,
            headers: { 'content-type': 'application/problem+json' },
          },
        )
      return Response.json(
        { api_key: makeKey(), secret: 'example_secret_value' },
        { status: 201 },
      )
    },
  ) as unknown as typeof fetch
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { staleTime: Infinity, retry: false } },
        })
      }
    >
      <TooltipProvider>
        <APICredentialsCard
          userId="user-1"
          csrfToken={() => 'csrf-token'}
          hasCsrfToken
          recentAuthVerified
          requestRecentAuth={mock()}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  )
  await waitFor(() =>
    expect(screen.queryAllByLabelText('Loading API keys').length).toBe(0),
  )
}

function makeKey(overrides: Partial<APIKey> = {}): APIKey {
  return {
    id: 'key-1',
    name: 'Example worker',
    key_id: 'example',
    key_prefix: 'example_key',
    actions: ['account:read'],
    status: 'active',
    availability: 'active',
    last_used_at: '2026-07-02T12:00:00Z',
    created_at: '2026-07-01T12:00:00Z',
    updated_at: '2026-07-01T12:00:00Z',
    ...overrides,
  }
}
