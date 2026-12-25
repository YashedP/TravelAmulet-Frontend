import type { SessionPublicConfig } from '@/lib/api/types'

/** How an account begins, by the ways that are on. A password never makes one. */
export function NewAccounts({
  publicConfig: { google_oauth_enabled, github_oauth_enabled, email_enabled },
}: {
  publicConfig: SessionPublicConfig
}) {
  const provider = google_oauth_enabled || github_oauth_enabled
  const names = [
    google_oauth_enabled && 'Google',
    github_oauth_enabled && 'GitHub',
  ].filter(Boolean)
  return (
    <p className="small">
      {!provider
        ? 'New here? The code also creates your account.'
        : email_enabled
          ? 'New here? Each of these also creates your account.'
          : `New here? Continuing with ${names.join(' or ')} also creates your account.`}
    </p>
  )
}
