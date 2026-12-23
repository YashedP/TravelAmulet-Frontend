import { afterEach, describe, expect, test } from 'bun:test'

import type { SessionResponse } from '@/lib/api/types'

import {
  parsePurchaseIntentCookie,
  parsePurchaseSelection,
  purchaseAuthPath,
  purchaseBillingPath,
  readPurchaseIntent,
  writePurchaseIntent,
} from './purchase-intent'
import {
  authPostSuccessPath,
  clearRecentAuthDestination,
  peekRecentAuthDestination,
} from './routes'

const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

afterEach(() => {
  restoreGlobal('document', originalDocument)
  restoreGlobal('window', originalWindow)
})

describe('purchase intent', () => {
  test('accepts only backend-supported plans and intervals', () => {
    expect(parsePurchaseSelection('pro', 'monthly')).toEqual({
      plan: 'pro',
      interval: 'monthly',
    })
    expect(parsePurchaseSelection('enterprise', 'yearly')).toEqual({
      plan: 'enterprise',
      interval: 'yearly',
    })
    expect(parsePurchaseSelection('free', 'monthly')).toBeUndefined()
    expect(parsePurchaseSelection('pro', 'weekly')).toBeUndefined()
  })

  test('builds validated auth and billing paths', () => {
    const selection = { plan: 'pro', interval: 'yearly' } as const

    expect(purchaseAuthPath(selection)).toBe('/auth?plan=pro&interval=yearly')
    expect(purchaseBillingPath(selection)).toBe(
      '/app/billing?plan=pro&interval=yearly',
    )
  })

  test('rejects malformed cookie values', () => {
    expect(parsePurchaseIntentCookie('%7Bbad-json')).toBeUndefined()
    expect(
      parsePurchaseIntentCookie(
        encodeURIComponent(
          JSON.stringify({
            plan: 'free',
            interval: 'monthly',
            expires_at: Date.now() + 60_000,
          }),
        ),
      ),
    ).toBeUndefined()
  })

  test('preserves intent through onboarding and consumes it after auth', () => {
    installCookieDocument()
    writePurchaseIntent({ plan: 'enterprise', interval: 'monthly' })

    expect(authPostSuccessPath(sessionFixture(true))).toBe('/auth/onboarding')
    expect(readPurchaseIntent()).toMatchObject({
      plan: 'enterprise',
      interval: 'monthly',
    })
    expect(authPostSuccessPath(sessionFixture(false))).toBe(
      '/app/billing?plan=enterprise&interval=monthly',
    )
    expect(readPurchaseIntent()).toBeUndefined()
  })

  test('clears a stale intent and routes to the dashboard when billing is disabled', () => {
    installCookieDocument()
    writePurchaseIntent({ plan: 'pro', interval: 'yearly' })

    expect(authPostSuccessPath(sessionFixture(false, false))).toBe(
      '/app/dashboard',
    )
    expect(readPurchaseIntent()).toBeUndefined()
  })
})

function installCookieDocument() {
  let cookie = ''

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { protocol: 'http:' } },
  })
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value.includes('Max-Age=0') ? '' : (value.split(';')[0] ?? '')
      },
    },
  })
}

function restoreGlobal(
  name: 'document' | 'window',
  descriptor: PropertyDescriptor | undefined,
) {
  if (descriptor) {
    Object.defineProperty(globalThis, name, descriptor)
  } else {
    Reflect.deleteProperty(globalThis, name)
  }
}

function sessionFixture(
  requiresOnboarding: boolean,
  billingEnabled = true,
): SessionResponse {
  return {
    authenticated: true,
    requires_onboarding: requiresOnboarding,
    public_config: {
      billing_enabled: billingEnabled,
    },
  } as SessionResponse
}

describe('the destination a sign-in chose', () => {
  test('the guest boundary follows it briefly, then forgets it', () => {
    installCookieDocument()
    writePurchaseIntent({ plan: 'pro', interval: 'yearly' })
    const path = authPostSuccessPath(sessionFixture(false))
    expect(path).toBe('/app/billing?plan=pro&interval=yearly')
    expect(peekRecentAuthDestination()).toBe(path)
    expect(peekRecentAuthDestination(Date.now() + 10_001)).toBeNull()
    clearRecentAuthDestination()
    expect(peekRecentAuthDestination()).toBeNull()
  })
})
