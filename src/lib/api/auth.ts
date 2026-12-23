import { apiPaths, backendOwnedPaths } from '@/config/paths'

import { apiEmpty, apiJson, buildApiBrowserUrl } from './client'
import type {
  EmailChallengeResponse,
  EmailCodeVerifyRequest,
  EmailRequest,
  OnboardingRequest,
  PasswordLoginRequest,
  OAuthConnectStartResponse,
  OAuthProvider,
  RecentAuthPasswordRequest,
  ResetPasswordRequest,
  SessionResponse,
} from './types'

type CsrfTokenSource =
  | string
  | null
  | undefined
  | (() => string | null | undefined | Promise<string | null | undefined>)

type AuthRequestOptions = {
  signal?: AbortSignal
}

export const authApiPaths = apiPaths.auth

export const oauthStartPaths = {
  google: buildApiBrowserUrl(backendOwnedPaths.googleOAuthStart),
  github: buildApiBrowserUrl(backendOwnedPaths.githubOAuthStart),
} as const

export const oauthCallbackPaths = {
  google: backendOwnedPaths.googleOAuthCallback,
  github: backendOwnedPaths.githubOAuthCallback,
} as const

export function startEmailChallenge(
  body: EmailRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<EmailChallengeResponse, EmailRequest>(
    apiPaths.auth.emailChallenges,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function verifyEmailChallenge(
  id: string,
  body: EmailCodeVerifyRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<SessionResponse, EmailCodeVerifyRequest>(
    apiPaths.auth.emailChallengeVerify(id),
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function startRecentEmailChallenge(
  csrfToken: CsrfTokenSource,
  options: AuthRequestOptions = {},
) {
  return apiEmpty<EmailChallengeResponse>(apiPaths.auth.recentEmailChallenges, {
    method: 'POST',
    csrfToken,
    signal: options.signal,
  })
}

export function verifyRecentEmailChallenge(
  id: string,
  body: EmailCodeVerifyRequest,
  csrfToken: CsrfTokenSource,
  options: AuthRequestOptions = {},
) {
  return apiEmpty<void, EmailCodeVerifyRequest>(
    apiPaths.auth.recentEmailChallengeVerify(id),
    {
      method: 'POST',
      body,
      csrfToken,
      signal: options.signal,
    },
  )
}

export function signInWithPassword(
  body: PasswordLoginRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<SessionResponse, PasswordLoginRequest>(
    apiPaths.auth.password,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function confirmRecentAuthWithPassword(
  body: RecentAuthPasswordRequest,
  csrfToken: CsrfTokenSource,
  options: AuthRequestOptions = {},
) {
  return apiEmpty(apiPaths.auth.recentPassword, {
    method: 'POST',
    body,
    csrfToken,
    signal: options.signal,
  })
}

export function startRecentAuthOAuth(
  provider: OAuthProvider,
  csrfToken: CsrfTokenSource,
  options: AuthRequestOptions = {},
) {
  return apiEmpty<OAuthConnectStartResponse>(
    apiPaths.auth.recentOAuth(provider),
    {
      method: 'POST',
      csrfToken,
      signal: options.signal,
    },
  )
}

export function startPasswordResetChallenge(
  body: EmailRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<EmailChallengeResponse, EmailRequest>(
    apiPaths.auth.passwordResetEmailChallenges,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function verifyPasswordResetChallenge(
  id: string,
  body: EmailCodeVerifyRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty<void, EmailCodeVerifyRequest>(
    apiPaths.auth.passwordResetEmailChallengeVerify(id),
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function resetPassword(
  body: ResetPasswordRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<SessionResponse, ResetPasswordRequest>(
    apiPaths.auth.resetPassword,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function completeOnboarding(
  body: OnboardingRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty(apiPaths.auth.onboarding, {
    method: 'POST',
    body,
    csrfToken,
  })
}

export function logout(csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.auth.logout, {
    method: 'POST',
    csrfToken,
  })
}

/**
 * Exchanges the HttpOnly refresh cookie for new auth cookies. The browser
 * never sees either credential; callers should go through the shared
 * `refreshSessionCredentials` coordinator instead of calling this directly.
 */
export function postSessionRefresh(csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.auth.refresh, {
    method: 'POST',
    csrfToken,
  })
}
