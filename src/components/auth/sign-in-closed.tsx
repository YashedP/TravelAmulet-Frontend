'use client'

import Link from 'next/link'

import { AuthShell } from '@/components/auth/auth-shell'
import { NewAccounts } from '@/components/auth/new-accounts'
import { OAuthButtons } from '@/components/auth/oauth-buttons'
import { useSignInTitle } from '@/components/auth/saving'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'

/**
 * Sign-in while the API cannot send email. New accounts start with an emailed
 * code, so without one only Google and GitHub can work, when they are on.
 */
export function SignInClosed() {
  const title = useSignInTitle()
  const { data: session } = useSessionQuery()
  if (!session) return null
  const { google_oauth_enabled: google, github_oauth_enabled: github } =
    session.public_config
  if (google || github)
    return (
      <AuthShell title={title}>
        <FieldGroup>
          <OAuthButtons publicConfig={session.public_config} />
          <NewAccounts publicConfig={session.public_config} />
          <p className="small">Sign-in by email is not available yet.</p>
        </FieldGroup>
      </AuthShell>
    )
  return (
    <AuthShell title="Sign-in is not open yet" notice>
      <p>
        We cannot send sign-in codes by email yet, so there are no accounts and
        trips cannot be saved. Everything else works without an account.
      </p>
      <Button asChild className="mt-6">
        <Link href={frontendPaths.home}>Ask a question</Link>
      </Button>
    </AuthShell>
  )
}
