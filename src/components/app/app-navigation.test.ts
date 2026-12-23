import { describe, expect, test } from 'bun:test'

import { frontendPaths } from '@/config/paths'
import type { SessionResponse } from '@/lib/api/types'

import { visibleAppUserNavItems } from './app-navigation'

describe('authenticated user navigation', () => {
  test('shows billing only when the session enables it', () => {
    expect(
      visibleAppUserNavItems(sessionFixture(true)).map((item) => item.href),
    ).toContain(frontendPaths.appBilling)
    expect(
      visibleAppUserNavItems(sessionFixture(false)).map((item) => item.href),
    ).not.toContain(frontendPaths.appBilling)
  })
})

function sessionFixture(billingEnabled: boolean): SessionResponse {
  return {
    public_config: {
      billing_enabled: billingEnabled,
    },
  } as SessionResponse
}
