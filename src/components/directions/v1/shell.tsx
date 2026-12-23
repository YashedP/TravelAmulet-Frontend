import Link from 'next/link'
import type { ReactNode } from 'react'

import { Credits } from '@/components/directions/credits'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { travelPaths } from '@/lib/travel/routes'

export function V1Shell({
  children,
  home = false,
}: {
  children: ReactNode
  home?: boolean
}) {
  return (
    <div className="v1">
      <div className="v1-page">
        <header className="v1-top">
          <Link className="v1-brand" href={travelPaths.home('1')}>
            {siteConfig.name}
          </Link>
          <nav aria-label="Main">
            {!home && <Link href={travelPaths.home('1')}>Ask again</Link>}
            <Link href={frontendPaths.auth} prefetch={false}>
              Sign in
            </Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="v1-foot">
          <Credits />
        </footer>
      </div>
    </div>
  )
}
