import { describe, expect, test } from 'bun:test'

import {
  authErrorSentence,
  isAuthCompleteResult,
  withRecentAuthSuccess,
} from './outcomes'

describe('auth outcomes', () => {
  test('describes an OAuth state failure', () => {
    expect(authErrorSentence('oauth_state_invalid')).toContain('start again')
    expect(authErrorSentence('something_new')).toBe(
      'Try again, or use another method.',
    )
    expect(authErrorSentence(undefined)).toBe(
      'Try again, or use another method.',
    )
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
