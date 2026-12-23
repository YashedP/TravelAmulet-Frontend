import { hasProblemCode } from '@/lib/api/problem'
import type { OAuthProvider, SessionResponse } from '@/lib/api/types'

export const avatarAccept = 'image/jpeg,image/jpg,image/png,image/webp'
export const avatarMaxBytes = 5 * 1024 * 1024

export function isRecentAuthRequired(error: unknown) {
  return hasProblemCode(error, 'recent_auth_required')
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
