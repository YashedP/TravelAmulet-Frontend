'use client'

import { useBrowserSessionCsrf, useSessionQuery } from '@/lib/api/session'

export const authSessionUnavailableMessage =
  'We could not get sign-in ready. Reload the page and try again.'

export function useAuthSession() {
  const sessionQuery = useSessionQuery()
  const { browserReady, csrfTokenValue, hasCsrfToken } = useBrowserSessionCsrf(
    sessionQuery.data,
  )
  const sessionError = sessionQuery.error
  const isSessionLoading =
    !browserReady ||
    sessionQuery.isPending ||
    (sessionQuery.isFetching && !csrfTokenValue)

  return {
    session: sessionQuery.data,
    csrfToken: () => csrfTokenValue,
    hasCsrfToken,
    isSessionLoading,
    sessionError,
    sessionErrorMessage: sessionError
      ? authSessionUnavailableMessage
      : undefined,
  }
}
