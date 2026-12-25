'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useIncomingAuthFocus } from '@/components/auth/auth-navigation-focus'
import { Shell } from '@/components/travel/shell'

type AuthShellProps = {
  title: string
  subtitle?: string
  /** The page only says something, so its title is as large as any page's. */
  notice?: boolean
  children: ReactNode
}

export function AuthShell({
  title,
  subtitle,
  notice,
  children,
}: AuthShellProps) {
  const incomingRef = useIncomingAuthFocus()
  const entry = useRef<HTMLElement>(null)
  const previousTitle = useRef(title)
  useEffect(() => {
    const navigating = incomingRef?.current === location.pathname
    if (previousTitle.current === title && !navigating) return
    if (incomingRef && navigating) incomingRef.current = null
    previousTitle.current = title
    entry.current?.classList.remove('arrive')
    if (entry.current) void entry.current.offsetWidth
    entry.current?.classList.add('arrive')
    entry.current
      ?.querySelector<HTMLInputElement>(
        'input:not([type="hidden"]):not(:disabled)',
      )
      ?.focus({ preventScroll: true })
  }, [incomingRef, title])
  return (
    <Shell>
      <div className="pg-auth">
        <section
          ref={entry}
          className="entry arrive"
          data-notice={notice || undefined}
        >
          <header className="eh">
            <h1>{title}</h1>
            {subtitle && <p className="small">{subtitle}</p>}
          </header>
          {children}
        </section>
      </div>
    </Shell>
  )
}
