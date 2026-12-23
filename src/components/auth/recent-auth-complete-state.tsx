'use client'
import { TriangleAlert, Mail, RotateCw } from 'lucide-react'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import { getSession, setSession } from '@/lib/api/session'
import { consumeRecentAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'
import { withRecentAuthSuccess } from '@/lib/auth/outcomes'
import { formActionErrorMessage } from '@/lib/forms/problem'

type RecentAuthCompleteStateProps = {
  recentAuth?: string
  recentAuthError?: string
}

export function RecentAuthCompleteState({
  recentAuth,
  recentAuthError,
}: RecentAuthCompleteStateProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const hasRoutedRef = useRef(false)
  const sessionQuery = useQuery({
    queryKey: ['auth', 'recent_complete', 'session'],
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

    const intent = consumeRecentAuthReturnIntent(session.user?.id)
    if (recentAuthError) {
      router.replace(
        intent
          ? withRecentAuthError(intent.return_path, recentAuthError)
          : frontendPaths.appDashboard,
      )
      return
    }

    router.replace(
      recentAuth === 'oauth' && intent
        ? withRecentAuthSuccess(intent.return_path)
        : frontendPaths.appDashboard,
    )
  }, [queryClient, recentAuth, recentAuthError, router, sessionQuery.data])

  if (sessionQuery.isError) {
    return (
      <RecentAuthCompleteError
        description={formActionErrorMessage(sessionQuery.error)}
        retrying={sessionQuery.isFetching}
        onRetry={() => void sessionQuery.refetch()}
      />
    )
  }

  return (
    <div className="entry-content">
      <Alert>
        <Mail aria-hidden="true" />
        <AlertTitle>Finishing identity confirmation</AlertTitle>
        <AlertDescription>
          Checking your session and returning you to the right place...
        </AlertDescription>
      </Alert>
      <div aria-label="Finishing identity confirmation" className="bars">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  )
}

function RecentAuthCompleteError({
  description,
  retrying,
  onRetry,
}: {
  description: string
  retrying: boolean
  onRetry: () => void
}) {
  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>Identity confirmation could not finish</AlertTitle>
      <AlertDescription>
        <p>{description}</p>
        <div className="acts">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={retrying}
            onClick={onRetry}
          >
            <RotateCw aria-hidden="true" />
            {retrying ? 'Trying...' : 'Try again'}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <SessionBoundaryLink href={frontendPaths.appSettings}>
              Back to settings
            </SessionBoundaryLink>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}

function withRecentAuthError(path: string, code: string) {
  const [pathname, query = ''] = path.split('?')
  const searchParams = new URLSearchParams(query)
  searchParams.set('recent_auth_error', code)

  const queryString = searchParams.toString()

  return queryString ? `${pathname}?${queryString}` : pathname
}
