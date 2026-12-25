'use client'

import { useSyncExternalStore } from 'react'

const query = '(max-width: 1279px)'

/** True where answers are read one criterion at a time: phones and tablets. */
export function useNarrow() {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query)
      media.addEventListener('change', changed)
      return () => media.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}
