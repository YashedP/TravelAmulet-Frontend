import type { MouseEvent, ReactNode } from 'react'

import { getPassage, type Citation } from '@/fixtures/travel'

/**
 * A cited sentence. It is a real link to the source, so it wraps like text and
 * opens in a new tab as links do; a plain press shows the passage in the page.
 */
export function CiteLink({
  cite,
  active,
  onPick,
  className,
  children,
}: {
  cite: Citation
  active: boolean
  onPick: () => void
  className: string
  children: ReactNode
}) {
  return (
    <a
      href={getPassage(cite.passage).url}
      className={className}
      aria-expanded={active}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return
        event.preventDefault()
        onPick()
      }}
    >
      {children}
    </a>
  )
}
