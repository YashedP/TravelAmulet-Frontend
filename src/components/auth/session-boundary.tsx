'use client'

import { useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'

import { AuthShell } from '@/components/auth/auth-shell'
import { Button } from '@/components/ui/button'
import { RouteError } from '@/components/route-state/route-error'
import { RouteLoading } from '@/components/route-state/route-loading'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import {
  clearRecentAuthDestination,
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
  const redirectPath = sessionQuery.data
    ? sessionBoundaryRedirect(mode, sessionQuery.data)
    : null

  useEffect(() => {
    if (redirectPath) {
      router.replace(redirectPath)
      if (mode === 'guest') clearRecentAuthDestination()
    }
  }, [mode, redirectPath, router])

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
) {
  if (mode === 'guest') {
    if (!session.authenticated) {
      return null
    }

    return session.requires_onboarding
      ? frontendPaths.authOnboarding
      : (peekRecentAuthDestination() ?? frontendPaths.appDashboard)
  }

  if (!session.authenticated) {
    return frontendPaths.auth
  }

  if (mode === 'onboarding') {
    return session.requires_onboarding ? null : frontendPaths.appDashboard
  }

  return session.requires_onboarding ? frontendPaths.authOnboarding : null
}
