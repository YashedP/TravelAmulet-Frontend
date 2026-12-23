import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

import { invalidateSessionOnUnauthorized } from './session'

/**
 * The app's query client. Every query or mutation that fails with a 401 for a
 * signed-in user re-reads the session, which is how a rejected refresh
 * becomes a signed-out session with authenticated data dropped.
 */
export function createQueryClient() {
  const handleError = (error: unknown) => {
    invalidateSessionOnUnauthorized(queryClient, error)
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  })

  return queryClient
}
