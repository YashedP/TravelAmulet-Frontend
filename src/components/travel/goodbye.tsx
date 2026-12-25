'use client'

import { useEffect, useRef } from 'react'

import { clearFarewell, useFarewell } from '@/lib/auth/farewell'

const words = {
  'signed-out': 'Signed out.',
  deleted: 'Your account and trips are deleted.',
}

/** Says that the session ended as asked. Absent for everybody else. */
export function Goodbye() {
  const farewell = useFarewell()
  const line = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // the pressed button went with its page; this is also what is read out
    line.current?.focus({ preventScroll: true })
  }, [farewell])
  // gone when the visitor comes back to this page
  const going = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    // strict mode takes every effect away once and puts it back at once
    clearTimeout(going.current)
    return () => {
      going.current = setTimeout(clearFarewell)
    }
  }, [])
  return (
    farewell && (
      <p ref={line} tabIndex={-1} className="ta-goodbye">
        {words[farewell]}
      </p>
    )
  )
}
