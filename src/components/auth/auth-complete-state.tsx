'use client'
import { TriangleAlert, Check, RotateCw } from 'lucide-react'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { AuthErrorState } from '@/components/auth/auth-error-state'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import { getSession, setSession } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import { consumeAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'
import { isAuthCompleteResult } from '@/lib/auth/outcomes'
import { authPostSuccessPath, authSuccessPath } from '@/lib/auth/routes'
import { formActionErrorMessage } from '@/lib/forms/problem'

type AuthCompleteStateProps = {
  auth?: string
  authError?: string
}

export function AuthCompleteState({ auth, authError }: AuthCompleteStateProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const hasRoutedRef = useRef(false)
  const hasValidResult = isAuthCompleteResult(auth)
  const sessionQuery = useQuery({
    queryKey: ['auth', 'complete', 'session', auth ?? 'unknown'],
    queryFn: getSession,
    enabled: !authError && hasValidResult,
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

  if (authError) {
    return <AuthErrorState code={authError} />
  }

  if (!hasValidResult) {
    return <AuthErrorState />
  }

  if (sessionQuery.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>Authentication could not finish</AlertTitle>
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
    <div className="entry-content">
      <Alert>
        <Check aria-hidden="true" />
        <AlertTitle>Finishing authentication</AlertTitle>
        <AlertDescription>
          Checking your session and taking you to the right place...
        </AlertDescription>
      </Alert>
      <div aria-label="Finishing authentication" className="bars">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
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
