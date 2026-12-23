import { describe, expect, test } from 'bun:test'

import {
  authErrorCopyFor,
  isAuthCompleteResult,
  withRecentAuthSuccess,
} from './outcomes'

describe('auth outcomes', () => {
  test('describes an OAuth state failure', () => {
    expect(authErrorCopyFor('oauth_state_invalid')).toEqual({
      title: 'Provider sign-in expired',
      description: 'Start provider sign-in again from this device.',
    })
  })

  test('accepts only OAuth completion results', () => {
    expect(isAuthCompleteResult('oauth')).toBe(true)
    expect(isAuthCompleteResult('oauth_connect')).toBe(true)
    expect(isAuthCompleteResult('unexpected')).toBe(false)
    expect(isAuthCompleteResult(undefined)).toBe(false)
  })

  test('marks a validated recent-auth return path for resubmission', () => {
    expect(withRecentAuthSuccess('/app/settings?tab=api-credentials')).toBe(
      '/app/settings?tab=api-credentials&recent_auth=oauth',
    )
  })
})
