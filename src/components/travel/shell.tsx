'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { sessionQueryOptions } from '@/lib/api/session'

import { Credits } from './credits'

/** The one frame of the site: product pages, account pages and sign-in. */
export function Shell({ children }: { children: ReactNode }) {
  // A session that cannot be read is shown as signed out, never as an error.
  // The frame also stands around the "session check failed" page, so mounting
  // it must not ask again: that would replace the page and ask without end.
  const { data: session } = useQuery({
    ...sessionQueryOptions(),
    retryOnMount: false,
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
          <nav aria-label="Main">
            <Link className="ta-wide" href={frontendPaths.how}>
              How it works
            </Link>
            <SessionBoundaryLink href={frontendPaths.appTrips}>
              Saved trips
            </SessionBoundaryLink>
            {session?.authenticated ? (
              <SessionBoundaryLink href={frontendPaths.appSettings}>
                Account
              </SessionBoundaryLink>
            ) : (
              <SessionBoundaryLink href={frontendPaths.auth}>
                Sign in
              </SessionBoundaryLink>
            )}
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
