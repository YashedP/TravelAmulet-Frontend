'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { problemMessage } from '@/lib/api/problem'
import {
  clearAuthenticatedSession,
  signOutBrowserSession,
  useBrowserSessionCsrf,
} from '@/lib/api/session'
import { sayFarewell } from '@/lib/auth/farewell'
import type { SessionResponse } from '@/lib/api/types'

export function SignOutButton({ session }: { session: SessionResponse }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasCsrfToken } = useBrowserSessionCsrf(session)
  const signOut = useMutation({
    mutationFn: () => signOutBrowserSession(queryClient),
    onSuccess: async () => {
      sayFarewell('signed-out')
      await clearAuthenticatedSession(queryClient)
      router.replace(frontendPaths.home)
      router.refresh()
    },
    onError: (error) => {
      toast.error(problemMessage(error))
    },
  })
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={!hasCsrfToken || signOut.isPending}
      status={signOut.isPending ? 'pending' : 'idle'}
      onClick={() => signOut.mutate()}
    >
      Sign out
    </Button>
  )
}
