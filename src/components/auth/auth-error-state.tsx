'use client'

import { useEffect } from 'react'

import { AuthShell } from '@/components/auth/auth-shell'
import { useAuthPath } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { authErrorSentence } from '@/lib/auth/outcomes'
import { markSaveAfterSignIn } from '@/lib/auth/save-marker'

/** The page for a sign-in that failed: what happened, and one way on. */
export function AuthErrorState({ code }: { code?: string }) {
  const authPath = useAuthPath()
  // that sign-in is over, and another one starts with a press of its own
  useEffect(() => markSaveAfterSignIn(undefined), [])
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
