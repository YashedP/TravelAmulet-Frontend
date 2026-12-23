'use client'

import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UserAvatar } from '@/components/app/user-avatar'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { problemMessage } from '@/lib/api/problem'
import {
  clearAuthenticatedSession,
  signOutBrowserSession,
  useBrowserSessionCsrf,
} from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'

type SidebarAccountProps = {
  session: SessionResponse
}

export function SidebarAccount({ session }: SidebarAccountProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const name = session.profile?.name || 'Account'
  const { hasCsrfToken } = useBrowserSessionCsrf(session)
  const logoutMutation = useMutation({
    mutationFn: () => signOutBrowserSession(queryClient),
    onSuccess: async () => {
      await clearAuthenticatedSession(queryClient)
      router.replace(frontendPaths.auth)
      router.refresh()
    },
    onError: (error) => {
      toast.error(problemMessage(error))
    },
  })

  return (
    <div className="item user" data-sidebar-account>
      <UserAvatar session={session} />
      <b>{name}</b>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Sign out"
        disabled={!hasCsrfToken || logoutMutation.isPending}
        status={logoutMutation.isPending ? 'pending' : 'idle'}
        onClick={() => logoutMutation.mutate()}
      >
        Sign out
      </Button>
    </div>
  )
}
