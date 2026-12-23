import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'

import {
  accountQueryKeys,
  listAPIKeys,
  patchSignInMethodsEmail,
  startAccountEmailChallenge,
  verifyAccountEmailChallenge,
} from './account'
import type { SignInMethodsResponse, User } from './types'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('account email challenge API', () => {
  test('starts and verifies an email-change challenge', async () => {
    const challenge = {
      status: 'accepted',
      challenge_id: 'challenge-4',
      expires_at: '2026-07-15T12:10:00Z',
    }
    const user: User = {
      id: 'user-1',
      email: 'new@example.com',
      created_at: '2026-06-01T12:00:00Z',
      has_password: true,
    }
    const fetchMock = mock()
      .mockResolvedValueOnce(Response.json(challenge, { status: 202 }))
      .mockResolvedValueOnce(Response.json(user, { status: 200 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(
      startAccountEmailChallenge({ email: 'new@example.com' }, 'csrf-token'),
    ).resolves.toEqual(challenge)
    await expect(
      verifyAccountEmailChallenge(
        'challenge-4',
        { code: 'ABCDEFGH' },
        'csrf-token',
      ),
    ).resolves.toEqual(user)

    expectRequest(fetchMock.mock.calls[0], '/v1/account/email-challenges', {
      email: 'new@example.com',
    })
    expectRequest(
      fetchMock.mock.calls[1],
      '/v1/account/email-challenges/challenge-4/verify',
      { code: 'ABCDEFGH' },
    )
  })

  test('patches the cached email-code destination immediately', () => {
    const queryClient = new QueryClient()
    const methods: SignInMethodsResponse = {
      password: { enabled: true },
      email_code: { email: 'old@example.com' },
      oauth_identities: [],
    }
    queryClient.setQueryData(accountQueryKeys.signInMethods('user-1'), methods)

    patchSignInMethodsEmail(queryClient, 'user-1', 'new@example.com')

    expect(
      queryClient.getQueryData<SignInMethodsResponse>(
        accountQueryKeys.signInMethods('user-1'),
      )?.email_code.email,
    ).toBe('new@example.com')
  })
})

describe('API credential listing', () => {
  test('sends the server-driven view and normalizes cursor metadata', async () => {
    const fetchMock = mock().mockResolvedValueOnce(
      Response.json({
        items: null,
        limit: 50,
        total_count: 0,
        page_start: 0,
        next_cursor: '',
        previous_cursor: '',
      }),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(
      listAPIKeys({
        availability: 'expired',
        search: ' reporting ',
        sort: 'name',
        direction: 'asc',
        limit: 50,
        cursor: 'opaque',
      }),
    ).resolves.toEqual({
      items: [],
      limit: 50,
      total_count: 0,
      page_start: 0,
      next_cursor: undefined,
      previous_cursor: undefined,
    })

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(url.pathname).toBe('/v1/account/api-keys')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      availability: 'expired',
      sort: 'name',
      direction: 'asc',
      limit: '50',
      search: 'reporting',
      cursor: 'opaque',
    })
  })
})

function expectRequest(
  call: unknown[] | undefined,
  path: string,
  body: Record<string, string>,
) {
  expect(String(call?.[0]).endsWith(path)).toBe(true)

  const init = call?.[1] as RequestInit
  const headers = new Headers(init.headers)
  expect(init.method).toBe('POST')
  expect(init.credentials).toBe('include')
  expect(headers.get('X-CSRF-Token')).toBe('csrf-token')
  expect(headers.get('Content-Type')).toBe('application/json')
  expect(JSON.parse(String(init.body))).toEqual(body)
}
