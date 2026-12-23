'use client'

import { useSyncExternalStore } from 'react'

const never = () => () => {}

/**
 * False on the server and while the server's markup is being taken over. A
 * page inside a loading boundary is taken over late, when the session may be
 * known already; what depends on the session waits for this.
 */
export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
}
