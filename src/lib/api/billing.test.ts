import { afterEach, describe, expect, mock, test } from 'bun:test'

import { billingSubscriptionQueryOptions, createBillingPortal } from './billing'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('billing portal API', () => {
  test('creates a portal session with a CSRF-protected POST', async () => {
    const response = { url: 'https://billing.example.com/session' }
    const fetchMock = mock().mockResolvedValueOnce(
      Response.json(response, {
        status: 200,
      }),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await expect(createBillingPortal('csrf-token')).resolves.toEqual(response)

    const call = fetchMock.mock.calls[0]
    const init = call?.[1] as RequestInit
    const headers = new Headers(init.headers)

    expect(String(call?.[0]).endsWith('/v1/billing/portal')).toBe(true)
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(init.body).toBeUndefined()
    expect(headers.get('X-CSRF-Token')).toBe('csrf-token')
  })
})

describe('billing subscription query', () => {
  test('does not fetch when billing is disabled', () => {
    expect(
      billingSubscriptionQueryOptions('user-1', undefined, false).enabled,
    ).toBe(false)
    expect(
      billingSubscriptionQueryOptions('user-1', undefined, true).enabled,
    ).toBe(true)
  })
})
