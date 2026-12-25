'use client'
import { TriangleAlert, RotateCw } from 'lucide-react'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import { getSession, setSession } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import { consumeAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'
import { authPostSuccessPath, authSuccessPath } from '@/lib/auth/routes'
import { formActionErrorMessage } from '@/lib/forms/problem'

type AuthCompleteStateProps = {
  auth: 'oauth' | 'oauth_connect'
}

export function AuthCompleteState({ auth }: AuthCompleteStateProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const hasRoutedRef = useRef(false)
  const sessionQuery = useQuery({
    queryKey: ['auth', 'complete', 'session', auth],
    queryFn: getSession,
    retry: false,
  })

  useEffect(() => {
    const session = sessionQuery.data

    if (!session || hasRoutedRef.current) {
      return
    }

    setSession(queryClient, session)

    hasRoutedRef.current = true
    const intent = consumeAuthReturnIntent(session.user?.id)
    router.replace(authCompleteRedirectPath(session, intent?.return_path))
  }, [auth, queryClient, router, sessionQuery.data])

  if (sessionQuery.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>Sign-in could not finish</AlertTitle>
        <AlertDescription>
          <p>{formActionErrorMessage(sessionQuery.error)}</p>
          <div className="acts">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sessionQuery.isFetching}
              onClick={() => void sessionQuery.refetch()}
            >
              <RotateCw aria-hidden="true" />
              {sessionQuery.isFetching ? 'Trying...' : 'Try again'}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <SessionBoundaryLink href={frontendPaths.auth}>
                Back to sign in
              </SessionBoundaryLink>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div role="status" aria-label="Finishing sign-in" className="bars">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  )
}

function authCompleteRedirectPath(
  session: SessionResponse,
  returnPath: string | undefined,
) {
  if (!session.authenticated || session.requires_onboarding) {
    return authSuccessPath(session)
  }

  return returnPath ?? authPostSuccessPath(session)
}
