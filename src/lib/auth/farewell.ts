import { useSyncExternalStore } from 'react'

/**
 * What the home page says to somebody whose session just ended there: the one
 * thing they cannot see for themselves. It lives in memory until they leave
 * that page.
 */
export type Farewell = 'signed-out' | 'deleted'

let farewell: Farewell | null = null
const listeners = new Set<() => void>()

function set(next: Farewell | null) {
  farewell = next
  listeners.forEach((listener) => listener())
}

/** Said before the session ends, so that every redirect it causes leads home. */
export const sayFarewell = (next: Farewell) => set(next)
export const clearFarewell = () => set(null)
export const peekFarewell = () => farewell

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useFarewell() {
  return useSyncExternalStore(subscribe, peekFarewell, () => null)
}
