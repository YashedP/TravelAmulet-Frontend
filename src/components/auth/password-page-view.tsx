'use client'

import { AuthShell } from '@/components/auth/auth-shell'
import { OAuthButtons } from '@/components/auth/oauth-buttons'
import { PasswordLoginForm } from '@/components/auth/password-login-form'
import { useAuthPath, useSignInTitle } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'

export function PasswordPageView() {
  const title = useSignInTitle()
  const authPath = useAuthPath()
  const { data: session } = useSessionQuery()

  if (!session) {
    return null
  }

  return (
    <AuthShell title={title} subtitle="With your email and password">
      <FieldGroup>
        <PasswordLoginForm />
        {session.public_config.google_oauth_enabled ||
        session.public_config.github_oauth_enabled ? (
          <p className="or">or</p>
        ) : null}
        <OAuthButtons publicConfig={session.public_config} />
        <Button asChild variant="ghost" className="w-full">
          <SessionBoundaryLink href={authPath(frontendPaths.auth)}>
            Continue with Email
          </SessionBoundaryLink>
        </Button>
      </FieldGroup>
    </AuthShell>
  )
}
