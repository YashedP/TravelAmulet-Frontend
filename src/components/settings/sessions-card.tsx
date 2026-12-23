'use client'
import { SettingsFloat } from './settings-float'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { browserName } from './browser-name'
import { Day } from './day'
import { Setting, SettingBlock } from './setting'
import { formatSmartDateTime } from '@/lib/format-date'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import {
  accountQueryKeys,
  accountSessionsQueryOptions,
  deleteAccountSession,
} from '@/lib/api/account'
import { problemMessage } from '@/lib/api/problem'
import { clearAuthenticatedSession } from '@/lib/api/session'
import type { AccountSession } from '@/lib/api/types'

import { isRecentAuthRequired } from './settings-utils'

type SessionsCardProps = {
  userId?: string
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  recentAuthVerified: boolean
  requestRecentAuth: (retry: () => void) => void
}

export function SessionsCard({
  userId,
  csrfToken,
  hasCsrfToken,
  recentAuthVerified,
  requestRecentAuth,
}: SessionsCardProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [sessionToDelete, setSessionToDelete] = useState<AccountSession>()
  const sessionsQuery = useQuery(accountSessionsQueryOptions(userId))

  const deleteMutation = useMutation({
    mutationFn: (session: AccountSession) =>
      deleteAccountSession(session.id, csrfToken),
    onSuccess: async (_, session) => {
      setSessionToDelete(undefined)

      if (session.current) {
        await clearAuthenticatedSession(queryClient)
        router.push(frontendPaths.auth)
        return
      }

      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: accountQueryKeys.sessions(userId),
        })
      }

      toast.success('Browser signed out')
    },
    onError: (error, session) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => deleteMutation.mutate(session))
        return
      }

      toast.error(problemMessage(error))
    },
  })

  const sessions = sessionsQuery.data?.items ?? []

  return (
    <SettingBlock id="sessions">
      {sessionsQuery.isPending ? (
        <SessionsSkeleton />
      ) : sessionsQuery.isError && !sessionsQuery.data ? (
        <div className="sitems-note">
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>Sessions could not load</AlertTitle>
            <AlertDescription>
              {problemMessage(sessionsQuery.error)}
            </AlertDescription>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sessionsQuery.isFetching}
              onClick={() => void sessionsQuery.refetch()}
            >
              <RotateCw aria-hidden="true" />
              {sessionsQuery.isFetching ? 'Trying...' : 'Try again'}
            </Button>
          </Alert>
        </div>
      ) : sessions.length ? (
        sessions.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            disabled={!hasCsrfToken || deleteMutation.isPending}
            onSignOut={() =>
              // who is asking comes before the question itself
              recentAuthVerified
                ? setSessionToDelete(session)
                : requestRecentAuth(() => setSessionToDelete(session))
            }
          />
        ))
      ) : (
        <EmptyState
          title="No sessions found"
          description="Active browser sessions will appear here."
        />
      )}

      <AlertDialog
        open={Boolean(sessionToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) {
            setSessionToDelete(undefined)
          }
        }}
      >
        <AlertDialogContent>
          <SettingsFloat>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {sessionToDelete?.current
                  ? 'Sign out this device?'
                  : 'Sign out this browser?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {sessionToDelete?.current
                  ? 'This will end your current browser session and return you to sign in.'
                  : 'This browser session will stop working immediately.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleteMutation.isPending}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={
                  !sessionToDelete || !hasCsrfToken || deleteMutation.isPending
                }
                onClick={(event) => {
                  event.preventDefault()

                  if (sessionToDelete) {
                    deleteMutation.mutate(sessionToDelete)
                  }
                }}
              >
                {deleteMutation.isPending ? 'Signing out...' : 'Sign out'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </SettingsFloat>
        </AlertDialogContent>
      </AlertDialog>
    </SettingBlock>
  )
}

function SessionRow({
  session,
  disabled,
  onSignOut,
}: {
  session: AccountSession
  disabled: boolean
  onSignOut: () => void
}) {
  const agent = session.user_agent || 'Unknown browser'
  const ended = session.status !== 'active'
  return (
    <Setting
      title={
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>{browserName(session.user_agent)}</span>
          </TooltipTrigger>
          <TooltipContent>{agent}</TooltipContent>
        </Tooltip>
      }
      description={
        <>
          {session.current
            ? 'Current session'
            : `Last used ${when(session.last_seen_at)}`}
          {session.ip_address && `, from ${session.ip_address}`}
          <br />
          Signed in <Day value={session.created_at} />
          {ended ? ', ended ' : ', until '}
          <Day value={session.expires_at} />
        </>
      }
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled}
        aria-label={`Sign out ${session.current ? 'this device' : browserName(session.user_agent)}`}
        onClick={onSignOut}
      >
        Sign out
      </Button>
    </Setting>
  )
}

function SessionsSkeleton() {
  return (
    <div aria-label="Loading sessions">
      {[0, 1].map((item) => (
        <div className="sitem" key={item}>
          <div className="sitem-what">
            {['method', 'provider', 'email'].map((bar) => (
              <span className="sk sk-lead" data-w={bar} key={bar}>
                <Skeleton />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** "today 8:10 AM" */
function when(value: string) {
  return formatSmartDateTime(value).replace(/^To/, 'to')
}
