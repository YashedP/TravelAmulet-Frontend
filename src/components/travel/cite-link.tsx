import type { MouseEvent, ReactNode } from 'react'

/**
 * A cited sentence. It is a real link to the source, so it wraps like text and
 * opens in a new tab as links do; a plain press shows the passage in the page.
 */
export function CiteLink({
  href,
  active,
  onPick,
  tag,
  children,
}: {
  /** Where the passage stands on its own site. */
  href: string
  active: boolean
  /** `keyboard` when no pointer was used. */
  onPick: (from: HTMLElement, keyboard: boolean) => void
  /** The section it comes from: part of the link, and never marked. */
  tag?: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      className="ta-claim"
      aria-expanded={active}
      onClick={(event: MouseEvent<HTMLElement>) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return
        event.preventDefault()
        onPick(event.currentTarget, event.detail === 0)
      }}
    >
      <span className="ta-said">{children}</span>
      {tag && (
        <>
          {' '}
          <span className="ta-chip">{tag}</span>
        </>
      )}
    </a>
  )
}
