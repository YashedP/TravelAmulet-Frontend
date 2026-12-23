'use client'

import Link from 'next/link'
import { useEffect, useRef, type ReactNode } from 'react'
import { useIncomingAuthFocus } from '@/components/auth/auth-navigation-focus'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { BrandMark } from '@/components/brand-mark'

type AuthShellProps = {
  title: string
  subtitle: string
  children: ReactNode
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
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
    <div className="pg-auth">
      <header className="top">
        <Button asChild variant="ghost" size="sm">
          <Link href={frontendPaths.docs}>Documentation</Link>
        </Button>
      </header>
      <main className="stage">
        <Link className="mark" href={frontendPaths.home}>
          <BrandMark aria-hidden="true" />
          {siteConfig.name}
        </Link>
        <section ref={entry} className="entry arrive">
          <header className="eh">
            <h1>{title}</h1>
            <p className="small">{subtitle}</p>
          </header>
          {children}
        </section>
      </main>
    </div>
  )
}
