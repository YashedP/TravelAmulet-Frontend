'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** A reader who has moved the page this far has started to read. */
export const reading = () => window.scrollY > 8

/**
 * The room of the opening paragraph, there before its words are, so they push
 * nothing down. What is left over closes once, when the paragraph is whole and
 * before the table says anything, and only while the page stands at its top.
 */
export function LeadRoom({
  whole,
  stay = false,
  children,
}: {
  /** No more words come. */
  whole: boolean
  /** Below it is something to read already, so the room never closes. */
  stay?: boolean
  children: ReactNode
}) {
  const [closed, setClosed] = useState(whole)
  const decided = useRef(whole)
  useLayoutEffect(() => {
    if (!whole || decided.current) return
    decided.current = true
    setClosed(!stay && !reading())
  }, [whole, stay])
  return (
    <div className="ta-lead ta-lead-room" data-closed={closed || undefined}>
      {children}
    </div>
  )
}

/** What is being done just now. The page's own status says it to a screen reader. */
export function Step({ children }: { children: ReactNode }) {
  return <span aria-hidden="true">{children}</span>
}
