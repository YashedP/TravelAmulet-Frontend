'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { AuthShell } from '@/components/auth/auth-shell'
import { useSaving } from '@/components/auth/saving'
import { Button } from '@/components/ui/button'
import { RouteError } from '@/components/route-state/route-error'
import { RouteLoading } from '@/components/route-state/route-loading'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import { peekFarewell } from '@/lib/auth/farewell'
import {
  authForTrips,
  authSuccessPath,
  clearRecentAuthDestination,
  noteAnswerToSave,
  peekRecentAuthDestination,
} from '@/lib/auth/routes'
import {
  markSaveAfterSignIn,
  takeSaveAfterSignIn,
} from '@/lib/auth/save-marker'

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
  // a trip's own page is one of the saved trips
  const trips = usePathname().startsWith(frontendPaths.appTrips)
  const session = sessionQuery.data
  const redirectPath = session
    ? sessionBoundaryRedirect(mode, session, { saving, trips })
    : null
  const signedIn = Boolean(
    session?.authenticated && !session.requires_onboarding,
  )
  // whether this page was open to somebody who was signed out
  const began = useRef(false)
  // whether this page was open to somebody who was signed in
  const wasIn = useRef(false)

  useEffect(() => {
    if (session && !session.authenticated) began.current = true
    if (signedIn) wasIn.current = true
  }, [session, signedIn])

  useEffect(() => {
    if (redirectPath) {
      if (saving && mode === 'guest' && began.current) {
        // a new account gives its name on a page of its own first
        if (signedIn) noteAnswerToSave(saving)
        else markSaveAfterSignIn(saving)
      }
      // that page's address could be anybody's, so it needs what was left here
      if (saving && mode === 'onboarding' && signedIn)
        if (takeSaveAfterSignIn(saving)) noteAnswerToSave(saving)
      // signing out and deleting the account lead home, where it is said
      const leaving = mode === 'protected' && wasIn.current && peekFarewell()
      router.replace(leaving ? frontendPaths.home : redirectPath)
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
          title="This page could not be loaded"
          subtitle="We could not check whether you are signed in. Try again in a moment."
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
        title={
          trips
            ? 'Your saved trips could not be loaded'
            : 'Your account could not be loaded'
        }
        description="We could not check whether you are signed in. Try again in a moment."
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
  {
    saving,
    trips = false,
  }: {
    /** The answer somebody is signing in to save. */
    saving?: string
    /** The page is one of the saved trips. */
    trips?: boolean
  } = {},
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
    return trips ? authForTrips() : frontendPaths.auth
  }

  return session.requires_onboarding ? frontendPaths.authOnboarding : null
}
