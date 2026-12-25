/** One sentence for each way that Google or GitHub can fail. */
const authErrorSentences: Record<string, string> = {
  email_not_verified:
    'Verify your email with Google or GitHub, then try again.',
  oauth_state_invalid:
    'It took too long, or began in another browser, so start again here.',
  oauth_identity_unavailable:
    'Google or GitHub did not give us what an account needs, so use another method.',
  oauth_identity_not_linked:
    'Sign in with an email code, then connect that Google or GitHub account in your account.',
  oauth_identity_already_linked:
    'That Google or GitHub account belongs to another account here, so use a different one.',
  oauth_provider_already_connected:
    'You have another Google or GitHub account connected already, so use that one or an email code.',
  recent_auth_required: 'Confirm that it is you, then try again.',
}

/** What to do next, by the API's code. */
export function authErrorSentence(code: string | undefined) {
  return (
    (code && authErrorSentences[code]) || 'Try again, or use another method.'
  )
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
