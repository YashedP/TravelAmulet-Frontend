import { describe, expect, test } from 'bun:test'

import { ApiProblemError } from '@/lib/api/problem'
import type { Subscription, SubscriptionStatus } from '@/lib/api/types'

import {
  billingActionErrorMessage,
  billingDateLabel,
  subscriptionStatusPresentation,
} from './billing-utils'

describe('subscriptionStatusPresentation', () => {
  const expected = {
    active: ['Active', 'active'],
    trialing: ['Trialing', 'queued'],
    past_due: ['Past due', 'missed'],
    incomplete: ['Incomplete', 'queued'],
    incomplete_expired: ['Incomplete expired', 'expired'],
    paused: ['Paused', 'paused'],
    unpaid: ['Unpaid', 'delivery_failed'],
    canceled: ['Canceled', 'canceled'],
  } as const satisfies Record<SubscriptionStatus, readonly [string, string]>

  for (const [status, [label, kind]] of Object.entries(expected)) {
    test(`formats ${status}`, () => {
      expect(subscriptionStatusPresentation(status)).toEqual({
        label,
        kind,
      })
    })
  }

  test('humanizes an unexpected runtime status', () => {
    expect(subscriptionStatusPresentation('provider_review')).toEqual({
      label: 'Provider Review',
      kind: 'queued',
    })
  })
})

describe('billingDateLabel', () => {
  test('gives scheduled cancellation precedence', () => {
    expect(
      billingDateLabel(
        subscriptionFixture({
          status: 'active',
          cancel_at_period_end: true,
        }),
      ),
    ).toBe('Access until: January 15, 2026')
  })

  test.each([
    ['active', 'Next billing date: January 15, 2026'],
    ['trialing', 'Trial ends: January 15, 2026'],
    ['canceled', 'Ended on: January 15, 2026'],
  ] as const)('formats %s dates', (status, expected) => {
    expect(billingDateLabel(subscriptionFixture({ status }))).toBe(expected)
  })

  test.each([
    'past_due',
    'incomplete',
    'incomplete_expired',
    'paused',
    'unpaid',
  ] as const)('omits misleading dates for %s', (status) => {
    expect(billingDateLabel(subscriptionFixture({ status }))).toBeUndefined()
  })
})

describe('billingActionErrorMessage', () => {
  test('explains how to resume or wait out a pending checkout', () => {
    expect(
      billingActionErrorMessage(
        problemError(
          'checkout_pending',
          'Complete or expire the existing Checkout session before choosing another plan.',
        ),
      ),
    ).toBe(
      'Another checkout is already pending. Re-select its plan and billing interval to continue it, or wait for it to expire before choosing a different option.',
    )
  })

  test('preserves unexpected backend problem details', () => {
    expect(
      billingActionErrorMessage(
        problemError('provider_failure', 'The provider is unavailable.'),
      ),
    ).toBe('The provider is unavailable.')
  })
})

function subscriptionFixture(
  overrides: Partial<Subscription> = {},
): Subscription {
  return {
    id: 'subscription-1',
    user_id: 'user-1',
    plan_id: 'pro',
    status: 'active',
    provider: 'stripe',
    current_period_end: '2026-01-15T12:00:00Z',
    cancel_at_period_end: false,
    created_at: '2025-01-15T12:00:00Z',
    updated_at: '2025-01-15T12:00:00Z',
    ...overrides,
  }
}

function problemError(code: string, detail: string) {
  return new ApiProblemError({
    type: 'about:blank',
    title: 'Billing action failed',
    status: 409,
    code,
    detail,
  })
}
