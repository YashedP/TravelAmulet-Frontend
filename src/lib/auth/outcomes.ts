export type AuthErrorCopy = {
  title: string
  description: string
}

const authErrorCopy: Record<string, AuthErrorCopy> = {
  session_failed: {
    title: 'Session could not be created',
    description:
      'Try again. If the problem continues, use another sign-in method.',
  },
  email_not_verified: {
    title: 'Provider email is not verified',
    description:
      'Your provider email must be verified before you can continue. Verify it with your provider, then try again.',
  },
  oauth_start_failed: {
    title: 'Provider sign-in could not start',
    description: 'Try again or use another sign-in method.',
  },
  oauth_state_invalid: {
    title: 'Provider sign-in expired',
    description: 'Start provider sign-in again from this device.',
  },
  oauth_exchange_failed: {
    title: 'Provider sign-in failed',
    description: 'Try again or use another sign-in method.',
  },
  oauth_identity_unavailable: {
    title: 'Provider account unavailable',
    description:
      'We could not read the required account information from your provider. Try again or use another sign-in method.',
  },
  oauth_identity_not_linked: {
    title: 'Sign-in method is not connected',
    description:
      'That provider account is not connected to an existing account. Sign in with email or password, then connect it from settings.',
  },
  oauth_identity_already_linked: {
    title: 'Provider account is already linked',
    description:
      'That provider account is already connected to another account. Use a different provider account or continue with email.',
  },
  oauth_provider_already_connected: {
    title: 'Provider is already connected',
    description:
      'That provider is already connected to this account. Continue with email or choose another sign-in method.',
  },
  recent_auth_required: {
    title: 'Confirm your identity',
    description: 'Confirm your identity before continuing.',
  },
  oauth_session_failed: {
    title: 'Session could not be updated',
    description: 'Try again or use another sign-in method.',
  },
  oauth_failed: {
    title: 'Provider sign-in failed',
    description: 'Try again or use another sign-in method.',
  },
}

export function authErrorCopyFor(code: string | undefined) {
  return code ? authErrorCopy[code] : undefined
}

export function isAuthCompleteResult(
  value: string | undefined,
): value is 'oauth' | 'oauth_connect' {
  return value === 'oauth' || value === 'oauth_connect'
}

export function withRecentAuthSuccess(path: string) {
  const [pathname, query = ''] = path.split('?')
  const searchParams = new URLSearchParams(query)
  searchParams.set('recent_auth', 'oauth')

  const queryString = searchParams.toString()

  return queryString ? `${pathname}?${queryString}` : pathname
}
