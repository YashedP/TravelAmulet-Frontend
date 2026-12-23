import { afterEach, describe, expect, mock, test } from 'bun:test'

import {
  logout,
  startEmailChallenge,
  startPasswordResetChallenge,
  startRecentEmailChallenge,
  verifyEmailChallenge,
  verifyPasswordResetChallenge,
  verifyRecentEmailChallenge,
} from './auth'
import type { SessionResponse } from './types'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('email challenge API', () => {
  test('starts and verifies a sign-in challenge', async () => {
    const challenge = {
      status: 'accepted',
      challenge_id: 'challenge-1',
      expires_at: '2026-07-15T12:10:00Z',
    }
    const session = { authenticated: true } as SessionResponse
    const fetchMock = mock()
      .mockResolvedValueOnce(Response.json(challenge, { status: 202 }))
      .mockResolvedValueOnce(Response.json(session, { status: 200 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(
      startEmailChallenge({ email: 'user@example.com' }, 'csrf-token'),
    ).resolves.toEqual(challenge)
    await expect(
      verifyEmailChallenge('challenge-1', { code: 'ABCDEFGH' }, 'csrf-token'),
    ).resolves.toEqual(session)

    expectRequest(fetchMock.mock.calls[0], '/v1/auth/email-challenges', {
      email: 'user@example.com',
    })
    expectRequest(
      fetchMock.mock.calls[1],
      '/v1/auth/email-challenges/challenge-1/verify',
      { code: 'ABCDEFGH' },
    )
  })

  test('starts and verifies a recent-auth challenge', async () => {
    const challenge = {
      status: 'accepted',
      challenge_id: 'challenge-2',
      expires_at: '2026-07-15T12:10:00Z',
    }
    const fetchMock = mock()
      .mockResolvedValueOnce(Response.json(challenge, { status: 202 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(startRecentEmailChallenge('csrf-token')).resolves.toEqual(
      challenge,
    )
    await expect(
      verifyRecentEmailChallenge(
        'challenge-2',
        { code: 'JKMNPQRS' },
        'csrf-token',
      ),
    ).resolves.toBeUndefined()

    expectRequest(fetchMock.mock.calls[0], '/v1/auth/recent/email-challenges')
    expectRequest(
      fetchMock.mock.calls[1],
      '/v1/auth/recent/email-challenges/challenge-2/verify',
      { code: 'JKMNPQRS' },
    )
  })

  test('starts and verifies a password-reset challenge', async () => {
    const challenge = {
      status: 'accepted',
      challenge_id: 'challenge-3',
      expires_at: '2026-07-15T12:10:00Z',
    }
    const fetchMock = mock()
      .mockResolvedValueOnce(Response.json(challenge, { status: 202 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(
      startPasswordResetChallenge({ email: 'user@example.com' }, 'csrf-token'),
    ).resolves.toEqual(challenge)
    await expect(
      verifyPasswordResetChallenge(
        'challenge-3',
        { code: 'TVWXYZ23' },
        'csrf-token',
      ),
    ).resolves.toBeUndefined()

    expectRequest(
      fetchMock.mock.calls[0],
      '/v1/auth/password-reset/email-challenges',
      { email: 'user@example.com' },
    )
    expectRequest(
      fetchMock.mock.calls[1],
      '/v1/auth/password-reset/email-challenges/challenge-3/verify',
      { code: 'TVWXYZ23' },
    )
  })
})

describe('logout API', () => {
  test('surfaces a durable session-deletion failure', async () => {
    const fetchMock = mock().mockResolvedValueOnce(
      Response.json(
        {
          type: 'about:blank',
          title: 'Internal Server Error',
          status: 500,
          code: 'internal_error',
        },
        {
          status: 500,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(logout('csrf-token')).rejects.toMatchObject({
      code: 'internal_error',
      status: 500,
    })
    expectRequest(fetchMock.mock.calls[0], '/v1/auth/logout')
  })
})

function expectRequest(
  call: unknown[] | undefined,
  path: string,
  body?: Record<string, string>,
) {
  expect(String(call?.[0]).endsWith(path)).toBe(true)

  const init = call?.[1] as RequestInit
  const headers = new Headers(init.headers)
  expect(init.method).toBe('POST')
  expect(init.credentials).toBe('include')
  expect(headers.get('X-CSRF-Token')).toBe('csrf-token')

  if (body) {
    expect(JSON.parse(String(init.body))).toEqual(body)
    expect(headers.get('Content-Type')).toBe('application/json')
  } else {
    expect(init.body).toBeUndefined()
  }
}
