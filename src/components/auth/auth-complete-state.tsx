'use client'
import { TriangleAlert, RotateCw } from 'lucide-react'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { useAuthPath, useSaving } from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import { getSession, setSession } from '@/lib/api/session'
import { consumeAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'
import {
  authPostSuccessPath,
  authSuccessPath,
  noteAnswerToSave,
} from '@/lib/auth/routes'
import {
  markSaveAfterSignIn,
  takeSaveAfterSignIn,
} from '@/lib/auth/save-marker'
import { formActionErrorMessage } from '@/lib/forms/problem'

type AuthCompleteStateProps = {
  auth: 'oauth' | 'oauth_connect'
}

export function AuthCompleteState({ auth }: AuthCompleteStateProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const saving = useSaving()
  const authPath = useAuthPath()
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
    const began = takeSaveAfterSignIn(saving)
    const intent = consumeAuthReturnIntent(session.user?.id)
    if (session.authenticated && session.requires_onboarding) {
      // the answer is saved when the name is given, so the proof goes along
      if (began) markSaveAfterSignIn(saving)
      router.replace(authSuccessPath(session, saving))
      return
    }
    if (saving && began && session.authenticated) noteAnswerToSave(saving)
    router.replace(
      !session.authenticated
        ? authSuccessPath(session, saving)
        : ((saving ? undefined : intent?.return_path) ??
            authPostSuccessPath(session, saving)),
    )
  }, [auth, queryClient, router, saving, sessionQuery.data])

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
              {sessionQuery.isFetching ? 'Trying' : 'Try again'}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <SessionBoundaryLink href={authPath(frontendPaths.auth)}>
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
