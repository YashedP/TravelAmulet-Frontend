import { describe, expect, test } from 'bun:test'

import { ApiProblemError } from '@/lib/api/problem'

import {
  goalCreationConflictMessage,
  isGoalCreationConflict,
} from './goal-create-utils'

describe('goal creation conflict', () => {
  test('recognizes the backend conflict code and provides retry guidance', () => {
    const error = new ApiProblemError({
      type: 'about:blank',
      title: 'Goal creation conflict',
      status: 409,
      detail: 'Retry the request.',
      code: 'goal_creation_conflict',
    })

    expect(isGoalCreationConflict(error)).toBe(true)
    expect(goalCreationConflictMessage).toContain('try again')
  })

  test('does not classify unrelated problems as conflicts', () => {
    const error = new ApiProblemError({
      type: 'about:blank',
      title: 'Goal limit reached',
      status: 422,
      code: 'goal_limit_reached',
    })

    expect(isGoalCreationConflict(error)).toBe(false)
  })
})
