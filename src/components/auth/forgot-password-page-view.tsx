'use client'

import { useState } from 'react'

import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import { useAuthPath } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'

export function ForgotPasswordPageView() {
  const authPath = useAuthPath()
  const [challengeEmail, setChallengeEmail] = useState<string>()

  return (
    <AuthShell
      title={challengeEmail ? 'Enter your reset code' : 'Forgot password?'}
      subtitle={
        challengeEmail
          ? `We sent an eight-character code to ${challengeEmail}.`
          : 'We’ll send a secure reset code to your email'
      }
    >
      <div className="entry-content">
        <ForgotPasswordForm onChallengeChange={setChallengeEmail} />

        {!challengeEmail && (
          <Button asChild variant="ghost">
            <SessionBoundaryLink href={authPath(frontendPaths.authPassword)}>
              Back to password sign in
            </SessionBoundaryLink>
          </Button>
        )}
      </div>
    </AuthShell>
  )
}
