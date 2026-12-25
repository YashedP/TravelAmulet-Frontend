'use client'

import { AuthShell } from '@/components/auth/auth-shell'
import { useAuthPath } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { authErrorSentence } from '@/lib/auth/outcomes'

/** The page for a sign-in that failed: what happened, and one way on. */
export function AuthErrorState({ code }: { code?: string }) {
  const authPath = useAuthPath()
  return (
    <AuthShell title="Sign-in did not work">
      <p>{authErrorSentence(code)}</p>
      <Button asChild className="w-full">
        <SessionBoundaryLink href={authPath(frontendPaths.auth)}>
          Back to sign in
        </SessionBoundaryLink>
      </Button>
    </AuthShell>
  )
}
