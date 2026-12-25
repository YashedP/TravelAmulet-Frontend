'use client'

import { useState } from 'react'

import { AuthShell } from '@/components/auth/auth-shell'
import { EmailCodeAuthForm } from '@/components/auth/email-code-auth-form'
import { NewAccounts } from '@/components/auth/new-accounts'
import { OAuthButtons } from '@/components/auth/oauth-buttons'
import { useAuthPath, useSignInTitle } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'

export function AuthPageView() {
  const title = useSignInTitle()
  const authPath = useAuthPath()
  const [challengeEmail, setChallengeEmail] = useState<string>()
  const { data: session } = useSessionQuery()

  if (!session) {
    return null
  }

  return (
    <AuthShell
      title={challengeEmail ? 'Enter your code' : title}
      subtitle={
        challengeEmail
          ? `We sent an eight-character code to ${challengeEmail}.`
          : undefined
      }
    >
      <FieldGroup>
        {!challengeEmail && (
          <>
            <OAuthButtons publicConfig={session.public_config} />
            {session.public_config.google_oauth_enabled ||
            session.public_config.github_oauth_enabled ? (
              <p className="or">or</p>
            ) : null}
          </>
        )}
        <EmailCodeAuthForm onChallengeChange={setChallengeEmail} />
        {!challengeEmail ? (
          <>
            <NewAccounts publicConfig={session.public_config} />
            <Button asChild variant="ghost" className="w-full">
              <SessionBoundaryLink href={authPath(frontendPaths.authPassword)}>
                Sign in with password instead
              </SessionBoundaryLink>
            </Button>
          </>
        ) : null}
      </FieldGroup>
    </AuthShell>
  )
}
