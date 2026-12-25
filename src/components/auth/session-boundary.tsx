'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'

import { AuthShell } from '@/components/auth/auth-shell'
import { useSaving } from '@/components/auth/saving'
import { Button } from '@/components/ui/button'
import { RouteError } from '@/components/route-state/route-error'
import { RouteLoading } from '@/components/route-state/route-loading'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import {
  authSuccessPath,
  clearRecentAuthDestination,
  noteAnswerToSave,
  peekRecentAuthDestination,
} from '@/lib/auth/routes'

export type SessionBoundaryMode = 'guest' | 'onboarding' | 'protected'

type SessionBoundaryProps = {
  children: ReactNode
  loadingLabel: string
  mode: SessionBoundaryMode
}

export function SessionBoundary({
  children,
  loadingLabel,
  mode,
}: SessionBoundaryProps) {
  const router = useRouter()
  const sessionQuery = useSessionQuery()
  const saving = useSaving()
  const session = sessionQuery.data
  const redirectPath = session
    ? sessionBoundaryRedirect(mode, session, saving)
    : null
  const signedIn = Boolean(
    session?.authenticated && !session.requires_onboarding,
  )
  // whether signing in was still to be done while this page was open
  const began = useRef(false)

  useEffect(() => {
    if (session && !signedIn) began.current = true
  }, [session, signedIn])

  useEffect(() => {
    if (redirectPath) {
      if (saving && signedIn && began.current) noteAnswerToSave(saving)
      router.replace(redirectPath)
      if (mode === 'guest') clearRecentAuthDestination()
    }
  }, [mode, redirectPath, router, saving, signedIn])

  if (sessionQuery.isPending || redirectPath) {
    return <RouteLoading label={loadingLabel} />
  }

  if (!sessionQuery.data) {
    if (mode !== 'protected')
      return (
        <AuthShell
          title="Session check failed"
          subtitle="Your session could not be checked. Please try again."
        >
          <Button
            type="button"
            onClick={() => {
              void sessionQuery.refetch()
            }}
          >
            Try again
          </Button>
        </AuthShell>
      )
    return (
      <RouteError
        title="Session check failed"
        description="Your session could not be checked. Please try again."
        retry={() => {
          void sessionQuery.refetch()
        }}
      />
    )
  }

  return children
}

export function sessionBoundaryRedirect(
  mode: SessionBoundaryMode,
  session: SessionResponse,
  /** The answer somebody is signing in to save. */
  saving?: string,
) {
  if (mode === 'guest') {
    if (!session.authenticated) {
      return null
    }

    return session.requires_onboarding
      ? authSuccessPath(session, saving)
      : (peekRecentAuthDestination() ?? authSuccessPath(session, saving))
  }

  if (mode === 'onboarding') {
    return session.authenticated && session.requires_onboarding
      ? null
      : authSuccessPath(session, saving)
  }

  if (!session.authenticated) {
    return frontendPaths.auth
  }

  return session.requires_onboarding ? frontendPaths.authOnboarding : null
}
