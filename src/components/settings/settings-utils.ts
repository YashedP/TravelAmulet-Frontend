import { hasProblemCode } from '@/lib/api/problem'
import type { OAuthProvider, SessionResponse } from '@/lib/api/types'

export const avatarAccept = 'image/jpeg,image/jpg,image/png,image/webp'
export const avatarMaxBytes = 5 * 1024 * 1024

export function isRecentAuthRequired(error: unknown) {
  return hasProblemCode(error, 'recent_auth_required')
}

export type AccountDeletionBlocker = 'active_subscription' | 'checkout_pending'

export function accountDeletionBlocker(
  error: unknown,
): AccountDeletionBlocker | undefined {
  if (hasProblemCode(error, 'active_subscription')) {
    return 'active_subscription'
  }

  if (hasProblemCode(error, 'checkout_pending')) {
    return 'checkout_pending'
  }

  return undefined
}

export function accountDeletionBlockerPresentation(
  blocker: AccountDeletionBlocker,
  billingEnabled: boolean,
) {
  if (!billingEnabled) {
    return {
      message:
        'Account deletion is temporarily blocked. Contact support for help.',
      showBillingLink: false,
    }
  }

  return {
    message:
      blocker === 'active_subscription'
        ? 'Cancel your paid subscription before deleting your account.'
        : 'Complete or let the pending checkout expire before deleting your account.',
    showBillingLink: true,
  }
}

export function providerLabel(provider: OAuthProvider) {
  const labels: Record<OAuthProvider, string> = {
    github: 'GitHub',
    google: 'Google',
  }

  return labels[provider]
}

export function configuredOAuthProviders(session: SessionResponse) {
  return [
    session.public_config.google_oauth_enabled ? 'google' : undefined,
    session.public_config.github_oauth_enabled ? 'github' : undefined,
  ].filter((provider): provider is OAuthProvider => Boolean(provider))
}

export function validateAvatarFile(file: File) {
  if (file.size > avatarMaxBytes) {
    return 'Avatar must be 5MB or smaller.'
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Choose a JPEG, PNG, or WebP image.'
  }

  return undefined
}
