'use client'

import { startTransition, useOptimistic } from 'react'

/**
 * A choice that shows from the first frame, while what it opens is still
 * being drawn or loaded. It returns to `value` once that is done.
 */
export function useChoice<T>(value: T) {
  const [shown, setShown] = useOptimistic(value)
  const choose = (next: T, act: () => void) =>
    startTransition(() => {
      setShown(() => next)
      act()
    })
  return [shown, choose] as const
}
