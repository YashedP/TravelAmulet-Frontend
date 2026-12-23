import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import type { Goal, SessionResponse } from '@/lib/api/types'

import { GoalLimitAlert } from './goal-limit-alert'
import {
  goalLimitToastTitle,
  goalLimitUpgradeToastDescription,
} from './goal-utils'

describe('goal limit billing visibility', () => {
  test('uses neutral limit guidance when billing is disabled', () => {
    const session = sessionFixture(false)
    const markup = renderToStaticMarkup(
      <GoalLimitAlert goals={goalsFixture(3)} session={session} />,
    )

    expect(markup).toContain('Goal Limit Reached')
    expect(markup).toContain('Complete or delete an active goal')
    expect(markup).not.toContain('/app/billing')
    expect(markup).not.toContain('Upgrade')
    expect(markup).not.toContain('Pro')
    expect(markup).not.toContain('Enterprise')
    expect(goalLimitToastTitle(session)).toBe('Goal Limit Reached')
    expect(goalLimitUpgradeToastDescription(session)).toContain(
      'Complete or delete',
    )
  })

  test('preserves the upgrade path when billing is enabled', () => {
    const session = sessionFixture(true)
    const markup = renderToStaticMarkup(
      <GoalLimitAlert goals={goalsFixture(3)} session={session} />,
    )

    expect(markup).toContain('/app/billing')
    expect(markup).toContain('upgrade to Pro')
    expect(goalLimitToastTitle(session)).toBe('Upgrade Required')
  })
})

function sessionFixture(billingEnabled: boolean): SessionResponse {
  return {
    entitlements: {
      goal_limit: 3,
      can_export: false,
      priority_support: false,
    },
    public_config: {
      billing_enabled: billingEnabled,
    },
  } as SessionResponse
}

function goalsFixture(count: number): Goal[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `goal-${index}`,
    user_id: 'user-1',
    title: `Goal ${index}`,
    description: '',
    status: 'active',
    current_step: 0,
    created_at: '2026-07-01T12:00:00Z',
    updated_at: '2026-07-01T12:00:00Z',
  }))
}
