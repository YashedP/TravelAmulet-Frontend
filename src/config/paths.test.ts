import { describe, expect, test } from 'bun:test'

import { apiPaths, backendOwnedPaths } from './paths'

describe('backend API paths', () => {
  test('uses the version prefix without the removed /api segment', () => {
    const paths = [
      apiPaths.session.current,
      apiPaths.auth.emailChallenges,
      apiPaths.auth.emailChallengeVerify('challenge-1'),
      apiPaths.auth.password,
      apiPaths.auth.recentPassword,
      apiPaths.auth.recentEmailChallenges,
      apiPaths.auth.recentEmailChallengeVerify('challenge-1'),
      apiPaths.auth.recentOAuth('github'),
      apiPaths.auth.passwordResetEmailChallenges,
      apiPaths.auth.passwordResetEmailChallengeVerify('challenge-1'),
      apiPaths.auth.resetPassword,
      apiPaths.auth.onboarding,
      apiPaths.auth.logout,
      apiPaths.account.emailChallenges,
      apiPaths.account.emailChallengeVerify('challenge-1'),
      apiPaths.account.password,
      apiPaths.account.setPassword,
      apiPaths.account.avatar,
      apiPaths.account.delete,
      apiPaths.account.sessions,
      apiPaths.account.session('session-1'),
      apiPaths.account.apiKeys,
      apiPaths.account.apiKey('key-1'),
      apiPaths.account.signInMethods,
      apiPaths.account.oauthConnect('github'),
      apiPaths.account.oauthIdentity('github'),
      apiPaths.profile.name,
      apiPaths.goals.list,
      apiPaths.goals.detail('goal-1'),
      apiPaths.goals.completeEntry('goal-1', 1),
      apiPaths.goals.entry('goal-1', 1),
      apiPaths.billing.subscription,
      apiPaths.billing.checkout,
      apiPaths.billing.portal,
      apiPaths.content.docs,
      apiPaths.content.docsPage('getting-started'),
      apiPaths.content.legalPage('privacy'),
    ]

    expect(backendOwnedPaths.apiPrefix).toBe('/v1')
    expect(paths.every((path) => path.startsWith('/v1/'))).toBe(true)
    expect(paths.some((path) => path.startsWith('/api/'))).toBe(false)
  })
})
