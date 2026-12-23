'use client'

import { useEffect, useRef, useState } from 'react'

/** Keep the mock's 1800ms green result visible before committing session navigation. */
export function useAuthFeedback() {
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle')
  const lifetime = useRef<AbortController | null>(null)
  useEffect(() => {
    lifetime.current = new AbortController()
    return () => lifetime.current?.abort()
  }, [])
  async function complete() {
    const signal = lifetime.current?.signal
    if (signal?.aborted) return false
    setStatus('done')
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', finish)
        resolve()
      }
      const timer = setTimeout(
        finish,
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 1800,
      )
      signal?.addEventListener('abort', finish, { once: true })
    })
    return !signal?.aborted
  }
  return {
    status,
    complete,
    reset: () => setStatus('idle'),
    refuse: () => setStatus('error'),
  }
}
