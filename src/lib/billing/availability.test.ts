import { describe, expect, test } from 'bun:test'

import type { SessionResponse } from '@/lib/api/types'

import { isBillingEnabled } from './availability'

describe('billing availability', () => {
  test('requires an explicit enabled session flag', () => {
    expect(isBillingEnabled(sessionFixture(true))).toBe(true)
    expect(isBillingEnabled(sessionFixture(false))).toBe(false)
    expect(isBillingEnabled(null)).toBe(false)
    expect(isBillingEnabled(undefined)).toBe(false)
  })

  test('fails closed when an older runtime response omits the flag', () => {
    const session = {
      public_config: {},
    } as SessionResponse

    expect(isBillingEnabled(session)).toBe(false)
  })
})

function sessionFixture(billingEnabled: boolean): SessionResponse {
  return {
    public_config: {
      billing_enabled: billingEnabled,
    },
  } as SessionResponse
}
