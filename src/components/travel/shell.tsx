'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { sessionQueryOptions, signInOpen } from '@/lib/api/session'

import { Credits } from './credits'

/** The one frame of the site: product pages, account pages and sign-in. */
export function Shell({ children }: { children: ReactNode }) {
  // While the session loads, or when it cannot be read, the header has no
  // account links: a link that leads nowhere is worse than none.
  // The frame also stands around the "session check failed" page, so mounting
  // it must not ask again: that would replace the page and ask without end.
  const { data: session } = useQuery({
    ...sessionQueryOptions(),
    retryOnMount: false,
  })
  const open = signInOpen(session)
  // a narrow header has room for two links, and the account's come first
  const wide = session?.authenticated || open ? 'ta-wide' : undefined
  const path = usePathname()
  const link = (href: string) => ({
    href,
    'aria-current': path === href ? ('page' as const) : undefined,
  })
  return (
    <div className="ta">
      <a className="ta-skip" href="#content">
        Skip to the content
      </a>
      <div className="ta-page">
        <header className="ta-top">
          <Link className="ta-brand" href={frontendPaths.home}>
            {siteConfig.name}
          </Link>
          {/* the account's links join on the left, so the others stay put */}
          <nav aria-label="Main">
            {session?.authenticated ? (
              <>
                <SessionBoundaryLink {...link(frontendPaths.appTrips)}>
                  Saved trips
                </SessionBoundaryLink>
                <SessionBoundaryLink {...link(frontendPaths.appSettings)}>
                  Account
                </SessionBoundaryLink>
              </>
            ) : (
              open && (
                <>
                  <SessionBoundaryLink {...link(frontendPaths.appTrips)}>
                    Saved trips
                  </SessionBoundaryLink>
                  <SessionBoundaryLink {...link(frontendPaths.auth)}>
                    Sign in
                  </SessionBoundaryLink>
                </>
              )
            )}
            <Link className={wide} {...link(frontendPaths.how)}>
              How it works
            </Link>
            <a
              className={wide}
              href={siteConfig.links.api}
              aria-label="Code on GitHub"
            >
              Code
            </a>
          </nav>
        </header>
        <main id="content" tabIndex={-1}>
          {children}
        </main>
        <footer className="ta-foot">
          <Credits />
        </footer>
      </div>
    </div>
  )
}
