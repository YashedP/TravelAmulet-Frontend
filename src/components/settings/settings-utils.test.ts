import { describe, expect, test } from 'bun:test'

import { ApiProblemError } from '@/lib/api/problem'

import {
  accountDeletionBlocker,
  accountDeletionBlockerPresentation,
} from './settings-utils'

describe('accountDeletionBlocker', () => {
  test.each([
    ['active_subscription', 'active_subscription'],
    ['checkout_pending', 'checkout_pending'],
  ] as const)('classifies %s', (code, expected) => {
    expect(accountDeletionBlocker(problemError(code))).toBe(expected)
  })

  test('ignores unrelated conflicts', () => {
    expect(accountDeletionBlocker(problemError('profile_conflict'))).toBe(
      undefined,
    )
  })

  test('omits billing guidance when billing is disabled', () => {
    expect(
      accountDeletionBlockerPresentation('active_subscription', false),
    ).toEqual({
      message:
        'Account deletion is temporarily blocked. Contact support for help.',
      showBillingLink: false,
    })
  })

  test('preserves billing guidance when billing is enabled', () => {
    expect(
      accountDeletionBlockerPresentation('checkout_pending', true),
    ).toEqual({
      message:
        'Complete or let the pending checkout expire before deleting your account.',
      showBillingLink: true,
    })
  })
})

function problemError(code: string) {
  return new ApiProblemError({
    type: 'about:blank',
    title: 'Account deletion blocked',
    status: 409,
    code,
  })
}
